import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 4400;
// The pivot of the timer and the two rims that it rocks on.
const PIVOT = [745, 945];
const LEFT_HEEL = [528, 952];
const RIGHT_HEEL = [952, 930];

// Subtle 3.5-deg tilt toward upright on its grounded rim, then one calm monotonic settle home.
const angle = flow([
  [0, 0],
  [260, 0],
  [1040, 3.6],
  [2180, 3.4],
  [3080, 1.4],
  [3760, 0],
  [DURATION, 0],
]);

/** Where the point `p` of the timer is when it turns gently on its grounded rim (zero hop). */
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
  rungWhy: "Rung 2 tilts the grounded hourglass gently on its rim to free one steady sand stream into a smoothly rising mound, using opacity rather than scaling on the falling grains.",
  means: "An hourglass tilts subtly toward upright, freeing a calm stream of sand that gathers smoothly onto the lower mound before settling back to rest.",
  says: "A gentle tilt frees one steady stream of sand into a smoothly rising mound before the hourglass settles calmly back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, two drops and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Hourglass grounded at rest with sand poised in the neck" },
    { at: 320, label: "A gentle tilt toward upright frees the flow" },
    { at: 1180, label: "One steady stream of sand falls through the neck" },
    { at: 2150, label: "The lower mound rises smoothly beneath the pour" },
    { at: 2950, label: "The flow eases and the hourglass settles calmly back to rest" },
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
      [3000, -24],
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

    // Sand levels smoothly with the subtle tilt; upper sand drains slightly as the lower mound rises once.
    const level = (ms) => Math.tan((angle(Math.max(0, ms - 120)) * Math.PI) / 180);
    const dip = flow([[0, 0], [1040, 0], [1980, 16], [2620, 14], [3740, 0], [DURATION, 0]]);
    bend(stage, ctx, "sand-top", [
      { amount: level, shape: (x, y) => [0, -(x - 690) * Math.max(0, 1 - Math.max(0, y - 392) / 90)] },
      { amount: dip, shape: (x, y) => [0, y < 420 ? Math.exp(-(((x - 710) / 62) ** 2)) : 0] },
    ]);

    const crest = flow([[0, 0], [1160, 0], [2180, -18], [2680, -16], [3760, 0], [DURATION, 0]]);
    const spread = flow([[0, 0], [1240, 0], [2240, 9], [2720, 8], [3760, 0], [DURATION, 0]]);
    const height = (y) => Math.max(0, Math.min(1, (838 - y) / 100));
    bend(stage, ctx, "mound", [
      { amount: level, shape: (x, y) => [0, -(x - 751) * 0.5 * height(y)] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 748) / 68) ** 2)) * height(y)] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 751) / 100)) * height(y), 0] },
    ]);

    // Accent ticks remain calmly at rest.

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [752, 995],
      width: 390,
      travel: (ms) => angle(ms) * 6,
      lift: () => 0,
      show: (ms) => Math.min(1, angle(ms) / 2) * 0.58,
      strokes: 2,
    });
    // One steady sand stream inside the glass (sand preset only, no floor dust or smear).
    const inside = stage.frames.get("timer").inner;
    [1160, 1500, 1840, 2180].forEach((birth, i) =>
      inside.append(
        ...particles(stage, ctx, {
          preset: "sand",
          origin: [724, 568],
          spread: [10, 12],
          gravity: 1650,
          wind: -110,
          count: 8,
          birth,
          life: 440,
          seed: 2 + i,
        })
      )
    );
  },
};
