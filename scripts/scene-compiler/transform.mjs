/** Affine maps as SVG writes them: `[a, b, c, d, e, f]`. */

export const IDENTITY = [1, 0, 0, 1, 0, 0];
export const apply = ([a, b, c, d, e, f], [x, y]) => [a * x + c * y + e, b * x + d * y + f];

/** `multiply(m, n)` maps a point by `n` first and by `m` second. */
export const multiply = ([a, b, c, d, e, f], [g, h, i, j, k, l]) => [
  a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f,
];

export function invert([a, b, c, d, e, f]) {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

/** Move `from` to `to`, after a flip, a scale and a turn around `from`. */
export function place({ from = [0, 0], to = from, rotate = 0, scale = 1, mirror = false }) {
  const r = (rotate * Math.PI) / 180;
  const cos = Math.cos(r) * scale;
  const sin = Math.sin(r) * scale;
  const s = mirror ? -1 : 1;
  const linear = [cos * s, sin * s, -sin, cos, 0, 0];
  const [x, y] = apply(linear, from);
  return [...linear.slice(0, 4), to[0] - x, to[1] - y];
}

const round = (n) => String(Math.round(n * 1000) / 1000);

/** The path under a map. It keeps its commands, so a curve stays a curve. Only M, L, C, Q and Z. */
export function transformPath(d, m) {
  return d.replace(/(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)[\s,]+(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/gi, (_, x, y) => {
    const p = apply(m, [Number(x), Number(y)]);
    return `${round(p[0])} ${round(p[1])}`;
  });
}

