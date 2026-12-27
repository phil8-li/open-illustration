import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 3400;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [625, 710];
const CONTACT = [1058, 802];

// Negative is toward the cart. Grounded floor roll to one gentle axle touch, then a calm roll home.
const travel = flow([
  [0, 0],
  [240, 0],
  [1240, -68],
  [1560, -64],
  [2340, -22],
  [2920, 0],
  [DURATION, 0],
]);
// Subtle 1.8-deg weighted give on contact, settled well before 65%.
const pitch = flow([
  [0, 0],
  [1180, 0],
  [1420, -1.8],
  [1840, -0.4],
  [2180, 0],
  [DURATION, 0],
]);

/** The loose wheel is a tilted ellipse: its drawn details turn inside it, so the outline stays a wheel. */
function rolling(travel, radius) {
  const [cx, cy, rx, ry, tilt] = [1043, 708, 81, 104, -34];
  const c = Math.cos((tilt * Math.PI) / 180);
  const s = Math.sin((tilt * Math.PI) / 180);
  let last = -1;
  let co = 1;
  let si = 0;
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
      }
      const nu = (u * co - v * si) * rx;
      const nv = (u * si + v * co) * ry;
      return [cx + nu * c - nv * s, cy + nu * s + nv * c];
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
  rungWhy: "Rung 2 rolls the loose wheel smoothly along the floor with matched perspective rotation for one light touch on the axle, gives the cart a 1.8-deg shift, and rolls the wheel calmly home while the marks remain still.",
  means: "A loose wheel rolls smoothly along the floor to touch its bare axle, nudges the cart lightly without catching, and rolls calmly back to rest.",
  says: "The loose wheel rolls along the floor with matched rotation for one gentle axle touch; the cart gives slightly and the wheel rolls calmly home while the marks stay still.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and two ticks stay still and clear.",
  beats: [
    { at: 0, label: "Cart, loose wheel, and marks resting on the floor" },
    { at: 320, label: "The wheel rolls smoothly left toward the bare axle" },
    { at: 1260, label: "One gentle touch — the cart gives 1.8 deg" },
    { at: 1620, label: "No catch — the wheel rolls calmly back along the floor" },
    { at: 2920, label: "Everything settled quietly at rest" },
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
    // Pure grounded floor roll (zero hop, zero squash/stretch, rotation matches horizontal travel).
    move(ctx, "wheel", { x: travel });
    bend(stage, ctx, "wheel", [rolling(travel, 92)]);

    move(ctx, "base", { rotate: pitch });

    // Marks stay still in place (never travel with the wheel).

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [1062, 826],
      width: 175,
      travel,
      lift: () => 0,
      show: (ms) => Math.min(1, Math.abs(travel(ms)) / 30) * 0.62,
      strokes: 2,
    });
  },
};
