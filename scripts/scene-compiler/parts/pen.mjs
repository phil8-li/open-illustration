/**
 * Centrelines and pressure for the part library. A part describes gestures; the brush makes the ink.
 * Widths are full widths in source units, sampled evenly along the stroke.
 */

/** Middle of the ranges in `gold-ink-grammar.md` §3. */
const WEIGHT = {
  "micro-spot": { thin: 15, line: 17, load: 20, heavy: 25, radius: 30 },
  compact: { thin: 10, line: 14, load: 20, heavy: 29, radius: 16 },
  canvas: { thin: 5, line: 8, load: 12, heavy: 20, radius: 9 },
};

/** How the pressure runs through a gesture, as a share of its weight. No two neighbours are equal. */
const GESTURE = {
  /** Lands lightly, swells late, lifts. */
  sweep: [0.62, 0.95, 1.05, 0.92, 1.28, 1.16, 0.96, 0.66],
  /** Comes in light, leans on the turn and lifts. */
  swell: [0.5, 0.74, 1.02, 1.42, 1.1, 0.84, 0.52],
  /** Joined at both ends. */
  edge: [0.98, 1.08, 0.9, 1.02, 1.2, 1.06, 0.94],
  /** Loaded from the start, dry at the end. */
  drag: [1.05, 1.24, 1.12, 1.3, 1.04, 0.9, 0.6],
  /** Once around a closed form from its top left corner, heaviest at the lower right. */
  loop: [0.94, 1.04, 0.9, 1.08, 1.22, 1.46, 1.3, 1.12, 0.92, 1.02],
  /** The dark inside of something, seen past a lip. */
  lining: [0.7, 1.7, 2, 2, 2, 1.7, 0.7],
  /** A short mark: a fat landing and a pointed lift. */
  dab: [0.96, 1.02, 0.92, 0.78, 0.58],
  /** A line of writing. */
  prose: [0.84, 1.1, 1.16, 1.08, 0.98, 0.86, 0.72],
};

const fixed = (n) => String(Math.round(n * 100) / 100);
const pair = ([x, y]) => `${fixed(x)} ${fixed(y)}`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function pen(family) {
  const weight = WEIGHT[family];
  const press = (gesture, base = "line") => GESTURE[gesture].map((k) => Math.round(k * (weight[base] ?? base) * 10) / 10);

  /** One curved piece from `a` to `b`. `bow` is a share of the length, to the left of the travel in a y-down frame. */
  function side(a, b, bow = 0) {
    const n = [(b[1] - a[1]) * bow, (a[0] - b[0]) * bow];
    const lift = ([x, y], k) => [x + n[0] * k, y + n[1] * k];
    return `C${pair(lift(mix(a, b, 0.32), 1.2))} ${pair(lift(mix(a, b, 0.7), 1.45))} ${pair(b)}`;
  }

  /** A line through `points` that rounds its inner corners. `radius` and `bow` can be one number or one per corner and side. */
  function route(points, { radius = weight.radius, bow = 0.012, close = false } = {}) {
    const n = points.length;
    const at = (list, i) => (Array.isArray(list) ? list[i % list.length] : list);
    const corners = points.map((p, i) => {
      if (!close && (i === 0 || i === n - 1)) return { enter: p, leave: p };
      const before = points[(i + n - 1) % n];
      const after = points[(i + 1) % n];
      const reach = at(radius, i) * [1.05, 0.88, 1.16, 0.95][i % 4];
      return {
        enter: mix(p, before, Math.min(0.46, reach / length(p, before))),
        leave: mix(p, after, Math.min(0.46, (reach * 0.92) / length(p, after))),
        corner: p,
      };
    });
    let d = `M${pair(corners[0].leave)}`;
    for (let i = 1; i < (close ? n + 1 : n); i++) {
      const from = corners[i - 1];
      const to = corners[i % n];
      const sign = i % 3 === 2 ? -0.6 : 1;
      d += side(from.leave, to.enter, at(bow, i - 1) * sign);
      if (to.corner) d += `C${pair(mix(to.enter, to.corner, 0.62))} ${pair(mix(to.leave, to.corner, 0.55))} ${pair(to.leave)}`;
    }
    return close ? `${d}Z` : d;
  }

  /** A smooth curve through every point (Catmull-Rom). */
  function curve(points, { close = false, tension = 0.5 } = {}) {
    const n = points.length;
    const get = (i) => (close ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${pair(points[0])}`;
    for (let i = 0; i < (close ? n : n - 1); i++) {
      const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
      const k = tension / 3 * 2;
      d += `C${pair([p1[0] + (p2[0] - p0[0]) * k / 2, p1[1] + (p2[1] - p0[1]) * k / 2])} ${pair([p2[0] - (p3[0] - p1[0]) * k / 2, p2[1] - (p3[1] - p1[1]) * k / 2])} ${pair(p2)}`;
    }
    return close ? `${d}Z` : d;
  }

  /** A round deposit that is not a circle. */
  function blob([x, y], r, k = 1) {
    const reach = [1, 1.05, 0.97, 1.06, 0.99, 1.04, 0.95, 1.02];
    return curve(reach.map((n, i) => [x + Math.cos((i * Math.PI) / 4) * r * n * k, y + (Math.sin((i * Math.PI) / 4) * r * n) / k]), { close: true });
  }

  const stroke = (name, d, gesture = "edge", base = "line", extra = {}) => ({ name, d, width: press(gesture, base), ...extra });
  return { weight, press, route, curve, blob, side, stroke, mix, pair };
}
