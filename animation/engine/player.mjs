/**
 * Illustration playback engine: one clock per run (`renderAt(ms)`) drives every transform, reveal and mask.
 *
 * The host owns its picture and the slot. A run lays one stage over the picture and removes it again, also when the
 * host changes or removes the picture first. At rest there are no extra nodes, frames, timers or observers per run.
 * The rig loads when a pointer enters, not with the page. Contract and limits: docs/MOTION.md
 */

import { sampleKeyframes, EASES, clamp01 } from "./timeline.mjs";

export const INTENT_MS = 50;
export const LEAVE_RATE = 1.4;
const CLICK_HOLD_AFTER_MS = 700;

export function prefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function isDocumentHidden() {
  return Boolean(typeof document !== "undefined" && document.hidden);
}

function scheduleTimeout(fn, ms) {
  if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
    return window.setTimeout(fn, ms);
  }
  return setTimeout(fn, ms);
}

function cancelTimeout(id) {
  if (id === undefined || id === null) return;
  if (typeof window !== "undefined" && typeof window.clearTimeout === "function") {
    window.clearTimeout(id);
  } else {
    clearTimeout(id);
  }
}

function scheduleRaf(fn) {
  if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
    return window.requestAnimationFrame(fn);
  }
  return requestAnimationFrame(fn);
}

function cancelRaf(id) {
  if (id === undefined || id === null) return;
  if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(id);
  } else {
    cancelAnimationFrame(id);
  }
}

let rig = null;

/** The rig module, loaded once. A failed load is forgotten, so the next play tries again. */
function loadRig() {
  rig ??= import("./svg-rig.mjs").catch((err) => {
    rig = null;
    throw err;
  });
  return rig;
}

function savesData() {
  return typeof navigator !== "undefined" && navigator.connection?.saveData === true;
}

/** Slot -> the run on it, across players: a slot never shows two stages. */
const runOnSlot = new WeakMap();

/** The picture of a slot: its first element child that is not a stage. */
function restNode(slot) {
  for (const node of slot.children) if (node.dataset?.fxActive !== "true") return node;
  return null;
}

function runAll(callbacks, ...args) {
  for (const fn of callbacks) {
    try {
      fn(...args);
    } catch (err) {
      console.error("[open-illustration] A playback callback failed:", err);
    }
  }
}

/**
 * Execution context passed to each story's `animate(stage, ctx)`.
 * Owns one authoritative timeline (`currentTime` in `[0, duration]`) so WAAPI animations
 * and custom SVG attribute/mask/reveal tweens never drift out of phase.
 */
export class IllustrationRun {
  constructor(slot, staticNode, stage, story, playbackRate = 1) {
    this.slot = slot;
    this.staticNode = staticNode;
    this.stage = stage;
    this.story = story;
    this.duration = Math.max(1, story.duration || 1000);
    this.baseRate = Math.max(0.05, playbackRate);
    this.holds = Boolean(story.holds);
    this.waapis = [];
    this.tweens = []; // { duration, delay, onUpdate }
    this.cleanups = [];
    this.doneCallbacks = [];
    this.heldCallbacks = [];
    this.timeListeners = [];

    this.state = "idle"; // idle | running | paused | held | reversing | seeking | finished | cancelled
    this.direction = 1; // 1 forward | -1 reverse
    this.currentTime = 0;
    this._anchorTime = 0;
    this._anchorTs = null;
    this._rafId = null;

    this._tick = this._tick.bind(this);
    this._over = false;

    runOnSlot.get(slot)?.cancel();
    runOnSlot.set(slot, this);
    stage.svg.dataset.fxActive = "true";
    this._overlay = stage.layOver(slot, staticNode, () => this.cancel());
  }

  actor(name) {
    return this.stage.actors.get(name) ?? null;
  }

  extra(name) {
    return this.stage.extras.get(name) ?? null;
  }

  revealRect(name) {
    return this.stage.reveals.get(name) ?? null;
  }

  /** Animate an actor (by name or Element) with sampled physics tracks. */
  track(target, tracks, duration = this.story.duration, opts = {}) {
    const el = typeof target === "string" ? this.actor(target) : target;
    if (!el) return null;
    const holds = opts.holds ?? this.holds;
    const keyframes = sampleKeyframes(tracks, duration, { holds });
    return this.waapi(el, keyframes, {
      duration,
      delay: opts.delay ?? 0,
      easing: "linear",
      fill: "both",
    });
  }

  /** Register a paused WAAPI effect driven strictly by the run's authoritative clock. */
  waapi(target, keyframes, opts = {}) {
    const el = typeof target === "string" ? this.actor(target) : target;
    if (!el) return null;
    const dur = opts.duration ?? this.story.duration;
    const delay = opts.delay ?? 0;
    if (delay + dur > this.duration) this.duration = delay + dur;
    const anim = el.animate(keyframes, {
      duration: dur,
      delay,
      easing: opts.easing ?? "linear",
      fill: opts.fill ?? "both",
    });
    anim.pause();
    anim.currentTime = 0;
    this.waapis.push(anim);
    return anim;
  }

  /**
   * Progressive stroke-reveal clip sweep (keeps full brush-pen contour weight in every frame).
   * Driven synchronously from the authoritative clock so pencil tip & ink line stay 100% locked.
   */
  sweepReveal(name, { axis = "width", from = 0, to, duration = 600, delay = 0, ease = "draw", retractFirst = false } = {}) {
    const rect = this.revealRect(name);
    if (!rect) return null;
    const full = to ?? parseFloat(rect.getAttribute(axis) || "0");
    const easeFn = typeof ease === "function" ? ease : EASES[ease] ?? EASES.draw;
    const retractFrac = retractFirst ? Math.min(0.16, 80 / duration) : 0;

    return this.tween({
      duration,
      delay,
      onUpdate: (u) => {
        let val;
        if (retractFirst && u < retractFrac) {
          const k = u / retractFrac;
          val = full * (1 - EASES.out(k));
        } else {
          const k = retractFirst ? (u - retractFrac) / (1 - retractFrac) : u;
          val = from + (full - from) * easeFn(clamp01(k));
        }
        rect.setAttribute(axis, String(Math.max(0.01, val)));
      },
    });
  }

  /** Smooth stroke-dasharray draw for optional source-anchored Rung-2 ink strokes. */
  drawExtra(name, { duration = 380, delay = 0, ease = "draw" } = {}) {
    const pathEl = this.extra(name);
    if (!pathEl || typeof pathEl.getTotalLength !== "function") return null;
    const L = pathEl.getTotalLength();
    if (!L || !Number.isFinite(L)) return null;
    pathEl.style.strokeDasharray = `${L} ${L + 8}`;
    pathEl.style.strokeDashoffset = `${L}`;
    pathEl.style.opacity = "1";
    this.cleanups.push(() => {
      pathEl.style.strokeDasharray = "";
      pathEl.style.strokeDashoffset = "";
    });
    const easeFn = typeof ease === "function" ? ease : EASES[ease] ?? EASES.draw;
    const steps = 28;
    const frames = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      frames.push({
        offset: u,
        strokeDashoffset: `${(L * (1 - easeFn(u))).toFixed(2)}`,
        opacity: u < 0.04 ? 0.01 : 1,
      });
    }
    return this.waapi(pathEl, frames, {
      duration,
      delay,
      easing: "linear",
      fill: "both",
    });
  }

  /** Register a deterministic clock-driven SVG attribute/mask/clip updater. */
  tween({ duration = this.story.duration, delay = 0, onUpdate }) {
    const dur = Math.max(1, duration || 1);
    if (delay + dur > this.duration) this.duration = delay + dur;
    const entry = { duration: dur, delay, onUpdate };
    this.tweens.push(entry);
    return entry;
  }

  /** Synchronously render every WAAPI transform and SVG tween at absolute story time `ms`. */
  renderAt(ms) {
    const t = Math.max(0, Math.min(this.duration, ms));
    this.currentTime = t;
    for (const anim of this.waapis) {
      try {
        anim.currentTime = t;
      } catch {}
    }
    for (const tw of this.tweens) {
      const local = Math.max(0, Math.min(tw.duration, t - tw.delay));
      const u = clamp01(local / tw.duration);
      tw.onUpdate(u, local);
    }
    for (const cb of this.timeListeners) cb(t, this.duration, this.state);
  }

  onTime(cb) {
    this.timeListeners.push(cb);
  }

  onHeld(cb) {
    this.heldCallbacks.push(cb);
  }

  _effectiveRate() {
    return this.direction < 0 ? -this.baseRate * LEAVE_RATE : this.baseRate;
  }

  _schedule() {
    if (this._rafId !== null) return;
    this._anchorTime = this.currentTime;
    this._anchorTs = null;
    this._rafId = scheduleRaf(this._tick);
  }

  _stopLoop() {
    if (this._rafId !== null) {
      cancelRaf(this._rafId);
      this._rafId = null;
    }
    this._anchorTs = null;
  }

  _tick(ts) {
    this._rafId = null;
    if (this.state !== "running" && this.state !== "reversing") return;
    try {
      this._advance(ts);
    } catch (err) {
      // A broken frame must not leave a frozen stage over the picture.
      console.error(`[open-illustration] Playback of "${this.story.key}" failed:`, err);
      this.cancel();
    }
  }

  _advance(ts) {
    if (this._anchorTs === null) {
      this._anchorTs = ts;
      this._anchorTime = this.currentTime;
    }
    const nextT = this._anchorTime + (ts - this._anchorTs) * this._effectiveRate();

    if (this.direction === 1) {
      if (nextT >= this.duration) {
        this.renderAt(this.duration);
        if (this._over) return;
        if (this.holds) {
          this.state = "held";
          for (const cb of this.timeListeners) cb(this.currentTime, this.duration, this.state);
          if (!this._over) for (const cb of this.heldCallbacks) cb();
          return;
        }
        this._restoreRest("finished");
        return;
      }
      this.renderAt(nextT);
    } else {
      if (nextT <= 0) {
        this.renderAt(0);
        this._restoreRest("finished");
        return;
      }
      this.renderAt(nextT);
    }

    // A time listener can pause or end the run.
    if (this.state === "running" || this.state === "reversing") this._rafId = scheduleRaf(this._tick);
  }

  start() {
    if (this._over) return;
    this.direction = 1;
    this.state = "running";
    this.renderAt(0);
    this._schedule();
  }

  pause() {
    if (this.state === "running" || this.state === "reversing") {
      this._stopLoop();
      this.state = "paused";
      for (const cb of this.timeListeners) cb(this.currentTime, this.duration, this.state);
    }
  }

  resume() {
    if (this.state === "paused" || this.state === "seeking") {
      this.state = this.direction < 0 ? "reversing" : "running";
      this._schedule();
    }
  }

  /** Pause and seek every transform, mask, and reveal deterministically to `ms`. */
  seek(ms) {
    if (this._over) return;
    this._stopLoop();
    this.state = "seeking";
    this.renderAt(ms);
  }

  /** Re-enter forward smoothly from current playhead if pointer returns mid-reverse. */
  resumeForward() {
    if (!this.holds) return;
    if (this.state === "reversing" || this.state === "paused" || this.state === "seeking") {
      this._stopLoop();
      this.direction = 1;
      this.state = "running";
      this._schedule();
    }
  }

  /** Reverse a held story from its exact current time at `1.4x` speed back to rest. */
  release({ force = false } = {}) {
    if (!this.holds || this.state === "reversing" || this.state === "finished" || this.state === "cancelled") {
      return;
    }
    if (!force && (this.state === "seeking" || this.state === "paused")) {
      return;
    }
    if (prefersReducedMotion()) {
      this._restoreRest("finished");
      return;
    }
    this._stopLoop();
    this.direction = -1;
    this.state = "reversing";
    if (this.currentTime <= 0) {
      this._restoreRest("finished");
      return;
    }
    this._schedule();
  }

  setRate(rate) {
    this.baseRate = Math.max(0.05, rate);
    if (this.state === "running" || this.state === "reversing") {
      this._anchorTime = this.currentTime;
      this._anchorTs = null;
    }
  }

  cancel() {
    this._restoreRest("cancelled");
  }

  onDone(cb) {
    this.doneCallbacks.push(cb);
  }

  /** The only exit. Safe after the host changed the slot: it removes the stage and never inserts the picture. */
  _restoreRest(finalState) {
    if (this._over) return;
    this._over = true;
    this._stopLoop();
    this.state = finalState;
    for (const anim of this.waapis) {
      try {
        anim.cancel();
      } catch {}
    }
    runAll(this.cleanups);
    this._overlay.remove();
    if (runOnSlot.get(this.slot) === this) runOnSlot.delete(this.slot);
    runAll(this.doneCallbacks, finalState);
  }
}

/**
 * Manages interactive playback across a gallery of illustration tiles.
 */
export class IllustrationMotionPlayer {
  constructor(storiesByKey = {}, { baseUrl = ".", pauseOffscreen = true, respectVisibility = true, lowPower = savesData } = {}) {
    this.stories = storiesByKey;
    this.baseUrl = baseUrl;
    this.pauseOffscreen = Boolean(pauseOffscreen);
    this.respectVisibility = Boolean(respectVisibility);
    this.lowPower = lowPower;
    this.playbackRate = 1;
    this.enabled = true;
    this._destroyed = false;

    this.activeRuns = new WeakMap();
    this.pendingBuilds = new WeakMap(); // slot -> { token, intent }
    this.intentTimers = new WeakMap();
    this.clickHoldTimers = new WeakMap();
    this._hoveredHosts = new WeakSet();
    this.slotsByKey = new Map();
    this._keySlots = new Map(); // storyKey -> Set<slot>
    this._boundSlots = new Set();
    this._slotBindings = new Map(); // slot -> Set<binding>
    this._bindings = new Set();
    this._activeSlotSet = new Set();
    this._pendingBuildSlots = new Set();
    this._activeTimers = new Map(); // tid -> { map, host }
    this._visibilityPausedSlots = new Set();
    this._offscreenSlots = new Set();
    this._observedSlots = new Set();

    // Subscribe to live prefers-reduced-motion changes so active runs stop immediately.
    this._rmQuery = null;
    this._onRmChange = null;
    if (typeof window !== "undefined" && window.matchMedia) {
      this._rmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this._onRmChange = (e) => {
        if (e.matches) this.stopAll();
      };
      if (this._rmQuery.addEventListener) {
        this._rmQuery.addEventListener("change", this._onRmChange);
      } else if (this._rmQuery.addListener) {
        this._rmQuery.addListener(this._onRmChange);
      }
    }

    // Subscribe to document visibility changes so hidden tabs burn zero rAF CPU and never time-jump.
    this._onVisibilityChange = null;
    if (this.respectVisibility && typeof document !== "undefined" && typeof document.addEventListener === "function") {
      this._onVisibilityChange = () => {
        this._handleVisibilityChange();
      };
      document.addEventListener("visibilitychange", this._onVisibilityChange);
    }

    // Observe bound slots when IntersectionObserver is available so offscreen slots stop cleanly.
    this._io = null;
    if (this.pauseOffscreen && typeof IntersectionObserver !== "undefined") {
      this._io = new IntersectionObserver(
        (entries) => {
          this._handleIntersections(entries);
        },
        { threshold: 0 }
      );
    }
  }

  _canBindStory(storyKey) {
    return Boolean(this.stories && this.stories[storyKey]);
  }

  _isLowPower() {
    try {
      return Boolean(typeof this.lowPower === "function" ? this.lowPower() : this.lowPower);
    } catch {
      return false;
    }
  }

  /** Every rule that can forbid playback. An explicit seek shows one frame, so only a stopped player forbids it. */
  _mayPlay(slot, seeking = false) {
    if (this._destroyed || !this.enabled || !slot?.isConnected) return false;
    if (seeking) return true;
    if (prefersReducedMotion() || this._isLowPower()) return false;
    if (this.respectVisibility && isDocumentHidden()) return false;
    return !(this.pauseOffscreen && this._offscreenSlots.has(slot));
  }

  /** Fetch the code that every story needs, ahead of the play that reports a failure. */
  _warm() {
    loadRig().catch(() => {});
    import("./physics.mjs").catch(() => {});
  }

  /** The story of this player on a slot. Another player can bind another story to the same slot. */
  _storyKeyOf(slot) {
    let key = slot?._oiStoryKey;
    for (const binding of this._slotBindings.get(slot) ?? []) key = binding.storyKey;
    return key;
  }

  /** The host's current picture. A framework can replace the node without a new call to `bindHost`. */
  _pictureOf(slot) {
    if (slot._oiStaticNode?.parentNode !== slot) slot._oiStaticNode = restNode(slot);
    return slot._oiStaticNode;
  }

  _setPendingBuild(slot, entry) {
    this.pendingBuilds.set(slot, entry);
    this._pendingBuildSlots.add(slot);
  }

  _deletePendingBuild(slot) {
    this.pendingBuilds.delete(slot);
    this._pendingBuildSlots.delete(slot);
  }

  _setHostTimer(map, host, fn, ms) {
    this._clearHostTimer(map, host);
    if (this._destroyed || !host) return null;
    const tid = scheduleTimeout(() => {
      this._activeTimers.delete(tid);
      if (map.get(host) === tid) map.delete(host);
      if (this._destroyed) return;
      fn();
    }, ms);
    map.set(host, tid);
    this._activeTimers.set(tid, { map, host });
    return tid;
  }

  _clearHostTimer(map, host) {
    if (!host) return;
    const tid = map.get(host);
    if (tid !== undefined) {
      cancelTimeout(tid);
      this._activeTimers.delete(tid);
      map.delete(host);
    }
  }

  _clearAllTimers() {
    for (const [tid, meta] of [...this._activeTimers.entries()]) {
      cancelTimeout(tid);
      if (meta.map.get(meta.host) === tid) meta.map.delete(meta.host);
      this._activeTimers.delete(tid);
    }
  }

  _getHostsForSlot(slot) {
    const hosts = new Set();
    const bindings = this._slotBindings.get(slot);
    if (bindings) {
      for (const b of bindings) hosts.add(b.host);
    }
    const closestHost = slot?.closest?.("[data-fx-host]");
    if (closestHost) hosts.add(closestHost);
    if (slot) hosts.add(slot);
    return hosts;
  }

  _isSlotHovered(slot) {
    for (const host of this._getHostsForSlot(slot)) {
      if (this._hoveredHosts.has(host)) return true;
    }
    return false;
  }

  _clearSlotClickHoldTimers(slot) {
    this._clearHostTimer(this.clickHoldTimers, slot);
  }

  _clearSlotTimers(slot) {
    for (const host of this._getHostsForSlot(slot)) {
      this._clearHostTimer(this.intentTimers, host);
    }
    this._clearHostTimer(this.clickHoldTimers, slot);
  }

  _handleVisibilityChange() {
    if (this._destroyed) return;
    if (isDocumentHidden()) {
      // Clear pending hover intent timers so hidden tabs never start new runs.
      for (const [tid, meta] of [...this._activeTimers.entries()]) {
        if (meta.map === this.intentTimers) {
          cancelTimeout(tid);
          if (meta.map.get(meta.host) === tid) meta.map.delete(meta.host);
          this._activeTimers.delete(tid);
        }
      }
      // Invalidate non-seek in-flight builds so async completions while hidden never start rAF.
      for (const slot of [...this._pendingBuildSlots]) {
        const pending = this.pendingBuilds.get(slot);
        if (!pending || pending.intent !== "seek") {
          this._deletePendingBuild(slot);
        }
      }
      // Pause running/reversing animations immediately so zero rAF CPU burns while hidden.
      for (const slot of [...this._activeSlotSet]) {
        const run = this.activeRuns.get(slot);
        if (!run) continue;
        if (run.state === "running" || run.state === "reversing") {
          run.pause();
          this._visibilityPausedSlots.add(slot);
        } else if (run.state === "held") {
          // If a click-replay hold countdown was active, restore immediately so no timer lingers.
          if (this.clickHoldTimers.has(slot)) {
            this._clearHostTimer(this.clickHoldTimers, slot);
            this.stopSlot(slot);
          }
        }
      }
    } else {
      if (!this.enabled || prefersReducedMotion()) {
        this._visibilityPausedSlots.clear();
        return;
      }
      for (const slot of [...this._visibilityPausedSlots]) {
        this._visibilityPausedSlots.delete(slot);
        if (!slot.isConnected) continue;
        if (this.pauseOffscreen && this._offscreenSlots.has(slot)) continue;
        const run = this.activeRuns.get(slot);
        if (run && run.state === "paused") {
          run.resume();
        }
      }
    }
  }

  _handleIntersections(entries) {
    if (this._destroyed || !this.pauseOffscreen) return;
    for (const entry of entries) {
      const slot = entry.target;
      if (!slot) continue;
      if (entry.isIntersecting) {
        this._offscreenSlots.delete(slot);
      } else {
        this._offscreenSlots.add(slot);
        this._visibilityPausedSlots.delete(slot);
        this._clearSlotTimers(slot);
        const pending = this.pendingBuilds.get(slot);
        if (pending && pending.intent !== "seek") {
          this._deletePendingBuild(slot);
        }
        const run = this.activeRuns.get(slot);
        if (run && run.state !== "seeking") {
          this.stopSlot(slot);
        }
      }
    }
  }

  setPlaybackRate(rate) {
    this.playbackRate = Math.max(0.05, rate);
    for (const slot of this._activeSlotSet) {
      const run = this.activeRuns.get(slot);
      if (run) run.setRate(this.playbackRate);
    }
  }

  setEnabled(enabled) {
    if (this._destroyed) return;
    this.enabled = Boolean(enabled);
    if (!this.enabled) this.stopAll();
  }

  stopAll() {
    for (const slot of [...this._activeSlotSet]) this.stopSlot(slot);
    for (const slot of [...this._pendingBuildSlots]) this._deletePendingBuild(slot);
    this._clearAllTimers();
    this._visibilityPausedSlots.clear();
  }

  getStats() {
    return {
      activeRuns: this._activeSlotSet.size,
      pendingBuilds: this._pendingBuildSlots.size,
      boundSlots: this._boundSlots.size,
      destroyed: this._destroyed,
    };
  }

  bindHost(host, slot, storyKey) {
    if (this._destroyed || !host || !slot || !this._canBindStory(storyKey)) return () => {};

    // Replace any prior binding for the exact same (host, slot) pair BEFORE reading
    // firstElementChild so an active animation restores the real static node first.
    const existingForSlot = this._slotBindings.get(slot);
    if (existingForSlot) {
      for (const prev of [...existingForSlot]) {
        if (prev.host === host) prev.unbind();
      }
    }

    const staticNode = restNode(slot);
    if (!staticNode) return () => {};

    slot._oiStaticNode = staticNode;
    slot._oiStoryKey = storyKey;

    if (!this._keySlots.has(storyKey)) this._keySlots.set(storyKey, new Set());
    this._keySlots.get(storyKey).add(slot);
    this.slotsByKey.set(storyKey, slot);
    this._boundSlots.add(slot);

    if (this._io && !this._observedSlots.has(slot)) {
      this._observedSlots.add(slot);
      this._io.observe(slot);
    }

    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    const listenerOpts = ac ? { signal: ac.signal } : undefined;

    const onEnter = (e) => {
      if (this._destroyed) return;
      if (e?.pointerType === "touch") return;
      this._hoveredHosts.add(host);
      if (!this._mayPlay(slot)) return;
      this._warm();
      this._clearHostTimer(this.intentTimers, host);
      this._clearSlotClickHoldTimers(slot);
      const existing = this.activeRuns.get(slot);
      if (existing && existing.holds && existing.state === "reversing") {
        existing.resumeForward();
        return;
      }
      this._setHostTimer(
        this.intentTimers,
        host,
        () => {
          this.playSlot(slot, { restart: false, intent: "hover" });
        },
        INTENT_MS
      );
    };

    const onLeave = () => {
      this._hoveredHosts.delete(host);
      this._clearHostTimer(this.intentTimers, host);
      // Invalidate any in-flight async hover stage build so it never strands a held pose (P1.3),
      // while preserving hover state if another bound host on the same slot is still hovered.
      if (!this._isSlotHovered(slot)) {
        const pending = this.pendingBuilds.get(slot);
        if (pending && pending.intent === "hover") {
          this._deletePendingBuild(slot);
        }
        const run = this.activeRuns.get(slot);
        if (run && run.holds) run.release();
      }
    };

    host.addEventListener("pointerenter", onEnter, listenerOpts);
    host.addEventListener("pointerleave", onLeave, listenerOpts);

    let unbound = false;
    const unbind = () => {
      if (unbound) return;
      unbound = true;

      ac?.abort();
      host.removeEventListener?.("pointerenter", onEnter);
      host.removeEventListener?.("pointerleave", onLeave);

      const wasHovered = this._hoveredHosts.has(host);
      this._hoveredHosts.delete(host);
      this._clearHostTimer(this.intentTimers, host);

      this._bindings.delete(binding);
      const slotSet = this._slotBindings.get(slot);
      if (slotSet) {
        slotSet.delete(binding);
        if (slotSet.size === 0) this._slotBindings.delete(slot);
      }

      const remainingForSlot = this._slotBindings.get(slot);
      if (!remainingForSlot || remainingForSlot.size === 0) {
        this.stopSlot(slot);
        this._boundSlots.delete(slot);
        this._offscreenSlots.delete(slot);
        if (this._io && this._observedSlots.has(slot)) {
          this._io.unobserve(slot);
          this._observedSlots.delete(slot);
        }

        const keySet = this._keySlots.get(storyKey);
        if (keySet) {
          keySet.delete(slot);
          if (keySet.size === 0) {
            this._keySlots.delete(storyKey);
            if (this.slotsByKey.get(storyKey) === slot) {
              this.slotsByKey.delete(storyKey);
            }
          } else if (this.slotsByKey.get(storyKey) === slot) {
            let fallback = null;
            for (const s of keySet) fallback = s;
            if (fallback) this.slotsByKey.set(storyKey, fallback);
          }
        } else if (this.slotsByKey.get(storyKey) === slot) {
          this.slotsByKey.delete(storyKey);
        }

        delete slot._oiStaticNode;
        delete slot._oiStoryKey;
      } else if (wasHovered && !this._isSlotHovered(slot)) {
        const pending = this.pendingBuilds.get(slot);
        if (pending && pending.intent === "hover") {
          this._deletePendingBuild(slot);
        }
        if (!this.clickHoldTimers.has(slot)) {
          const run = this.activeRuns.get(slot);
          if (run && run.holds) run.release();
        }
      }
    };

    const binding = { host, slot, storyKey, unbind };
    this._bindings.add(binding);
    if (!this._slotBindings.has(slot)) this._slotBindings.set(slot, new Set());
    this._slotBindings.get(slot).add(binding);

    return unbind;
  }

  async playSlot(slot, { restart = true, releaseAfterHold = false, seekMs = null, intent = "programmatic" } = {}) {
    if (!this._mayPlay(slot, seekMs !== null)) return null;

    const storyKey = this._storyKeyOf(slot);
    const story = this.stories[storyKey];
    if (!story || !this._pictureOf(slot)) return null;

    this._clearSlotClickHoldTimers(slot);

    const existing = this.activeRuns.get(slot);
    if (existing) {
      if (seekMs !== null) {
        existing.seek(seekMs);
        return existing;
      }
      if (!restart) {
        if (existing.holds && existing.state === "reversing") {
          existing.resumeForward();
          return existing;
        }
        if (existing.state === "running" || existing.state === "held") {
          return existing;
        }
      }
      existing.cancel();
    }

    const token = Symbol("build");
    const effectiveIntent = seekMs !== null ? "seek" : intent;
    this._setPendingBuild(slot, { token, intent: effectiveIntent });
    let stage;
    try {
      const { buildStage } = await loadRig();
      stage = await buildStage(story, { baseUrl: this.baseUrl });
    } catch (err) {
      if (this.pendingBuilds.get(slot)?.token === token) {
        this._deletePendingBuild(slot);
      }
      console.error(`[open-illustration] Failed to build stage for "${storyKey}":`, err);
      return null;
    }

    // Recheck ownership, attachment, enabled state, visibility, offscreen, and reduced-motion preference after async build
    const pending = this.pendingBuilds.get(slot);
    if (!pending || pending.token !== token) return null;
    this._deletePendingBuild(slot);
    if (!this._mayPlay(slot, seekMs !== null)) return null;
    if (effectiveIntent === "hover" && !this._isSlotHovered(slot)) return null;
    const staticNode = this._pictureOf(slot);
    if (!staticNode) return null;

    const run = new IllustrationRun(slot, staticNode, stage, story, this.playbackRate);
    this.activeRuns.set(slot, run);
    this._activeSlotSet.add(slot);
    // Register cleanup BEFORE story.animate() so failed init never leaks state
    run.onDone(() => {
      this._clearSlotClickHoldTimers(slot);
      this._visibilityPausedSlots.delete(slot);
      if (this.activeRuns.get(slot) === run) {
        this.activeRuns.delete(slot);
        this._activeSlotSet.delete(slot);
      }
    });

    if (seekMs === null && releaseAfterHold && run.holds) {
      // Schedule release countdown strictly upon actual arrival in `held` (fixes wall-clock timer drift at 0.25x!)
      run.onHeld(() => {
        if (this._destroyed) return;
        this._setHostTimer(
          this.clickHoldTimers,
          slot,
          () => {
            if (
              !this._isSlotHovered(slot) &&
              this.activeRuns.get(slot) === run &&
              run.state === "held"
            ) {
              if (this.respectVisibility && isDocumentHidden()) {
                run.cancel();
              } else {
                run.release();
              }
            }
          },
          CLICK_HOLD_AFTER_MS
        );
      });
    }

    try {
      story.animate(stage, run);
      if (seekMs !== null) {
        run.seek(seekMs);
      } else {
        run.start();
      }
    } catch (err) {
      console.error(`[open-illustration] Failed to animate "${storyKey}":`, err);
      run.cancel();
      return null;
    }

    return run._over ? null : run;
  }

  async seekKey(storyKey, ms) {
    if (this._destroyed) return null;
    const slot = this.slotsByKey.get(storyKey);
    if (!slot) return null;
    this._clearSlotTimers(slot);
    if (ms === null || ms === "rest") {
      this.stopSlot(slot);
      return null;
    }
    return this.playSlot(slot, { restart: false, seekMs: ms, intent: "seek" });
  }

  stopSlot(slot) {
    if (!slot) return;
    this._clearSlotTimers(slot);
    this._visibilityPausedSlots.delete(slot);
    this._deletePendingBuild(slot);
    const existing = this.activeRuns.get(slot);
    if (existing) existing.cancel();
    this._activeSlotSet.delete(slot);
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this.enabled = false;

    for (const binding of [...this._bindings]) {
      binding.unbind();
    }

    this.stopAll();

    if (this._io) {
      for (const slot of [...this._observedSlots]) {
        this._io.unobserve(slot);
      }
      this._io.disconnect();
      this._io = null;
    }
    this._observedSlots.clear();
    this._offscreenSlots.clear();

    if (this._rmQuery && this._onRmChange) {
      if (this._rmQuery.removeEventListener) {
        this._rmQuery.removeEventListener("change", this._onRmChange);
      } else if (this._rmQuery.removeListener) {
        this._rmQuery.removeListener(this._onRmChange);
      }
    }
    this._rmQuery = null;
    this._onRmChange = null;

    if (this._onVisibilityChange && typeof document !== "undefined") {
      document.removeEventListener?.("visibilitychange", this._onVisibilityChange);
    }
    this._onVisibilityChange = null;

    this.slotsByKey.clear();
    this._keySlots.clear();
    this._boundSlots.clear();
    this._slotBindings.clear();
    this._bindings.clear();
    this._activeSlotSet.clear();
    this._pendingBuildSlots.clear();
    this._visibilityPausedSlots.clear();
  }

  dispose() {
    this.destroy();
  }
}
