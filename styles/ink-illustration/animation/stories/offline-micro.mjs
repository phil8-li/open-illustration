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
  rungWhy: "Rung 2 stages a poignant dead-line call and response: the left can draws back and leans boldly to whip its cord across the gap before the line drops limp under gravity, dead-air silence passes, then the right can answers and both cords hold a shared defeated droop before easing home.",
  means: "Two grounded tin cans test a snapped line in expressive turns: the left can gathers, leans boldly to cast its cord outward, and watches it drop slack under gravity; after a beat of silence, the right can leans in answer until both cords hang limp before easing quietly home.",
  says: "Grounded on the floor, the left can draws back and leans boldly to whip its cord across the gap before it drops limp; after a dead-air pause, the right can answers into a shared gravity droop and both settle calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, two cords and break ticks stay still and clear.",
  beats: [
    { at: 0, label: "Two grounded cans and a broken line at rest" },
    { at: 200, label: "Left can draws back to gather momentum" },
    { at: 540, label: "Left can leans boldly right, whipping its cord across the gap" },
    { at: 1080, label: "Cord drops slack under gravity into dead-air silence" },
    { at: 1380, label: "Right can gathers and leans boldly left in answer" },
    { at: 1960, label: "Shared defeated ma hold as both cords hang limp" },
    { at: 2440, label: "Both cans and slack cords ease monotonically home" },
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
    // Act I: Left can draws back, leans boldly right to cast its cord, then settles while its line hangs limp.
    move(ctx, "can-left", {
      x: flow([
        [0, 0],
        [200, 0],
        [440, -10],
        [820, 24],
        [1040, 14],
        [1280, 4],
        [1600, 0],
        [DURATION, 0],
      ]),
      rotate: flow([
        [0, 0],
        [200, 0],
        [440, -8],
        [820, 14],
        [1040, 8],
        [1280, 2],
        [1600, 0],
        [DURATION, 0],
      ]),
    });
    // Act II: After dead-air silence (1120..1380 ms), right can gathers, leans boldly left, holds shared defeated ma, and eases home.
    move(ctx, "can-right", {
      x: flow([
        [0, 0],
        [1380, 0],
        [1560, 8],
        [1880, -26],
        [2280, -24],
        [2448, -19],
        [2820, -6],
        [3120, 0],
        [DURATION, 0],
      ]),
      rotate: flow([
        [0, 0],
        [1380, 0],
        [1560, 6],
        [1880, -15],
        [2280, -14],
        [2448, -11],
        [2820, -3.5],
        [3120, 0],
        [DURATION, 0],
      ]),
    });
    // Left cord whips outward on the call (staying clear of tick-left), then drops limp under gravity through shared ma.
    bend(stage, ctx, "can-left", [
      talk(
        LEFT,
        {
          endX: flow([
            [0, 0],
            [220, 0],
            [440, -10],
            [780, 60],
            [1080, 10],
            [1380, 8],
            [2320, 4],
            [3020, 0],
            [DURATION, 0],
          ]),
          endY: flow([
            [0, 0],
            [220, 0],
            [440, 14],
            [780, -52],
            [1080, 84],
            [1380, 78],
            [2320, 48],
            [3020, 0],
            [DURATION, 0],
          ]),
          belly: flow([
            [0, 0],
            [220, 0],
            [440, -12],
            [780, -22],
            [1080, 38],
            [1380, 34],
            [2320, 20],
            [3020, 0],
            [DURATION, 0],
          ]),
        },
        [[540, 48]],
        110
      ),
    ]);
    // Right cord answers outward (staying clear of tick-right and left cord), then drops slack under gravity in shared ma.
    bend(stage, ctx, "can-right", [
      talk(
        RIGHT,
        {
          endX: flow([
            [0, 0],
            [1400, 0],
            [1560, 10],
            [1840, -48],
            [2120, -12],
            [2360, -10],
            [2760, -3],
            [3040, 0],
            [DURATION, 0],
          ]),
          endY: flow([
            [0, 0],
            [1400, 0],
            [1560, 14],
            [1840, -54],
            [2120, 82],
            [2360, 76],
            [2760, 24],
            [3040, 0],
            [DURATION, 0],
          ]),
          belly: flow([
            [0, 0],
            [1400, 0],
            [1560, 12],
            [1840, 22],
            [2120, -38],
            [2360, -34],
            [2760, -10],
            [3040, 0],
            [DURATION, 0],
          ]),
        },
        [[1620, -48]],
        120
      ),
    ]);

    // Break ticks stay quietly at rest (zero sparks, zero drift, zero overshoot).
  },
};
