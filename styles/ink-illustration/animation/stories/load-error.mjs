import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { loopBeat } from "../../../../animation/engine/physics.mjs";

const DURATION = 4600;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [469, 780];
const CONTACT = [1132, 906];

// Negative is toward the cart. Anticipation roll right, earnest roll left to kiss the bare axle, shared defeated ma hold, resigned roll away.
const travel = flow([
  [0, 0],
  [220, 0],
  [560, 24],
  [1480, -148],
  [2180, -144],
  [3128, -54],
  [3980, 0],
  [DURATION, 0],
]);
// Real weighted -5.8-deg cart recoil on axle contact, holding defeated ma with the wheel before settling smoothly before 68%.
const pitch = flow([
  [0, 0],
  [1460, 0],
  [1680, -5.8],
  [2160, -5.2],
  [2940, 0],
  [DURATION, 0],
]);
// Subtle contact wobble/lean on the wheel rim right at the axle kiss during the defeated ma hold.
const wheelLean = flow([
  [0, 0],
  [1460, 0],
  [1620, -2.5],
  [1840, 2.0],
  [2060, -0.7],
  [2220, 0],
  [DURATION, 0],
]);

/** The loose wheel is a tilted ellipse: its drawn details turn inside it, with subtle rim lean on axle contact. */
function rolling(travel, radius, lean) {
  const [cx, cy, rx, ry, tilt] = [1160, 796, 98, 130, 52.8];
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
        const la = (lean(ms) * Math.PI) / 180;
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
  key: "ink/load-error",
  style: "ink",
  name: "load-error",
  id: "A25",
  title: "A wheel came loose",
  src: "artwork/load-error-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 gives the loose wheel an anticipation rock before rolling left with matched perspective rotation to kiss the bare axle, jolting the cart -5.8 deg upward while both pause in a defeated wobble hold and the wheel rolls heavily away to rest.",
  means: "A loose wheel rocks slightly back, rolls earnestly along the floor to kiss its bare axle, jolts the heavy cart backward without catching, pauses defeated against the strut, and rolls heavily back to rest.",
  says: "After a slight anticipation roll back, the loose wheel rolls left to kiss the bare axle; the cart recoils -5.8 deg, both pause in defeated stillness as the wheel wobbles, and it rolls heavily back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and marks stay still and clear.",
  beats: [
    { at: 0, label: "Cart and loose wheel resting on the floor" },
    { at: 240, label: "Anticipation rock slightly right on the uneven floor" },
    { at: 560, label: "Loose wheel rolls earnestly left toward the bare axle" },
    { at: 1480, label: "Axle kiss — cart recoils -5.8 deg and axle mark pops" },
    { at: 1680, label: "Defeated ma hold — cart and wobbling wheel pause against the bare axle without catching" },
    { at: 2180, label: "Resigned roll home with slowing deceleration" },
    { at: 3980, label: "Wheel and cart settled still on the floor" },
  ],
  rig: {
    basePivot: HUB,
    actors: [
      { name: "wheel", islands: [2, 8], pivot: CONTACT },
      { name: "ground", islands: [9, 16, 17, 26, 27, 28, 36, 42, 44, 49], pivot: [700, 880], layer: "back" },
      { name: "mark-high", islands: [5, 10], pivot: [1105, 670] },
      { name: "mark-low", islands: [6, 14], pivot: [1272, 860] },
      { name: "mark-axle", islands: [11, 15], pivot: [948, 808] },
    ],
    cuts: [
      // The strokes on the floor under the cart stay when it bucks.
      { name: "floor-wheel", fromIsland: 0, polygon: [[355, 894], [650, 894], [650, 925], [355, 925]], layer: "back" },
      { name: "floor-axle", fromIsland: 0, polygon: [[715, 873], [868, 873], [900, 876], [935, 878], [935, 895], [715, 895]], layer: "back" },
      // The loose wheel without its floor stroke, which stays where it is.
      { name: "floor-loose", fromIsland: 2, polygon: [[1030, 897], [1300, 897], [1300, 925], [1030, 925]], maskOutFromBase: false, layer: "back" },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Pure grounded floor roll with matched perspective rotation and subtle contact wobble (zero popping shadow).
    move(ctx, "wheel", { x: travel });
    bend(stage, ctx, "wheel", [rolling(travel, 118, wheelLean)]);

    move(ctx, "base", { rotate: pitch });

    // Outer marks stay calmly at rest; mark-axle pops cleanly on axle kiss (before 65%).
    move(ctx, "mark-axle", {
      y: (ms) => loopBeat(ms, { at: 1480, out: 140, hold: 120, back: 420, amp: -5.5, easeOut: "soft", easeBack: "cinematic" }),
    });
  },
};
