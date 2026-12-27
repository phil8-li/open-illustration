import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles, smear } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 4600;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [469, 780];
const CONTACT = [1132, 906];

// Negative is toward the cart. The wheel is back home from 4400 ms.
const travel = flow([[0, 0], [430, 0], [900, 92], [1060, 96], [1500, -30], [1720, -122], [1960, -40], [2200, 24], [2480, 46], [2850, 8], [3200, 58], [3650, 40], [4100, -12], [4400, 0]]);
const hop = flow([[0, 0], [1470, 0], [1610, -70], [1720, -30], [1950, -104], [2200, 0], [2340, -34], [2480, 0]]);
const tip = flow([[0, 0], [180, -6], [360, 2], [430, 0], [900, 12], [1060, 14], [1400, -14], [1620, -22], [1720, -8], [1950, 24], [2200, -4], [2340, 8], [2540, -18], [2780, 16], [3020, -12], [3260, 9], [3520, -6], [3800, 3], [4100, -5], [4420, 0]]);
// Negative lifts the bare axle. The handle answers 140 ms late.
const pitch = flow([[0, 0], [900, 0], [1400, 1.2], [1700, 0], [1830, -9.5], [2060, 2.6], [2280, -4], [2520, 1.8], [2800, -1.2], [3150, 0.6], [3500, 0]]);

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
  rungWhy: "Rung 2 rolls, hops and wobbles the drawn loose wheel with its details turning in perspective, kicks the drawn cart about its hub, and adds dust, sparks, speed bristles and floor strokes.",
  means: "A plucky wheel charges at its handcart to climb back on, bonks into the axle and staggers home.",
  says: "The wheel sizes up the axle, winds back, charges, hops and bonks; the cart bucks, and the wheel wobbles home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and marks stay still and clear.",
  beats: [
    { at: 0, label: "The wheel eyes the bare axle" },
    { at: 900, label: "Winding back for a run-up" },
    { at: 1500, label: "Charge, and a hopeful hop" },
    { at: 1750, label: "BONK: the cart bucks on its one wheel" },
    { at: 2200, label: "A bouncy, undignified landing" },
    { at: 2900, label: "Wobbling like a dropped coin" },
    { at: 4100, label: "Rolling home, ready to try again" },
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
    const squash = flow([[0, 1], [900, 1], [1050, 0.88], [1180, 1], [1680, 1.04], [1730, 0.74], [1850, 1.08], [2150, 1], [2220, 0.82], [2340, 1.05], [2540, 0.86], [2780, 1.06], [3020, 0.9], [3260, 1.04], [3520, 0.96], [3900, 1]]);
    const tall = flow([[0, 1], [900, 1], [1050, 0.93], [1500, 1.04], [1730, 1.08], [1900, 0.97], [2200, 1], [2240, 0.86], [2360, 1.04], [2500, 1]]);
    move(ctx, "wheel", { x: travel, y: hop, rotate: tip, scaleX: squash, scaleY: tall });
    bend(stage, ctx, "wheel", [rolling(travel, 118)]);

    move(ctx, "base", { rotate: pitch });
    const flop = (ms) => (pitch(Math.max(0, ms - 140)) - pitch(ms)) * 0.5;
    bend(stage, ctx, "base", carried(HUB, { rotate: flop }, (x, y) => Math.max(0, Math.min(1, (430 - y) / 180)) * Math.max(0, Math.min(1, (470 - x) / 100))));

    // The motion ticks trail the wheel; those beside the axle duck and burst out at the bonk.
    [["mark-high", 34, -40, 0.75], ["mark-low", 38, 4, 0.9]].forEach(([name, dx, dy, follow]) => {
      const flick = flow([[0, 0], [180, 0.8], [430, 0], [1000, -0.5], [1500, 0.9], [1830, 1.3], [2100, 0.1], [2300, 0.7], [2600, 0], [3200, 0.3], [3800, 0]]);
      move(ctx, name, { x: (ms) => dx * flick(ms) + travel(Math.max(0, ms - 70)) * follow, y: (ms) => dy * flick(ms) + hop(Math.max(0, ms - 70)) * follow });
    });
    const burst = flow([[0, 0], [1700, 0], [1840, 1], [2050, 0.55], [2400, 0]]);
    const seen = flow([[0, 1], [1100, 1], [1300, 0], [1710, 0], [1750, 1], [2300, 1], [2420, 0], [4150, 0], [4400, 1], [4600, 1]]);
    move(ctx, "mark-axle", { x: (ms) => 4 * burst(ms), y: (ms) => -96 * burst(ms), scaleX: (ms) => 1 + burst(ms) * 0.7, scaleY: (ms) => 1 + burst(ms) * 0.7, opacity: seen });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [1140, 930], width: 230, travel, lift: (ms) => -hop(ms) / 100, show: (ms) => Math.min(1, (Math.abs(travel(ms)) + Math.abs(hop(ms))) / 50) });
    mountContactShadow(stage, ctx, { at: [850, 932], width: 210, show: (ms) => Math.max(0, Math.min(1, -pitch(ms) / 4)), strokes: 2 });
    smear(stage, ctx, { of: (ms) => [1275 + travel(ms), 770 + hop(ms)], at: 1150, dur: 600, bristles: 4, threshold: 0.45 });
    particles(stage, ctx, { preset: "spark", origin: [955, 790], spread: [16, 30], count: 9, birth: 1735, life: 300, seed: 4 });
    particles(stage, ctx, { preset: "dust", origin: [910, 880], spread: [60, 20], count: 10, birth: 1740, life: 480, wind: -500, seed: 6 });
    particles(stage, ctx, { preset: "dust", origin: [1185, 905], spread: [90, 8], count: 8, birth: 2200, life: 420, seed: 8 });
    particles(stage, ctx, { preset: "dust", origin: [1185, 905], spread: [60, 8], count: 6, birth: 1470, life: 380, wind: 260, seed: 12 });
  },
};
