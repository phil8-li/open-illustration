/** Gesture is a spatial pressure model, not a random width envelope. The two
 * bristle bundles respond to the same turn at different times. */
import measurements from './data/gold-stroke-measurements.json' with { type:'json' };
import { interpolate } from './brush-synthetic.mjs';
import { add, area, flatten, normal, repair, sub, toPath, union, unit } from './geometry.mjs';

const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => clamp(t) ** 2 * (3 - 2*clamp(t));
export const calibration = family => measurements.fit[family] ?? measurements.fit.compact;

// Omit the last fraction of a closed centreline. The filled stroke itself
// remains a closed even-odd contour. Do not break it at every corner.
function openGesture(path, fraction) {
  if (!path.closed || !(fraction > 0 && fraction < 1)) throw new RangeError('open needs a closed gesture and a fraction in (0,1)');
  const { samples } = path;
  path.closed = false;
  path.length *= 1 - fraction;
  const index = samples.findIndex(row => row.s >= path.length);
  const next = index < 0 ? samples[0] : samples[index];
  if (index >= 0) samples.length = index;
  const prev = samples.at(-1);
  const v = unit(sub(next.p, prev.p));
  samples.push({ p:add(prev.p,v,path.length-prev.s), n:normal(v), angle:0, s:path.length });
  samples[0].angle = 0;
  samples[0].n = normal(unit(sub(samples[1].p,samples[0].p)));
  for (const row of samples) row.t = row.s / path.length;
}

export function gesture(path, stroke, family, width) {
  if (stroke.open != null) openGesture(path, stroke.open);
  const { samples, length, closed } = path;
  const { light, swell, drag, slit } = calibration(family);
  const profile = [stroke.width ?? width].flat();
  const explicit = profile.length > 1;
  // A supplied profile already carries a landing and a lift. Preserve blunt
  // micro ends and skip double taper on short, angled dabs.
  const taper = explicit ? (family === 'micro-spot' ? .18 : .38) : 1;
  const endLoad = 1 - (1-light)*taper;
  const radius = Math.min(length*.22, width*3.2);
  const delta = (a,b) => {
    const d = Math.abs(a-b);
    return closed ? Math.min(d, length-d) : d;
  };
  const turns = samples.filter(row => Math.abs(row.angle) > .003);
  const knots = samples.map(({s,t,n}) => {
    // Slow before a corner or planted contact. Angle is integrated over an
    // arc-length window, so splitting a Bézier does not create a new swell.
    const turn = turns.reduce((sum,row) => sum + row.angle*smooth(1-delta(s,row.s)/radius),0);
    const contact = Math.max(0,...(stroke.contact ?? []).map(u => smooth(1-delta(s,u*length)/radius)));
    const brake = Math.max(contact,clamp(Math.abs(turn)*1.25));
    const speed = (1 - .57*brake) * (1 + drag*Math.abs(n[1])*.6);
    // Rolling the nib around a turn already adds ink area. Reserve the full
    // swell for a planted contact; knees and notches need much less.
    const gain = explicit ? .25 : .55;
    const load = (swell-1) * Math.max(contact, gain * brake / Math.max(1,Math.abs(turn)));
    const blend = closed ? smooth(1 - (length-s)/radius) : 0;
    const target = (1-blend)*interpolate(profile,t) + blend*profile[0];
    const pressure = target * (1 + load) / Math.sqrt(speed + brake*.55);
    return { pressure, speed, turn };
  });
  // Integrate a short memory along each edge. Warm up the closed loop once
  // to avoid an abrupt change in pressure at its start point.
  let left = knots[0].pressure, right = left;
  for (let i = closed ? -samples.length : 0; i < samples.length; i++) {
    const row = samples.at(i), { pressure, speed, turn } = knots.at(i);
    const { t, s } = row;
    const step = s ? s - samples.at(i-1).s : length - samples.at(-1).s;
    const pull = (load,lag) => load + (pressure-load)*(1-Math.exp(-step/(width*lag*speed)));
    left = pull(left,.28); right = pull(right,.74);
    const shoulder = drag * (Math.tanh(turn) + .42*row.n[0]);
    const wet = closed ? 1 : endLoad + (1-endLoad)*smooth(s/radius);
    const run = Math.min(radius*1.4,length*.26);
    const dry = offset => closed ? 1 : endLoad + (1-endLoad)*smooth((length-s-offset)/run);
    const lift = closed ? 0 : smooth((s-length+run)/run);
    // The exposed side catches, separates and lifts first. A single cut-in
    // leads into the release; the trailing edge stays loaded a little longer.
    const breakup = smooth((lift-.15)/.32)*(1-smooth((lift-.47)/.28));
    row.left = left*.5 * wet * dry(.22*run) * (1 + shoulder - drag*breakup - .26*lift*taper);
    row.right = right*.5 * wet * dry(-.16*run) * (1 - shoulder + .09*lift*taper);
    row.speed = speed;
  }
  return { source:'gesture', profile:samples, slits:[], slit:slit*width };
}

/** Offset both the painted ink and any solid occluder. Normalize winding,
 * sweep a round shoulder at convex turns, then discard folded inner lobes.
 * This is a moving destination-out mask, never paper-coloured ink. */
export function breathingMask({ ink, silhouette }, gap) {
  const shape = union(flatten(ink), silhouette ? flatten(silhouette) : []);
  const rings = shape.map(ring => ring.flatMap((p,i) => {
    const before = unit(sub(p,ring.at(i-1))), after = unit(sub(ring[(i+1)%ring.length],p));
    const a = Math.atan2(-before[0],before[1]), b = Math.atan2(-after[0],after[1]);
    const turn = Math.atan2(Math.sin(b-a),Math.cos(b-a));
    const steps = Math.max(1,Math.ceil(turn/.28));
    return Array.from({length:steps+1},(_,j) => {
      const angle = a+turn*j/steps;
      return add(p,[Math.cos(angle),Math.sin(angle)],gap);
    });
  }));
  return toPath(repair(rings.filter(r => Math.abs(area(r)) > .01)));
}
