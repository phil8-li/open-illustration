import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { particles } from "../../../../animation/engine/cinema-fx.mjs";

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
  rungWhy: "Rung 2 gives the two drawn cans their own timing, sends pulses of talk along their drawn cords, reaches the loose ends for each other, and adds sparks at the break.",
  means: "Two tin cans talk past each other on a broken line, try at once, miss by a hair and droop.",
  says: "The left can calls, the right answers late, then both lunge; the tips pass one above the other and sparks pop.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, two cords and break ticks stay still and clear.",
  beats: [
    { at: 0, label: "A broken line between two cans" },
    { at: 450, label: "Left can: hello?" },
    { at: 950, label: "Silence" },
    { at: 1250, label: "Right can, late: hello!" },
    { at: 2250, label: "Both lunge and almost touch" },
    { at: 2650, label: "Both droop" },
    { at: 3250, label: "Home, still hopeful" },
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
    // Left is eager and quick; right is slow to catch on.
    move(ctx, "can-left", {
      x: flow([[0, 0], [260, -12], [500, 30], [640, 4], [900, 22], [1150, -8], [1500, -26], [1850, 0], [2050, -48], [2270, 56], [2430, 46], [2750, 6], [3050, -12], [3350, 0]]),
      y: flow([[0, 0], [2450, 0], [2750, 26], [2900, 28], [3200, -6], [3450, 0]]),
      rotate: flow([[0, 0], [260, -6], [500, 14], [640, 3], [760, 10], [900, 8], [1150, 0], [1500, -9], [1850, 3], [2050, -15], [2270, 14], [2430, 11], [2750, 13], [3050, -5], [3300, 1.5], [3450, 0]]),
    });
    move(ctx, "can-right", {
      x: flow([[0, 0], [950, 0], [1120, 22], [1320, -34], [1480, -8], [1700, -26], [1900, -2], [2100, 50], [2320, -56], [2480, -46], [2850, -4], [3150, 12], [3450, 0]]),
      y: flow([[0, 0], [2600, 0], [2900, 30], [3050, 32], [3350, -7], [3500, 0]]),
      rotate: flow([[0, 0], [620, 0], [1120, 9], [1320, -15], [1480, -5], [1600, -11], [1850, -3], [2100, 15], [2320, -13], [2480, -10], [2900, -13], [3200, 5], [3420, -1], [3500, 0]]),
    });
    bend(stage, ctx, "can-left", [talk(LEFT, {
      endX: flow([[0, 0], [300, -16], [560, 46], [760, 26], [950, 36], [1300, -6], [1600, -40], [2070, -52], [2300, 26], [2450, 18], [2750, -20], [3050, 8], [3350, 0]]),
      endY: flow([[0, 0], [560, -30], [760, -8], [950, -12], [1300, 24], [1850, 12], [2070, 40], [2300, -58], [2450, -48], [2750, 46], [3050, -10], [3350, 0]]),
      belly: flow([[0, 0], [300, 20], [600, -20], [950, 8], [2070, 34], [2300, -30], [2750, 18], [3050, -7], [3350, 0]]),
    }, [[440, 46], [2140, 30]], 130)]);
    bend(stage, ctx, "can-right", [talk(RIGHT, {
      endX: flow([[0, 0], [1100, 10], [1360, -48], [1550, -20], [1700, -36], [2100, 50], [2340, -20], [2500, -14], [2850, 26], [3150, -8], [3420, 0]]),
      endY: flow([[0, 0], [1100, 10], [1360, -30], [1700, -18], [2100, 36], [2340, -30], [2500, -22], [2850, 46], [3150, -10], [3420, 0]]),
      belly: flow([[0, 0], [1100, -12], [1360, 24], [2100, -34], [2340, 32], [2850, -20], [3150, 8], [3420, 0]]),
    }, [[1240, -58], [2200, -30]], 160)]);

    [["tick-left", -22, -56, 0], ["tick-right", 26, -52, 80]].forEach(([name, dx, dy, lag]) => {
      const pop = flow([[0, 0], [500 + lag * 10, 0.45], [780 + lag * 9, -0.1], [2000, -0.5], [2320 + lag, 1.4], [2520 + lag, 0.45], [2700 + lag, 0.8], [3150, -0.15], [3450, 0]]);
      move(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });

    if (!stage.layers) return;
    particles(stage, ctx, { preset: "spark", origin: [726, 572], spread: [6, 20], count: 10, birth: 2260, life: 320, seed: 5 });
  },
};
