import { EASES, clamp01, smoother } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";
import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, mountContactShadow, particles, smear } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 3900;
// Exact graphite nib apex of the bold brush-pen pencil (island #1) at rest
const REST_TIP = [696, 644];

// Exact measured centerline of the flowing fude brush S-wave (from island #1, x=512..696),
// tracing left-to-right from the rounded start tip over the upper crest, through the lower belly,
// and up into the resting graphite nib apex.
const S_WAVE_CENTERLINE = [
  [515, 641],
  [524, 635],
  [536, 627],
  [550, 621],
  [564, 617.5],
  [577, 617],
  [592, 620],
  [607, 626],
  [622, 635],
  [637, 643.5],
  [652, 649.5],
  [667, 651.5],
  [682, 649.5],
  [696, 644],
];

// Hollow interior silhouette of the pencil barrel (strictly inside island #1's outer ink contours,
// with >30u clearance from the note page and ink ticks at rest for 0.00% rest delta). Masks the
// note page and background ticks whenever the pencil sweeps in front so the barrel stays solid opaque.
const PENCIL_PAGE_OCCLUDER = [
  [1072, 178],
  [1044, 198],
  [1014, 224],
  [976, 258],
  [918, 315],
  [838, 395],
  [764, 475],
  [736, 550],
  [718, 598],
  [706, 636],
  [750, 622],
  [836, 595],
  [896, 550],
  [972, 475],
  [1048, 395],
  [1128, 315],
  [1170, 260],
  [1168, 220],
  [1140, 186],
  [1106, 174],
];

const REVEAL_X0 = 506;
const REVEAL_FULL_W = 208;

// The rounded end of the eraser, and the half length from the nib to the middle of the pencil.
const ERASER_END = [1150, 186];
const HALF = [(ERASER_END[0] - REST_TIP[0]) / 2, (ERASER_END[1] - REST_TIP[1]) / 2];
const WAVE_START = S_WAVE_CENTERLINE[0];

/** The point at share `q` of the drawn wave, from its left end (0) to the nib at rest (1). */
function onWave(q) {
  const line = S_WAVE_CENTERLINE;
  const i = Math.min(line.length - 2, Math.floor(q * (line.length - 1)));
  const k = q * (line.length - 1) - i;
  return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k];
}

function turned([x, y], deg) {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
}

const [TX, TY] = REST_TIP;
// Degrees of the pencil: a coil, a half turn onto its eraser, two scrubs, and the turn goes on to the nib.
const tilt = flow([[0, 0], [150, 4], [420, -19], [560, -17], [980, 196], [1120, 170], [1350, 190], [1560, 174], [1740, 183], [1880, 172], [1990, 192], [2120, 180], [2640, 372], [2780, 352], [2900, 358], [3460, 367], [3620, 352], [3760, 362], [DURATION, 360]]);
// Share of the wave that is left, and the share that is drawn again. A last crumb of it needs a second scrub.
const left = flow([[0, 1], [1010, 1], [1500, 0.14], [1640, 0.3], [1740, 0.2], [1920, 0]]);
const redrawn = (ms) => EASES.inOut((ms - 2850) / 560);

/** Offsets that put the nib (first half of a turn) or the eraser (second half) on `[px, py]`. */
const nibAt = ([px, py]) => [px - TX, py - TY];
const eraserAt = ([px, py], deg) => {
  const [ax, ay] = turned(HALF, deg);
  return [px - TX - ax * 2, py - TY - ay * 2];
};

/** In the air the middle of the pencil travels on an arc while it turns. */
const fly = (ms, t0, t1, from, to, lift) => {
  const u = smoother((ms - t0) / (t1 - t0));
  const a = turned(HALF, tilt(t0));
  const b = turned(HALF, tilt(t1));
  const h = turned(HALF, tilt(ms));
  const c0 = [TX + from[0] + a[0], TY + from[1] + a[1]];
  const c1 = [TX + to[0] + b[0], TY + to[1] + b[1]];
  return [c0[0] + (c1[0] - c0[0]) * u - h[0] - TX, c0[1] + (c1[1] - c0[1]) * u - lift * Math.sin(Math.PI * u) - h[1] - TY];
};

const DIP = [34, -44];
function place(ms) {
  if (ms <= 0 || ms >= DURATION) return [0, 0];
  if (ms < 560) {
    const k = smoother((ms - 200) / 300);
    return [DIP[0] * k, DIP[1] * k];
  }
  if (ms < 980) return fly(ms, 560, 980, DIP, eraserAt(REST_TIP, tilt(980)), 62);
  if (ms < 1920) return eraserAt(onWave(left(ms)), tilt(ms));
  if (ms < 2700) return fly(ms, 1920, 2700, eraserAt(WAVE_START, tilt(1920)), nibAt([WAVE_START[0], WAVE_START[1] - 34]), 50);
  if (ms < 2850) return nibAt([WAVE_START[0], WAVE_START[1] - 34 * (1 - smoother((ms - 2700) / 150))]);
  if (ms < 3410) return nibAt(onWave(redrawn(ms)));
  // A proud little hop off the finished stroke.
  const u = (ms - 3410) / 380;
  return [0, u < 1 ? -38 * Math.sin(Math.PI * u) ** 2 : 0];
}

/** The end of the eraser on the page. */
function eraserEnd(ms) {
  const [x, y] = place(ms);
  const [ax, ay] = turned(HALF, tilt(ms));
  return [TX + x + ax * 2, TY + y + ay * 2];
}

export default {
  key: "ink/add-note-micro",
  style: "ink",
  name: "add-note-micro",
  id: "A20",
  title: "Make the first mark",
  src: "artwork/add-note-micro-v2.svg",
  format: "micro-spot",
  rung: 2,
  rungWhy: "Rung 2 turns the drawn pencil end over end to scrub out the drawn wave and draw it again, and adds speed bristles, eraser crumbs, a contact stroke and a flourish.",
  means: "A fussy pencil spots a flaw in its first mark, scrubs it away with far too much zeal and draws it anew with pride.",
  says: "The pencil coils, flips, scrubs the wave out twice, flips back, draws it in one sure stroke and adds a flourish.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn note, wave, pencil and two marks stay still and clear.",
  beats: [
    { at: 0, label: "Hmm. That wave is not quite right" },
    { at: 420, label: "Coil" },
    { at: 800, label: "Flip!" },
    { at: 1250, label: "A committed scrub" },
    { at: 1750, label: "One crumb left: scrub again" },
    { at: 2350, label: "Flip back" },
    { at: 3100, label: "One sure stroke, and a flourish" },
  ],
  rig: {
    basePivot: [549, 658],
    actors: [
      { name: "tick-left", islands: [2], pivot: [718, 398], layer: "back" },
      { name: "tick-right", islands: [3], pivot: [764, 386], layer: "back" },
    ],
    cuts: [
      {
        name: "ink-stroke",
        fromIsland: 1,
        maskOutFromBase: false,
        polygon: [
          [500, 595],
          [696, 595],
          [698, 629],
          [708, 653],
          [708, 672],
          [500, 672],
        ],
        attachPaths: [
          { d: "M 696 643 L 702 640", strokeWidth: 20, strokeLinecap: "round" },
        ],
        pivot: [604, 634],
        layer: "front",
        reveal: {
          name: "ink-stroke",
          rect: [REVEAL_X0, 595, REVEAL_FULL_W, 80],
        },
      },
      {
        name: "pencil",
        fromIsland: 1,
        polygon: [
          [698, 629],
          [692, 648],
          [708, 653],
          [708, 672],
          [1200, 672],
          [1200, 145],
          [696, 145],
          [696, 595],
        ],
        baseExcludePolygon: [
          [500, 145],
          [1200, 145],
          [1200, 675],
          [500, 675],
        ],
        includeIslands: [4, 5],
        pivot: REST_TIP,
        layer: "front",
      },
    ],
    continuations: [
      // Rest-hidden Rung-1 structural continuation bridging the sticky note's right border behind the resting pencil barrel.
      {
        name: "note-edge-bridge",
        parent: "base",
        layer: "back",
        d: "M 718 488 L 862 618",
        strokeWidth: 23,
        strokeLinecap: "round",
        pivot: [790, 552],
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    const pencil = { x: (ms) => place(ms)[0], y: (ms) => place(ms)[1], rotate: tilt };
    const occ = mountOccluder(stage, {
      name: "pencil-over-note",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PENCIL_PAGE_OCCLUDER,
    });
    move(ctx, "pencil", pencil);
    if (occ?.mover) move(ctx, occ.mover, pencil);

    ctx.sweepReveal("ink-stroke", {
      axis: "width",
      from: 0,
      to: REVEAL_FULL_W,
      duration: DURATION,
      ease: (u) => {
        const ms = u * DURATION;
        if (ms <= 1010 || ms >= 3410) return 1;
        const q = ms < 1920 ? left(ms) : ms < 2850 ? 0 : redrawn(ms);
        if (q <= 0.01) return 0;
        return q >= 0.99 ? 1 : clamp01((onWave(q)[0] - REVEAL_X0) / REVEAL_FULL_W);
      },
    });
    move(ctx, "note-edge-bridge", { opacity: flow([[0, 0], [480, 0], [700, 1], [3500, 1], [3700, 0], [DURATION, 0]]) });

    // The note gives under the eraser: it dips where it is pressed and springs back late.
    move(ctx, "base", { rotate: flow([[0, 0], [420, 1.2], [980, 0], [1100, -2.6], [1350, -0.6], [1560, -2.4], [1740, -1], [1880, -2.8], [2150, 1.4], [2450, -0.4], [2850, 0], [3100, -0.8], [3500, 0.9], [3750, 0]]) });
    const press = flow([[0, 0], [950, 0], [1060, 26], [1300, 14], [1500, 24], [1850, 20], [2100, -8], [2350, 3], [2600, 0]]);
    bend(stage, ctx, "base", [{ amount: press, shape: (x, y) => [0, y > 780 ? Math.exp(-(((x - 600) / 210) ** 2)) : 0] }]);

    [["tick-left", -18, -38, 560], ["tick-right", 16, -42, 640]].forEach(([name, dx, dy, at]) => {
      const answer = flow([[0, 0], [200, 0.2], [at - 140, -0.5], [at + 120, 1], [at + 380, 0.1], [2500, -0.5], [at + 2900, 1.3], [at + 3080, 0.3], [DURATION, 0]]);
      move(ctx, name, { x: (ms) => dx * answer(ms), y: (ms) => dy * answer(ms) });
    });

    if (!stage.layers) return;
    smear(stage, ctx, { of: eraserEnd, at: 620, dur: 340, bristles: 4, threshold: 1.6 });
    smear(stage, ctx, { of: eraserEnd, at: 2120, dur: 440, bristles: 3, threshold: 1.6 });
    mountContactShadow(stage, ctx, {
      at: [604, 690],
      width: 130,
      travel: (ms) => (ms < 1920 ? onWave(left(ms))[0] - 604 : 0),
      show: (ms) => clamp01(Math.min((ms - 950) / 60, (1920 - ms) / 60)),
      strokes: 2,
    });
    particles(stage, ctx, { preset: "dust", origin: [640, 665], spread: [110, 14], count: 9, birth: 1080, life: 520, wind: -300, seed: 3 });
    particles(stage, ctx, { preset: "dust", origin: [540, 660], spread: [50, 14], count: 7, birth: 1780, life: 420, wind: -500, seed: 7 });
    inkStroke(stage, ctx, { points: [[520, 700], [570, 722], [640, 728], [705, 716], [752, 692], [790, 668]], widths: [2, 15, 3], at: 3400, dur: 200, hold: 130, fadeDur: 150 });
  },
};
