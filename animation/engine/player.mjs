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
 * - Deterministic `seek(ms)`, `pause()`, and `resume()` API for inspector scrubbing & filmstrips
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
    this._rafId = requestAnimationFrame(this._tick);
  }

  _stopLoop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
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

    this._rafId = requestAnimationFrame(this._tick);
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
  constructor(storiesByKey, { baseUrl = "." } = {}) {
    this.stories = storiesByKey;
    this.baseUrl = baseUrl;
    this.playbackRate = 1;
    this.enabled = true;
    this.activeRuns = new WeakMap();
    this.pendingBuilds = new WeakMap(); // slot -> { token, intent }
    this.intentTimers = new WeakMap();
    this.clickHoldTimers = new WeakMap();
    this._hoveredHosts = new WeakSet();
    this.slotsByKey = new Map();
    this._activeSlotSet = new Set();

    // Subscribe to live prefers-reduced-motion changes so active runs stop immediately.
    if (typeof window !== "undefined" && window.matchMedia) {
      this._rmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this._onRmChange = (e) => {
        if (e.matches) this.stopAll();
      };
      this._rmQuery.addEventListener?.("change", this._onRmChange);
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
    this.enabled = Boolean(enabled);
    if (!this.enabled) this.stopAll();
  }

  stopAll() {
    for (const slot of [...this._activeSlotSet]) this.stopSlot(slot);
    for (const slot of this.slotsByKey.values()) this.pendingBuilds.delete(slot);
  }

  bindHost(host, slot, storyKey) {
    const story = this.stories[storyKey];
    if (!story) return () => {};
    const staticNode = slot.firstElementChild;
    if (!staticNode) return () => {};
    slot._oiStaticNode = staticNode;
    slot._oiStoryKey = storyKey;
    this.slotsByKey.set(storyKey, slot);

    const ac = new AbortController();
    const { signal } = ac;

    host.addEventListener(
      "pointerenter",
      (e) => {
        if (e.pointerType === "touch") return;
        this._hoveredHosts.add(host);
        if (!this.enabled || prefersReducedMotion()) return;
        window.clearTimeout(this.intentTimers.get(host));
        window.clearTimeout(this.clickHoldTimers.get(host));
        const existing = this.activeRuns.get(slot);
        if (existing && existing.holds && existing.state === "reversing") {
          existing.resumeForward();
          return;
        }
        const tid = window.setTimeout(() => {
          this.playSlot(slot, { restart: false, intent: "hover" });
        }, INTENT_MS);
        this.intentTimers.set(host, tid);
      },
      { signal }
    );

    host.addEventListener(
      "pointerleave",
      () => {
        this._hoveredHosts.delete(host);
        window.clearTimeout(this.intentTimers.get(host));
        // Invalidate any in-flight async hover stage build so it never strands a held pose (P1.3).
        const pending = this.pendingBuilds.get(slot);
        if (pending && pending.intent === "hover") {
          this.pendingBuilds.delete(slot);
        }
        const run = this.activeRuns.get(slot);
        if (run && run.holds) run.release();
      },
      { signal }
    );

    return () => {
      ac.abort();
      this._hoveredHosts.delete(host);
      window.clearTimeout(this.intentTimers.get(host));
      window.clearTimeout(this.clickHoldTimers.get(host));
      this.stopSlot(slot);
    };
  }

  async playSlot(slot, { restart = true, releaseAfterHold = false, seekMs = null, intent = "programmatic" } = {}) {
    if (!this.enabled || (seekMs === null && prefersReducedMotion())) return null;
    const storyKey = slot._oiStoryKey;
    const staticNode = slot._oiStaticNode;
    const story = this.stories[storyKey];
    if (!story || !staticNode) return null;

    const host = slot.closest?.("[data-fx-host]") || slot;
    window.clearTimeout(this.clickHoldTimers.get(host));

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
    this.pendingBuilds.set(slot, { token, intent: effectiveIntent });
    let stage;
    try {
      stage = await buildStage(story, { baseUrl: this.baseUrl });
    } catch (err) {
      console.error(`[open-illustration] Failed to build stage for "${storyKey}":`, err);
      return null;
    }

    // Recheck ownership, attachment, enabled state, and reduced-motion preference after async build
    const pending = this.pendingBuilds.get(slot);
    if (!pending || pending.token !== token) return null;
    this.pendingBuilds.delete(slot);
    if (!slot.isConnected) return null;
    if (!this.enabled || (seekMs === null && prefersReducedMotion())) return null;

    const run = new IllustrationRun(slot, staticNode, stage, story, this.playbackRate);
    this.activeRuns.set(slot, run);
    this._activeSlotSet.add(slot);
    // Register cleanup BEFORE story.animate() so failed init never leaks state
    run.onDone(() => {
      window.clearTimeout(this.clickHoldTimers.get(host));
      if (this.activeRuns.get(slot) === run) {
        this.activeRuns.delete(slot);
        this._activeSlotSet.delete(slot);
      }
    });

    if (seekMs === null && releaseAfterHold && run.holds) {
      // Schedule release countdown strictly upon actual arrival in `held` (fixes wall-clock timer drift at 0.25x!)
      run.onHeld(() => {
        window.clearTimeout(this.clickHoldTimers.get(host));
        const tid = window.setTimeout(() => {
          if (
            !this._hoveredHosts.has(host) &&
            this.activeRuns.get(slot) === run &&
            run.state === "held"
          ) {
            run.release();
          }
        }, CLICK_HOLD_AFTER_MS);
        this.clickHoldTimers.set(host, tid);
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
    const slot = this.slotsByKey.get(storyKey);
    if (!slot) return null;
    const host = slot.closest?.("[data-fx-host]") || slot;
    window.clearTimeout(this.clickHoldTimers.get(host));
    if (ms === null || ms === "rest") {
      this.stopSlot(slot);
      return null;
    }
    return this.playSlot(slot, { restart: false, seekMs: ms, intent: "seek" });
  }

  stopSlot(slot) {
    const host = slot.closest?.("[data-fx-host]") || slot;
    window.clearTimeout(this.clickHoldTimers.get(host));
    this.pendingBuilds.delete(slot);
    const existing = this.activeRuns.get(slot);
    if (existing) existing.cancel();
    this._activeSlotSet.delete(slot);
  }
}
