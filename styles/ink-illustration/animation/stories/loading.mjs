import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles, smear } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 4400;
// The pivot of the timer and the two rims that it rocks on.
const PIVOT = [745, 945];
const LEFT_HEEL = [528, 952];
const RIGHT_HEEL = [952, 930];

// Positive is toward upright: the drawing leans to the left. All drivers rest from 4200 ms.
const angle = flow([[0, 0], [480, 0], [900, -10], [1060, -11], [1360, 18], [1600, 4], [1850, 6], [2120, 15], [2300, 14], [2420, -3], [2620, 15], [2800, -7], [3000, 12], [3250, -3.5], [3520, 2.5], [3820, -1], [4150, 0]]);
const hop = flow([[0, 0], [2450, 0], [2620, -64], [2800, 0], [2900, -18], [3000, 0]]);

/** Where the point `p` of the timer is when it turns about the rim on the side of its lean. */
function world([x, y], ms) {
  const deg = angle(ms);
  const [cx, cy] = deg < 0 ? LEFT_HEEL : RIGHT_HEEL;
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a) + hop(ms)];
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
  rungWhy: "Rung 2 rocks and hops the drawn timer on its rims, hangs its drawn drops at the neck, and adds falling grains, speed bristles, dust and floor strokes.",
  means: "An impatient hourglass whips upright, waits on a stubborn clump, knocks it loose and savors the pour.",
  says: "The timer coils and swings upright, the sand jams, it peers in, hops, and a whole cascade lands on the mound.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, two drops and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Waiting, one grain at a time" },
    { at: 900, label: "A deep coil into the lean" },
    { at: 1360, label: "Swing upright, a bit too far" },
    { at: 1850, label: "Jammed. It peers at its own neck" },
    { at: 2620, label: "One hop to knock it loose" },
    { at: 3000, label: "The cascade hits and the mound peaks" },
    { at: 3700, label: "A contented rock back to the start" },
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

    // The fat drop is the stubborn clump: it hangs at the neck until the hop.
    const fallY = flow([[0, 0], [300, 112], [420, -50], [950, -34], [1360, -40], [1700, -28], [2450, -30], [2620, -34], [2780, -12], [3050, 118], [3900, -50], [4400, 0]]);
    const size = flow([[0, 1], [210, 1], [320, 0], [480, 0], [900, 1], [1800, 1.25], [2250, 1.4], [2900, 1.5], [3080, 0], [3880, 0], [4180, 1], [4400, 1]]);
    const long = flow([[0, 1], [480, 1], [950, 1.25], [1360, 1.7], [1600, 0.9], [1850, 1.35], [2200, 1.2], [2420, 1.45], [2620, 0.85], [2800, 1.8], [3050, 1.5], [3900, 1], [4400, 1]]);
    const quiver = (ms) => (ms > 1850 && ms < 2400 ? Math.sin((ms - 1850) / 22) * Math.sin((Math.PI * (ms - 1850)) / 550) : 0);
    move(ctx, "drop", { x: (ms) => Math.max(0, -fallY(ms)) * -0.1 + quiver(ms) * 5, y: fallY, scaleX: size, scaleY: (ms) => size(ms) * long(ms) });
    const beadY = flow([[0, 0], [200, 46], [300, -128], [620, -128], [900, 46], [1000, -128], [2700, -128], [2980, 46], [3150, -128], [3420, 46], [3520, -128], [4040, -128], [4400, 0]]);
    const beadSize = flow([[0, 1], [130, 1], [210, 0], [610, 0], [700, 1], [860, 1], [920, 0], [2700, 0], [2790, 1.4], [2950, 1.2], [3000, 0], [3180, 0], [3260, 1.1], [3400, 0.9], [3440, 0], [4040, 0], [4200, 1], [4400, 1]]);
    move(ctx, "bead", { y: beadY, scaleX: beadSize, scaleY: beadSize });

    // Sand keeps level with the floor, a moment late; it bunches at the neck and sinks when the jam breaks.
    const level = (ms) => Math.tan((angle(Math.max(0, ms - 140)) * Math.PI) / 180);
    const neck = flow([[0, 0], [900, 14], [1600, 6], [1950, 34], [2420, 36], [2780, 42], [3100, -20], [3450, 8], [3900, 0]]);
    const dip = flow([[0, 0], [2720, 0], [3050, 34], [3400, -8], [3900, 0]]);
    bend(stage, ctx, "sand-top", [
      { amount: level, shape: (x, y) => [0, -(x - 690) * Math.max(0, 1 - Math.max(0, y - 392) / 90)] },
      { amount: neck, shape: (x, y) => [0, Math.max(0, Math.min(1, (y - 455) / 90))] },
      { amount: dip, shape: (x, y) => [0, y < 420 ? Math.exp(-(((x - 710) / 62) ** 2)) : 0] },
    ]);
    const crest = flow([[0, 0], [260, -26], [480, 8], [700, 0], [900, -14], [1100, 4], [1350, 0], [2900, 0], [2980, 18], [3120, -36], [3280, 16], [3450, -18], [3660, 6], [4000, 0]]);
    const spread = flow([[0, 0], [2950, 0], [3200, 20], [3550, 8], [4000, 0]]);
    const height = (y) => Math.max(0, Math.min(1, (838 - y) / 100));
    bend(stage, ctx, "mound", [
      { amount: level, shape: (x, y) => [0, -(x - 751) * 0.55 * height(y)] },
      { amount: crest, shape: (x, y) => [0, Math.exp(-(((x - 748) / 68) ** 2)) * height(y)] },
      { amount: spread, shape: (x, y) => [Math.max(-1, Math.min(1, (x - 751) / 100)) * height(y), 0] },
    ]);

    [["tick-high", 38, -34, 1360], ["tick-mid", 48, -12, 1440], ["tick-low", 40, 14, 1520]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [900, -0.35], [at + 60, 0.9], [at + 320, 0.1], [2500, -0.2], [at + 1500, 1.2], [at + 1750, 0.3], [at + 1950, 0.6], [3900, 0]]);
      move(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [752, 995], width: 400, travel: (ms) => angle(ms) * 8, lift: (ms) => -hop(ms) / 68 });
    smear(stage, ctx, { of: (ms) => world([420, 225], ms), at: 1080, dur: 420, bristles: 3, threshold: 0.7 });
    // Heavy grains, held in the frame of the glass: the small "sand" dots vanish at card size.
    const inside = stage.frames.get("timer").inner;
    [2760, 2870, 2980, 3090].forEach((birth, i) => inside.append(...particles(stage, ctx, { preset: "dust", origin: [724, 572], spread: [20, 24], gravity: 2100, wind: -420, count: 12, birth, life: 370, seed: 2 + i })));
    const heap = world([750, 735], 3150);
    particles(stage, ctx, { preset: "sand", origin: heap, spread: [110, 10], gravity: 700, count: 10, birth: 3050, life: 420, seed: 9 });
    particles(stage, ctx, { preset: "dust", origin: [600, 975], spread: [130, 8], count: 8, birth: 2800, life: 420, wind: -900, seed: 5 });
  },
};
