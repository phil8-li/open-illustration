/** Marks: writing, ticks, bubbles and accents. What reads in one direction has `noFlip`. */
import { lines } from "./paper.mjs";

/** Lines of writing without a page. */
export const prose = ({ count = 2, w = 240, gap }, kit) => ({
  strokes: lines(kit, { count, w, gap: gap ?? kit.weight.line * 4.4, base: "load" }),
  silhouette: null,
  pivot: [0, 0],
  anchors: { start: [-w / 2, 0], end: [w / 2, 0] },
});

const tickStroke = (kit, s) =>
  kit.stroke("tick", kit.route([[-s * 0.5, -s * 0.02], [-s * 0.14, s * 0.42], [s * 0.62, -s * 0.58]], { radius: kit.weight.radius * 0.45, bow: [0.03, -0.05] }), "drag", "load", { noFlip: true, at: [0, 0], fray: kit.family !== "micro-spot" });

/** A tick on its own, so that it can be drawn on. `end` is where the pencil leaves it. */
export const tick = ({ w: size = 90 }, kit) => ({ strokes: [tickStroke(kit, size)], silhouette: null, pivot: [0, 0], anchors: { start: [-size * 0.5, -size * 0.02], turn: [-size * 0.14, size * 0.42], end: [size * 0.62, -size * 0.58] } });

/** A box to tick. Hand-sketched slightly open calligraphic frame so rows never look stamped. */
export function checkbox({ w: size = 84, ticked = true }, kit) {
  const s = size / 2;
  const box = [[-s * 0.96, -s * 0.92], [s * 0.92, -s * 1.02], [s * 1.03, s * 0.94], [-s * 0.94, s * 1.01]];
  const strokes = [kit.stroke("box", kit.route(box, { radius: kit.weight.radius * 0.7, close: true, bow: [0.03, -0.02, 0.03, 0.02] }), "sweep", "line")];
  if (ticked) strokes.push(tickStroke(kit, size * 0.95));
  return { strokes, silhouette: null, pivot: [0, 0], anchors: { center: [0, 0], end: [size * 0.6, -size * 0.55] } };
}

/** One to three short accents that point away from an event at the origin, around `-y`. */
export function tickCluster({ count = 3, reach = 74, w: size = 62, spread = 34 }, kit) {
  const shape = [[-1, 0.94, 0.9], [0.06, 1.1, 1.14], [1, 0.98, 0.82]];
  const picks = count === 1 ? [shape[1]] : count === 2 ? [shape[0], shape[2]] : shape;
  const strokes = picks.map(([k, far, long], i) => {
    const a = ((-90 + k * spread) * Math.PI) / 180;
    const p = (d) => [Math.cos(a) * d, Math.sin(a) * d];
    return kit.stroke(`mark-${i + 1}`, kit.route([p(reach * far + size * long), p(reach * far)], { bow: 0.02 * (i % 2 ? -1 : 1) }), "dab", "load", { fray: kit.family !== "micro-spot" });
  });
  return { strokes, silhouette: null, accent: true, pivot: [0, 0], anchors: { event: [0, 0] } };
}

/** A speech bubble with a pulled tail. `tail`: `left` or `right`. */
export function speechBubble({ w = 480, h = 360, tail = "left", mark = "dots" }, kit) {
  const s = tail === "left" ? -1 : 1;
  const [a, b] = [w / 2, h / 2];
  const body = [[s * a * 0.94, b * 0.3], [s * a * 0.99, -b * 0.16], [s * a * 0.66, -b * 0.8], [s * a * 0.02, -b], [-s * a * 0.64, -b * 0.84], [-s * a, -b * 0.08], [-s * a * 0.74, b * 0.7], [-s * a * 0.06, b * 0.99], [s * a * 0.56, b * 0.8]];
  const tip = [s * a * 1.2, b * 0.88];
  const outline = kit.curve(body, { tension: 0.5 });
  const hook = `M${kit.pair(body[0])}C${kit.pair([s * a * 0.98, b * 0.5])} ${kit.pair([s * a * 1.08, b * 0.76])} ${kit.pair(tip)}`;
  const back = `M${kit.pair(tip)}C${kit.pair([s * a * 1, b * 0.9])} ${kit.pair([s * a * 0.8, b * 0.94])} ${kit.pair(body.at(-1))}`;
  const strokes = [kit.stroke("round", outline, "sweep", 17, { tooth: [0.3, 0.75] }), kit.stroke("hook", hook, "drag", "load"), kit.stroke("return", back, "edge", "line")];
  const fills = [];
  if (mark === "lines") strokes.push(...lines(kit, { count: 2, w: w * 0.5, gap: h * 0.19, base: "load" }));
  if (mark === "dots") {
    const e = kit.weight.heavy * 0.9;
    for (const [i, k] of [1, 0.94, 1.05].entries()) {
      const x = (i - 1) * w * 0.19;
      fills.push(kit.blob([x, i * 2 - 2], e, k));
    }
  }
  return { strokes, fills, silhouette: `${outline}${back.replace(/^M/, "L").replace(/^L[^C]*C/, `C${kit.pair([s * a * 0.8, b * 0.94])} ${kit.pair([s * a, b * 0.9])} ${kit.pair(tip)}C`).replace(/C[^C]*$/, "")}C${kit.pair([s * a * 1.08, b * 0.76])} ${kit.pair([s * a * 0.98, b * 0.5])} ${kit.pair(body[0])}Z`, pivot: tip, anchors: { tip, rim: body[7], center: [0, 0] } };
}
