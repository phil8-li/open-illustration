import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { clamp01, loopBeat, smooth } from "../../../../animation/engine/physics.mjs";

const DURATION = 4800;
// The one cord: from the right end of the left can, down the hanging U, up to the frayed knot.
const LINE = [[552, 478], [598, 520], [594, 585], [540, 665], [512, 725], [520, 775], [575, 812], [640, 798], [688, 735], [692, 650], [700, 585], [735, 565], [778, 545]];
// Gravity-straightened hanging profile: frayed knot uncurls and hangs limply downward under gravity (zero springy J-hook).
const LINE_LIMP = [[552, 478], [590, 534], [582, 604], [544, 678], [534, 748], [576, 804], [636, 816], [674, 862], [682, 922]];
const PIVOT = [350, 430];
// How much later the knot moves than the can. All cord drivers rest well before DURATION - LAG.
const LAG = 180;

// Left can gathers back (-9.5 deg), casts forward (+13.5 deg), then settles calmly into a low slumped lean as the cord hangs limply down.
const turnLeft = flow([
  [0, 0],
  [240, 0],
  [740, -9.5],
  [1420, 13.5],
  [1960, 5.2],
  [2800, 4.6],
  [3264, 2.5],
  [4100, 0],
  [DURATION, 0],
]);
const slideLeft = flow([
  [0, 0],
  [240, 0],
  [740, -18],
  [1420, 28],
  [1960, 10],
  [2800, 8],
  [3264, 4],
  [4100, 0],
  [DURATION, 0],
]);

// Cast drivers peak at 1420 ms, then hand off cleanly to `droop` so the frayed knot uncurls and hangs limply straight down through F5-F6.
const swing = flow([
  [0, 0],
  [260, 0],
  [760, 6],
  [1420, -6],
  [1940, 0],
  [DURATION, 0],
]);
const endX = flow([
  [0, 0],
  [260, 0],
  [760, -24],
  [1420, 66],
  [1940, 0],
  [DURATION, 0],
]);
const endY = flow([
  [0, 0],
  [260, 0],
  [760, 18],
  [1420, -72],
  [1940, 0],
  [DURATION, 0],
]);
const belly = flow([
  [0, 0],
  [760, -16],
  [1420, 26],
  [1940, 0],
  [DURATION, 0],
]);
const sag = flow([
  [0, 0],
  [760, 14],
  [1420, -34],
  [1940, 0],
  [DURATION, 0],
]);
const taut = flow([
  [0, 0],
  [1020, 0],
  [1420, 0.62],
  [1880, 0],
  [DURATION, 0],
]);
const droop = flow([
  [0, 0],
  [1300, 0],
  [1840, 1],
  [2820, 0.95],
  [3420, 0.34],
  [3980, 0],
  [DURATION, 0],
]);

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
 * `n`, its side of the line, the normal there, `hold`, and its exact normal-preserving limp gravity target.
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

/** Where a point of the cord is, in the frame of the can. The knot moves later than the can and uncurls limply downward after shortfall. */
function thrown({ s, hold, n, limpX, limpY }, x, y, ms) {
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
  const d = droop(late) * smooth((s - 0.14) / 0.26);
  px += (limpX - px) * d;
  py += (limpY - py) * d;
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
  rungWhy: "Rung 2 gathers and casts the grounded left can boldly forward to whip its inextensible cord near the eyelet before the severed knot uncurls and hangs limply straight down under gravity, while the right can leans deeply (-28u, -13 deg) with its short stub drooping downward in shared ma before both settle home.",
  means: "Grounded on the table, the left tin can gathers back and casts forward to whip its loose cord close to the eyelet; falling short, the frayed knot uncurls and hangs limply straight down under gravity as the right can leans sadly across the empty gap and its short stub droops downward before both ease home.",
  says: "The left can gathers back and casts forward, whipping the cord close to the eyelet before it falls short and hangs limply straight down under gravity; the right can leans deeply across the gap as its short stub droops in shared ma before both settle home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, loose cord, eyelet and marks stay still and clear.",
  beats: [
    { at: 0, label: "Two grounded cans, a loose cord, and an empty eyelet" },
    { at: 260, label: "Left can draws back to gather momentum" },
    { at: 760, label: "Bold forward cast whips the cord taut toward the eyelet" },
    { at: 1520, label: "Shortfall — frayed knot uncurls and drops limply straight down under gravity" },
    { at: 1980, label: "Shared drooping ma as the right can leans deeply and its short stub droops downward" },
    { at: 2820, label: "Both cans and limp cord ease monotonically home" },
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
    // Right can responds deeply (-28u, -13 deg) peering across the empty gap as its short stub droops downward.
    move(ctx, "can-right", {
      x: flow([
        [0, 0],
        [1680, 0],
        [2320, -28],
        [2840, -26],
        [3264, -12],
        [4100, 0],
        [DURATION, 0],
      ]),
      rotate: flow([
        [0, 0],
        [1680, 0],
        [2320, -13.0],
        [2840, -12.4],
        [3264, -5.8],
        [4100, 0],
        [DURATION, 0],
      ]),
    });
    bend(stage, ctx, "can-left", [{ prepare: cord(LINE, LINE_LIMP), move: thrown }]);

    // Droop the short right-can string stub (+42u downward) under gravity during the shared ma hold.
    const stubDroop = flow([
      [0, 0],
      [1640, 0],
      [2260, 1],
      [2840, 0.94],
      [3380, 0.36],
      [4060, 0],
      [DURATION, 0],
    ]);
    bend(stage, ctx, "can-right", [
      {
        amount: stubDroop,
        shape: (x, y) => {
          const k = clamp01((894 - x) / 68);
          const yw = clamp01(1 - Math.abs(y - 568) / 72);
          const w = k * k * yw;
          return w > 0 ? [w * 12, w * 42] : [0, 0];
        },
      },
    ]);

    // Single subtle 4u outward tremor on the break marks right on the cast peak (finished cleanly by 2000 ms).
    const tremor = (ms) => loopBeat(ms, { at: 1400, out: 140, hold: 80, back: 360, amp: 1, easeOut: "soft", easeBack: "cinematic" });
    move(ctx, "mark-small", { x: (ms) => -1.5 * tremor(ms), y: (ms) => -3.7 * tremor(ms) });
    move(ctx, "mark-tall", { x: (ms) => 1.5 * tremor(ms), y: (ms) => -3.7 * tremor(ms) });
  },
};
