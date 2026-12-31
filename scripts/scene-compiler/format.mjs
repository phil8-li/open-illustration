/** Scene Program Format, version 1. This file reads and checks a program; it draws nothing. */
import { SceneError, choose, throwAll } from "./errors.mjs";
import { GRIPS, HAND_SCALE, PARTS } from "./parts/index.mjs";

export const VERSION = 1;
/** Shortest and longest loop of each family, in ms. */
export const DURATION = { "micro-spot": [3000, 3500], compact: [4000, 5600], canvas: [4800, 5800] };
export const FAMILIES = Object.keys(DURATION);
export const TRACKS = ["x", "y", "rotate", "opacity", "drawOn", "bend"];
export const EASES = {
  linear: null,
  in: [0.55, 0, 0.85, 0.5],
  out: [0.15, 0.55, 0.35, 1],
  inOut: [0.45, 0, 0.35, 1],
  soft: [0.37, 0, 0.63, 1],
};

const SCENE = ["version", "name", "family", "seed", "duration", "parts", "contacts", "overlaps", "motion", "meta"];
const PLACE = ["use", "at", "size", "tilt", "mirror", "depth", "parent", "pivot", "anchors", "silhouette", "accent", "rest", "bend"];
const CUSTOM = ["strokes", "fills"];
/** Contact → the field with the moving part, the field with what it meets, and the other fields. */
export const CONTACTS = { hold: ["on", "turn"], follow: ["path"], hinge: ["on"], plant: [], behind: ["lip"] };

const point = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const has = (o, key) => Object.hasOwn(o ?? {}, key);

/** Split `pencil.tip`. Returns null when it is not a reference. */
export function reference(text) {
  const match = /^([\w-]+)\.([\w-]+)$/.exec(text ?? "");
  return match && { part: match[1], anchor: match[2] };
}

/** Which contact a line describes: `{ kind, a, b }`, or null. */
export function contactOf(line) {
  const kind = Object.keys(CONTACTS).find((key) => has(line, key));
  return kind ? { kind, a: line[kind], b: line[CONTACTS[kind][0]] } : null;
}

function checkKeys(add, path, keys, track, duration, bends) {
  if (!Array.isArray(keys) || keys.length < 2) return add("BAD_KEYFRAMES", path, "needs at least two keys");
  for (const [i, [ms, value, ease]] of keys.entries()) {
    if (!Number.isFinite(ms) || !Number.isFinite(value)) return add("NOT_FINITE", `${path}[${i}]`, `is ${JSON.stringify(keys[i])}`);
    if (i && ms <= keys[i - 1][0]) return add("BAD_KEYFRAMES", `${path}[${i}]`, `is at ${ms} ms, not after ${keys[i - 1][0]} ms`);
    if (ease !== undefined && !has(EASES, ease) && !(Array.isArray(ease) && ease.length === 4 && ease.every((n) => n >= 0 && n <= 1))) add("BAD_KEYFRAMES", `${path}[${i}]`, `has the ease ${JSON.stringify(ease)}`, choose(Object.keys(EASES)));
  }
  if (keys[0][0] !== 0 || keys.at(-1)[0] !== duration) return add("BAD_KEYFRAMES", path, `runs from ${keys[0][0]} to ${keys.at(-1)[0]} ms and not from 0 to ${duration}`);
  if (keys[0][1] !== keys.at(-1)[1]) return add("BAD_KEYFRAMES", path, `starts at ${keys[0][1]} and ends at ${keys.at(-1)[1]}, so the loop has a jump`);
  for (const [i, [, value]] of keys.entries()) {
    if ((track === "opacity" || track === "drawOn") && (value < 0 || value > 1)) add("BAD_KEYFRAMES", `${path}[${i}]`, `is ${value}, outside 0 to 1`);
    if (track === "bend" && (!Number.isInteger(value) || value < 0 || value > bends || (i && Math.abs(value - keys[i - 1][1]) > 1))) add("BAD_KEYFRAMES", `${path}[${i}]`, `must be a whole step in 0..${bends}, got ${value}`);
  }
  const rest = track === "drawOn" ? 1 : 0;
  if (track !== "opacity" && keys[0][1] !== rest) add("BAD_KEYFRAMES", path, `is ${keys[0][1]} at rest and must be ${rest}`);
  return undefined;
}

/** Check a program and throw all its problems together. */
export function checkFormat(program, {durationRange} = {}) {
  const errors = [];
  const add = (code, path, text, hint) => { errors.push(new SceneError(code, path, text, { scene: program?.name, hint })); };
  const unknown = (object, allowed, path) => {
    for (const key of Object.keys(object)) if (!allowed.includes(key)) add("UNKNOWN_FIELD", path ? `${path}.${key}` : key, "is not a field of the format", choose(allowed));
  };
  if (program?.version !== VERSION) {
    add("BAD_VERSION", "version", `is ${JSON.stringify(program?.version)}`, `This compiler reads version ${VERSION}`);
    throwAll(errors, program?.name);
  }
  unknown(program, SCENE, "");
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(program.name ?? "")) add("UNKNOWN_FIELD", "name", `is ${JSON.stringify(program.name)}`, "Use lowercase words with dashes");
  if (!FAMILIES.includes(program.family)) add("UNKNOWN_FAMILY", "family", `is ${JSON.stringify(program.family)}`, choose(FAMILIES));
  if (!Number.isInteger(program.seed)) add("NOT_FINITE", "seed", `is ${JSON.stringify(program.seed)} and not a whole number`);
  if (durationRange !== undefined && (!Array.isArray(durationRange) || durationRange.length !== 2 ||
      !durationRange.every(n => Number.isInteger(n) && n > 0) || durationRange[1] < durationRange[0])) {
    throw new RangeError('durationRange must be a pair of increasing positive whole milliseconds');
  }
  const [shortest, longest] = durationRange ?? (FAMILIES.includes(program.family) ? DURATION[program.family] : [1, Infinity]);
  if (program.duration !== undefined && !(program.duration >= shortest && program.duration <= longest)) add("DURATION_OUT_OF_RANGE", "duration", `is ${program.duration} ms`, `Use ${shortest} to ${longest} for ${program.family}`);

  const parts = program.parts ?? {};
  if (!Object.keys(parts).length) add("UNKNOWN_PART", "parts", "is empty");
  const depths = new Map();
  for (const [id, p] of Object.entries(parts)) {
    const path = `parts.${id}`;
    if (p.use !== "custom" && !has(PARTS, p.use)) { add("UNKNOWN_PART", `${path}.use`, `is ${JSON.stringify(p.use)}`, choose([...Object.keys(PARTS), "custom"])); continue; }
    unknown(p, [...PLACE, ...(p.use === "custom" ? CUSTOM : PARTS[p.use].options)], path);
    for (const key of ["at", "size"]) if (p[key] !== undefined && !point(p[key])) add("NOT_FINITE", `${path}.${key}`, `is ${JSON.stringify(p[key])} and not two numbers`);
    if (p.bend !== undefined && (!Array.isArray(p.bend) || !p.bend.length ||
        p.bend.some(shape => typeof shape?.ink !== "string" || (shape.hide != null && typeof shape.hide !== "string")))) {
      add("BAD_KEYFRAMES", `${path}.bend`, "needs an array of ink paths with optional hide paths");
    }
    if (p.tilt !== undefined && !Number.isFinite(p.tilt)) add("NOT_FINITE", `${path}.tilt`, `is ${JSON.stringify(p.tilt)}`);
    for (const key of ["depth", "front"]) {
      if (key === "front" && p.front === undefined) continue;
      if (!Number.isFinite(p[key])) add("NOT_FINITE", `${path}.${key}`, `is ${JSON.stringify(p[key])}`);
      else if (depths.has(p[key])) add("DUPLICATE_DEPTH", `${path}.${key}`, `is ${p[key]}, like ${depths.get(p[key])}`);
      else depths.set(p[key], `${path}.${key}`);
    }
    if (p.use === "hand") {
      if (!GRIPS.includes(p.grip)) add("UNKNOWN_PART", `${path}.grip`, `is ${JSON.stringify(p.grip)}`, choose(GRIPS));
      if (p.scale !== undefined && !(p.scale >= HAND_SCALE[0] && p.scale <= HAND_SCALE[1])) add("SCALE_OUT_OF_RANGE", `${path}.scale`, `is ${p.scale}`, `Use ${HAND_SCALE.join(" to ")}`);
    }
    if (p.use === "custom") {
      for (const [key, list] of [["fills", p.fills ?? []], ["silhouette", p.silhouette ? [p.silhouette] : []]]) {
        for (const [i, d] of list.entries()) if (!/z\s*$/i.test(d)) add("OPEN_LOOP", key === "fills" ? `${path}.fills[${i}]` : `${path}.${key}`, "is not closed", "End the path with Z");
      }
    }
    if (p.parent !== undefined) {
      const seen = [id];
      for (let up = p.parent; up !== undefined; up = parts[up].parent) {
        if (!has(parts, up)) { add("UNKNOWN_PARENT", `parts.${seen.at(-1)}.parent`, `is ${JSON.stringify(up)}`, choose(Object.keys(parts))); break; }
        if (seen.includes(up)) { add("CYCLIC_PARENT", `${path}.parent`, `makes a circle: ${[...seen, up].join(" → ")}`); break; }
        seen.push(up);
      }
    }
  }

  for (const [i, line] of (program.contacts ?? []).entries()) {
    const path = `contacts[${i}]`;
    const contact = contactOf(line);
    if (!contact) { add("UNKNOWN_FIELD", path, "is not a contact", choose(Object.keys(CONTACTS))); continue; }
    const [target, ...more] = CONTACTS[contact.kind];
    unknown(line, [contact.kind, target, ...more, "from", "to"].filter(Boolean), path);
    const ends = contact.kind === "behind" ? [["behind", `${contact.a}.center`], ["lip", contact.b]] : [[contact.kind, contact.a], ...(target ? [[target, contact.b]] : [])];
    for (const [key, text] of ends) {
      const end = reference(text);
      if (!end) add("MISSING_ANCHOR", `${path}.${key}`, `is ${JSON.stringify(line[key])}`, 'Write "part.anchor"');
      else if (!has(parts, end.part)) add("UNKNOWN_PART", `${path}.${key}`, `names ${JSON.stringify(end.part)}`, choose(Object.keys(parts)));
    }
  }

  for (const [i, pair] of (program.overlaps ?? []).entries()) {
    for (const id of pair) if (!has(parts, id)) add("UNKNOWN_PART", `overlaps[${i}]`, `names ${JSON.stringify(id)}`, choose(Object.keys(parts)));
  }

  for (const [id, tracks] of Object.entries(program.motion ?? {})) {
    if (!has(parts, id)) { add("UNKNOWN_PART", `motion.${id}`, "moves a part that does not exist", choose(Object.keys(parts))); continue; }
    unknown(tracks, TRACKS, `motion.${id}`);
    for (const [track, keys] of Object.entries(tracks)) if (TRACKS.includes(track)) checkKeys(add, `motion.${id}.${track}`, keys, track, program.duration, parts[id].bend?.length ?? 0);
  }
  throwAll(errors, program.name);
  return program;
}
