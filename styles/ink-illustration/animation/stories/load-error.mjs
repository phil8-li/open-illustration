import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";

const DURATION = 4600;
// The hub of the wheel that is still on, and the floor contact of the loose one.
const HUB = [469, 780];
const CONTACT = [1132, 906];

// Act I: brief hopeful try (-22u left); Act II: wheel rolls decisively away right (+64u) into defeated ma; Act III: heavy return well before 88%.
const travel = flow([
  [0, 0],
  [180, 0],
  [560, -22],
  [1160, 44],
  [1680, 64],
  [2480, 62],
  [3128, 28],
  [3900, 0],
  [DURATION, 0],
]);
// Act I: brief lift back (-4.2 deg); Act II: unmistakable defeated nose-down slump (+10 deg) held through ma; Act III: heavy return.
const pitch = flow([
  [0, 0],
  [180, 0],
  [560, -4.2],
  [1240, 10.0],
  [1720, 10.0],
  [2480, 9.6],
  [3128, 4.4],
  [3900, 0],
  [DURATION, 0],
]);
// Damped precession wobble (+/-8 deg) around floor contact as the rolling loose wheel loses momentum.
const wheelWobble = flow([
  [0, 0],
  [900, 0],
  [1220, 8.0],
  [1500, -5.8],
  [1780, 3.2],
  [2060, -1.2],
  [2320, 0],
  [DURATION, 0],
]);

/** The loose wheel is a tilted ellipse: its drawn details turn inside it, with damped wobble on roll-out. */
function rolling(travel, radius, wobble) {
  const [cx, cy, rx, ry, tilt] = [1160, 796, 98, 130, 52.8];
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
  key: "ink/load-error",
  style: "ink",
  name: "load-error",
  id: "A25",
  title: "A wheel came loose",
  src: "artwork/load-error-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 opens with a brief hopeful lift before the wheelbarrow slumps heavily nose-down (+10 deg) while the loose wheel rolls decisively away right (+64u) with damped wobble into a defeated ma hold before returning calmly to rest.",
  means: "The cart makes a brief hopeful lift as its loose wheel nudges back, then gives way in a heavy nose-down slump while the loose wheel rolls decisively away with damped wobbles into a defeated stillness before returning home.",
  says: "After a brief hopeful lift, the wheelbarrow slumps heavily nose-down while the loose wheel rolls away right with damped wobbles into a defeated ma hold before settling calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and marks stay still and clear.",
  beats: [
    { at: 0, label: "Cart and loose wheel resting on the floor" },
    { at: 180, label: "Brief hopeful lift back as the loose wheel nudges left" },
    { at: 760, label: "Barrow slumps heavily nose-down as the loose wheel rolls decisively away right" },
    { at: 1220, label: "Damped wobble settles the rolling wheel into a defeated ma hold" },
    { at: 2480, label: "Heavy monotonic return to rest" },
    { at: 3900, label: "Wheel and cart settled still on the floor" },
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
      // The strokes on the floor under the cart stay when it slumps.
      { name: "floor-wheel", fromIsland: 0, polygon: [[355, 894], [650, 894], [650, 925], [355, 925]], layer: "back" },
      { name: "floor-axle", fromIsland: 0, polygon: [[715, 873], [868, 873], [900, 876], [935, 878], [935, 895], [715, 895]], layer: "back" },
      // The loose wheel without its floor stroke, which stays where it is.
      { name: "floor-loose", fromIsland: 2, polygon: [[1030, 897], [1300, 897], [1300, 925], [1030, 925]], maskOutFromBase: false, layer: "back" },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Grounded floor roll with matched perspective rotation and damped wobble (zero popping shadow).
    move(ctx, "wheel", { x: travel });
    bend(stage, ctx, "wheel", [rolling(travel, 118, wheelWobble)]);

    move(ctx, "base", { rotate: pitch });

    // Keep wheel-edge marks clear of the rolling tire rim and let the axle mark dip subtly with the slumping strut.
    move(ctx, "mark-high", { x: travel });
    move(ctx, "mark-low", { x: travel });
    move(ctx, "mark-axle", {
      y: flow([
        [0, 0],
        [560, -6],
        [1240, 26],
        [2480, 25],
        [3128, 11],
        [3900, 0],
        [DURATION, 0],
      ]),
    });
  },
};
