import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01 } from "../../../../animation/engine/physics.mjs";

const DURATION = 4400;
// The pivot of the timer and the two rims that it rocks on.
const PIVOT = [745, 945];
const LEFT_HEEL = [528, 952];
const RIGHT_HEEL = [952, 930];

// Grounded rim-pivot +9.8-deg tilt straight to upright, steady flowing ma hold, then calm monotonic settle home.
const angle = flow([
  [0, 0],
  [260, 0],
  [1080, 9.8],
  [2480, 9.5],
  [2992, 4.2],
  [3780, 0],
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
  rungWhy: "Rung 2 pivots the grounded hourglass +9.8 deg upright on its right rim and holds steady while a crisp ink trickle drains the upper sand visibly onto a rising, gravity-leveled lower mound before settling calmly home.",
  means: "An hourglass rights itself upright on its grounded rim and holds steady as upper sand visibly drains in a crisp trickle onto the rising lower mound before settling calmly back to rest.",
  says: "Grounded on its rim, the hourglass rights itself upright and holds steady while a crisp ink trickle drains the upper sand onto the rising lower mound before settling calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, two drops and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Hourglass grounded at rest with sand poised in the neck" },
    { at: 260, label: "Pivots +9.8 deg upright on its grounded right rim" },
    { at: 1120, label: "Steady upright ma hold as a crisp trickle drains upper sand onto the mound" },
    { at: 2480, label: "Trickle finishes and the hourglass settles monotonically home" },
    { at: 3780, label: "Timer and sand settled quietly at rest" },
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

    // Grains appear and vanish via opacity (zero scaleX/scaleY) and drift monotonically home after 68%.
    const dropY = flow([
      [0, 0],
      [340, 102],
      [440, -24],
      [1120, -14],
      [2240, 104],
      [2460, -24],
      [2940, -22],
      [3720, 0],
      [DURATION, 0],
    ]);
    const dropOpacity = flow([
      [0, 1],
      [200, 1],
      [340, 0],
      [520, 0],
      [780, 1],
      [2060, 1],
      [2240, 0],
      [2880, 0],
      [3380, 1],
      [DURATION, 1],
    ]);
    move(ctx, "drop", { y: dropY, opacity: dropOpacity });

    const beadY = flow([
      [0, 0],
      [220, 44],
      [320, -96],
      [1120, -96],
      [1860, 44],
      [1980, -96],
      [2660, 44],
      [2800, -26],
      [2992, -24],
      [3720, 0],
      [DURATION, 0],
    ]);
    const beadOpacity = flow([
      [0, 1],
      [120, 1],
      [220, 0],
      [1120, 0],
      [1280, 1],
      [1740, 1],
      [1860, 0],
      [1980, 0],
      [2120, 1],
      [2540, 1],
      [2660, 0],
      [2940, 0],
      [3420, 1],
      [DURATION, 1],
    ]);
    move(ctx, "bead", { y: beadY, opacity: beadOpacity });

    // Mass-conserving sand flow: both surfaces level horizontally under gravity as upper sand visibly depletes and lower mound rises.
    const level = (ms) => 1.35 * Math.tan((angle(Math.max(0, ms - 100)) * Math.PI) / 180);
    const dip = flow([[0, 0], [1040, 0], [2240, 44], [2640, 40], [3760, 0], [DURATION, 0]]);
    bend(stage, ctx, "sand-top", [
      { amount: level, shape: (x, y) => [0, -(x - 690) * clamp01((515 - y) / 90)] },
      { amount: dip, shape: (x, y) => [0, clamp01((515 - y) / 70) * (0.45 + 0.55 * Math.exp(-(((x - 700) / 85) ** 2)))] },
    ]);

    const crest = flow([[0, 0], [1160, 0], [2340, -42], [2680, -38], [3760, 0], [DURATION, 0]]);
    const spread = flow([[0, 0], [1200, 0], [2360, 18], [2720, 16], [3760, 0], [DURATION, 0]]);
    const height = (y) => clamp01((838 - y) / 100);
    bend(stage, ctx, "mound", [
      { amount: level, shape: (x, y) => [0, -(x - 751) * 0.62 * height(y)] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 748) / 68) ** 2)) * height(y)] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 751) / 100)) * height(y), 0] },
    ]);

    // Accent ticks remain calmly at rest.

    if (!stage.layers) return;
    // Crisp fude-weight vertical trickle + sand grains mounted inside the glass (zero popping shadow).
    const inside = stage.frames?.get?.("timer")?.inner;
    if (!inside) return;
    const trickle = inkStroke(stage, ctx, {
      points: [[720, 545], [734, 636], [748, 726]],
      widths: [3, 9, 9, 3],
      at: 1120,
      dur: 460,
      hold: 780,
      fadeDur: 380,
    });
    inside.append(...trickle);
    [1160, 1500, 1840, 2180].forEach((birth, i) =>
      inside.append(
        ...particles(stage, ctx, {
          preset: "sand",
          origin: [722, 560],
          spread: [10, 12],
          gravity: 1650,
          wind: 180,
          count: 10,
          birth,
          life: 440,
          seed: 2 + i,
        })
      )
    );
  },
};
