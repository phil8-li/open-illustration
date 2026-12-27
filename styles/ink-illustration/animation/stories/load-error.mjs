import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { loopBeat } from "../../../../animation/engine/physics.mjs";

const DURATION = 4600;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [469, 780];
const CONTACT = [1132, 906];

// Negative is toward the cart. Grounded floor roll to meet the bare axle (131u gap), then a calm monotonic roll home.
const travel = flow([
  [0, 0],
  [320, 0],
  [1640, -142],
  [2020, -138],
  [3128, -46],
  [3960, 0],
  [DURATION, 0],
]);
// Subtle weighted 1.6-deg give on axle contact, settling cleanly well before 65%.
const pitch = flow([
  [0, 0],
  [1580, 0],
  [1840, -1.6],
  [2340, -0.4],
  [2820, 0],
  [DURATION, 0],
]);

/** The loose wheel is a tilted ellipse: its drawn details turn inside it, so the outline stays a wheel. */
function rolling(travel, radius) {
  const [cx, cy, rx, ry, tilt] = [1160, 796, 98, 130, 52.8];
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
  key: "ink/load-error",
  style: "ink",
  name: "load-error",
  id: "A25",
  title: "A wheel came loose",
  src: "artwork/load-error-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 rolls the loose wheel smoothly along the floor with matched perspective rotation to touch the bare axle, gives the heavy handcart a subtle 1.6-deg shift, and rolls the wheel calmly back to rest.",
  means: "A loose wheel rolls smoothly along the floor to meet its bare axle, nudges the cart slightly without catching, and rolls calmly back where it rests.",
  says: "The loose wheel rolls along the floor with matched rotation to gently touch the axle; the cart gives slightly and the wheel rolls calmly back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and marks stay still and clear.",
  beats: [
    { at: 0, label: "Cart and loose wheel resting on the floor" },
    { at: 420, label: "The wheel rolls smoothly left toward the bare axle" },
    { at: 1660, label: "Gentle contact — wheel touches the axle and the cart gives 1.6 deg" },
    { at: 2140, label: "No catch — the wheel rolls calmly back along the floor" },
    { at: 3920, label: "Wheel and cart settled still on the floor" },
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
    // Pure grounded floor roll (zero hop, zero squash/stretch, rotation matches horizontal travel).
    move(ctx, "wheel", { x: travel });
    bend(stage, ctx, "wheel", [rolling(travel, 118)]);

    move(ctx, "base", { rotate: pitch });

    // Outer marks stay calmly at rest; mark-axle gives one <=4u contact pulse on touch (before 65%).
    move(ctx, "mark-axle", {
      y: (ms) => loopBeat(ms, { at: 1640, out: 160, hold: 120, back: 440, amp: -4.0, easeOut: "soft", easeBack: "cinematic" }),
    });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [1140, 930],
      width: 220,
      travel,
      lift: () => 0,
      show: (ms) => Math.min(1, Math.abs(travel(ms)) / 35) * 0.65,
      strokes: 2,
    });
  },
};
