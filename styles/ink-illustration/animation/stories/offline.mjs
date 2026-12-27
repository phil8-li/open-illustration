import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { particles, smear } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 4800;
// The one cord: from the right end of the left can, down the hanging U, up to the frayed knot.
const LINE = [[552, 478], [598, 520], [594, 585], [540, 665], [512, 725], [520, 775], [575, 812], [640, 798], [688, 735], [692, 650], [700, 585], [735, 565], [778, 545]];
const PIVOT = [350, 430];
// How much later the knot moves than the can. All cord drivers rest at DURATION - LAG.
const LAG = 220;

// The left can: perks up, draws far back, whips forward, is yanked, then sags.
const turnLeft = flow([[0, 0], [300, 0], [600, -6], [1150, -22], [1350, -23], [1620, 13], [1900, 10], [2060, 17], [2300, 9], [2700, 9], [3150, -8], [3450, -9], [3850, 4], [4200, -1.5], [4500, 0]]);
const slideLeft = flow([[0, 0], [600, -8], [1150, -86], [1350, -92], [1650, 66], [1900, 52], [2060, 78], [2400, 40], [2700, 36], [3150, -18], [3600, -12], [4100, 5], [4500, 0]]);
const dropLeft = flow([[0, 0], [2700, 0], [3150, 34], [3450, 36], [3950, -8], [4350, 0]]);

// Negative swing is up and to the right.
const swing = flow([[0, 0], [600, 3], [1150, 17], [1350, 20], [1600, -6], [1800, -2], [1950, -8], [2200, 9], [2500, -3], [2850, 3], [3250, 13], [3600, -7], [3950, 3], [4300, -0.8], [4580, 0]]);
const endX = flow([[0, 0], [600, -12], [1200, -96], [1380, -100], [1620, 62], [1850, 46], [2050, 70], [2300, -8], [2700, -4], [3200, -46], [3650, 24], [4050, -10], [4580, 0]]);
const endY = flow([[0, 0], [600, -16], [1150, 58], [1380, 66], [1620, 42], [1850, 34], [2050, 48], [2350, 96], [2700, 80], [3200, 66], [3650, -22], [4050, 8], [4580, 0]]);
const belly = flow([[0, 0], [1150, -40], [1600, 20], [2100, -30], [2500, 34], [3200, 10], [3700, -16], [4150, 6], [4580, 0]]);
const sag = flow([[0, 0], [600, 20], [1150, 50], [1600, -20], [2150, -6], [2450, 56], [3200, 52], [3700, -16], [4150, 5], [4580, 0]]);
// The line snaps nearly straight in the throw, and a wave runs back along it after the miss.
const taut = flow([[0, 0], [1350, 0], [1640, 0.72], [1850, 0.55], [2050, 0.7], [2300, 0]]);
const ripple = flow([[0, 0], [2050, 0], [2250, 22], [2600, 14], [3000, 0]]);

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

/** Where a point of the cord is, in the frame of the can. The knot moves later than the can. */
function thrown({ s, hold, n }, x, y, ms) {
  const late = Math.max(0, ms - LAG * s);
  const a = (swing(late) * s * s * (3 - 2 * s) * Math.PI) / 180;
  const [ax, ay] = LINE[0];
  const dx = x - ax;
  const dy = y - ay;
  const tail = s * s * s;
  const bow = Math.sin(Math.PI * s);
  let px = ax + dx * Math.cos(a) - dy * Math.sin(a) + endX(late) * tail + belly(late) * bow;
  let py = ay + dx * Math.sin(a) + dy * Math.cos(a) + endY(late) * tail + sag(late) * bow;
  const t = taut(late) * Math.min(1, s * 3) * Math.min(1, (1 - s) * 5);
  if (t) {
    const [ex, ey] = [LINE.at(-1)[0] + endX(late) - ax, LINE.at(-1)[1] + endY(late) - ay];
    const size = Math.hypot(ex, ey) || 1;
    // A short chord would crumple the cord, so it straightens only as far as the knot has flown.
    const reach = t * Math.max(0, Math.min(1, (size - 230) / 110));
    px += (ax + ex * s - (ey / size) * n - px) * reach;
    py += (ay + ey * s + (ex / size) * n - py) * reach;
  }
  py += ripple(ms) * bow * Math.sin(2 * Math.PI * (s * 1.4 + ms / 330));
  return [x + (px - x) * hold, y + (py - y) * hold];
}

/** The knot on the page. */
function knot(ms) {
  const [x, y] = thrown({ s: 1, hold: 1, n: 0 }, 778, 545, ms);
  const a = (turnLeft(ms) * Math.PI) / 180;
  const dx = x - PIVOT[0];
  const dy = y - PIVOT[1];
  return [PIVOT[0] + dx * Math.cos(a) - dy * Math.sin(a) + slideLeft(ms), PIVOT[1] + dx * Math.sin(a) + dy * Math.cos(a) + dropLeft(ms)];
}

export default {
  key: "ink/offline",
  style: "ink",
  name: "offline",
  id: "A26",
  title: "The line came loose",
  src: "artwork/offline-v2.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 throws both drawn cans into clear poses, whips the drawn cord taut with a traveling wave, and adds speed bristles and sparks at the near miss.",
  means: "A tin-can friend winds up, flings the line with everything it has, misses the eyelet by a hair and deflates.",
  says: "The left can draws far back and whips the cord; the knot shoots past under the eyelet, sparks pop, and both cans sag.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, loose cord, eyelet and marks stay still and clear.",
  beats: [
    { at: 0, label: "A loose line and an empty eyelet" },
    { at: 1250, label: "The big wind-up" },
    { at: 1700, label: "Whip! The line snaps straight" },
    { at: 2050, label: "So close: it passes right under" },
    { at: 2450, label: "A long, awkward pause" },
    { at: 3200, label: "Both cans deflate" },
    { at: 4000, label: "One swing home, ready to retry" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      { name: "can-left", islands: [0, 8, 11, 13, 17, 18, 19], pivot: PIVOT },
      { name: "can-right", islands: [1, 3, 5, 6, 7, 9, 10, 12, 14, 15, 16, 20, 21], pivot: [1065, 640] },
      { name: "mark-tall", islands: [2], pivot: [846, 472] },
      { name: "mark-small", islands: [4], pivot: [798, 472] },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    move(ctx, "can-left", { x: slideLeft, y: dropLeft, rotate: turnLeft });
    // The right can waits, leans in to catch, flinches, and sags 140 ms after its friend.
    move(ctx, "can-right", {
      x: flow([[0, 0], [700, 0], [1150, 26], [1350, 30], [1800, -42], [2050, -36], [2200, 34], [2600, -10], [2900, -10], [3350, 26], [3700, 24], [4200, -5], [4600, 0]]),
      y: flow([[0, 0], [2900, 0], [3300, 32], [3650, 34], [4150, -7], [4550, 0]]),
      rotate: flow([[0, 0], [500, 0], [750, -7], [1150, 6], [1350, 7], [1800, -11], [2040, -10], [2180, 10], [2450, -8], [2800, -7], [3300, 12], [3650, 11], [4100, -4], [4450, 1], [4650, 0]]),
    });
    bend(stage, ctx, "can-left", [{ prepare: cord(LINE), move: thrown }]);

    [["mark-tall", 20, -52, 1900], ["mark-small", -20, -46, 1990]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [700, -0.3], [1200, -0.55], [at - 200, -0.3], [at + 90, 1.35], [at + 300, 0.45], [at + 520, 0.9], [3200, -0.35], [3900, 0.1], [4500, 0]]);
      move(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });

    if (!stage.layers) return;
    smear(stage, ctx, { of: knot, at: 1430, dur: 520, bristles: 4, threshold: 0.7 });
    particles(stage, ctx, { preset: "spark", origin: [872, 628], spread: [10, 10], count: 9, birth: 1960, life: 320, seed: 4 });
  },
};
