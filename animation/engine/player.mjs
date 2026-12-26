/** Single-clock illustration player (`renderAt(ms)`). Contract: docs/MOTION.md */

import { sampleKeyframes, EASES, clamp01 } from "./timeline.mjs";

export const INTENT_MS = 50;
export const LEAVE_RATE = 1.4;
const CLICK_HOLD_AFTER_MS = 700;

/** The way out of a loop, see "Click and loop" in the contract. */
const EXIT_BACK_MS = 750;
const EXIT_NEAR_MS = 900;
const EXIT_RATE = 2.2;
const EXIT_MAX_MS = 1200;

/** A click on one of these inside a host is not for the scene. */
const CONTROLS = "a,button,input,select,textarea,label,summary,[role=button],[contenteditable]";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function isDocumentHidden() {
  return typeof document !== "undefined" && Boolean(document.hidden);
}

/** Timers and frames come from `window` where it has them, so a test page can replace them. */
const clockOf = (name) => (typeof window !== "undefined" && typeof window[name] === "function" ? window : globalThis);
const scheduleTimeout = (fn, ms) => clockOf("setTimeout").setTimeout(fn, ms);
const cancelTimeout = (id) => clockOf("clearTimeout").clearTimeout(id);
const scheduleRaf = (fn) => clockOf("requestAnimationFrame").requestAnimationFrame(fn);
const cancelRaf = (id) => clockOf("cancelAnimationFrame").cancelAnimationFrame(id);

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

/** A stage without `layOver` was built by the caller and has its own size: it takes the picture's place in the layout. */
function layInstead(svg, slot, node, onReplaced) {
  const { style } = node;
  const old = [style.getPropertyValue("display"), style.getPropertyPriority("display")];
  slot.insertBefore(svg, slot.firstChild);
  style.setProperty("display", "none", "important");
  const changes = typeof MutationObserver === "function" && new MutationObserver(() => node.parentNode === slot || onReplaced());
  if (changes) changes.observe(slot, { childList: true });
  return {
    remove() {
      if (changes) changes.disconnect();
      svg.remove();
      style.setProperty("display", ...old);
      if (!node.getAttribute("style")) node.removeAttribute("style");
    },
  };
}

/** The `ctx` of a story's `animate(stage, ctx)`. One clock, `currentTime`, drives everything, so nothing drifts apart. */
export class IllustrationRun {
  constructor(slot, staticNode, stage, story, playbackRate = 1) {
    this.slot = slot;
    this.staticNode = staticNode;
    this.stage = stage;
    this.story = story;
    this.duration = Math.max(1, story.duration || 1000);
    this.baseRate = Math.max(0.05, playbackRate) || 1;
    this.loop = Boolean(story.loop);
    this.holds = Boolean(story.holds) && !this.loop;
    /** Asked at the end of each turn of a loop. */
    this.keepsLooping = null;
    this._exiting = false;
    this._exitRate = 1;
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

    // The callbacks of the run before can take the picture away or start another run. Then this one never shows.
    runOnSlot.get(slot)?.cancel();
    if (runOnSlot.has(slot) || staticNode.parentNode !== slot) {
      this._over = true;
      this.state = "cancelled";
      return;
    }
    stage.svg.dataset.fxActive = "true";
    const place = [slot, staticNode, () => this.cancel()];
    this._overlay = stage.layOver ? stage.layOver(...place) : layInstead(stage.svg, ...place);
    runOnSlot.set(slot, this);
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
    const keyframes = sampleKeyframes(tracks, duration, { holds, loop: this.loop });
    return this.waapi(el, keyframes, {
      duration,
      delay: opts.delay ?? 0,
      easing: "linear",
      fill: "both",
    });
  }

  /** Add a paused WAAPI effect that the clock of the run moves. */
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

  /** Uncover a stroke with a clip, so that its line keeps its weight in every frame. */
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

  /** Draw an extra stroke with a dash. */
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

  /** Call `onUpdate` with the progress at each clock step, for attributes, masks and clips. */
  tween({ duration = this.story.duration, delay = 0, onUpdate }) {
    const dur = Math.max(1, duration || 1);
    if (delay + dur > this.duration) this.duration = delay + dur;
    const entry = { duration: dur, delay, onUpdate };
    this.tweens.push(entry);
    return entry;
  }

  /** Run code of a story or of the host. When it throws, the run ends: no frozen stage may stay over the picture. */
  _guard(fn) {
    try {
      fn();
    } catch (err) {
      console.error(`[open-illustration] Playback of "${this.story.key}" failed:`, err);
      this.cancel();
    }
  }

  _tellTime() {
    for (const cb of this.timeListeners) cb(this.currentTime, this.duration, this.state);
  }

  /** Show the scene at story time `ms`. */
  renderAt(ms) {
    // After the end, a time would wake the cancelled effects, and the page would keep the stage.
    if (!this._over) this._guard(() => this._render(ms));
  }

  _render(ms) {
    const t = Math.max(0, Math.min(this.duration, ms)) || 0; // NaN is the start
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
    this._tellTime();
  }

  onTime(cb) {
    this.timeListeners.push(cb);
  }

  onHeld(cb) {
    this.heldCallbacks.push(cb);
  }

  _effectiveRate() {
    return this.baseRate * (this.direction < 0 ? -LEAVE_RATE : this._exiting ? this._exitRate : 1);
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
    if (this.state === "running" || this.state === "reversing") this._guard(() => this._advance(ts));
  }

  _advance(ts) {
    if (this._anchorTs === null) {
      this._anchorTs = ts;
      this._anchorTime = this.currentTime;
    }
    const nextT = this._anchorTime + (ts - this._anchorTs) * this._effectiveRate();

    if (this.direction === 1) {
      if (nextT >= this.duration && this.loop && !this._exiting && (this.keepsLooping?.() ?? true)) {
        // The last frame of a loop is its first one, so the clock goes on and the stage stays.
        this._anchorTime = nextT % this.duration;
        this._anchorTs = ts;
        this.renderAt(this._anchorTime);
      } else if (nextT >= this.duration) {
        this.renderAt(this.duration);
        if (this._over) return;
        if (this.holds) {
          this.state = "held";
          this._tellTime();
          if (!this._over) for (const cb of this.heldCallbacks) cb();
          return;
        }
        this._restoreRest("finished");
        return;
      } else {
        this.renderAt(nextT);
      }
    } else {
      if (nextT <= 0) {
        this.renderAt(0);
        this._restoreRest("finished");
        return;
      }
      this.renderAt(nextT);
    }

    // A time listener can pause or end the run, or ask for the next frame itself.
    if (this._rafId === null && (this.state === "running" || this.state === "reversing")) this._rafId = scheduleRaf(this._tick);
  }

  start() {
    if (this._over) return;
    this.direction = 1;
    this.state = "running";
    this.renderAt(0);
    if (this.state === "running") this._schedule(); // a listener can pause or end the run
  }

  pause() {
    if (this.state === "running" || this.state === "reversing") {
      this._stopLoop();
      this.state = "paused";
      this._guard(() => this._tellTime());
    }
  }

  resume() {
    if (this.state === "paused" || this.state === "seeking") {
      this.state = this.direction < 0 ? "reversing" : "running";
      this._schedule();
    }
  }

  /** Pause, and show the scene at `ms`. */
  seek(ms) {
    if (this._over) return;
    this._stopLoop();
    this.state = "seeking";
    this.renderAt(ms);
  }

  /** Play forward again from where the way to rest is. */
  resumeForward() {
    if (this._over || !(this.holds || this.loop || this._exiting)) return;
    if (this._exiting || this.state === "reversing" || this.state === "paused" || this.state === "seeking") {
      this._stopLoop();
      this._exiting = false;
      this.direction = 1;
      this.state = "running";
      this._schedule();
    }
  }

  /** Go to rest without a cut: back from a held pose, or to an end of a loop. A one-shot does so only with `force`. */
  release({ force = false } = {}) {
    if (this._over || this._exiting || this.state === "reversing") return;
    if (!force && (!(this.holds || this.loop) || this.state === "seeking" || this.state === "paused")) {
      return;
    }
    if (prefersReducedMotion()) {
      this._restoreRest("finished");
      return;
    }
    this._stopLoop();
    if (this.currentTime <= 0) {
      this._restoreRest("finished");
      return;
    }
    const left = this.duration - this.currentTime;
    const back = this.holds || this.currentTime <= EXIT_BACK_MS;
    this._exiting = !this.holds;
    this._exitRate = left > EXIT_NEAR_MS ? Math.max(EXIT_RATE, left / EXIT_MAX_MS) : 1;
    this.direction = back ? -1 : 1;
    this.state = back ? "reversing" : "running";
    this._schedule();
  }

  setRate(rate) {
    this.baseRate = Math.max(0.05, rate) || this.baseRate;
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

/** Plays the scenes of a page: which slot may play, when, and what ends it. */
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
    this._pins = new Map(); // slot -> the click that keeps its scene playing
    this._offscreenSlots = new Set();
    this._observedSlots = new Set();

    // Runs end when the reader asks for reduced motion.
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

    // A hidden tab runs no frames, and the clock does not jump when it comes back.
    this._onVisibilityChange = null;
    if (this.respectVisibility && typeof document !== "undefined" && typeof document.addEventListener === "function") {
      this._onVisibilityChange = () => {
        this._handleVisibilityChange();
      };
      document.addEventListener("visibilitychange", this._onVisibilityChange);
    }

    // A slot that leaves the screen stops.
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
  _mayPlay(slot, seeking = false, intent) {
    if (this._destroyed || !this.enabled || !slot?.isConnected) return false;
    if (seeking) return true;
    // A hover does not replace a build.
    if (intent === "hover" && this.pendingBuilds.has(slot)) return false;
    // A second click took the first one back.
    if (intent === "click" && !this._pins.has(slot)) return false;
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

  /** The host's current picture. A framework can replace the node without a new call to `bindHost`. An error is no picture. */
  _pictureOf(slot) {
    if (slot._oiStaticNode?.parentNode !== slot) slot._oiStaticNode = restNode(slot);
    const node = slot._oiStaticNode;
    return !node || node.dataset?.illustrationState === "error" || node.querySelector?.('[data-illustration-state="error"]') ? null : node;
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
    for (const { map, host } of [...this._activeTimers.values()]) this._clearHostTimer(map, host);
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

  /** The pointer left the last host of this slot: drop a build that only the hover asked for, and end a scene that no click keeps. */
  _endHover(slot, keepRun = false) {
    if (this.pendingBuilds.get(slot)?.intent === "hover") this._deletePendingBuild(slot);
    const run = this.activeRuns.get(slot);
    // A click keeps a loop, and lets a scene that holds get to its pose, where the countdown of the click ends it.
    const kept = keepRun || (this._pins.has(slot) && (run?.loop || run?.state === "running"));
    if (!kept) run?.release();
  }

  _pin(slot, click) {
    if (click) {
      this._pins.set(slot, click);
      slot.dataset.fxClickPinned = "true";
    } else if (this._pins.delete(slot)) {
      delete slot.dataset.fxClickPinned;
    }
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
      // Nothing new starts in a hidden tab: not from a timer, not from a build.
      for (const { map, host } of [...this._activeTimers.values()]) {
        if (map === this.intentTimers) this._clearHostTimer(map, host);
      }
      for (const slot of [...this._pendingBuildSlots]) {
        if (this.pendingBuilds.get(slot)?.intent !== "seek") this._deletePendingBuild(slot);
      }
      for (const slot of [...this._activeSlotSet]) {
        const run = this.activeRuns.get(slot);
        if (!run) continue;
        if (run.state === "running" || run.state === "reversing") {
          run.pause();
          if (run.state === "paused") this._visibilityPausedSlots.add(slot);
        } else if (run.state === "held") {
          // The countdown of a click must not run on.
          if (this.clickHoldTimers.has(slot)) {
            this._clearHostTimer(this.clickHoldTimers, slot);
            this.stopSlot(slot);
          }
        }
      }
    } else {
      for (const slot of [...this._visibilityPausedSlots]) {
        this._visibilityPausedSlots.delete(slot);
        const run = this.activeRuns.get(slot);
        if (run?.state !== "paused") continue;
        // The rules can change while the tab is hidden. A run that may not go on ends: it must not stay frozen.
        if (this._mayPlay(slot)) run.resume();
        else run.cancel();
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
        if (this.pendingBuilds.get(slot)?.intent !== "seek") this._deletePendingBuild(slot);
        const run = this.activeRuns.get(slot);
        if (run && run.state !== "seeking") {
          this.stopSlot(slot);
        }
      }
    }
  }

  setPlaybackRate(rate) {
    this.playbackRate = Math.max(0.05, rate) || this.playbackRate;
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

  /** What a click does: start the scene, or keep the loop that the pointer started. The next one brings it to rest. */
  async toggleClickPlay(slot) {
    const run = this.activeRuns.get(slot);
    if (this._pins.has(slot)) {
      this._pin(slot, null);
      this._clearSlotTimers(slot);
      if (this.pendingBuilds.get(slot)?.intent === "click") this._deletePendingBuild(slot);
      run?.release({ force: true });
      return null;
    }
    if (!this._mayPlay(slot)) return null;
    this._clearSlotTimers(slot);
    const click = {};
    if (run?.loop) {
      this._pin(slot, click);
      run.resumeForward();
      return run;
    }
    run?.cancel();
    this._pin(slot, click);
    const started = await this.playSlot(slot, { restart: true, releaseAfterHold: true, intent: "click" });
    if (!started && this._pins.get(slot) === click) this._pin(slot, null);
    return started;
  }

  bindHost(host, slot, storyKey, { playOnClick = true } = {}) {
    if (this._destroyed || !host || !slot || !this._canBindStory(storyKey)) return () => {};

    // The same pair again replaces its old binding, and ends its run.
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

    const onEnter = (e) => {
      if (this._destroyed) return;
      if (e?.pointerType === "touch") return;
      this._hoveredHosts.add(host);
      if (!this._mayPlay(slot)) return;
      this._warm();
      this._clearHostTimer(this.intentTimers, host);
      this._clearSlotClickHoldTimers(slot);
      const existing = this.activeRuns.get(slot);
      if (existing && (existing._exiting || (existing.holds && existing.state === "reversing"))) {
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
      if (!this._isSlotHovered(slot)) this._endHover(slot);
    };

    const onClick = (e) => {
      // A Retry button can be gone from the host by now. A control around the host is fine.
      const control = e?.target?.closest?.(CONTROLS);
      if (e?.defaultPrevented || (control && !control.contains(host))) return;
      void this.toggleClickPlay(slot);
    };

    host.addEventListener("pointerenter", onEnter);
    host.addEventListener("pointerleave", onLeave);
    if (playOnClick) host.addEventListener("click", onClick);

    let unbound = false;
    const unbind = () => {
      if (unbound) return;
      unbound = true;

      host.removeEventListener?.("pointerenter", onEnter);
      host.removeEventListener?.("pointerleave", onLeave);
      host.removeEventListener?.("click", onClick);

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
        keySet?.delete(slot);
        if (!keySet?.size) this._keySlots.delete(storyKey);
        if (this.slotsByKey.get(storyKey) === slot) {
          const last = [...(keySet ?? [])].at(-1);
          if (last) this.slotsByKey.set(storyKey, last);
          else this.slotsByKey.delete(storyKey);
        }

        delete slot._oiStaticNode;
        delete slot._oiStoryKey;
      } else if (wasHovered && !this._isSlotHovered(slot)) {
        this._endHover(slot, this.clickHoldTimers.has(slot));
      }
    };

    const binding = { host, slot, storyKey, unbind };
    this._bindings.add(binding);
    if (!this._slotBindings.has(slot)) this._slotBindings.set(slot, new Set());
    this._slotBindings.get(slot).add(binding);

    return unbind;
  }

  async playSlot(slot, { restart = true, releaseAfterHold = false, seekMs = null, intent = "programmatic" } = {}) {
    if (!this._mayPlay(slot, seekMs !== null, intent)) return null;

    const storyKey = this._storyKeyOf(slot);
    const story = this.stories[storyKey];
    const picture = this._pictureOf(slot);
    if (!story || !picture) return null;

    this._clearSlotClickHoldTimers(slot);

    const existing = this.activeRuns.get(slot);
    if (existing) {
      if (seekMs !== null) {
        existing.seek(seekMs);
        return existing;
      }
      if (!restart) {
        if (existing._exiting || (existing.holds && existing.state === "reversing")) {
          existing.resumeForward();
          return existing;
        }
        if (existing.state === "running" || existing.state === "held") {
          return existing;
        }
      }
      // The end of a run ends its click, but the new run is what this click asked for.
      const click = intent === "click" && this._pins.get(slot);
      existing.cancel();
      if (click) this._pin(slot, click);
    }

    const token = Symbol("build");
    this._setPendingBuild(slot, { token, intent: seekMs !== null ? "seek" : intent });
    const isCurrent = () => this.pendingBuilds.get(slot)?.token === token;
    let stage;
    try {
      const { buildStage } = await loadRig();
      stage = await buildStage(story, { baseUrl: this.baseUrl, picture });
    } catch (err) {
      if (!isCurrent()) return null;
      this._deletePendingBuild(slot);
      console.error(`[open-illustration] Failed to build stage for "${storyKey}":`, err);
      return null;
    }

    // Everything can change during the build.
    const isAllowed = () =>
      isCurrent() && this._storyKeyOf(slot) === storyKey && this._mayPlay(slot, seekMs !== null) && (seekMs !== null || intent !== "hover" || this._isSlotHovered(slot)) && (intent !== "click" || this._pins.has(slot));
    // End the run of another player first: its callbacks can change the picture, the slot and this player.
    if (isAllowed()) runOnSlot.get(slot)?.cancel();
    const staticNode = isAllowed() ? this._pictureOf(slot) : null;
    if (isCurrent()) this._deletePendingBuild(slot);
    if (!staticNode) return null;

    let run;
    try {
      run = new IllustrationRun(slot, staticNode, stage, story, this.playbackRate);
      if (run._over) return null;
      this.activeRuns.set(slot, run);
      this._activeSlotSet.add(slot);
      // Before `animate`, which can throw.
      run.onDone(() => {
        this._clearSlotClickHoldTimers(slot);
        this._visibilityPausedSlots.delete(slot);
        if (this.activeRuns.get(slot) === run) {
          this._pin(slot, null);
          this.activeRuns.delete(slot);
          this._activeSlotSet.delete(slot);
        }
      });

      // A pointer can leave without an event, for example while the tab is hidden. Then the loop ends with its turn.
      const endless = intent === "programmatic" && !releaseAfterHold;
      run.keepsLooping = () => endless || this._pins.has(slot) || this._isSlotHovered(slot);

      if (seekMs === null && releaseAfterHold && run.holds) {
        // The countdown starts at the held pose, at any playback rate.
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

      story.animate(stage, run);
      if (seekMs !== null) {
        run.seek(seekMs);
      } else {
        run.start();
      }
    } catch (err) {
      console.error(`[open-illustration] Failed to animate "${storyKey}":`, err);
      run?.cancel();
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
    this._pin(slot, null);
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
