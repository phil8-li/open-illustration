/** Scene file → layers in master coordinates. The scene is data; every drawing call is in `parts/` and the brush. */
import { createBrush, hashSeed } from "./brush.mjs";
import { SceneError } from "./errors.mjs";
import { area, bounds, difference, flatten, intersection, toPath, union } from "./geometry.mjs";
import { PARTS, hand, pen } from "./parts/index.mjs";
import { apply, place, transformPath } from "./transform.mjs";

export const WIDTH = 1448;
export const HEIGHT = 1086;
export const FAMILIES = ["micro-spot", "compact", "canvas"];
const CONTACTS = ["follow", "hold", "hinge", "planted", "behind"];
const PLACEMENT = new Set(["part", "at", "angle", "mirror", "depth", "parent", "anchor", "accent"]);

const suggest = (names) => `Choose from ${names.join(", ")}`;
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

/** Split `pencil.tip` into a part and the name of its anchor. */
export function reference(text, where) {
  const match = /^([\w-]+)\.([\w-]+)$/.exec(text ?? "");
  if (!match) throw new SceneError("BAD_REFERENCE", where, `expected "part.anchor", got ${JSON.stringify(text)}`);
  return { part: match[1], anchor: match[2] };
}

function check(scene) {
  if (scene?.version !== 1) throw new SceneError("UNKNOWN_VERSION", "version", `this compiler reads version 1, the scene says ${JSON.stringify(scene?.version)}`);
  if (!/^[a-z][a-z0-9-]*$/.test(scene.name ?? "")) throw new SceneError("BAD_NAME", "name", `${JSON.stringify(scene.name)} is not a lowercase name with dashes`);
  if (!FAMILIES.includes(scene.family)) throw new SceneError("UNKNOWN_FAMILY", "family", `there is no family ${JSON.stringify(scene.family)}. ${suggest(FAMILIES)}`);
  if (!Number.isInteger(scene.seed)) throw new SceneError("BAD_SEED", "seed", "the seed must be an integer");
  if (!scene.parts || !Object.keys(scene.parts).length) throw new SceneError("NO_PARTS", "parts", "a scene needs at least one part");
  for (const [id, p] of Object.entries(scene.parts)) {
    if (p.part !== "hand" && !Object.hasOwn(PARTS, p.part ?? "")) throw new SceneError("UNKNOWN_PART", `parts.${id}.part`, `there is no part ${JSON.stringify(p.part)}. ${suggest(["hand", ...Object.keys(PARTS)])}`);
    if (p.scale !== undefined && p.part !== "hand") throw new SceneError("SCALE_NOT_ALLOWED", `parts.${id}.scale`, "a scale changes the line weight. Set the size of the part, for example w and h");
    if (p.at !== undefined && !isPoint(p.at)) throw new SceneError("BAD_POINT", `parts.${id}.at`, `expected [x, y], got ${JSON.stringify(p.at)}`);
  }
  for (const [i, c] of (scene.contacts ?? []).entries()) {
    if (!CONTACTS.includes(c.kind)) throw new SceneError("UNKNOWN_CONTACT", `contacts[${i}].kind`, `there is no contact ${JSON.stringify(c.kind)}. ${suggest(CONTACTS)}`);
  }
  for (const [id, p] of Object.entries(scene.parts)) {
    const seen = [id];
    for (let up = p.parent; up !== undefined; up = scene.parts[up].parent) {
      if (!Object.hasOwn(scene.parts, up)) throw new SceneError("UNKNOWN_PARENT", `parts.${seen.at(-1)}.parent`, `there is no part "${up}"`);
      if (seen.includes(up)) throw new SceneError("CYCLIC_PARENT", `parts.${id}.parent`, `${[...seen, up].join(" → ")} is a circle`);
      seen.push(up);
    }
  }
}

/** Contacts of the scene, with both ends looked up. */
function readContacts(scene) {
  return (scene.contacts ?? []).map((c, i) => {
    const where = `contacts[${i}]`;
    const a = reference(c.a, `${where}.a`);
    const b = c.kind === "planted" ? null : reference(c.b, `${where}.b`);
    for (const [end, side] of [[a, "a"], [b, "b"]]) {
      if (end && !Object.hasOwn(scene.parts, end.part)) throw new SceneError("UNKNOWN_PART", `${where}.${side}`, `there is no part "${end.part}". ${suggest(Object.keys(scene.parts))}`);
    }
    return { ...c, a, b, where };
  });
}

function anchorOf(built, { part, anchor }, where) {
  const point = built.get(part).anchors[anchor];
  if (!point) throw new SceneError("MISSING_ANCHOR", where, `"${part}" has no anchor "${anchor}". ${suggest(Object.keys(built.get(part).anchors))}`);
  return point;
}

/** A part around its own origin, before it has a place. */
function draw(id, spec, family) {
  if (spec.part === "hand") return null;
  const params = Object.fromEntries(Object.entries(spec).filter(([key]) => !PLACEMENT.has(key)));
  const raw = PARTS[spec.part]({ ...params, front: spec.front }, pen(family));
  const layers = Array.isArray(raw) ? raw : [raw];
  const anchors = Object.assign({}, ...[...layers].reverse().map((layer) => layer.anchors));
  return { layers, anchors };
}

/** Put a drawn part in its place. Marks with `noFlip` keep their direction when the part is mirrored. */
function settle(id, spec, drawn, at) {
  const { angle = 0, mirror = false, depth = 0, parent = null, accent } = spec;
  if (spec.part === "hand") {
    const { part, parent: _parent, anchor, accent: _accent, ...rest } = spec;
    const h = hand({ ...rest, at, name: id });
    return { anchors: h.anchors, layers: [{ id, parent, pivot: h.pivot, depth: h.depth, ready: h.ink, silhouette: h.silhouette, accent: false, strokes: [] }] };
  }
  const from = spec.anchor ? drawn.anchors[spec.anchor] : [0, 0];
  if (!from) throw new SceneError("MISSING_ANCHOR", `parts.${id}.anchor`, `"${id}" has no anchor "${spec.anchor}". ${suggest(Object.keys(drawn.anchors))}`);
  const m = place({ from, to: at, rotate: angle, mirror });
  const strokeMap = (stroke) => {
    if (!mirror || !stroke.noFlip) return m;
    return place({ from: stroke.at, to: apply(m, stroke.at), rotate: angle });
  };
  return {
    anchors: Object.fromEntries(Object.entries(drawn.anchors).map(([name, p]) => [name, apply(m, p)])),
    layers: drawn.layers.map((layer) => ({
      id: layer.suffix ? `${id}-${layer.suffix}` : id,
      parent: layer.suffix ? id : parent,
      pivot: apply(m, layer.pivot),
      depth: layer.depth ?? depth,
      accent: accent ?? layer.accent ?? false,
      sector: layer.sector && { ...layer.sector, m },
      strokes: (layer.strokes ?? []).map((stroke) => ({ ...stroke, d: transformPath(stroke.d, strokeMap(stroke)) })),
      fills: (layer.fills ?? []).map((d) => transformPath(d, m)),
      silhouette: layer.silhouette ? transformPath(layer.silhouette, m) : null,
    })),
  };
}

/** Place every part. A part without `at` goes where its first contact puts it. */
function layout(scene, contacts) {
  const drawn = new Map(Object.entries(scene.parts).map(([id, spec]) => [id, draw(id, spec, scene.family)]));
  const built = new Map();
  const visit = (id, chain) => {
    if (built.has(id)) return;
    const spec = scene.parts[id];
    let at = spec.at;
    let use = spec;
    if (!at) {
      const contact = contacts.find((c) => c.a.part === id && c.b);
      if (!contact) throw new SceneError("NO_PLACE", `parts.${id}.at`, "the part needs `at`, or a contact that puts it somewhere");
      if (chain.includes(id)) throw new SceneError("CYCLIC_CONTACT", contact.where, `${[...chain, id].join(" → ")} wait for each other`);
      visit(contact.b.part, [...chain, id]);
      at = anchorOf(built, contact.b, `${contact.where}.b`);
      use = { ...spec, anchor: contact.a.anchor };
      if (contact.edge) use.angle = contact.edge;
    }
    built.set(id, settle(id, use, drawn.get(id), at));
  };
  for (const id of Object.keys(scene.parts)) visit(id, []);
  return built;
}

const wedge = ({ center, from, to, reach, m }) => {
  const steps = 14;
  const turn = (i) => (from + ((to - from) * i) / steps) * 2 * Math.PI;
  return [center, ...Array.from({ length: steps + 1 }, (_, i) => [center[0] + reach * Math.cos(turn(i)), center[1] + reach * Math.sin(turn(i))])].map((p) => apply(m, p));
};

/** White slits that a harvested part already has, for the check of accidental holes. */
const slits = (rings) => rings.filter((ring) => area(ring) < 0 && area(ring) > -900).map((ring) => {
  const box = bounds([ring]);
  return { at: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], box, motif: hashSeed(0, ring.map(([x, y]) => [x - box[0], y - box[1]]).join(";")) };
});

/** Paint back to front: erase what is below with the silhouette, then add the ink. */
export function flattenLayers(layers) {
  let rings = [];
  for (const layer of layers) {
    if (layer.silhouette && rings.length) rings = difference(rings, layer.hide ?? flatten(layer.silhouette, 0.1));
    rings = rings.length ? union(rings, layer.rings) : layer.rings;
  }
  return rings;
}

export function compile(scene, { engine = "harvested", excludeScene } = {}) {
  check(scene);
  const contacts = readContacts(scene);
  const built = layout(scene, contacts);
  const brush = createBrush({ engine, excludeScene });
  const texture = [];
  const strokes = new Map();
  let layers = [...built.values()].flatMap((part) => part.layers);
  for (const layer of layers) {
    if (layer.sector) continue;
    if (layer.ready) {
      layer.rings = flatten(layer.ready, 0.08);
      layer.ink = layer.ready;
      texture.push(...slits(layer.rings));
      continue;
    }
    const pieces = layer.fills.map((d) => flatten(d, 0.1));
    for (const stroke of layer.strokes) {
      const { ink, texture: marks } = brush.stroke(stroke, { family: scene.family, seed: hashSeed(scene.seed, `${layer.id}.${stroke.name}`) });
      pieces.push(ink);
      texture.push(...marks);
    }
    strokes.set(layer.id, layer.strokes);
    layer.rings = pieces.length > 1 ? union(...pieces) : pieces[0];
    layer.ink = toPath(layer.rings);
  }
  for (const layer of layers) {
    if (!layer.sector) continue;
    const whole = layers.find(({ id }) => id === layer.parent);
    const cut = [wedge(layer.sector)];
    layer.rings = intersection(whole.rings, cut);
    layer.ink = toPath(layer.rings);
    layer.hide = intersection(flatten(whole.silhouette, 0.1), cut);
    layer.silhouette = toPath(layer.hide, 0.1);
  }
  layers = layers.map((layer, i) => ({ layer, i })).sort((a, b) => a.layer.depth - b.layer.depth || a.i - b.i).map(({ layer }) => layer);
  for (const c of contacts) {
    c.a.at = anchorOf(built, c.a, `${c.where}.a`);
    if (c.b) c.b.at = anchorOf(built, c.b, `${c.where}.b`);
  }
  const still = toPath(flattenLayers(layers));
  return {
    name: scene.name,
    family: scene.family,
    width: WIDTH,
    height: HEIGHT,
    still,
    texture,
    strokes,
    layers: layers.map(({ id, parent, pivot, depth, ink, silhouette, accent }) => ({ id, parent, pivot, depth, ink, silhouette, accent })),
    contacts,
    anchors: Object.fromEntries([...built].map(([id, part]) => [id, part.anchors])),
  };
}

export const toSvg = (d, { width = WIDTH, height = HEIGHT } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n  <g id="ink" fill="currentColor">\n    <path fill-rule="evenodd" d="${d}"/>\n  </g>\n</svg>\n`;
