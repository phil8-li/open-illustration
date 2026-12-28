import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";

const DURATION = 3400;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [625, 710];
const CONTACT = [1058, 802];

// Negative is toward the cart. Anticipation rock right, roll left to kiss the bare axle, shared defeated ma hold, heavy roll home.
const travel = flow([
  [0, 0],
  [160, 0],
  [440, 18],
  [1160, -82],
  [1820, -80],
  [2312, -34],
  [2960, 0],
  [DURATION, 0],
]);
// Crisp -6.2-deg cart recoil on axle kiss, holding a shared defeated ma with the wheel before settling cleanly before 68%.
const pitch = flow([
  [0, 0],
  [1140, 0],
  [1360, -6.2],
  [1800, -5.6],
  [2240, 0],
  [DURATION, 0],
]);
// Tiny contact rock around CONTACT during the defeated ma hold against the bare axle.
const wheelRock = flow([
  [0, 0],
  [1140, 0],
  [1280, -3.0],
  [1480, 2.2],
  [1720, 0],
  [DURATION, 0],
]);

/** The loose wheel is a tilted ellipse: its drawn details turn inside it, with subtle rim rock on axle kiss. */
function rolling(travel, radius, rock) {
  const [cx, cy, rx, ry, tilt] = [1043, 708, 81, 104, -34];
  const [px0, py0] = CONTACT;
  const c = Math.cos((tilt * Math.PI) / 180);
  const s = Math.sin((tilt * Math.PI) / 180);
  let last = -1;
  let co = 1;
  let si = 0;
  let lc = 1;
  let ls = 0;
  return {
    // Ink of the floor stroke that shares the outline goes back onto the ellipse, so the wheel is round.
    prepare(x, y) {
      const u = ((x - cx) * c + (y - cy) * s) / rx;
      const v = (-(x - cx) * s + (y - cy) * c) / ry;
      const r = Math.hypot(u, v);
      const k = r > 1.03 ? 1 / r : 1;
      return [u * k, v * k];
    },
    move([u, v], x, y, ms) {
      if (ms !== last) {
        const turn = travel((last = ms)) / radius;
        co = Math.cos(turn);
        si = Math.sin(turn);
        const la = (rock(ms) * Math.PI) / 180;
        lc = Math.cos(la);
        ls = Math.sin(la);
      }
      const nu = (u * co - v * si) * rx;
      const nv = (u * si + v * co) * ry;
      const wx = cx + nu * c - nv * s;
      const wy = cy + nu * s + nv * c;
      if (ls === 0 && lc === 1) return [wx, wy];
      const dx = wx - px0;
      const dy = wy - py0;
      return [px0 + dx * lc - dy * ls, py0 + dx * ls + dy * lc];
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
  rungWhy: "Rung 2 gives the loose wheel an anticipation rock before rolling left with matched perspective rotation to kiss the bare axle, tilting the cart -6.2 deg as both pause in a defeated rock hold and the wheel rolls heavily home while marks stay still.",
  means: "A loose wheel rocks back, rolls along the floor to kiss its bare axle, jolts the cart backward without catching, pauses defeated against the strut, and rolls heavily home while the marks remain still.",
  says: "After a slight anticipation roll right, the loose wheel rolls left to kiss the bare axle; the cart recoils -6.2 deg, both pause in defeated stillness as the wheel rocks, and it rolls heavily home while marks stay still.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and two ticks stay still and clear.",
  beats: [
    { at: 0, label: "Cart, loose wheel, and marks resting on the floor" },
    { at: 180, label: "Anticipation roll slightly right" },
    { at: 440, label: "Loose wheel rolls left toward the bare axle" },
    { at: 1160, label: "Axle kiss — cart recoils -6.2 deg and both hold a defeated pause" },
    { at: 1820, label: "No catch — wheel rolls heavily home along the floor" },
    { at: 2960, label: "Everything settled quietly at rest" },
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
      // The stroke on the floor under the axle stays when the cart bucks.
      { name: "floor-axle", fromIsland: 0, polygon: [[810, 768], [863, 768], [872, 776], [872, 790], [810, 790]], layer: "back" },
      // The loose wheel without its floor stroke, which stays where it is.
      { name: "floor-loose", fromIsland: 1, polygon: [[940, 786], [1012, 786], [1024, 797], [1024, 815], [940, 815]], maskOutFromBase: false, layer: "back" },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Pure grounded floor roll with matched perspective rotation and contact rock (zero popping shadow).
    move(ctx, "wheel", { x: travel });
    bend(stage, ctx, "wheel", [rolling(travel, 92, wheelRock)]);

    move(ctx, "base", { rotate: pitch });

    // Marks stay still in place (never travel with the wheel).
  },
};
