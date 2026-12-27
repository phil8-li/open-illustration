import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 3800;
// The pivot of the timer and its two heels.
const PIVOT = [700, 915];
const LEFT_HEEL = [528, 908];
const RIGHT_HEEL = [848, 934];

// Negative is toward upright: the drawing leans to the right. All drivers rest from 3600 ms.
const angle = flow([[0, 0], [260, 0], [640, -14], [860, -12], [1010, 7], [1170, -22], [1330, 9], [1490, -18], [1640, 2], [1800, -11], [2140, -11], [2290, 9], [2440, -20], [2560, -13], [2720, -5], [2900, -12], [3120, 4], [3330, -2], [3600, 0]]);
const hop = flow([[0, 0], [2180, 0], [2360, -112], [2540, 0], [2650, -20], [2750, 0]]);

/** Where the point `p` of the timer is when it turns about the heel on the side of its lean. */
function world([x, y], ms) {
  const deg = angle(ms);
  const [cx, cy] = deg < 0 ? LEFT_HEEL : RIGHT_HEEL;
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a) + hop(ms)];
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
  rungWhy: "Rung 2 rocks and hops the drawn timer on its two heels, hangs and stretches its one drawn drop, and adds falling grains, heel dust and floor strokes.",
  means: "A little sand timer gets stuck on its last grain, shakes, hops and finally lets the sand through.",
  says: "One grain jams at the neck; the timer rocks from heel to heel, holds its breath, hops, and the sand pours at last.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, drop and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Sand falling, all is well" },
    { at: 640, label: "One stubborn grain jams at the neck" },
    { at: 1170, label: "Rock it left, rock it right" },
    { at: 1900, label: "It hangs on. Everyone waits" },
    { at: 2360, label: "Fine. A hop" },
    { at: 2600, label: "Whoosh: the sand pours" },
    { at: 3300, label: "Settled, and the next grain sets off" },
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

    // The drop lands, the next grain hangs at the neck, stretches at each knock, and lets go only after the hop.
    const fallY = flow([[0, 0], [220, 112], [300, -76], [640, -46], [1010, -52], [1170, -34], [1330, -50], [1490, -36], [1800, -50], [2360, -52], [2540, -36], [2800, 112], [3250, -76], [3800, 0]]);
    const size = flow([[0, 1], [130, 1], [230, 0], [330, 0], [640, 0.95], [2720, 1.1], [2830, 0], [3240, 0], [3520, 1], [3800, 1]]);
    const long = flow([[0, 1], [330, 1], [640, 1.3], [1010, 1.1], [1170, 1.75], [1330, 1.15], [1490, 1.7], [1700, 1.3], [1950, 1.55], [2050, 1.42], [2360, 1.15], [2540, 1.9], [2700, 1.35], [3250, 1], [3800, 1]]);
    const quiver = (ms) => (ms > 1780 && ms < 2160 ? Math.sin((ms - 1780) / 19) * Math.sin((Math.PI * (ms - 1780)) / 380) : 0);
    move(ctx, "drop", { x: (ms) => (-18 * Math.max(0, fallY(ms))) / 112 + Math.max(0, -fallY(ms)) * 0.17 + quiver(ms) * 5, y: fallY, scaleX: size, scaleY: (ms) => size(ms) * long(ms) });

    // Sand keeps level with the floor, a moment late, and the neck fills while the grain is stuck.
    const level = (ms) => Math.tan((angle(Math.max(0, ms - 120)) * Math.PI) / 180);
    const neck = flow([[0, 0], [650, 18], [1170, 30], [1330, 14], [1490, 32], [2000, 34], [2540, 40], [2800, -22], [3100, 8], [3400, 0]]);
    const dip = flow([[0, 0], [2450, 0], [2750, 30], [3050, -6], [3500, 0]]);
    bend(stage, ctx, "sand-top", [
      { amount: level, shape: (x, y) => [0, -(x - 748) * Math.max(0, 1 - Math.max(0, y - 440) / 70)] },
      { amount: neck, shape: (x, y) => [0, Math.max(0, Math.min(1, (y - 462) / 75))] },
      { amount: dip, shape: (x, y) => [0, y < 466 ? Math.exp(-(((x - 735) / 55) ** 2)) : 0] },
    ]);
    const crest = flow([[0, 0], [200, 4], [300, -24], [500, 6], [700, 0], [2540, 0], [2620, 16], [2800, -46], [2960, 12], [3150, -14], [3350, 4], [3600, 0]]);
    const spread = flow([[0, 0], [2650, 0], [2900, 16], [3200, 5], [3600, 0]]);
    bend(stage, ctx, "mound", [
      { amount: level, shape: (x, y) => [0, -(x - 672) * 0.55 * Math.max(0, Math.min(1, (850 - y) / 100))] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 672) / 62) ** 2)) * Math.max(0, Math.min(1, (862 - y) / 115))] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 672) / 100)) * Math.max(0, Math.min(1, (862 - y) / 115)), 0] },
    ]);

    [["tick-long", -48, -26, 1170], ["tick-short", -44, -2, 1260]].forEach(([name, dx, dy, at]) => {
      const flick = flow([[0, 0], [at - 200, -0.3], [at + 60, 1], [at + 300, 0.1], [2460, -0.2], [2640, 1.25], [2900, 0.2], [3100, 0.5], [3500, 0]]);
      move(ctx, name, { x: (ms) => dx * flick(ms), y: (ms) => dy * flick(ms) });
    });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [700, 975], width: 330, travel: (ms) => angle(ms) * 7, lift: (ms) => -hop(ms) / 115 });
    // Heavy grains, held in the frame of the glass: the small "sand" dots vanish at card size.
    const inside = stage.frames.get("timer").inner;
    [2520, 2630, 2740, 2850].forEach((birth, i) => inside.append(...particles(stage, ctx, { preset: "dust", origin: [720, 566], spread: [18, 20], gravity: 2000, wind: -420, count: 12, birth, life: 370, seed: 3 + i })));
    particles(stage, ctx, { preset: "dust", origin: [500, 935], count: 6, birth: 1150, life: 380, wind: -700, seed: 7 });
    particles(stage, ctx, { preset: "dust", origin: [870, 945], count: 5, birth: 1320, life: 360, seed: 11 });
    particles(stage, ctx, { preset: "dust", origin: [560, 945], spread: [150, 10], count: 8, birth: 2540, life: 420, wind: -900, seed: 5 });
  },
};
