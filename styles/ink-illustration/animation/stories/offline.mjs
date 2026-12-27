import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";

const DURATION = 4800;
// The one cord: from the right end of the left can, down the hanging U, up to the frayed knot.
const LINE = [[552, 478], [598, 520], [594, 585], [540, 665], [512, 725], [520, 775], [575, 812], [640, 798], [688, 735], [692, 650], [700, 585], [735, 565], [778, 545]];
const PIVOT = [350, 430];
// How much later the knot moves than the can. All cord drivers rest well before DURATION - LAG.
const LAG = 180;

// Left can stays grounded (zero floor-sinking droop): one gentle tilt casts the cord, then eases back.
const turnLeft = flow([
  [0, 0],
  [260, 0],
  [780, -4.2],
  [1460, 6.2],
  [2720, 5.4],
  [3480, 1.8],
  [4020, 0],
  [DURATION, 0],
]);
const slideLeft = flow([
  [0, 0],
  [260, 0],
  [780, -6],
  [1460, 10],
  [2720, 8],
  [3480, 2.5],
  [4020, 0],
  [DURATION, 0],
]);

// Smooth, natural cord cast: extends toward the eyelet, falls just short, and hangs quietly under gravity.
const swing = flow([
  [0, 0],
  [300, 0],
  [820, 4.5],
  [1460, -4.5],
  [2080, 3.5],
  [2760, 2.5],
  [3520, 0.8],
  [3980, 0],
  [DURATION, 0],
]);
const endX = flow([
  [0, 0],
  [300, 0],
  [820, -14],
  [1520, 44],
  [2120, 14],
  [2780, 10],
  [3540, 3],
  [3980, 0],
  [DURATION, 0],
]);
const endY = flow([
  [0, 0],
  [300, 0],
  [820, 10],
  [1520, 14],
  [2160, 46],
  [2780, 42],
  [3540, 12],
  [3980, 0],
  [DURATION, 0],
]);
const belly = flow([
  [0, 0],
  [820, -10],
  [1520, 12],
  [2160, 8],
  [2780, 6],
  [3540, 2],
  [3980, 0],
  [DURATION, 0],
]);
const sag = flow([
  [0, 0],
  [820, 8],
  [1520, -8],
  [2160, 24],
  [2780, 22],
  [3540, 6],
  [3980, 0],
  [DURATION, 0],
]);
const taut = flow([
  [0, 0],
  [1120, 0],
  [1520, 0.34],
  [2060, 0],
  [DURATION, 0],
]);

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
    // A short chord would crumple the cord, so it straightens only as far as the knot has reached.
    const reach = t * Math.max(0, Math.min(1, (size - 230) / 110));
    px += (ax + ex * s - (ey / size) * n - px) * reach;
    py += (ay + ey * s + (ex / size) * n - py) * reach;
  }
  return [x + (px - x) * hold, y + (py - y) * hold];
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
  rungWhy: "Rung 2 tilts the grounded left can gently to cast the cord just short of the eyelet so it hangs under gravity, while the right can waits and leans 2.6 deg before both ease home.",
  means: "Grounded on the table, the left tin can tilts gently to cast its cord toward the eyelet; the knot falls just short and hangs naturally while the right can pauses, leans subtly in response, and both settle back.",
  says: "A small grounded tilt from the left can casts the cord just short where it hangs under gravity; the right can waits, leans slightly in response, and both ease calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, loose cord, eyelet and marks stay still and clear.",
  beats: [
    { at: 0, label: "Two grounded cans, a loose cord, and an empty eyelet" },
    { at: 780, label: "Left can gathers slightly on its base" },
    { at: 1480, label: "A gentle tilt casts the cord toward the eyelet" },
    { at: 2120, label: "The knot falls just short and hangs naturally" },
    { at: 2560, label: "After a quiet beat, the right can leans 2.6 deg in response" },
    { at: 3980, label: "Both cans and the hanging cord settle calmly to rest" },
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
    move(ctx, "can-left", { x: slideLeft, rotate: turnLeft });
    // Right can waits calmly while the cord is cast, then leans 2.6 deg grounded on its base.
    move(ctx, "can-right", {
      x: flow([[0, 0], [1860, 0], [2540, -5], [2980, -4.5], [3620, -1.5], [4120, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [1860, 0], [2540, -2.6], [2980, -2.4], [3620, -0.7], [4120, 0], [DURATION, 0]]),
    });
    bend(stage, ctx, "can-left", [{ prepare: cord(LINE), move: thrown }]);

    // Marks stay quietly at rest (zero sparks, zero smear, zero floor-sinking droop).
  },
};
