import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { smooth } from "../../../../animation/engine/physics.mjs";

const DURATION = 3600;
// The two cords, each from its can to its free end.
const LEFT = [[505, 488], [528, 540], [515, 590], [465, 665], [446, 720], [462, 768], [510, 786], [560, 750], [585, 680], [605, 620], [640, 585], [685, 568]];
const RIGHT = [[962, 622], [928, 665], [920, 710], [932, 775], [920, 830], [875, 872], [820, 862], [786, 815], [786, 750], [815, 672], [808, 620], [768, 582]];
// Gravity-straightened hanging profiles (free tips drop and point limply downward under gravity, zero springy J-hook).
const LEFT_LIMP = [[505, 488], [528, 544], [516, 608], [486, 676], [482, 742], [524, 788], [578, 812], [606, 872], [608, 944]];
const RIGHT_LIMP = [[962, 622], [932, 670], [926, 728], [924, 788], [892, 838], [842, 850], [806, 844], [790, 880], [786, 922]];

function samplePolyline(line) {
  const sm = line.slice(1).flatMap((c, i) => {
    const [a, b, d] = [line[Math.max(0, i - 1)], line[i], line[Math.min(line.length - 1, i + 2)]];
    return [0, 1, 2, 3, 4, 5].map((step) => {
      const u = step / 6;
      return b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * u + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * u * u + (3 * v - a[k] - 3 * c[k] + d[k]) * u * u * u));
    });
  });
  sm.push(line.at(-1));
  const parts = sm.slice(1).map(([bx, by], i) => [sm[i], bx - sm[i][0], by - sm[i][1], Math.hypot(bx - sm[i][0], by - sm[i][1])]);
  const total = parts.reduce((sum, part) => sum + part[3], 0);
  return { parts, total };
}

function evalPolyline({ parts, total }, s) {
  let target = Math.max(0, Math.min(1, s)) * total;
  for (const [[ax, ay], dx, dy, length] of parts) {
    if (target <= length || length <= 0) {
      const k = length > 0 ? target / length : 0;
      return [ax + dx * k, ay + dy * k, -dy / (length || 1), dx / (length || 1)];
    }
    target -= length;
  }
  const [[ax, ay], dx, dy, length] = parts.at(-1);
  return [ax + dx, ay + dy, -dy / (length || 1), dx / (length || 1)];
}

/**
 * A cord as a polyline from its can to its free end. A point near it gets `s`, its place along the cord from 0 to 1,
 * `n`, its side of the line, the normal there, and `hold`, which fades out beside the stroke so the can keeps its shape.
 */
function cord(line, limpLine, reach = 46) {
  const { parts, total } = samplePolyline(line);
  const limp = samplePolyline(limpLine);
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
    if (!best.hold) return null;
    const [lx, ly, lnx, lny] = evalPolyline(limp, best.s);
    best.limpX = lx + lnx * best.n;
    best.limpY = ly + lny * best.n;
    return best;
  };
}

/**
 * Carries the free end, bows the belly, sends a pulse of talk, and straightens the free tip limply downward under gravity during droop.
 * All drivers rest at `DURATION - lag`.
 */
function talk(line, limpLine, { endX, endY, belly, droop }, pulses, lag) {
  return {
    prepare: cord(line, limpLine),
    move({ s, hold, nx, ny, limpX, limpY }, x, y, ms) {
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
      const d = droop(late) * smooth((s - 0.14) / 0.26);
      const px = x + mx + (limpX - (x + mx)) * d;
      const py = y + my + (limpY - (y + my)) * d;
      return [x + (px - x) * hold, y + (py - y) * hold];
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
  rungWhy: "Rung 2 stages a poignant dead-line call and response: the left can draws back and leans boldly to whip its cord across the gap before the severed end uncurls and hangs limply straight down under gravity; after dead-air silence, the right can answers and both cords droop limply downward before easing home.",
  means: "Two grounded tin cans test a snapped line in expressive turns: the left can gathers, leans boldly to cast its cord outward, and watches the cut end drop limply downward under gravity; after a beat of silence, the right can leans in answer until both severed ends hang straight down in shared defeat before easing home.",
  says: "Grounded on the floor, the left can leans boldly to whip its cord across the gap before the severed tip drops limply straight down; after a dead-air pause, the right can answers into a shared downward gravity droop and both settle calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, two cords and break ticks stay still and clear.",
  beats: [
    { at: 0, label: "Two grounded cans and a broken line at rest" },
    { at: 200, label: "Left can draws back to gather momentum" },
    { at: 540, label: "Left can leans boldly right, whipping its cord across the gap" },
    { at: 1060, label: "Severed left end uncurls and hangs limply downward in dead-air silence" },
    { at: 1380, label: "Right can gathers and leans boldly left in answer" },
    { at: 1960, label: "Shared defeated ma hold as both severed tips hang limply downward" },
    { at: 2440, label: "Both cans and limp cords ease monotonically home" },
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
    // Act I: Left can draws back, leans boldly right to cast its cord, then settles while its line hangs straight down.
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
    // Left cord whips outward on the call, then uncurls and hangs limply downward under gravity through F4-F6.
    bend(stage, ctx, "can-left", [
      talk(
        LEFT,
        LEFT_LIMP,
        {
          endX: flow([
            [0, 0],
            [220, 0],
            [440, -10],
            [780, 60],
            [1060, 0],
            [DURATION, 0],
          ]),
          endY: flow([
            [0, 0],
            [220, 0],
            [440, 14],
            [780, -52],
            [1060, 0],
            [DURATION, 0],
          ]),
          belly: flow([
            [0, 0],
            [220, 0],
            [440, -12],
            [780, -22],
            [1060, 0],
            [DURATION, 0],
          ]),
          droop: flow([
            [0, 0],
            [860, 0],
            [1160, 1],
            [2320, 0.92],
            [2760, 0.34],
            [3040, 0],
            [DURATION, 0],
          ]),
        },
        [[540, 48]],
        110
      ),
    ]);
    // Right cord answers outward, then uncurls and hangs limply downward under gravity in shared defeated ma.
    bend(stage, ctx, "can-right", [
      talk(
        RIGHT,
        RIGHT_LIMP,
        {
          endX: flow([
            [0, 0],
            [1400, 0],
            [1560, 10],
            [1800, -48],
            [2060, 0],
            [DURATION, 0],
          ]),
          endY: flow([
            [0, 0],
            [1400, 0],
            [1560, 14],
            [1800, -54],
            [2060, 0],
            [DURATION, 0],
          ]),
          belly: flow([
            [0, 0],
            [1400, 0],
            [1560, 12],
            [1800, 22],
            [2060, 0],
            [DURATION, 0],
          ]),
          droop: flow([
            [0, 0],
            [1860, 0],
            [2100, 1],
            [2380, 0.96],
            [2760, 0.32],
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
