/** Optional one-shot host. No code in the lazy player imports this module. */
import { playMotion, poseAt } from './motion-player.mjs';

/** Scale relative to the starting size, with constant speed in log distance. */
export function approachScale(from, to, progress) {
  if (![from, to, progress].every(Number.isFinite) || from <= 0 || to <= 0) throw new RangeError('Expected finite progress and positive distances');
  return Math.exp((Math.log(from) - Math.log(to)) * Math.max(0, Math.min(1, progress)));
}

let nextStage = 0;
const groups = new Map();
export function createInterruptibleStory(motion, { reducedMotion = false, exitMs = 480, exclusiveGroup } = {}) {
  const { durationMs } = motion;
  if (!(exitMs > 0 && Number.isFinite(exitMs))) throw new RangeError('Expected positive exitMs');
  const pose = ms => poseAt(motion, reducedMotion ? 0 : ms);

  // Retime the *same* film rather than tweening individual matrices to identity:
  // contact locks, reveals and every bent outline remain on the authored path.
  // Cubic Hermite clock: t(0)=from, t'(0)=1, t(T)=rest, t'(T)=0.
  // On the return to zero, momentum carries the hand forward a little first.
  function beginExit(fromTime) {
    if (!Number.isFinite(fromTime)) throw new RangeError('Expected a finite exit time');
    const from = reducedMotion ? 0 : Math.max(0, Math.min(durationMs, fromTime));
    const rest = from < durationMs / 2 ? 0 : durationMs;
    const span = Math.min(exitMs, Math.abs(rest - from));
    function timeAt(elapsed) {
      if (elapsed <= 0) return from;
      if (elapsed >= span) return rest;
      const u = elapsed / span;
      return from + (rest - from) * u*u*(3 - 2*u) + elapsed*(1-u)*(1-u);
    }
    return { durationMs: span, timeAt, pose: elapsed => pose(timeAt(elapsed)) };
  }

  /** Call setCovered(true) when an overlay obscures the picture. Intersection
   * alone cannot detect that. Navigation never has to wait for exit(). */
  function mount(svg, base = svg.querySelector('[id="ink"]') ?? svg.firstElementChild) {
    if (!base || base.parentNode !== svg) throw new TypeError('Expected the inline still as a direct SVG child');
    const doc = svg.ownerDocument, view = doc.defaultView;
    const media = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    const previous = base.style.display;
    let frame, observer, changes, defs, layers, paint, start, returning;
    let covered = false, visible = false, done = false, ms = 0;
    function detach() {
      if (done) return;
      done = true;
      const queue = groups.get(exclusiveGroup);
      if (queue) {
        queue.delete(visibility);
        if (!queue.size) groups.delete(exclusiveGroup);
        else queueMicrotask(() => queue.values().next().value?.());
      }
      if (frame != null) view.cancelAnimationFrame(frame);
      observer?.disconnect();
      changes?.disconnect();
      media?.removeEventListener('change', preference);
      doc.removeEventListener('visibilitychange', visibility);
      defs?.remove(); layers?.remove();
      if (paint && (base.style.display === 'none' || base.style.display === '')) base.style.display = previous;
    }
    function tick(now) {
      if (done) return;
      if (base.parentNode !== svg || svg.isConnected === false) return detach();
      start ??= now;
      const elapsed = now - start;
      if (elapsed >= (returning?.durationMs ?? durationMs)) return detach();
      ms = returning ? returning.timeAt(elapsed) : elapsed;
      try {
        paint(ms / durationMs, ms);
        frame = view.requestAnimationFrame(tick);
      } catch (error) { detach(); throw error; }
    }
    function visibility() {
      if (done) return;
      if (covered || !visible || doc.hidden) {
        const queue = groups.get(exclusiveGroup);
        if (paint) detach();
        else if (queue?.delete(visibility) && !queue.size) groups.delete(exclusiveGroup);
        return;
      }
      if (paint) return;
      if (exclusiveGroup != null) {
        const queue = groups.get(exclusiveGroup) ?? new Set();
        groups.set(exclusiveGroup,queue.add(visibility));
        if (queue.values().next().value !== visibility) return;
      }
      try {
        defs = doc.createElementNS('http://www.w3.org/2000/svg', 'defs');
        svg.append(defs);
        const stage = { svg, defs, uid: `story-${++nextStage}`, layers: { base } };
        playMotion(stage, { tween({ onUpdate }) { paint = onUpdate; } }, motion);
        layers = svg.children[svg.children.length - 1];
        frame = view.requestAnimationFrame(tick);
      } catch (error) { detach(); throw error; }
    }
    function preference(event) { if (event.matches) detach(); }
    if (reducedMotion || media?.matches) detach();
    else {
      if (view.MutationObserver) {
        // Watch just the source geometry and each ancestor's immediate children,
        // not the animated subtree. A replacement wins before the next paint.
        const ancestry = new Set();
        changes = new view.MutationObserver(records => {
          if (base.parentNode !== svg || svg.isConnected === false || records.some(record =>
            record.type === 'attributes' || record.target === base || base.contains(record.target) ||
            [...record.removedNodes].some(node => ancestry.has(node)))) detach();
        });
        changes.observe(base, { attributes:true, attributeFilter:['d','points','href','transform','viewBox'], subtree:true, childList:true });
        for (let node = svg; node; node = node.parentNode ?? node.host) {
          ancestry.add(node);
          changes.observe(node, { childList:true });
        }
      }
      media?.addEventListener('change', preference);
      doc.addEventListener('visibilitychange', visibility);
      if (view.IntersectionObserver) {
        observer = new view.IntersectionObserver(entries => {
          visible = entries.at(-1).isIntersecting;
          visibility();
        });
        observer.observe(svg);
      } else { visible = true; visibility(); }
    }
    return {
      detach,
      setCovered(value) { covered = value; visibility(); },
      exit() {
        if (done || returning) return;
        if (!paint || !ms) return detach();
        returning = beginExit(ms);
        // The exit starts at the last painted instant, not one frame later.
        start += ms;
      },
    };
  }
  return { durationMs, pose, beginExit, mount };
}
