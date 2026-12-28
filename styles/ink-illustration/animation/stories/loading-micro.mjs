import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01 } from "../../../../animation/engine/physics.mjs";

const DURATION = 3800;
// The pivot of the timer and its two heels.
const PIVOT = [700, 915];
const LEFT_HEEL = [528, 908];
const RIGHT_HEEL = [848, 934];

// Grounded heel-pivot -10.8-deg tilt upright by F2, holds straight while sand progressively drains across F3-F6, then settles calmly home.
const angle = flow([
  [0, 0],
  [120, 0],
  [520, -10.8],
  [2340, -10.5],
  [2584, -6.4],
  [3260, 0],
  [DURATION, 0],
]);

/** Where the point `p` of the timer is when it turns cleanly on its grounded heel (zero hop). */
function world([x, y], ms) {
  const deg = angle(ms);
  const [cx, cy] = deg < 0 ? LEFT_HEEL : RIGHT_HEEL;
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
}

export default {
  key: "ink/loading-micro",
  style: "ink",
  name: "loading-micro",
  id: "A28",
  title: "A moment to wait",
  src: "artwork/loading-micro-v3.svg",
  format: "micro-spot",
  rung: 2,
  rungWhy: "Rung 2 pivots the grounded micro hourglass -10.8 deg upright on its heel by F2 and visibly, progressively drains the gravity-leveled upper sand into a rising, widening lower mound across F3-F6 before settling calmly home.",
  means: "A small grounded hourglass rights itself upright on its heel and visibly drains its gravity-leveled upper sand through a steady trickle onto a progressively rising lower mound, pausing as the last grain lands before settling calmly home.",
  says: "Grounded on its heel, the hourglass rights itself upright as gravity-leveled upper sand visibly drains down a crisp trickle onto a progressively rising lower mound before settling calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, drop and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Small hourglass grounded at rest with sand poised at the neck" },
    { at: 120, label: "Pivots -10.8 deg upright on its grounded heel" },
    { at: 640, label: "Upper sand begins visibly draining down a crisp vertical trickle" },
    { at: 1360, label: "Progressive pour deepens upper funnel as the lower mound rises and spreads" },
    { at: 1840, label: "Final grains land into a calm settled mound ma" },
    { at: 2340, label: "Hourglass settles monotonically home" },
  ],
  rig: {
    basePivot: PIVOT,
    actors: [
      { name: "timer", islands: [0, 6, 7, 8], pivot: PIVOT },
      { name: "sand-top", parent: "timer", islands: [2], pivot: [745, 440] },
      { name: "mound", parent: "timer", islands: [1], pivot: [690, 850] },
      { name: "drop", parent: "timer", islands: [4], pivot: [712, 586] },
      { name: "tick-long", parent: "timer", islands: [3], pivot: [512, 242] },
      { name: "tick-short", parent: "timer", islands: [5], pivot: [508, 290] },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    move(ctx, "timer", {
      x: (ms) => world(PIVOT, ms)[0] - PIVOT[0],
      y: (ms) => world(PIVOT, ms)[1] - PIVOT[1],
      rotate: angle,
    });

    // Drop falls cleanly during the progressive pour and returns monotonically via opacity (zero scaleX/scaleY).
    const dropY = flow([
      [0, 0],
      [240, 88],
      [340, -24],
      [680, -14],
      [1440, 94],
      [1580, -24],
      [2240, 82],
      [2380, -22],
      [2584, -18],
      [3240, 0],
      [DURATION, 0],
    ]);
    const dropOpacity = flow([
      [0, 1],
      [140, 1],
      [240, 0],
      [380, 0],
      [560, 1],
      [1320, 1],
      [1440, 0],
      [1580, 0],
      [1720, 1],
      [2120, 1],
      [2240, 0],
      [2520, 0],
      [2960, 1],
      [DURATION, 1],
    ]);
    move(ctx, "drop", { y: dropY, opacity: dropOpacity });

    // Exact horizontal gravity leveling (sand-top rest edge is +6.2 deg, mound rest base is +10.5 deg -> already level at -10.8 deg!) + progressive funnel drainage F3->F4->F5->F6.
    const levelTop = (ms) => 0.45 * Math.tan((angle(Math.max(0, ms - 60)) * Math.PI) / 180);
    const sloshMound = (ms) => 0.35 * Math.tan(((angle(ms) - angle(Math.max(0, ms - 90))) * Math.PI) / 180);
    const dip = flow([
      [0, 0],
      [560, 0],
      [912, 16],
      [1368, 44],
      [1824, 72],
      [2280, 70],
      [2584, 42],
      [3240, 0],
      [DURATION, 0],
    ]);
    bend(stage, ctx, "sand-top", [
      { amount: levelTop, shape: (x, y) => [0, -(x - 748) * clamp01((525 - y) / 85)] },
      {
        amount: dip,
        shape: (x, y) => {
          const k = clamp01((528 - y) / 85);
          return [-(x - 730) * 0.0052 * k, k * (0.6 + 0.4 * Math.exp(-(((x - 738) / 72) ** 2)))];
        },
      },
    ]);

    const crest = flow([
      [0, 0],
      [600, 0],
      [912, -14],
      [1368, -36],
      [1824, -58],
      [2280, -56],
      [2584, -32],
      [3240, 0],
      [DURATION, 0],
    ]);
    const spread = flow([
      [0, 0],
      [600, 0],
      [912, 6],
      [1368, 15],
      [1824, 24],
      [2280, 23],
      [2584, 13],
      [3240, 0],
      [DURATION, 0],
    ]);
    const height = (y) => clamp01((862 - y) / 115);
    bend(stage, ctx, "mound", [
      { amount: sloshMound, shape: (x, y) => [0, -(x - 676) * height(y)] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 676) / 68) ** 2)) * height(y)] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 676) / 100)) * height(y), 0] },
    ]);

    // Accent ticks remain calmly at rest.

    if (!stage.layers) return;
    // Crisp fude-weight vertical trickle + sand grains mounted inside the glass (zero popping shadow).
    const inside = stage.frames?.get?.("timer")?.inner;
    if (!inside) return;
    const trickle = inkStroke(stage, ctx, {
      points: [[720, 540], [704, 640], [686, 740]],
      widths: [3.5, 10, 10, 3.5],
      at: 640,
      dur: 340,
      hold: 960,
      fadeDur: 320,
    });
    inside.append(...trickle);
    [700, 1040, 1400, 1740].forEach((birth, i) =>
      inside.append(
        ...particles(stage, ctx, {
          preset: "sand",
          origin: [718, 558],
          spread: [10, 12],
          gravity: 1650,
          wind: -195,
          count: 10,
          birth,
          life: 400,
          seed: 3 + i,
        })
      )
    );
  },
};
