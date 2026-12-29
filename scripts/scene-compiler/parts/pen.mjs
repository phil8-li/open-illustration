/**
 * Centrelines and pressure for the part library. A part describes gestures; the brush makes the ink.
 * Widths are full widths in source units, sampled evenly along the stroke.
 */

/** Middle of the ranges in `gold-ink-grammar.md` §3. */
const WEIGHT = {
  "micro-spot": { thin: 13, line: 16, load: 20, heavy: 24, radius: 34 },
  compact: { thin: 8, line: 13, load: 20, heavy: 29, radius: 16 },
  canvas: { thin: 5, line: 8, load: 12, heavy: 20, radius: 9 },
};

/** How the pressure runs through a gesture, as a share of its weight. No two neighbours are equal. */
const GESTURE_EDITORIAL = {
  /** Lands lightly, swells late, lifts. */
  sweep: [0.52, 0.86, 1.02, 0.9, 1.32, 1.18, 0.94, 0.54],
  /** Comes in light, leans on the turn and lifts. */
  swell: [0.46, 0.74, 1.04, 1.44, 1.12, 0.82, 0.48],
  /** Joined at both ends. */
  edge: [0.76, 1.04, 0.86, 1.02, 1.24, 1.08, 0.78],
  /** Loaded from the start, dry at the end. */
  drag: [1.06, 1.28, 1.12, 1.34, 1.02, 0.82, 0.44],
  /** Once around a closed form from its top left corner, heaviest at the lower right. */
  loop: [0.74, 0.96, 0.82, 1.04, 1.26, 1.48, 1.32, 1.08, 0.84, 0.78],
  /** The dark inside of something, seen past a lip. */
  lining: [0.65, 1.65, 1.95, 1.95, 1.95, 1.65, 0.65],
  /** A short mark: a bold landing and a feathered lift. */
  dab: [1.12, 0.94, 0.62, 0.3],
  /** A line of writing. */
  prose: [0.64, 1.08, 1.14, 1.02, 0.9, 0.7, 0.42],
};

/** Chunky steady fude-marker gestures for 64 px micro-spots (blunt caps, gentle swell). */
const GESTURE_MICRO = {
  sweep: [0.88, 0.96, 1.04, 0.98, 1.14, 1.1, 1.02, 0.88],
  swell: [0.86, 0.94, 1.06, 1.18, 1.08, 0.96, 0.86],
  edge: [0.95, 1.03, 0.96, 1.04, 1.09, 1.01, 0.95],
  drag: [0.98, 1.08, 1.04, 1.15, 1.06, 0.96, 0.88],
  loop: [0.94, 1.0, 0.95, 1.04, 1.12, 1.18, 1.12, 1.04, 0.96, 0.98],
  lining: [0.85, 1.45, 1.7, 1.7, 1.7, 1.45, 0.85],
  dab: [1.04, 0.94, 0.78, 0.54],
  prose: [0.88, 1.02, 1.08, 1.02, 0.96, 0.88],
};

const fixed = (n) => String(Math.round(n * 100) / 100);
const pair = ([x, y]) => `${fixed(x)} ${fixed(y)}`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function pen(family) {
  const weight = WEIGHT[family];
  const gestures = family === "micro-spot" ? GESTURE_MICRO : GESTURE_EDITORIAL;
  const press = (gesture, base = "line") => gestures[gesture].map((k) => Math.round(k * (weight[base] ?? base) * 10) / 10);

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
  return { family, weight, press, route, curve, blob, side, stroke, mix, pair };
}
