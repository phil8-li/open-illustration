import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 3800;
// The pivot of the timer and its two heels.
const PIVOT = [700, 915];
const LEFT_HEEL = [528, 908];
const RIGHT_HEEL = [848, 934];

// Subtle 3.4-deg tilt toward upright on its grounded heel, then one calm settle back to rest.
const angle = flow([
  [0, 0],
  [220, 0],
  [920, -3.4],
  [1880, -3.2],
  [2660, -1.2],
  [3260, 0],
  [DURATION, 0],
]);

/** Where the point `p` of the timer is when it turns gently on its grounded heel (zero hop). */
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
  rungWhy: "Rung 2 tilts the grounded micro hourglass gently on its heel to free one calm sand stream into a smoothly rising mound, fading the falling grain by opacity without scaling.",
  means: "A small grounded hourglass leans slightly upright, releasing one quiet pour of sand onto the lower mound before settling calmly back to rest.",
  says: "One gentle tilt frees a steady stream of sand into a smoothly rising mound before the little hourglass settles calmly back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, drop and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Small hourglass grounded at rest with a grain at the neck" },
    { at: 260, label: "One gentle tilt toward upright frees the flow" },
    { at: 1040, label: "A steady stream of sand falls onto the mound" },
    { at: 1920, label: "The lower mound rises smoothly beneath the pour" },
    { at: 2620, label: "The timer and sand settle calmly back to rest" },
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

    // Drop falls and re-emerges using opacity only (zero scaleX/scaleY, zero quiver).
    const dropY = flow([
      [0, 0],
      [280, 96],
      [380, -24],
      [980, -14],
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

    // Sand levels smoothly with the subtle tilt; upper sand drains slightly as the lower mound rises once.
    const level = (ms) => Math.tan((angle(Math.max(0, ms - 110)) * Math.PI) / 180);
    const dip = flow([[0, 0], [920, 0], [1760, 14], [2280, 12], [3260, 0], [DURATION, 0]]);
    bend(stage, ctx, "sand-top", [
      { amount: level, shape: (x, y) => [0, -(x - 748) * Math.max(0, 1 - Math.max(0, y - 440) / 70)] },
      { amount: dip, shape: (x, y) => [0, y < 466 ? Math.exp(-(((x - 735) / 55) ** 2)) : 0] },
    ]);

    const crest = flow([[0, 0], [1020, 0], [1920, -16], [2340, -14], [3260, 0], [DURATION, 0]]);
    const spread = flow([[0, 0], [1080, 0], [1960, 8], [2380, 7], [3260, 0], [DURATION, 0]]);
    bend(stage, ctx, "mound", [
      { amount: level, shape: (x, y) => [0, -(x - 672) * 0.5 * Math.max(0, Math.min(1, (850 - y) / 100))] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 672) / 62) ** 2)) * Math.max(0, Math.min(1, (862 - y) / 115))] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 672) / 100)) * Math.max(0, Math.min(1, (862 - y) / 115)), 0] },
    ]);

    // Accent ticks remain calmly at rest.

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [700, 975],
      width: 320,
      travel: (ms) => angle(ms) * 5,
      lift: () => 0,
      show: (ms) => Math.min(1, Math.abs(angle(ms)) / 2) * 0.58,
      strokes: 2,
    });
    // One calm sand stream inside the glass (sand preset only, zero ground dust).
    const inside = stage.frames.get("timer").inner;
    [1020, 1340, 1660].forEach((birth, i) =>
      inside.append(
        ...particles(stage, ctx, {
          preset: "sand",
          origin: [716, 566],
          spread: [10, 12],
          gravity: 1650,
          wind: -90,
          count: 7,
          birth,
          life: 400,
          seed: 3 + i,
        })
      )
    );
  },
};
