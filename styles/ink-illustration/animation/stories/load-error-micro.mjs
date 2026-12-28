import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";

const DURATION = 3400;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [625, 710];
const CONTACT = [1058, 802];

// Act I: brief try (-16u left); Act II: loose wheel rolls decisively right (+84u) into defeated ma; Act III: finishes cleanly before 2860 ms (< 88%).
const travel = flow([
  [0, 0],
  [140, 0],
  [400, -16],
  [920, 56],
  [1240, 84],
  [1920, 82],
  [2312, 38],
  [2860, 0],
  [DURATION, 0],
]);
// Act I: brief lift back (-4 deg); Act II: unmistakable defeated nose-down slump (+11.5 deg) held through ma; Act III: clean return by 2860 ms.
const pitch = flow([
  [0, 0],
  [140, 0],
  [400, -4.0],
  [980, 11.5],
  [1240, 11.5],
  [1920, 11.0],
  [2312, 5.2],
  [2860, 0],
  [DURATION, 0],
]);
// Damped precession wobble (+/-9 deg) around CONTACT as the rolling wheel loses energy.
const wheelWobble = flow([
  [0, 0],
  [740, 0],
  [1020, 9.0],
  [1260, -6.2],
  [1500, 3.4],
  [1720, -1.2],
  [1920, 0],
  [DURATION, 0],
]);

/** The loose wheel is a tilted ellipse: its drawn details turn inside it, with damped wobble on roll-out. */
function rolling(travel, radius, wobble) {
  const [cx, cy, rx, ry, tilt] = [1043, 708, 81, 104, -34];
  const [px0, py0] = CONTACT;
  const c = Math.cos((tilt * Math.PI) / 180);
  const s = Math.sin((tilt * Math.PI) / 180);
  let last = -1;
  let co = 1;
  let si = 0;
  let lc = 1;
  let ls = 0;
  let active = 0;
  return {
    // Ink of the floor stroke that shares the outline goes back onto the ellipse while rolling, and returns cleanly at rest.
    prepare(x, y) {
      const u = ((x - cx) * c + (y - cy) * s) / rx;
      const v = (-(x - cx) * s + (y - cy) * c) / ry;
      const r = Math.hypot(u, v);
      const k = r > 1.03 ? 1 / r : 1;
      return [u * k, v * k];
    },
    move([u, v], x, y, ms) {
      if (ms !== last) {
        const tr = travel((last = ms));
        const wb = wobble(ms);
        const turn = tr / radius;
        co = Math.cos(turn);
        si = Math.sin(turn);
        const la = (wb * Math.PI) / 180;
        lc = Math.cos(la);
        ls = Math.sin(la);
        active = Math.min(1, (Math.abs(tr) + Math.abs(wb) * 4) / 6);
      }
      if (!active) return [x, y];
      const nu = (u * co - v * si) * rx;
      const nv = (u * si + v * co) * ry;
      let wx = cx + nu * c - nv * s;
      let wy = cy + nu * s + nv * c;
      if (ls !== 0 || lc !== 1) {
        const dx = wx - px0;
        const dy = wy - py0;
        wx = px0 + dx * lc - dy * ls;
        wy = py0 + dx * ls + dy * lc;
      }
      return active >= 1 ? [wx, wy] : [x + (wx - x) * active, y + (wy - y) * active];
    },
  };
}

export default {
  key: "ink/load-error-micro",
  style: "ink",
  name: "load-error-micro",
  id: "A29",
  title: "One wheel off",
  src: "artwork/load-error-micro-v3.svg",
  format: "micro-spot",
  rung: 2,
  rungWhy: "Rung 2 opens with a brief hopeful lift before the little cart slumps decisively nose-down (+11.5 deg) while its loose wheel rolls away right (+84u) with damped wobble into a defeated ma hold and settles cleanly before 88%.",
  means: "The cart makes a brief lift before giving way in a heavy nose-down slump while the loose wheel rolls decisively away right with damped wobble into a defeated stillness before returning home.",
  says: "After a brief lift, the cart slumps decisively nose-down while its loose wheel rolls away right with damped wobble into a defeated ma hold before returning calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and two ticks stay still and clear.",
  beats: [
    { at: 0, label: "Cart, loose wheel, and marks resting on the floor" },
    { at: 140, label: "Brief hopeful lift back as the loose wheel nudges left" },
    { at: 540, label: "Cart slumps decisively nose-down as the wheel rolls away right" },
    { at: 1020, label: "Damped wobble settles the wheel into a defeated ma hold" },
    { at: 1920, label: "Heavy monotonic return home" },
    { at: 2860, label: "Everything settled quietly at rest" },
  ],
  rig: {
    basePivot: HUB,
    actors: [
      { name: "wheel", islands: [1, 4], pivot: CONTACT },
      { name: "ground", islands: [9, 10, 11, 12], pivot: [750, 795], layer: "back" },
      { name: "tick-near", islands: [5], pivot: [1140, 690] },
      { name: "tick-far", islands: [8], pivot: [1174, 682] },
    ],
    cuts: [
      // The stroke on the floor under the axle stays when the cart slumps.
      { name: "floor-axle", fromIsland: 0, polygon: [[810, 768], [863, 768], [872, 776], [872, 790], [810, 790]], layer: "back" },
      // The loose wheel without its floor stroke, which stays where it is.
      { name: "floor-loose", fromIsland: 1, polygon: [[940, 786], [1012, 786], [1024, 797], [1024, 815], [940, 815]], maskOutFromBase: false, layer: "back" },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Grounded floor roll with matched perspective rotation and damped wobble (zero popping shadow).
    move(ctx, "wheel", { x: travel });
    bend(stage, ctx, "wheel", [rolling(travel, 92, wheelWobble)]);

    move(ctx, "base", { rotate: pitch });

    // Keep outer wobble ticks clear outside the rolling wheel's right rim (zero tire-over-tick collision).
    move(ctx, "tick-near", { x: travel });
    move(ctx, "tick-far", { x: travel });
  },
};
