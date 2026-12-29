/** Turns contacts into tracks, so that no player has to know what a contact is. */
import { SceneError } from "./errors.mjs";
import { alongPath, fitKeys, turnOf, valueAt, worldOf, writeKeys } from "./motion.mjs";
import { apply, invert } from "./transform.mjs";

const RATE = 120;
const TOLERANCE = 0.3;
const MOVES = new Set(["hold", "hinge", "follow"]);

/** Parts in the order in which they can be solved: parents and contact targets first. */
function order(scene, layers, contacts) {
  const done = [];
  const visit = (id, chain) => {
    if (done.includes(id)) return;
    if (chain.includes(id)) throw new SceneError("CYCLIC_CONTACT", "contacts", `make a circle: ${[...chain, id].join(" → ")}`, { scene });
    const { parent } = layers.get(id);
    if (parent) visit(parent, [...chain, id]);
    for (const { kind, a, b } of contacts) if (MOVES.has(kind) && a.part === id) visit(b.part, [...chain, id]);
    done.push(id);
  };
  for (const id of layers.keys()) visit(id, []);
  return done;
}

/** Where the target is in the world. A `follow` target runs along its stroke. */
function target({ kind, b, from, to, duration }, byId, ms) {
  let point = b.at;
  if (kind === "follow") {
    const { draw, tracks } = byId.get(b.part);
    const share = tracks?.drawOn ? valueAt(tracks.drawOn, ms) : Math.min(1, Math.max(0, (ms - (from ?? 0)) / ((to ?? duration) - (from ?? 0))));
    point = alongPath(draw.d, tracks?.drawOn ? share : share * share * (3 - 2 * share)).at(-1);
  }
  return { local: point, world: apply(worldOf(byId, b.part, ms), point) };
}

export function solveContacts({ scene, layers, contacts, duration }) {
  const byId = new Map(layers.map((layer) => [layer.id, layer]));
  for (const id of order(scene, byId, contacts)) {
    const layer = byId.get(id);
    const mine = contacts.filter(({ kind, a }) => MOVES.has(kind) && a.part === id).sort((p, q) => (p.from ?? 0) - (q.from ?? 0));
    if (!mine.length) continue;
    mine.forEach((contact, i) => {
      const next = mine[i + 1];
      if (next && (contact.to ?? duration) > (next.from ?? 0)) throw new SceneError("CONTACT_CONFLICT", `parts.${id}`, `has two position contacts at ${next.from ?? 0} ms`, { scene, at: layer.pivot, hint: "Give each one its own from and to" });
    });
    layer.tracks ??= {};
    // Two parts that always turn together are one body. A parent says that without a single key.
    const [only] = mine;
    if (mine.length === 1 && only.turn && only.from === undefined && !layer.parent && !Object.keys(layer.tracks).length) {
      layer.parent = only.b.part;
      continue;
    }
    const rest = [[0, 0], [duration, 0]];
    for (const contact of mine) {
      const [from, to] = [contact.from ?? 0, contact.to ?? duration];
      const count = Math.max(2, Math.ceil(((to - from) * RATE) / 1000));
      const times = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
      if (contact.turn) {
        const turns = times.map((ms) => [ms, turnOf(byId, contact.b.part, ms) - (layer.parent ? turnOf(byId, layer.parent, ms) : 0)]);
        if (turns.some(([, value]) => value)) layer.tracks.rotate = writeKeys(splice(layer.tracks.rotate ?? rest, fitKeys(turns, 0.05), from, to));
      }
      const offsets = times.map((ms) => {
        // The matrix with x and y at 0 shows what is missing.
        const { x, y } = layer.tracks;
        const still = { ...layer, tracks: { ...layer.tracks, x: undefined, y: undefined } };
        const world = worldOf(new Map(byId).set(id, still), id, ms);
        const goal = target({ ...contact, duration }, byId, ms).world;
        const toParent = layer.parent ? invert(worldOf(byId, layer.parent, ms)) : [1, 0, 0, 1, 0, 0];
        const [now, want] = [apply(toParent, apply(world, contact.a.at)), apply(toParent, goal)];
        return [ms, want[0] - now[0], want[1] - now[1], x, y];
      });
      for (const [k, axis] of [[1, "x"], [2, "y"]]) {
        const samples = offsets.map((row) => [row[0], row[k]]);
        if (!layer.tracks[axis] && samples.every(([, value]) => Math.abs(value) < 0.005)) continue;
        layer.tracks[axis] = writeKeys(splice(layer.tracks[axis] ?? rest, fitKeys(samples, TOLERANCE), from, to));
      }
      if (contact.kind === "follow") contact.b.at = (ms) => target({ ...contact, duration }, byId, ms).local;
    }
  }
}

/** The program's own keys outside the contact, the solved keys inside. */
function splice(own, solved, from, to) {
  const before = own.filter(([ms]) => ms < from);
  const after = own.filter(([ms]) => ms > to);
  const [first, ...rest] = solved;
  const handles = (key) => (key.length > 2 && Array.isArray(key[2]) ? key : key.length > 2 ? [key[0], key[1], key.slice(2)] : [key[0], key[1], "linear"]);
  return [...before.map(handles), before.length ? [first[0], first[1], "inOut"] : [first[0], first[1]], ...rest.map(handles), ...after.map(([ms, value, ...more]) => (more.length ? handles([ms, value, ...more]) : [ms, value, "inOut"]))];
}
