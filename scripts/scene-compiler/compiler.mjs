/** Scene program → layers in master coordinates. The program is data; every gesture is in `parts/`, the ink is the brush's. */
import { createBrush, hashSeed } from "./brush.mjs";
import { breathingMask } from "./brush-gesture.mjs";
import { SceneError, choose } from "./errors.mjs";
import { assertValidMotion } from "./exporters/motion-schema.mjs";
import { checkFormat, contactOf, reference } from "./format.mjs";
import { area, bounds, flatten, intersection, toPath, union, crossings, composeStill } from "./geometry.mjs";
import { solveContacts } from "./contact-solver.mjs";
import { poser, tenth, writeKeys, writeMotion } from "./motion.mjs";
import { PARTS, hand, pen } from "./parts/index.mjs";
import { apply, place, transformPath } from "./transform.mjs";

export const WIDTH = 1448;
export const HEIGHT = 1086;
/** Provisional brush defaults. Blind reviews have not yet judged either family. */
export const DEFAULT_ENGINE = { compact: "synthetic", "micro-spot": "harvested", canvas: "synthetic" };
const MOST_LAYERS = 14;
const COMMON = new Set(["use", "at", "size", "tilt", "mirror", "depth", "parent", "pivot", "anchors", "silhouette", "accent", "rest", "bend"]);

const anchorOf = (scene, anchors, { part, anchor }, path) => {
  const found = anchors.get(part)[anchor];
  if (!found) throw new SceneError("MISSING_ANCHOR", path, `needs the anchor "${anchor}" of "${part}"`, { scene, hint: choose(Object.keys(anchors.get(part))) });
  return found;
};

/** A part around its own origin, before it has a place. */
function draw(id, spec, family) {
  if (spec.use === "hand") return null;
  const options = Object.fromEntries(Object.entries(spec).filter(([key]) => !COMMON.has(key)));
  if (spec.size) [options.w, options.h] = spec.size;
  const raw = spec.use === "custom" ? { strokes: spec.strokes, fills: spec.fills, silhouette: spec.silhouette || null, pivot: [0, 0], anchors: {} } : PARTS[spec.use].draw(options, pen(family));
  const layers = Array.isArray(raw) ? raw : [raw];
  return { layers, anchors: Object.assign({}, ...[...layers].reverse().map((layer) => layer.anchors), spec.anchors) };
}

/** Put a part in its place. Marks with `noFlip` keep their direction when the part is mirrored. */
function settle(scene, id, spec, drawn, at, from) {
  const { tilt = 0, mirror = false, depth, parent = null } = spec;
  const common = { accent: spec.accent ?? false, rest: spec.rest ?? null };
  if (spec.use === "hand") {
    const h = hand({ grip: spec.grip, at, angle: spec.tilt, scale: spec.scale, mirror, name: id });
    return { anchors: h.anchors, layers: [{ ...common, id, parent, pivot: h.pivot, depth, ready: h.ink, silhouette: spec.silhouette === false ? null : h.silhouette }] };
  }
  const m = place({ from, to: at, rotate: tilt, mirror });
  const mapOf = (stroke) => (mirror && stroke.noFlip ? place({ from: stroke.at, to: apply(m, stroke.at), rotate: tilt }) : m);
  const anchors = Object.fromEntries(Object.entries(drawn.anchors).map(([name, p]) => [name, Array.isArray(p[0]) ? p.map((q) => apply(m, q)) : apply(m, p)]));
  const pivot = typeof spec.pivot === "string" ? anchors[spec.pivot] : spec.pivot;
  if (typeof spec.pivot === "string" && !pivot) throw new SceneError("MISSING_ANCHOR", `parts.${id}.pivot`, `is "${spec.pivot}"`, { scene, hint: choose(Object.keys(anchors)) });
  return {
    anchors,
    layers: drawn.layers.map((layer) => ({
      ...common,
      accent: spec.accent ?? layer.accent ?? false,
      id: layer.suffix ? `${id}:${layer.suffix}` : id,
      parent: layer.suffix ? id : parent,
      pivot: pivot ?? apply(m, layer.pivot),
      depth: layer.suffix ? layer.depth ?? depth + 0.5 : depth,
      weave: layer.weave,
      gauge: layer.gauge,
      band: layer.band && transformPath(layer.band, m),
      strokes: (layer.strokes ?? []).map((stroke) => ({ ...stroke, d: transformPath(stroke.d, mapOf(stroke)) })),
      fills: (layer.fills ?? []).map((d) => transformPath(d, m)),
      silhouette: layer.silhouette && spec.silhouette !== false ? transformPath(layer.silhouette, m) : null,
    })),
  };
}

/** Place every part. A part without `at` goes where its first contact puts it. */
function layout(program) {
  const { name: scene, parts, contacts = [] } = program;
  const drawn = new Map(Object.entries(parts).map(([id, spec]) => [id, draw(id, spec, program.family)]));
  const built = new Map();
  const anchors = new Map();
  const visit = (id, chain) => {
    if (built.has(id)) return;
    let { at } = parts[id];
    let from = [0, 0];
    if (!at) {
      const index = contacts.findIndex((line) => { const c = contactOf(line); return c.b && c.kind !== "behind" && reference(c.a).part === id; });
      const path = index < 0 ? `parts.${id}.at` : `contacts[${index}]`;
      if (index < 0) throw new SceneError("NOT_FINITE", path, "is missing", { scene, hint: "Write a point, or a contact that puts the part somewhere" });
      if (chain.includes(id)) throw new SceneError("CYCLIC_CONTACT", path, `makes a circle: ${[...chain, id].join(" → ")}`, { scene });
      const contact = contactOf(contacts[index]);
      const target = reference(contact.b);
      visit(target.part, [...chain, id]);
      at = anchorOf(scene, anchors, target, `${path}.${contact.kind === "follow" ? "path" : "on"}`);
      if (parts[id].use !== "hand") from = anchorOf(scene, new Map([[id, drawn.get(id).anchors]]), reference(contact.a), `${path}.${contact.kind}`);
    }
    const part = settle(scene, id, parts[id], drawn.get(id), at, from);
    built.set(id, part);
    anchors.set(id, part.anchors);
  };
  for (const id of Object.keys(parts)) visit(id, []);
  return { layers: [...built.values()].flatMap((part) => part.layers), anchors };
}

/** White slits that a harvested part already has. They are texture and not accidental holes. */
const slits = (rings) => {
  // A mirrored part winds the other way round, so holes are what turns against the biggest outline.
  const [outline] = rings.map(area).sort((a, b) => Math.abs(b) - Math.abs(a));
  const hole = (ring) => area(ring) * Math.sign(outline) < 0 && Math.abs(area(ring)) < 900;
  return rings.filter(hole).map((ring) => {
    const box = bounds([ring]);
    return { at: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], box, motif: hashSeed(0, ring.map(([x, y]) => [x - box[0], y - box[1]]).join(";")) };
  });
};

/**
 * Keep a silhouette inside the ink of its part. The brush rounds a corner that the plan leaves sharp, and what
 * sticks out would erase a sliver of the parts below. An outline that stands open, like a sleeve, is left alone.
 */
function trim(layer) {
  if (!layer.silhouette) return;
  const size = (rings) => Math.abs(rings.reduce((sum, ring) => sum + area(ring), 0));
  const plan = flatten(layer.silhouette, 0.1);
  const [outline] = layer.rings.map(area).sort((a, b) => Math.abs(b) - Math.abs(a));
  const solid = union(...layer.rings.filter((ring) => area(ring) * Math.sign(outline) > 0).map((ring) => [ring]));
  const inside = intersection(plan, solid);
  if (size(inside) > size(plan) * 0.9) layer.silhouette = toPath(inside);
}

/** The part of a link that lies on top: a piece of the band around one of the two places where the links cross. */
function weave(layer, layers, scene) {
  const own = layers.find(({ id }) => id === layer.parent);
  const other = layers.find(({ id }) => id === layer.weave.with);
  const path = `parts.${layer.parent}.weave`;
  if (!other?.band) throw new SceneError("UNKNOWN_PART", path, `needs another chainLink, not "${layer.weave.with}"`, { scene });
  const [mine, theirs] = [flatten(own.band, 0.3), flatten(other.band, 0.3)];
  const meet = crossings([...mine, ...theirs]).filter((p, i, all) => all.findIndex((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 4) === i).sort((a, b) => a[1] - b[1]);
  if (meet.length < 2) throw new SceneError("CONTACT_CONFLICT", path, `the two links do not go through each other`, { scene, at: own.pivot, hint: "Move them closer" });
  const [on, under] = layer.weave.over === 1 ? [meet.at(-1), meet[0]] : [meet[0], meet.at(-1)];
  // Everything nearer to this crossing than to the other one. The cut then lies in open ground, also when the links move.
  const r = layer.gauge * 3;
  const [dx, dy] = [under[0] - on[0], under[1] - on[1]];
  const reach = Math.hypot(dx, dy) / 2;
  const [ux, uy] = [dx / (2 * reach), dy / (2 * reach)];
  const corner = (along, across) => [on[0] + ux * along - uy * across, on[1] + uy * along + ux * across];
  const patch = [[corner(-r, -r), corner(reach, -r), corner(reach, r), corner(-r, r)]];
  const hidePatch = [[corner(-r + 2, -r + 2), corner(reach - 1.5, -r + 2), corner(reach - 1.5, r - 2), corner(-r + 2, r - 2)]];
  layer.rings = intersection(own.rings, patch);
  layer.ink = toPath(layer.rings);
  layer.silhouette = toPath(intersection(flatten(own.silhouette, 0.1), hidePatch));
}

export function compile(program, { engine, excludeScene, breathingGap = {}, durationRange } = {}) {
  if (!breathingGap || typeof breathingGap !== 'object' || Array.isArray(breathingGap)) {
    throw new TypeError('Expected breathingGap: { layerId: distance }');
  }
  checkFormat(program, {durationRange});
  const { name: scene, family, seed } = program;
  const { layers, anchors } = layout(program);
  if (layers.length > MOST_LAYERS) throw new SceneError("TOO_MANY_LAYERS", "parts", `make ${layers.length} layers`, { scene, hint: `Use at most ${MOST_LAYERS}` });
  const brush = createBrush({ engine: engine ?? DEFAULT_ENGINE[family] ?? "synthetic", excludeScene });
  const texture = [];
  for (const layer of layers) {
    if (layer.weave) continue;
    if (layer.ready) {
      layer.rings = flatten(layer.ready, 0.08);
      if (crossings(layer.rings).length) layer.rings = union(layer.rings);
      layer.ink = toPath(layer.rings);
      texture.push(...slits(layer.rings));
      continue;
    }
    const pieces = layer.fills.map((d) => flatten(d, 0.1));
    for (const stroke of layer.strokes) {
      const made = brush.stroke(stroke, { family, seed: hashSeed(seed, `${layer.id}.${stroke.name}`) });
      pieces.push(made.ink);
      texture.push(...made.texture);
    }
    layer.rings = pieces.length > 1 ? union(...pieces) : pieces[0];
    layer.ink = toPath(layer.rings);
  }
  for (const layer of layers) if (!layer.weave) trim(layer);
  for (const layer of layers) if (layer.weave) weave(layer, layers, scene);
  layers.sort((a, b) => a.depth - b.depth);
  // An author selects the near layers. A weave patch is not a physical
  // object; expanding it would cut across its own chain. Respect opt-outs.
  for (const [id, gap] of Object.entries(breathingGap)) {
    if (!Number.isFinite(gap) || gap <= 0) throw new RangeError(`Expected a positive gap on ${id}`);
    const layer = layers.find(item => item.id === id);
    if (!layer) throw new TypeError(`Unknown breathing-gap layer: ${id}`);
    const spec = program.parts[id.split(':')[0]];
    if (layer === layers[0] || layer.weave || layer.accent || spec.silhouette === false) continue;
    if (spec.bend) throw new TypeError('Supply a matching bend mask instead of a fixed breathing gap');
    layer.silhouette = breathingMask(layer, gap);
  }

  const contacts = (program.contacts ?? []).map((line, i) => {
    const { kind, a, b } = contactOf(line);
    const path = `contacts[${i}]`;
    const end = (text, field) => ({ part: reference(text).part, at: anchorOf(scene, anchors, reference(text), `${path}.${field}`) });
    if (kind === "behind") return { kind, a: { part: a, at: anchorOf(scene, anchors, { part: a, anchor: "foot" }, `${path}.behind`) }, b: { ...end(b, "lip"), part: layers.some(({ id }) => id === `${reference(b).part}:front`) ? `${reference(b).part}:front` : reference(b).part } };
    const first = end(a, kind);
    const second = kind === "plant" ? null : end(b, kind === "follow" ? "path" : "on");
    const apart = second && line.from === undefined ? Math.hypot(first.at[0] - second.at[0], first.at[1] - second.at[1]) : 0;
    if (apart > 6) throw new SceneError("CONTACT_CONFLICT", path, `holds from the start, but its two points are ${Math.round(apart)} units apart at rest`, { scene, at: first.at, hint: `Leave out parts.${first.part}.at, or give the contact from and to` });
    return { kind, a: first, b: second ?? { part: null, at: first.at }, ...(line.from === undefined ? {} : { from: line.from, to: line.to }), ...(line.turn ? { turn: true } : {}) };
  });
  // A pair in the program means all layers of both parts. Layers of one part always meet.
  const of = (id) => layers.filter((layer) => layer.id.split(":")[0] === id).map((layer) => layer.id);
  const overlaps = (program.overlaps ?? []).flatMap(([a, b]) => of(a).flatMap((x) => of(b).map((y) => [x, y])));
  for (const layer of layers) if (layer.id.includes(":")) overlaps.push([layer.parent, layer.id]);
  const clean = layers.map(({ id, parent, pivot, depth, ink, silhouette, accent, rest, strokes = [] }) => {
    const tracks = Object.fromEntries(Object.entries(program.motion?.[id] ?? {}).map(([track, keys]) => [track, writeKeys(keys)]));
    // Only a part with one stroke can be drawn on, because one line has to uncover all of its ink.
    const draw = strokes.length === 1 && (tracks.drawOn || contacts.some(({ kind, b }) => kind === "follow" && b.part === id))
      ? { d: strokes[0].d, width: Math.ceil(Math.max(...[strokes[0].width].flat()) * 1.7) } : undefined;
    if (tracks.drawOn && !draw) throw new SceneError("CONTACT_CONFLICT", `motion.${id}.drawOn`, `needs a part with one stroke, and "${id}" has ${strokes.length}`, { scene });
    return { id, parent, pivot: pivot.map(tenth), depth, ink, silhouette, accent, rest, draw, bend: program.parts[id]?.bend, tracks };
  });
  const still = composeStill(clean);
  const [left, top, right, bottom] = bounds(flatten(still, 0.2));
  if (left < 0 || top < 0 || right > WIDTH || bottom > HEIGHT) {
    throw new SceneError("OUT_OF_FRAME", "parts", `reach [${Math.round(left)}, ${Math.round(top)}] to [${Math.round(right)}, ${Math.round(bottom)}] outside ${WIDTH} × ${HEIGHT}`, { scene, at: [Math.min(Math.max(left, 0), WIDTH), Math.min(Math.max(top, 0), HEIGHT)] });
  }
  const result = { name: scene, family, seed, width: WIDTH, height: HEIGHT, duration: program.duration, still, layers: clean, texture, contacts, overlaps, anchors };
  if (program.duration) {
    solveContacts({ scene, layers: clean, contacts, duration: program.duration });
    result.motion = writeMotion(result);
    if (clean.some(layer => layer.bend)) assertValidMotion(result.motion);
    result.poseAt = poser(clean);
  }
  return result;
}

export const toSvg = (d) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">\n  <g id="ink" fill="currentColor">\n    <path fill-rule="evenodd" d="${d}"/>\n  </g>\n</svg>\n`;
