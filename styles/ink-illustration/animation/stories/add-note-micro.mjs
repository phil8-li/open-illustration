import { EASES, clamp01, smoother } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";
import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";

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
// Balanced F1-F9 pacing: nimble flip to eraser, wrist-rocking scrub, crisp blank-page ma, visible return flip, sure redraw, poised finish settle.
const baseTilt = flow([
  [0, 0],
  [160, 0],
  [620, 180],
  [1260, 180],
  [1580, 180],
  [2020, 357],
  [2650, 362.8],
  [3080, 361.2],
  [3360, 360],
  [DURATION, 360],
]);
const scrubRock = (ms) => {
  if (ms <= 640 || ms >= 1240) return 0;
  const u = (ms - 640) / 600;
  return 7 * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * 3 * u);
};
const tilt = (ms) => baseTilt(ms) + scrubRock(ms);
// Share of the wave erased (F3), held blank (F4), then cleanly redrawn (F6) in one continuous pass.
const left = flow([[0, 1], [640, 1], [1240, 0]]);
const redrawn = (ms) => EASES.inOut(clamp01((ms - 2020) / 720));

/** Offsets that put the nib (first half of a turn) or the eraser (second half) on `[px, py]`. */
const nibAt = ([px, py]) => [px - TX, py - TY];
const eraserAt = ([px, py], deg) => {
  const [ax, ay] = turned(HALF, deg);
  return [px - TX - ax * 2, py - TY - ay * 2];
};

/** Low arc close to the paper while turning end-over-end. */
const fly = (ms, t0, t1, from, to, lift) => {
  const u = smoother((ms - t0) / (t1 - t0));
  const a = turned(HALF, tilt(t0));
  const b = turned(HALF, tilt(t1));
  const h = turned(HALF, tilt(ms));
  const c0 = [TX + from[0] + a[0], TY + from[1] + a[1]];
  const c1 = [TX + to[0] + b[0], TY + to[1] + b[1]];
  return [c0[0] + (c1[0] - c0[0]) * u - h[0] - TX, c0[1] + (c1[1] - c0[1]) * u - lift * Math.sin(Math.PI * u) - h[1] - TY];
};

function place(ms) {
  if (ms <= 160 || ms >= 2740) return [0, 0];
  if (ms < 620) return fly(ms, 160, 620, [0, 0], eraserAt(REST_TIP, tilt(620)), 24);
  if (ms < 1260) return eraserAt(onWave(left(ms)), tilt(ms));
  if (ms < 1580) return eraserAt(WAVE_START, tilt(ms));
  if (ms < 2020) return fly(ms, 1580, 2020, eraserAt(WAVE_START, tilt(1580)), nibAt(WAVE_START), 24);
  return nibAt(onWave(redrawn(ms)));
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
  rungWhy: "Rung 2 flips the pencil onto its eraser to scrub the wave away with wrist-rocking force, holds a crisp blank-page ma while crumbs drift off, flips back to the nib, redraws the stroke with tangible note give, and eases into a poised finish settle.",
  means: "A pencil flips onto its eraser, scrubs away its first mark as the note flexes and crumbs drift off, pauses over the clean blank slate, flips back to the nib, draws the wave anew, and settles with a poised finish.",
  says: "The pencil flips over to scrub the wave away with wrist-rocking force, pauses over the crisp blank slate while crumbs drift off, flips back to redraw the stroke with paper give, and eases into a poised finish.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn note, wave, pencil and two marks stay still and clear.",
  beats: [
    { at: 0, label: "Pencil poised at the end of the drawn wave" },
    { at: 160, label: "Turns over in a low mid-air arc onto its eraser" },
    { at: 640, label: "Wrist-rocking scrub erases the wave as the note flexes and crumbs scatter" },
    { at: 1260, label: "Crisp blank-page ma hold while eraser crumbs drift away" },
    { at: 1580, label: "Turns back 180 deg in mid-air to the graphite nib" },
    { at: 2020, label: "Draws the wave cleanly across the page in one sure stroke" },
    { at: 2740, label: "Poised finish settle into quiet rest" },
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
        if (ms <= 640 || ms >= 2740) return 1;
        const q = ms < 1260 ? left(ms) : ms < 2020 ? 0 : redrawn(ms);
        if (q <= 0.01) return 0;
        return q >= 0.99 ? 1 : clamp01((onWave(q)[0] - REVEAL_X0) / REVEAL_FULL_W);
      },
    });
    move(ctx, "note-edge-bridge", { opacity: flow([[0, 0], [140, 0], [320, 1], [2720, 1], [3020, 0], [DURATION, 0]]) });

    // Tangible friction give on the note during erasing (-2.8 deg) and light counter-press during redraw (+1.6 deg).
    move(ctx, "base", {
      rotate: flow([
        [0, 0],
        [620, 0],
        [960, -2.8],
        [1260, -2.1],
        [1580, 0],
        [2020, 0],
        [2420, 1.6],
        [2652, 1.4],
        [3180, 0],
        [DURATION, 0],
      ]),
    });
    const press = flow([
      [0, 0],
      [620, 0],
      [960, 22],
      [1260, 17],
      [1580, 0],
      [2020, 0],
      [2420, 11],
      [2680, 8],
      [3180, 0],
      [DURATION, 0],
    ]);
    bend(stage, ctx, "base", [{ amount: press, shape: (x, y) => [0, y > 760 ? Math.exp(-(((x - 600) / 220) ** 2)) : 0] }]);

    // Marks stay quietly at rest (no cheering jumps, no smears, no late flourish).

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [604, 690],
      width: 115,
      travel: (ms) => (ms < 1440 ? onWave(left(ms))[0] - 604 : 0),
      show: (ms) => clamp01(Math.min((ms - 620) / 80, (1440 - ms) / 180)) * 0.62,
      strokes: 2,
    });
    // Staggered eraser crumbs scatter during F3 erasing and drift smoothly past F4 blank-page ma before clearing.
    particles(stage, ctx, { preset: "dust", origin: [625, 655], spread: [75, 10], count: 5, birth: 720, life: 580, wind: -185, seed: 3 });
    particles(stage, ctx, { preset: "dust", origin: [575, 652], spread: [65, 10], count: 4, birth: 980, life: 560, wind: -155, seed: 7 });
  },
};
