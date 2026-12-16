/**
 * Illustration playback engine for Open Illustration.
 *
 * Honors icon-animation-skill & portable-motion-design contracts:
 * - 50 ms hover intent on pointer devices; never hover-triggered on touch
 * - One-shot stories finish smoothly to exact rest even on early pointer leave
 * - Held stories (`holds: true`) stay at climax while hovered and reverse 1.4x faster on leave
 * - Smooth mid-flight interruption: re-hovering during reverse resumes forward cleanly
 * - Exact rest restoration: pristine static artwork sits at rest with zero extra DOM or transforms
 * - Reduced motion (`prefers-reduced-motion: reduce`): zero motion plays; static fallback stays clear
 * - Deterministic `seek(ms)` API for frame-strip verification and craft review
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

/** Reversible rAF tween for clip-rect drawing reveals or attribute morphs. */
export class ReversibleTween {
  constructor({ duration, delay = 0, holds = false, onUpdate, onFinish }) {
    this.duration = duration;
    this.delay = delay;
    this.holds = holds;
    this.onUpdate = onUpdate;
    this.onFinish = onFinish;
    this.rate = 1;
    this.direction = 1;
    this.elapsed = -delay;
    this.lastTs = null;
    this.rafId = null;
    this.stopped = false;
    this.paused = false;
    this.state = "running"; // running | held | finished | cancelled
    this._resolve = null;
    this.finished = new Promise((r) => {
      this._resolve = r;
    });
    this._tick = this._tick.bind(this);
    this.rafId = requestAnimationFrame(this._tick);
  }

  setRate(rate) {
    this.rate = Math.max(0.05, rate);
  }

  seek(ms) {
    this.paused = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    const local = ms - this.delay;
    const u = clamp01(local / (this.duration || 1));
    this.elapsed = local;
    this.onUpdate(u, Math.max(0, local));
  }

  resumeForward(rate) {
    if (this.stopped || this.state === "cancelled") return;
    this.paused = false;
    this.direction = 1;
    this.rate = Math.max(0.05, rate);
    if (this.state !== "running") {
      this.state = "running";
      this.lastTs = null;
      this.rafId = requestAnimationFrame(this._tick);
    }
  }

  reverse(leaveRate = LEAVE_RATE) {
    if (this.stopped || this.state === "cancelled") return;
    this.paused = false;
    this.direction = -1;
    this.rate = Math.abs(this.rate) * leaveRate;
    if (this.elapsed > this.duration) this.elapsed = this.duration;
    if (this.state === "held" || this.state === "finished") {
      this.state = "running";
      this.lastTs = null;
      this.rafId = requestAnimationFrame(this._tick);
    }
  }

  cancel() {
    this.stopped = true;
    this.state = "cancelled";
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this._resolve?.();
  }

  _tick(ts) {
    if (this.stopped || this.paused) return;
    if (this.lastTs === null) this.lastTs = ts;
    const dt = Math.min(50, ts - this.lastTs) * this.rate;
    this.lastTs = ts;
    this.elapsed += dt * this.direction;

    if (this.direction === 1) {
      if (this.elapsed >= this.duration) {
        this.onUpdate(1, this.duration);
        if (this.holds) {
          this.state = "held";
          this.rafId = null;
          return;
        }
        this.state = "finished";
        this.rafId = null;
        this.onFinish?.();
        this._resolve?.();
        return;
      }
      const u = this.elapsed <= 0 ? 0 : this.elapsed / this.duration;
      this.onUpdate(u, Math.max(0, this.elapsed));
    } else {
      if (this.elapsed <= 0) {
        this.onUpdate(0, 0);
        this.state = "finished";
        this.rafId = null;
        this.onFinish?.();
        this._resolve?.();
        return;
      }
      const u = Math.min(1, this.elapsed / this.duration);
      this.onUpdate(u, this.elapsed);
    }
    this.rafId = requestAnimationFrame(this._tick);
  }
}

/**
 * Execution context passed to each story's `animate(stage, ctx)`.
 */
export class IllustrationRun {
  constructor(slot, staticNode, stage, story, playbackRate = 1) {
    this.slot = slot;
    this.staticNode = staticNode;
    this.stage = stage;
    this.story = story;
    this.baseRate = playbackRate;
    this.holds = Boolean(story.holds);
    this.waapis = [];
    this.tweens = [];
    this.cleanups = [];
    this.state = "running"; // running | held | reversing | finished | cancelled
    this.doneCallbacks = [];

    this.stage.svg.dataset.fxActive = "true";
    this.slot.replaceChildren(this.stage.svg);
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
      fill: holds ? "forwards" : "none",
    });
  }

  /** Animate any SVG element with explicit WAAPI keyframes. */
  waapi(target, keyframes, opts = {}) {
    const el = typeof target === "string" ? this.actor(target) : target;
    if (!el) return null;
    const anim = el.animate(keyframes, {
      duration: opts.duration ?? this.story.duration,
      delay: opts.delay ?? 0,
      easing: opts.easing ?? "linear",
      fill: opts.fill ?? (this.holds ? "forwards" : "none"),
    });
    anim.playbackRate = this.baseRate;
    this.waapis.push(anim);
    return anim;
  }

  /**
   * Progressive stroke-reveal clip sweep (keeps full brush-pen contour weight in every frame, L-33).
   * Sweeps a reveal `<rect>` width or height smoothly from `from` to `to` (in viewBox units).
   * If `retractFirst: true` (L-46), smoothly retracts over 75ms before drawing forward.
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

  /** Smooth stroke-dasharray draw for optional source-anchored added ink strokes (L-09). */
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
      fill: this.holds ? "forwards" : "both",
    });
  }

  /** Register a reversible rAF tween for custom SVG attribute choreography. */
  tween({ duration = this.story.duration, delay = 0, onUpdate }) {
    const t = new ReversibleTween({
      duration,
      delay,
      holds: this.holds,
      onUpdate,
    });
    t.setRate(this.baseRate);
    this.tweens.push(t);
    return t;
  }

  start() {
    if (this.holds) {
      Promise.all(this.waapis.map((a) => a.finished.catch(() => {}))).then(() => {
        if (this.state === "running") this.state = "held";
      });
      return;
    }
    const all = [
      ...this.waapis.map((a) => a.finished.catch(() => {})),
      ...this.tweens.map((t) => t.finished.catch(() => {})),
    ];
    Promise.all(all).then(() => {
      if (this.state === "running") this._restoreRest("finished");
    });
  }

  /** Pause and seek every animation & tween deterministically to `ms` (for filmstrip capture). */
  seek(ms) {
    this.state = "seeking";
    for (const anim of this.waapis) {
      try {
        anim.pause();
        anim.currentTime = ms;
      } catch {}
    }
    for (const tw of this.tweens) {
      tw.seek(ms);
    }
  }

  /** Re-enter forward smoothly if pointer returns mid-reverse (interruptibility). */
  resumeForward() {
    if (!this.holds || this.state !== "reversing") return;
    this.state = "running";
    for (const anim of this.waapis) {
      try {
        anim.playbackRate = this.baseRate;
        if (anim.playState !== "running") anim.play();
      } catch {}
    }
    for (const tw of this.tweens) tw.resumeForward(this.baseRate);
  }

  /** Reverse a held story at 1.4x speed back to exact rest. */
  release() {
    if (!this.holds || this.state === "reversing" || this.state === "finished" || this.state === "cancelled") {
      return;
    }
    this.state = "reversing";
    const reverseRate = this.baseRate * LEAVE_RATE;
    const promises = [];
    for (const anim of this.waapis) {
      try {
        anim.playbackRate = -reverseRate;
        if (anim.playState === "finished") anim.play();
        promises.push(anim.finished.catch(() => {}));
      } catch {}
    }
    for (const tw of this.tweens) {
      tw.reverse(LEAVE_RATE);
      promises.push(tw.finished.catch(() => {}));
    }
    Promise.all(promises).then(() => {
      if (this.state === "reversing") this._restoreRest("finished");
    });
  }

  setRate(rate) {
    this.baseRate = rate;
    for (const anim of this.waapis) {
      const sign = anim.playbackRate < 0 ? -1 : 1;
      anim.playbackRate = sign * rate * (sign < 0 ? LEAVE_RATE : 1);
    }
    for (const tw of this.tweens) tw.setRate(rate);
  }

  cancel() {
    if (this.state === "finished" || this.state === "cancelled") return;
    this._restoreRest("cancelled");
  }

  onDone(cb) {
    this.doneCallbacks.push(cb);
  }

  _restoreRest(finalState) {
    this.state = finalState;
    for (const anim of this.waapis) {
      try {
        anim.cancel();
      } catch {}
    }
    for (const tw of this.tweens) tw.cancel();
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
    this.pendingBuilds = new WeakMap();
    this.intentTimers = new WeakMap();
    this.clickHoldTimers = new WeakMap();
    this.slotsByKey = new Map();
  }

  setPlaybackRate(rate) {
    this.playbackRate = rate;
    for (const slot of this.slotsByKey.values()) {
      const run = this.activeRuns.get(slot);
      if (run) run.setRate(rate);
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      for (const slot of this.slotsByKey.values()) this.stopSlot(slot);
    }
  }

  bindHost(host, slot, storyKey) {
    const story = this.stories[storyKey];
    if (!story) return;
    const staticNode = slot.firstElementChild;
    if (!staticNode) return;
    slot._oiStaticNode = staticNode;
    slot._oiStoryKey = storyKey;
    this.slotsByKey.set(storyKey, slot);

    host.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      if (!this.enabled || prefersReducedMotion()) return;
      window.clearTimeout(this.intentTimers.get(host));
      window.clearTimeout(this.clickHoldTimers.get(host));
      const existing = this.activeRuns.get(slot);
      if (existing && existing.holds && existing.state === "reversing") {
        existing.resumeForward();
        return;
      }
      const tid = window.setTimeout(() => {
        this.playSlot(slot, { restart: false });
      }, INTENT_MS);
      this.intentTimers.set(host, tid);
    });

    host.addEventListener("pointerleave", () => {
      window.clearTimeout(this.intentTimers.get(host));
      const run = this.activeRuns.get(slot);
      if (run && run.holds) run.release();
    });
  }

  async playSlot(slot, { restart = true, releaseAfterHold = false, seekMs = null } = {}) {
    if (!this.enabled || (seekMs === null && prefersReducedMotion())) return null;
    const storyKey = slot._oiStoryKey;
    const staticNode = slot._oiStaticNode;
    const story = this.stories[storyKey];
    if (!story || !staticNode) return null;

    const existing = this.activeRuns.get(slot);
    if (existing) {
      if (seekMs !== null) {
        existing.seek(seekMs);
        return existing;
      }
      if (!restart && (existing.state === "running" || existing.state === "held")) {
        return existing;
      }
      existing.cancel();
    }

    const token = Symbol("build");
    this.pendingBuilds.set(slot, token);
    let stage;
    try {
      stage = await buildStage(story, { baseUrl: this.baseUrl });
    } catch (err) {
      console.error(`[open-illustration] Failed to build stage for "${storyKey}":`, err);
      return null;
    }
    if (this.pendingBuilds.get(slot) !== token) return null;

    const run = new IllustrationRun(slot, staticNode, stage, story, this.playbackRate);
    this.activeRuns.set(slot, run);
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

    run.onDone(() => {
      if (this.activeRuns.get(slot) === run) this.activeRuns.delete(slot);
    });

    if (seekMs === null && releaseAfterHold && run.holds) {
      const host = slot.closest("[data-fx-host]") || slot;
      window.clearTimeout(this.clickHoldTimers.get(host));
      const holdMs = Math.round(story.duration / this.playbackRate) + CLICK_HOLD_AFTER_MS;
      const tid = window.setTimeout(() => {
        if (!host.matches(":hover") && this.activeRuns.get(slot) === run) {
          run.release();
        }
      }, holdMs);
      this.clickHoldTimers.set(host, tid);
    }

    return run;
  }

  async seekKey(storyKey, ms) {
    const slot = this.slotsByKey.get(storyKey);
    if (!slot) return null;
    if (ms === null || ms === "rest") {
      this.stopSlot(slot);
      return null;
    }
    return this.playSlot(slot, { restart: false, seekMs: ms });
  }

  stopSlot(slot) {
    this.pendingBuilds.delete(slot);
    const existing = this.activeRuns.get(slot);
    if (existing) existing.cancel();
  }
}
