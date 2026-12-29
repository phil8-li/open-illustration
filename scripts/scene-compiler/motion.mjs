/** Tracks: from the keys of a program to `motion.json`, and the pose of every layer at a moment. */
import { bendPath } from "./exporters/reference.mjs";
import { EASES } from "./format.mjs";
import { flatten, intersection, repair, toPath, area } from "./geometry.mjs";
import { IDENTITY, multiply, place } from "./transform.mjs";

const REST = { x: 0, y: 0, rotate: 0, opacity: 1, drawOn: 1, bend: 0 };
const hundredth = (n) => Math.round(n * 100) / 100 || 0;
const thousandth = (n) => Math.round(n * 1000) / 1000;
export const tenth = (n) => Math.round(n * 10) / 10 || 0;

/** Keys as the file has them: whole ms, values to 0.01, the ease written out as four handles. */
export const writeKeys = (keys) => keys.map(([ms, value, ease = "inOut"], i) => {
  const handles = Array.isArray(ease) ? ease : EASES[ease];
  return i && handles && value !== keys[i - 1][1] ? [Math.round(ms), hundredth(value), ...handles.map(thousandth)] : [Math.round(ms), hundredth(value)];
});

/** The share of a segment at time share `u`, for a cubic Bézier from (0, 0) to (1, 1). */
export function ease(u, [x1, y1, x2, y2]) {
  if (u <= 0 || u >= 1) return u <= 0 ? 0 : 1;
  const bezier = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  let [low, high] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (bezier(x1, x2, mid) < u) low = mid;
    else high = mid;
  }
  return bezier(y1, y2, (low + high) / 2);
}

export function valueAt(keys, ms) {
  if (ms <= keys[0][0]) return keys[0][1];
  const i = keys.findIndex(([at]) => at >= ms);
  if (i < 0) return keys.at(-1)[1];
  const [t0, v0] = keys[i - 1];
  const [t1, v1, ...handles] = keys[i];
  const u = (ms - t0) / (t1 - t0);
  return v0 + (v1 - v0) * (handles.length ? ease(u, handles) : u);
}

/**
 * Cover samples `[ms, value]` with as few curved segments as keep every sample within `tolerance`.
 * The handles sit at a third and two thirds of the time, so the value is a plain cubic in time.
 */
export function fitKeys(samples, tolerance) {
  const keys = [[samples[0][0], samples[0][1]]];
  const slope = (i, j) => (samples[j][1] - samples[i][1]) / (samples[j][0] - samples[i][0]);
  const span = (from, to) => {
    const [t0, v0] = samples[from];
    const [t1, v1] = samples[to];
    const [dt, dv] = [t1 - t0, v1 - v0];
    const clamp = (n) => Math.min(1, Math.max(0, n));
    const key = Math.abs(dv) < 0.02 || to === from + 1 ? [t1, v1] : [t1, v1, 0.333, clamp((slope(from, from + 1) * dt) / 3 / dv), 0.667, clamp(1 - (slope(to - 1, to) * dt) / 3 / dv)];
    let [worst, at] = [tolerance, -1];
    for (let i = from + 1; i < to; i++) {
      const error = Math.abs(valueAt([[t0, v0], key], samples[i][0]) - samples[i][1]);
      if (error > worst) [worst, at] = [error, i];
    }
    if (at < 0) keys.push(key);
    else { span(from, at); span(at, to); }
  };
  span(0, samples.length - 1);
  return keys;
}

/** `world = world(parent) · translate(x, y) · rotate(rotate, pivot)`, for one layer and its parents. */
export function worldOf(byId, id, ms) {
  const { parent, pivot, tracks = {} } = byId.get(id);
  const value = (name) => (tracks[name] ? valueAt(tracks[name], ms) : REST[name]);
  const [x, y, rotate] = [value("x"), value("y"), value("rotate")];
  const own = x || y || rotate ? place({ from: pivot, to: [pivot[0] + x, pivot[1] + y], rotate }) : IDENTITY;
  return parent ? multiply(worldOf(byId, parent, ms), own) : own;
}

/** How far a layer is turned in the world, in degrees. */
export function turnOf(byId, id, ms) {
  const { parent, tracks = {} } = byId.get(id);
  return (tracks.rotate ? valueAt(tracks.rotate, ms) : 0) + (parent ? turnOf(byId, parent, ms) : 0);
}

/** Points along a centreline up to a share of its length. */
export function alongPath(d, share) {
  const [ring] = flatten(d, 0.2);
  const points = /z\s*$/i.test(d) ? [...ring, ring[0]] : ring;
  const steps = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = steps.reduce((sum, n) => sum + n, 0) * share;
  const shown = [points[0]];
  for (const [i, long] of steps.entries()) {
    const [a, b] = [points[i], points[i + 1]];
    if (left < long) { shown.push([a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long]); break; }
    shown.push(b);
    left -= long;
  }
  return shown;
}

/** The ink that shows while a stroke is drawn: what lies inside its centreline, stroked with round ends. */
function reveal(ink, { d, width }, share) {
  const r = width / 2;
  const disc = ([x, y]) => Array.from({ length: 24 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]);
  const points = alongPath(d, share);
  const pieces = points.map(disc);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 0.01) continue;
    const n = [(-(b[1] - a[1]) * r) / long, ((b[0] - a[0]) * r) / long];
    const quad = [[a[0] + n[0], a[1] + n[1]], [a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]]];
    pieces.push(area(quad) > 0 ? quad : quad.reverse());
  }
  const rings = intersection(flatten(ink, 0.1), repair(pieces.map((ring) => (area(ring) > 0 ? ring : ring.reverse()))));
  return rings.length ? toPath(rings) : "M 0 0 Z";
}

/** The `motion.json` of compiled layers with tracks. This is the only place where `silhouette` becomes `hide`. */
export function writeMotion({ name, family, width, height, duration, layers }) {
  return {
    version: 1, name, format: family, width, height, durationMs: duration, loop: true,
    parts: layers.map(({ id, parent, pivot, ink, silhouette, draw, bend, tracks }) => ({
      id,
      ...(parent ? { parent } : {}),
      pivot,
      ink,
      ...(silhouette ? { hide: silhouette } : {}),
      ...(bend ? { bend } : {}),
      ...(draw ? { draw } : {}),
      tracks: tracks ?? {},
    })),
  };
}

/** `poseAt(ms)` for the checker: a world matrix, opacity and draw share for every layer. */
export function poser(layers) {
  const byId = new Map(layers.map((layer) => [layer.id, layer]));
  return (ms) => new Map(layers.map((layer) => {
    const { opacity, drawOn } = layer.tracks ?? {};
    const share = drawOn ? valueAt(drawOn, ms) : 1;
    const pose = { matrix: worldOf(byId, layer.id, ms), opacity: opacity ? valueAt(opacity, ms) : 1, draw: share };
    if (layer.tracks?.bend && layer.bend) {
      const value = valueAt(layer.tracks.bend, ms);
      pose.d = bendPath(layer.ink, layer.bend.map(b => b.ink), value);
      pose.silhouette = bendPath(layer.silhouette, layer.bend.map(b => b.hide ?? layer.silhouette), value);
    }
    if (share > 0 && share < 1) pose.d = reveal(pose.d ?? layer.ink, layer.draw, share);
    return [layer.id, pose];
  }));
}
