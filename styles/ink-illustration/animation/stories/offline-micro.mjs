import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";

const DURATION = 3600;
// The two cords, each from its can to its free end.
const LEFT = [[505, 488], [528, 540], [515, 590], [465, 665], [446, 720], [462, 768], [510, 786], [560, 750], [585, 680], [605, 620], [640, 585], [685, 568]];
const RIGHT = [[962, 622], [928, 665], [920, 710], [932, 775], [920, 830], [875, 872], [820, 862], [786, 815], [786, 750], [815, 672], [808, 620], [768, 582]];

/**
 * A cord as a polyline from its can to its free end. A point near it gets `s`, its place along the cord from 0 to 1,
 * `n`, its side of the line, the normal there, and `hold`, which fades out beside the stroke so the can keeps its shape.
 */
function cord(line, reach = 46) {
  // Rounded through its points, so that a side of the stroke does not jump where the line turns.
  const smooth = line.slice(1).flatMap((c, i) => {
    const [a, b, d] = [line[Math.max(0, i - 1)], line[i], line[Math.min(line.length - 1, i + 2)]];
    return [0, 1, 2, 3, 4, 5].map((step) => {
      const u = step / 6;
      return b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * u + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * u * u + (3 * v - a[k] - 3 * c[k] + d[k]) * u * u * u));
    });
  });
  smooth.push(line.at(-1));
  const parts = smooth.slice(1).map(([bx, by], i) => [smooth[i], bx - smooth[i][0], by - smooth[i][1], Math.hypot(bx - smooth[i][0], by - smooth[i][1])]);
  const total = parts.reduce((sum, part) => sum + part[3], 0);
  return (x, y) => {
    let best = null;
    let walked = 0;
    for (const [[ax, ay], dx, dy, length] of parts) {
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (length * length)));
      const off = Math.hypot(x - ax - dx * k, y - ay - dy * k);
      if (!best || off < best.off) best = { off, s: (walked + length * k) / total, nx: -dy / length, ny: dx / length, n: ((y - ay) * dx - (x - ax) * dy) / length };
      walked += length;
    }
    best.hold = Math.min(1, Math.max(0, (reach * 1.7 - best.off) / (reach * 0.7)));
    return best.hold ? best : null;
  };
}

/**
 * Carries the free end, later than the can, bows the belly and sends a pulse of talk from the can to the tip.
 * All drivers rest at `DURATION - lag`.
 */
function talk(line, { endX, endY, belly }, pulses, lag) {
  return {
    prepare: cord(line),
    move({ s, hold, nx, ny }, x, y, ms) {
      const late = Math.max(0, ms - lag * s);
      const bow = Math.sin(Math.PI * s);
      let mx = endX(late) * s * s * s + belly(late) * bow;
      let my = endY(late) * s * s * s;
      for (const [at, size] of pulses) {
        const u = (ms - at) / 380;
        if (u <= 0 || u >= 1) continue;
        const wave = size * Math.sin(Math.PI * u) * Math.exp(-(((s - u) / 0.11) ** 2));
        mx += nx * wave;
        my += ny * wave;
      }
      return [x + mx * hold, y + my * hold];
    },
  };
}

export default {
  key: "ink/offline-micro",
  style: "ink",
  name: "offline-micro",
  id: "A30",
  title: "A loose line",
  src: "artwork/offline-micro-v2.svg",
  format: "micro-spot",
  rung: 2,
  rungWhy: "Rung 2 gives the two grounded cans calm, staggered turns — left leans gently with a soft cord pulse, pauses in quiet stillness, then right leans gently before easing home.",
  means: "Two grounded tin cans test a broken line in quiet turns: the left leans gently and settles, silence passes across the gap, then the right leans gently in answer before resting.",
  says: "Grounded on the floor, the left can leans gently with a soft cord pulse, pauses in silence, then the right can leans gently and settles calmly back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, two cords and break ticks stay still and clear.",
  beats: [
    { at: 0, label: "Two grounded cans and a broken line at rest" },
    { at: 260, label: "Left can leans gently and sends a soft pulse along its cord" },
    { at: 1320, label: "Quiet pause across the open gap" },
    { at: 1520, label: "Right can leans gently in answer with a soft cord pulse" },
    { at: 2450, label: "Calm return to exact grounded rest" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      { name: "can-left", islands: [0, 2], pivot: [330, 390] },
      { name: "can-right", islands: [1, 3], pivot: [1120, 560] },
      { name: "tick-left", islands: [5], pivot: [710, 514] },
      { name: "tick-right", islands: [4], pivot: [762, 520] },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Strict turn-taking on grounded bases (zero floor-sinking droop, >= 180 ms pause between turns).
    move(ctx, "can-left", {
      x: flow([[0, 0], [220, 0], [660, 8], [940, 8], [1320, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [220, 0], [660, 4.6], [940, 4.4], [1320, 0], [DURATION, 0]]),
    });
    move(ctx, "can-right", {
      x: flow([[0, 0], [1500, 0], [1980, -8], [2340, -7.5], [2780, -2.5], [3080, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [1500, 0], [1980, -4.6], [2340, -4.4], [2780, -1.4], [3080, 0], [DURATION, 0]]),
    });
    bend(stage, ctx, "can-left", [
      talk(
        LEFT,
        {
          endX: flow([[0, 0], [240, 0], [680, 18], [960, 16], [1360, 0], [DURATION, 0]]),
          endY: flow([[0, 0], [240, 0], [680, -10], [960, -8], [1360, 0], [DURATION, 0]]),
          belly: flow([[0, 0], [240, 0], [680, -8], [960, -6], [1360, 0], [DURATION, 0]]),
        },
        [[460, 18]],
        120
      ),
    ]);
    bend(stage, ctx, "can-right", [
      talk(
        RIGHT,
        {
          endX: flow([[0, 0], [1520, 0], [2000, -18], [2360, -16], [2960, 0], [DURATION, 0]]),
          endY: flow([[0, 0], [1520, 0], [2000, -10], [2360, -8], [2960, 0], [DURATION, 0]]),
          belly: flow([[0, 0], [1520, 0], [2000, 8], [2360, 6], [2960, 0], [DURATION, 0]]),
        },
        [[1740, -18]],
        140
      ),
    ]);

    // Break ticks stay quietly at rest (zero sparks, zero droop, zero overshoot).
  },
};
