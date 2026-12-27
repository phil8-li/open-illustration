import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 3400;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [625, 710];
const CONTACT = [1058, 802];

// Negative is toward the cart. The wheel is back home from 3250 ms.
const travel = flow([[0, 0], [280, 0], [640, 96], [780, 100], [1080, 0], [1260, -70], [1460, -8], [1680, 38], [1900, 52], [2250, 10], [2550, 48], [2950, -12], [3250, 0]]);
const hop = flow([[0, 0], [1060, 0], [1170, -66], [1270, -28], [1460, -100], [1690, 0], [1810, -30], [1930, 0]]);
const tip = flow([[0, 0], [140, -8], [280, 0], [640, 14], [780, 16], [1000, -15], [1180, -22], [1270, -6], [1460, 24], [1690, -6], [1810, 10], [2000, -20], [2200, 17], [2400, -13], [2600, 9], [2820, -6], [3040, 3], [3250, 0]]);
// Negative lifts the bare axle. The handle answers 120 ms late.
const pitch = flow([[0, 0], [640, 0], [980, 1.5], [1230, 0], [1360, -12], [1570, 3], [1770, -5], [1990, 2.2], [2230, -1.4], [2500, 0.7], [2850, 0]]);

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
  rungWhy: "Rung 2 rolls, hops and wobbles the drawn loose wheel with its details turning in perspective, kicks the drawn cart about its hub, and adds sparks, dust and floor strokes.",
  means: "A tiny wheel takes one heroic hop at the axle, bonks into it and wobbles away.",
  says: "The wheel backs up, charges, hops and bonks; the cart bucks and the wheel spins down on its edge.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and two ticks stay still and clear.",
  beats: [
    { at: 0, label: "A loose wheel spots the axle" },
    { at: 640, label: "Backing up" },
    { at: 1080, label: "Charge and hop" },
    { at: 1280, label: "BONK: the cart jumps" },
    { at: 1690, label: "Bounced off" },
    { at: 2200, label: "Wobble, wobble" },
    { at: 3000, label: "Back where it began" },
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
    const squash = flow([[0, 1], [660, 1], [780, 0.84], [900, 1], [1240, 1.05], [1280, 0.68], [1400, 1.1], [1650, 1], [1720, 0.8], [1830, 1.06], [2000, 0.84], [2200, 1.07], [2400, 0.9], [2600, 1.03], [2900, 1]]);
    const tall = flow([[0, 1], [660, 1], [780, 0.9], [1100, 1.06], [1280, 1.1], [1450, 0.96], [1690, 1], [1730, 0.83], [1850, 1.05], [2000, 1]]);
    move(ctx, "wheel", { x: travel, y: hop, rotate: tip, scaleX: squash, scaleY: tall });
    bend(stage, ctx, "wheel", [rolling(travel, 92)]);

    move(ctx, "base", { rotate: pitch });
    const flop = (ms) => (pitch(Math.max(0, ms - 120)) - pitch(ms)) * 0.45;
    bend(stage, ctx, "base", carried(HUB, { rotate: flop }, (x, y) => Math.max(0, Math.min(1, (450 - y) / 100)) * Math.max(0, Math.min(1, (470 - x) / 80))));

    [["tick-near", 30, -26, 0.8], ["tick-far", 44, -8, 0.9]].forEach(([name, dx, dy, follow], i) => {
      const flick = flow([[0, 0], [140 + i * 60, 0.9], [360, 0], [1100, 0.8], [1360 + i * 70, 1.6], [1650, 0.1], [1850, 0.8], [2150, 0], [2500, 0.4], [3100, 0]]);
      move(ctx, name, { x: (ms) => dx * flick(ms) + travel(Math.max(0, ms - 60 - i * 40)) * follow, y: (ms) => dy * flick(ms) + hop(Math.max(0, ms - 60 - i * 40)) * follow });
    });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [1062, 826], width: 180, travel, lift: (ms) => -hop(ms) / 95, show: (ms) => Math.min(1, (Math.abs(travel(ms)) + Math.abs(hop(ms))) / 45), strokes: 2 });
    mountContactShadow(stage, ctx, { at: [850, 820], width: 160, show: (ms) => Math.max(0, Math.min(1, -pitch(ms) / 4)), strokes: 2 });
    particles(stage, ctx, { preset: "spark", origin: [910, 745], spread: [14, 24], count: 9, birth: 1275, life: 300, seed: 4 });
    particles(stage, ctx, { preset: "dust", origin: [880, 795], spread: [60, 14], count: 9, birth: 1280, life: 460, wind: -500, seed: 6 });
    particles(stage, ctx, { preset: "dust", origin: [1100, 806], spread: [70, 8], count: 8, birth: 1690, life: 420, seed: 8 });
  },
};
