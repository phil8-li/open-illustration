/** Additional opt-in checks for one-shot films. Measurements are in delivery points. */
import { evalReferencePose, bendPath } from '../exporters/reference.mjs';
import { validateMotion } from '../exporters/motion-schema.mjs';
import { bounds, flatten, norm, sub } from '../geometry.mjs';
import { apply } from '../transform.mjs';
import { collision } from './geometry-check.mjs';

const STEP = 1000 / 60;
const distance = (a, b) => norm(sub(a, b));
const shape = rings => ({ rings, box: bounds(rings) });
const corners = ([l,t,r,b]) => [[l,t],[r,t],[r,b],[l,b]];
const transform = (rings, m) => rings.map(ring => ring.map(p => apply(m, p)));

// Leading and trailing holds do not count as movement. Rigid children inherit
// a parent's motion, but do not by themselves constitute an answer to it.
function activeWindow(part) {
  let start = Infinity, stop = 0;
  for (const [name, keys] of Object.entries(part.tracks)) {
    if (name === 'bend' && !part.bend?.some(b => b.ink !== part.ink || b.hide && b.hide !== part.hide)) continue;
    if (name === 'drawOn' && !part.draw) continue;
    for (let i = 1; i < keys.length; i++) if (keys[i][1] !== keys[i-1][1]) {
      start = Math.min(start, keys[i-1][0]);
      stop = Math.max(stop, keys[i][0]);
    }
  }
  return start < stop ? { id: part.id, start, stop } : null;
}

/** contacts: solver-style plant/hold anchors, optionally limited to [from,to].
 * faces: [{part, box:[left,top,right,bottom], avoid:[id,...]}] in local space.
 * A staggered response is evidence of timing, not proof of semantic causality. */
export function checkQuietMotion(motion, { deliveryWidth = motion.width, contacts = [], faces = [], links } = {}) {
  const issues = [], seen = new Set();
  function fail(code, message, ms) {
    if (!seen.has(message)) issues.push({ code, message, ms });
    seen.add(message);
  }
  for (const error of validateMotion(motion).errors) {
    fail(/rest value|first and last/.test(error) ? 'open-seam' : 'invalid', error);
  }
  if (issues.length) return { ok:false, issues, frames:0 };
  if (!Number.isFinite(deliveryWidth) || deliveryWidth <= 0) throw new RangeError('Expected positive deliveryWidth');
  const { parts, durationMs } = motion;
  const scale = deliveryWidth / motion.width;
  const windows = parts.filter(p => p.ink && (!p.tracks.opacity || p.tracks.opacity.some(k => k[1] > 0)))
    .map(activeWindow).filter(Boolean).sort((a,b) => a.start-b.start);
  if (windows.length < 2) fail('entrance-only', 'Move a part and give another visible part its own response.');
  if (windows.length > 3) fail('too-many-movers', 'Keep one main action and at most two responses.');
  // A falling object can hit much later than its first wind-up. In that case
  // the author names the impact and release on the cause, not a delay waiver.
  const chain = links ?? windows.slice(1).map(({id}, i) => ({ cause:windows[i].id, answer:id }));
  const linked = new Set();
  for (const { cause, answer, at, until } of chain) {
    const previous = windows.find(w => w.id === cause), current = windows.find(w => w.id === answer);
    if (!previous || !current || previous.start >= current.start || linked.has(answer)) {
      fail('stagger', `Link ${answer} to one earlier moving cause.`);
      continue;
    }
    linked.add(answer);
    const event = { start:at ?? previous.start, stop:until ?? previous.stop };
    if (!(event.start >= previous.start && event.stop <= previous.stop && event.start < event.stop)) {
      fail('stagger', `Place impact and release within the action of ${cause}.`);
    }
    for (const edge of ['start','stop']) {
      const lag = current[edge] - event[edge];
      if (lag < 30 || lag > 90) fail('stagger', `${answer} should ${edge} 30–90 ms after ${cause}, not ${lag} ms.`, current[edge]);
    }
  }
  if (linked.size < windows.length-1) fail('stagger', 'Link every response to its cause.');
  const times = new Set([0,durationMs]);
  for (let frame = 1; frame * STEP < durationMs; frame++) times.add(frame * STEP);
  for (const p of parts) for (const keys of Object.values(p.tracks)) for (const [ms] of keys) times.add(ms);
  for (const c of contacts) { times.add(c.from ?? 0); times.add(c.to ?? durationMs); }
  const probes = new Map(parts.map(p => [p.id, p.ink ? corners(bounds(flatten(p.ink))) : [p.pivot]]));
  let prior, different = false, maxSlip = 0;
  const initial = evalReferencePose(motion, 0);
  for (const ms of [...times].sort((a,b) => a-b)) {
    const pose = evalReferencePose(motion, ms);
    const world = ({ part, at }) => {
      const point = typeof at === 'function' ? at(ms) : at;
      if (point?.length !== 2 || !point.every(Number.isFinite)) throw new TypeError(`Invalid anchor on ${part}`);
      if (part == null) return point;
      if (!pose.has(part)) throw new TypeError(`Unknown contact part ${part}`);
      return apply(pose.get(part).matrix, point);
    };
    for (const { kind, a, b, from = 0, to = durationMs } of contacts) {
      if (ms < from || ms > to) continue;
      const plant = kind === 'plant';
      const slip = distance(world(a), plant && !b ? a.at : world(b)) * scale;
      maxSlip = Math.max(maxSlip, slip);
      if (slip > 1 + 1e-8) fail(plant ? 'foot-slide' : 'lost-contact', `Keep ${a.part} within 1 pt of ${b?.part ?? 'the planted point'}.`, ms);
    }
    for (const face of faces) {
      const region = shape(transform([corners(face.box)], pose.get(face.part).matrix));
      for (const id of face.avoid) {
        const s = pose.get(id), p = parts.find(item => item.id === id);
        if (!s.opacity || !s.draw) continue;
        const ink = bendPath(p.ink, p.bend?.map(b => b.ink), s.bend);
        if (collision(region, shape(transform(flatten(ink), s.matrix)))) fail('face-crossing', `Move ${id} away from ${face.part}'s face.`, ms);
      }
    }
    let first;
    for (const p of parts) {
      const current = pose.get(p.id), before = prior?.get(p.id), rest = initial.get(p.id);
      const channels = s => [...s.matrix, s.opacity, s.draw, s.bend];
      if (ms === durationMs && channels(current).some((v,i) => v !== channels(rest)[i])) fail('open-seam', `Return ${p.id} to rest.`, ms);
      if (windows.some(w => w.id === p.id)) {
        first ??= channels(current);
        if (channels(current).some((v,i) => Math.abs(v-first[i]) > 1e-6)) different = true;
      }
      if (!before) continue;
      const jump = probes.get(p.id).some(pt => distance(apply(current.matrix,pt),apply(before.matrix,pt))*scale > 6);
      if (jump || ['opacity','draw','bend'].some(k => Math.abs(current[k]-before[k]) > .35)) {
        fail('sudden-step', `Ease the step in ${p.id} across more frames.`, ms);
      }
    }
    prior = pose;
  }
  if (!different) fail('entrance-only', 'Move a part and give another visible part its own response.');
  return { ok: !issues.length, issues, frames: times.size, windows, maxSlip };
}
