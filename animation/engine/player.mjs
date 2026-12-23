/**
 * Authoritative single-clock illustration playback engine for Open Illustration.
 *
 * Guarantees:
 * - One authoritative story clock (`renderAt(ms)`) driving WAAPI transforms AND SVG
 *   reveals/masks/attribute tweens in exact lockstep — zero desync after frame stalls,
 *   rate changes, reversals, or deterministic seeks
 * - 50 ms hover intent on pointer devices; never hover-triggered on touch
 * - Pending async hover builds cancel cleanly on early pointer leave (no orphaned held states)
 * - Smooth mid-flight interruption: re-hovering during 1.4x reverse resumes forward cleanly
 * - Exact rest restoration: pristine static artwork sits at rest with zero extra DOM
 * - Live reduced-motion subscription (`prefers-reduced-motion: reduce`): immediately stops
 *   active playback and restores static artwork when enabled
 * - Page visibility awareness (`document.visibilitychange`): pauses active rAF loops when hidden
 *   and resumes without time-jumping when visible again
 * - Offscreen awareness (`IntersectionObserver`): cancels pending hover intent timers and
 *   restores active or held runs when slots scroll offscreen
 * - Deterministic `seek(ms)`, `pause()`, `resume()`, `destroy()` / `dispose()`, and `getStats()`
 */

import { sampleKeyframes, EASES, clamp01 } from "./physics.mjs";
import { buildStage } from "./svg-rig.mjs";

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

    this.stage.svg.dataset.fxActive = "true";
    this.slot.replaceChildren(this.stage.svg);
    this._tick = this._tick.bind(this);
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
    if (this._anchorTs === null) {
      this._anchorTs = ts;
      this._anchorTime = this.currentTime;
    }
    const nextT = this._anchorTime + (ts - this._anchorTs) * this._effectiveRate();

    if (this.direction === 1) {
      if (nextT >= this.duration) {
        this.renderAt(this.duration);
        if (this.holds) {
          this.state = "held";
          for (const cb of this.timeListeners) cb(this.currentTime, this.duration, this.state);
          for (const cb of this.heldCallbacks) cb();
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

    this._rafId = scheduleRaf(this._tick);
  }

  start() {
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
    if (this.state === "finished" || this.state === "cancelled") return;
    this._restoreRest("cancelled");
  }

  onDone(cb) {
    this.doneCallbacks.push(cb);
  }

  _restoreRest(finalState) {
    this._stopLoop();
    this.state = finalState;
    for (const anim of this.waapis) {
      try {
        anim.cancel();
      } catch {}
    }
    for (const fn of this.cleanups) fn();
    if (this.slot.contains(this.stage.svg)) {
      this.slot.replaceChildren(this.staticNode);
    }
    for (const cb of this.doneCallbacks) cb(finalState);
  }
}

/**
 * Manages interactive playback across a gallery of illustration tiles.
 */
export class IllustrationMotionPlayer {
  constructor(storiesByKey = {}, { baseUrl = ".", pauseOffscreen = true, respectVisibility = true } = {}) {
    this.stories = storiesByKey;
    this.baseUrl = baseUrl;
    this.pauseOffscreen = Boolean(pauseOffscreen);
    this.respectVisibility = Boolean(respectVisibility);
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

  _getHostForSlot(slot) {
    const bindings = this._slotBindings.get(slot);
    if (bindings && bindings.size > 0) {
      let last = null;
      for (const b of bindings) last = b.host;
      if (last) return last;
    }
    return slot?.closest?.("[data-fx-host]") || slot;
  }

  _isSlotHovered(slot) {
    for (const host of this._getHostsForSlot(slot)) {
      if (this._hoveredHosts.has(host)) return true;
    }
    return false;
  }

  _clearSlotClickHoldTimers(slot) {
    for (const host of this._getHostsForSlot(slot)) {
      this._clearHostTimer(this.clickHoldTimers, host);
    }
  }

  _clearSlotTimers(slot) {
    for (const host of this._getHostsForSlot(slot)) {
      this._clearHostTimer(this.intentTimers, host);
      this._clearHostTimer(this.clickHoldTimers, host);
    }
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
          let hadHoldTimer = false;
          for (const host of this._getHostsForSlot(slot)) {
            if (this.clickHoldTimers.has(host)) {
              this._clearHostTimer(this.clickHoldTimers, host);
              hadHoldTimer = true;
            }
          }
          if (hadHoldTimer) this.stopSlot(slot);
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

    const staticNode = slot.firstElementChild;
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
      if (!this.enabled || prefersReducedMotion()) return;
      if (this.respectVisibility && isDocumentHidden()) return;
      if (this.pauseOffscreen && this._offscreenSlots.has(slot)) return;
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
      this._clearHostTimer(this.clickHoldTimers, host);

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
    if (this._destroyed || !this.enabled || (seekMs === null && prefersReducedMotion())) return null;
    if (seekMs === null && this.respectVisibility && isDocumentHidden()) return null;
    if (seekMs === null && this.pauseOffscreen && this._offscreenSlots.has(slot)) return null;

    const storyKey = slot?._oiStoryKey;
    const staticNode = slot?._oiStaticNode;
    const story = this.stories[storyKey];
    if (!story || !staticNode || !slot.isConnected) return null;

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
    if (this._destroyed || !slot.isConnected) return null;
    if (!this.enabled || (seekMs === null && prefersReducedMotion())) return null;
    if (seekMs === null && this.respectVisibility && isDocumentHidden()) return null;
    if (seekMs === null && this.pauseOffscreen && this._offscreenSlots.has(slot)) return null;
    if (effectiveIntent === "hover" && !this._isSlotHovered(slot)) return null;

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

    return run;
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
