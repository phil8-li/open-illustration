import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01 } from "../../../../animation/engine/physics.mjs";

const DURATION = 4400;
// The pivot of the timer and the two rims that it rocks on.
const PIVOT = [745, 945];
const LEFT_HEEL = [528, 952];
const RIGHT_HEEL = [952, 930];

// Grounded rim-pivot +10.5-deg tilt upright by F2, holds straight while sand progressively drains across F3-F6, then settles calmly home.
const angle = flow([
  [0, 0],
  [140, 0],
  [600, 10.5],
  [2680, 10.2],
  [2992, 6.2],
  [3740, 0],
  [DURATION, 0],
]);

/** Where the point `p` of the timer is when it turns cleanly on its grounded rim (zero hop). */
function world([x, y], ms) {
  const deg = angle(ms);
  const [cx, cy] = deg < 0 ? LEFT_HEEL : RIGHT_HEEL;
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
}

export default {
  key: "ink/loading",
  style: "ink",
  name: "loading",
  id: "A24",
  title: "Give it a moment",
  src: "artwork/loading-v2.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 pivots the grounded hourglass +10.5 deg upright on its right rim by F2 and visibly, progressively drains the gravity-leveled upper sand into a rising, widening lower mound across F3-F6 before settling calmly home.",
  means: "An hourglass rights itself upright on its grounded rim and visibly drains its gravity-leveled upper sand through a steady trickle onto a progressively rising lower mound, pausing as the last grain lands before settling calmly home.",
  says: "Grounded on its rim, the hourglass rights itself upright as gravity-leveled upper sand visibly drains down a crisp trickle onto a progressively rising lower mound before settling calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, two drops and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Hourglass grounded at rest with sand poised in the neck" },
    { at: 140, label: "Pivots +10.5 deg upright on its grounded right rim" },
    { at: 760, label: "Upper sand begins visibly draining down a crisp vertical trickle" },
    { at: 1580, label: "Progressive pour deepens upper funnel as the lower mound rises and spreads" },
    { at: 2120, label: "Final grains land into a calm settled mound ma" },
    { at: 2680, label: "Hourglass settles monotonically home" },
  ],
  rig: {
    basePivot: PIVOT,
    actors: [
      { name: "timer", islands: [0, 3, 9, 10], pivot: PIVOT },
      { name: "sand-top", parent: "timer", islands: [1], pivot: [690, 430] },
      { name: "mound", parent: "timer", islands: [2], pivot: [751, 840] },
      { name: "drop", parent: "timer", islands: [5], pivot: [724, 572] },
      { name: "bead", parent: "timer", islands: [8], pivot: [735, 682] },
      { name: "tick-high", parent: "timer", islands: [4], pivot: [976, 240] },
      { name: "tick-mid", parent: "timer", islands: [6], pivot: [990, 272] },
      { name: "tick-low", parent: "timer", islands: [7], pivot: [988, 320] },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    move(ctx, "timer", {
      x: (ms) => world(PIVOT, ms)[0] - PIVOT[0],
      y: (ms) => world(PIVOT, ms)[1] - PIVOT[1],
      rotate: angle,
    });

    // Grains fall cleanly during the progressive pour and return monotonically via opacity (zero scaleX/scaleY).
    const dropY = flow([
      [0, 0],
      [260, 92],
      [360, -24],
      [760, -16],
      [1580, 96],
      [1720, -24],
      [2460, 88],
      [2620, -22],
      [2992, -18],
      [3720, 0],
      [DURATION, 0],
    ]);
    const dropOpacity = flow([
      [0, 1],
      [160, 1],
      [260, 0],
      [420, 0],
      [620, 1],
      [1460, 1],
      [1580, 0],
      [1720, 0],
      [1860, 1],
      [2340, 1],
      [2460, 0],
      [2920, 0],
      [3380, 1],
      [DURATION, 1],
    ]);
    move(ctx, "drop", { y: dropY, opacity: dropOpacity });

    const beadY = flow([
      [0, 0],
      [220, 44],
      [320, -96],
      [840, -96],
      [1440, 44],
      [1560, -96],
      [2280, 44],
      [2480, -24],
      [2992, -20],
      [3720, 0],
      [DURATION, 0],
    ]);
    const beadOpacity = flow([
      [0, 1],
      [120, 1],
      [220, 0],
      [840, 0],
      [980, 1],
      [1340, 1],
      [1440, 0],
      [1560, 0],
      [1700, 1],
      [2160, 1],
      [2280, 0],
      [2940, 0],
      [3420, 1],
      [DURATION, 1],
    ]);
    move(ctx, "bead", { y: beadY, opacity: beadOpacity });

    // Exact horizontal gravity leveling (sand-top rest edge is -0.5 deg, mound rest base is -4.8 deg) + progressive funnel drainage F3->F4->F5->F6.
    const levelTop = (ms) => Math.tan((angle(Math.max(0, ms - 60)) * Math.PI) / 180);
    const levelMound = (ms) => 0.55 * Math.tan((angle(Math.max(0, ms - 80)) * Math.PI) / 180);
    const dip = flow([
      [0, 0],
      [640, 0],
      [1056, 16],
      [1584, 44],
      [2112, 72],
      [2640, 70],
      [2992, 42],
      [3720, 0],
      [DURATION, 0],
    ]);
    bend(stage, ctx, "sand-top", [
      { amount: levelTop, shape: (x, y) => [0, -(x - 690) * clamp01((520 - y) / 95)] },
      {
        amount: dip,
        shape: (x, y) => {
          const k = clamp01((525 - y) / 95);
          return [-(x - 716) * 0.0042 * k, k * (0.62 + 0.38 * Math.exp(-(((x - 708) / 105) ** 2)))];
        },
      },
    ]);

    const crest = flow([
      [0, 0],
      [680, 0],
      [1056, -14],
      [1584, -36],
      [2112, -58],
      [2640, -56],
      [2992, -32],
      [3720, 0],
      [DURATION, 0],
    ]);
    const spread = flow([
      [0, 0],
      [680, 0],
      [1056, 6],
      [1584, 15],
      [2112, 24],
      [2640, 23],
      [2992, 13],
      [3720, 0],
      [DURATION, 0],
    ]);
    const height = (y) => clamp01((838 - y) / 100);
    bend(stage, ctx, "mound", [
      { amount: levelMound, shape: (x, y) => [0, -(x - 751) * height(y)] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 748) / 72) ** 2)) * height(y)] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 751) / 100)) * height(y), 0] },
    ]);

    // Accent ticks remain calmly at rest.

    if (!stage.layers) return;
    // Crisp fude-weight vertical trickle + sand grains mounted inside the glass (zero popping shadow).
    const inside = stage.frames?.get?.("timer")?.inner;
    if (!inside) return;
    const trickle = inkStroke(stage, ctx, {
      points: [[720, 545], [734, 636], [748, 726]],
      widths: [3.5, 9.5, 9.5, 3.5],
      at: 760,
      dur: 380,
      hold: 1120,
      fadeDur: 340,
    });
    inside.append(...trickle);
    [840, 1180, 1540, 1920].forEach((birth, i) =>
      inside.append(
        ...particles(stage, ctx, {
          preset: "sand",
          origin: [722, 560],
          spread: [10, 12],
          gravity: 1650,
          wind: 185,
          count: 10,
          birth,
          life: 440,
          seed: 2 + i,
        })
      )
    );
  },
};
