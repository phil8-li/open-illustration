import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01 } from "../../../../animation/engine/physics.mjs";

const DURATION = 3800;
// The pivot of the timer and its two heels.
const PIVOT = [700, 915];
const LEFT_HEEL = [528, 908];
const RIGHT_HEEL = [848, 934];

// Grounded heel-pivot -10.5-deg tilt straight to upright, steady flowing ma hold, then calm monotonic settle.
const angle = flow([
  [0, 0],
  [220, 0],
  [920, -10.5],
  [2080, -10.2],
  [2584, -4.5],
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
  rungWhy: "Rung 2 pivots the grounded micro hourglass -10.5 deg upright on its heel and holds steady while a crisp ink trickle drains the upper sand visibly onto a rising, gravity-leveled lower mound before settling calmly home.",
  means: "A small grounded hourglass rights itself upright on its heel and holds steady as upper sand visibly drains in a crisp trickle onto the rising lower mound before settling calmly back to rest.",
  says: "Grounded on its heel, the hourglass rights itself upright and holds steady while a crisp ink trickle drains the upper sand onto the rising lower mound before settling calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, drop and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Small hourglass grounded at rest with sand poised at the neck" },
    { at: 220, label: "Pivots -10.5 deg upright on its grounded heel" },
    { at: 960, label: "Steady upright ma hold as a crisp trickle drains upper sand onto the mound" },
    { at: 2080, label: "Trickle finishes and the hourglass settles monotonically back" },
    { at: 3260, label: "Timer and sand settled quietly at rest" },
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

    // Drop falls cleanly during the upright pour and returns monotonically via opacity (zero scaleX/scaleY).
    const dropY = flow([
      [0, 0],
      [280, 96],
      [380, -24],
      [960, -14],
      [1980, 98],
      [2200, -24],
      [2560, -22],
      [3240, 0],
      [DURATION, 0],
    ]);
    const dropOpacity = flow([
      [0, 1],
      [160, 1],
      [280, 0],
      [460, 0],
      [700, 1],
      [1820, 1],
      [1980, 0],
      [2520, 0],
      [2960, 1],
      [DURATION, 1],
    ]);
    move(ctx, "drop", { y: dropY, opacity: dropOpacity });

    // Mass-conserving sand flow: both surfaces level horizontally under gravity as upper sand visibly depletes and lower mound rises.
    const level = (ms) => 1.35 * Math.tan((angle(Math.max(0, ms - 90)) * Math.PI) / 180);
    const dip = flow([[0, 0], [920, 0], [1920, 38], [2280, 34], [3260, 0], [DURATION, 0]]);
    bend(stage, ctx, "sand-top", [
      { amount: level, shape: (x, y) => [0, -(x - 748) * clamp01((515 - y) / 70)] },
      { amount: dip, shape: (x, y) => [0, clamp01((515 - y) / 60) * (0.45 + 0.55 * Math.exp(-(((x - 742) / 68) ** 2)))] },
    ]);

    const crest = flow([[0, 0], [1020, 0], [1980, -38], [2340, -34], [3260, 0], [DURATION, 0]]);
    const spread = flow([[0, 0], [1060, 0], [2000, 16], [2380, 14], [3260, 0], [DURATION, 0]]);
    const height = (y) => clamp01((862 - y) / 115);
    bend(stage, ctx, "mound", [
      { amount: level, shape: (x, y) => [0, -(x - 672) * 0.62 * height(y)] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 676) / 66) ** 2)) * height(y)] },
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
      at: 860,
      dur: 380,
      hold: 780,
      fadeDur: 340,
    });
    inside.append(...trickle);
    [1020, 1340, 1660].forEach((birth, i) =>
      inside.append(
        ...particles(stage, ctx, {
          preset: "sand",
          origin: [718, 558],
          spread: [10, 12],
          gravity: 1650,
          wind: -190,
          count: 10,
          birth,
          life: 400,
          seed: 3 + i,
        })
      )
    );
  },
};
