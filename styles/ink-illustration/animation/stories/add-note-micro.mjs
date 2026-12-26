import { EASES, clamp01, smoother } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 3320;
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

/** A smooth curve through `[ms, value]` keys: no jump in speed, no overshoot, at rest at both ends. */
function flow(points) {
  const slope = points.map(([t, v], i) => {
    if (i === 0 || i === points.length - 1) return 0;
    const before = (v - points[i - 1][1]) / (t - points[i - 1][0]);
    const after = (points[i + 1][1] - v) / (points[i + 1][0] - t);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return (ms) => {
    const i = points.findIndex(([t]) => t >= ms);
    if (i <= 0) return i === 0 ? points[0][1] : points[points.length - 1][1];
    const [t0, v0] = points[i - 1];
    const [t1, v1] = points[i];
    const h = t1 - t0;
    const u = (ms - t0) / h;
    return (
      v0 * (1 + 2 * u) * (1 - u) ** 2 +
      slope[i - 1] * h * u * (1 - u) ** 2 +
      v1 * u * u * (3 - 2 * u) +
      slope[i] * h * u * u * (u - 1)
    );
  };
}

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

/**
 * Poses groups by attribute on the run clock and takes the attribute off at rest. A transform effect, even one that
 * moves nothing, is painted on its own layer with other edges than the picture has.
 */
function poser(stage, ctx) {
  const poses = [];
  ctx.tween({ duration: DURATION, onUpdate: (u, ms) => poses.forEach((pose) => pose(ms)) });
  return (target, { x, y, rotate, skewX, scaleX, scaleY, opacity }) => {
    const node = typeof target === "string" ? stage.actors.get(target) : target;
    poses.push((ms) => {
      if (opacity) node.style.opacity = String(opacity(ms));
      if (ms <= 0 || ms >= DURATION) return node.removeAttribute("transform");
      node.setAttribute(
        "transform",
        `translate(${x?.(ms) ?? 0} ${y?.(ms) ?? 0}) rotate(${rotate?.(ms) ?? 0}) skewX(${skewX?.(ms) ?? 0}) scale(${scaleX?.(ms) ?? 1} ${scaleY?.(ms) ?? 1})`
      );
    });
  };
}

export default {
  key: "ink/add-note-micro",
  style: "ink",
  name: "add-note-micro",
  id: "A20",
  title: "Make the first mark",
  src: "artwork/add-note-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Rung 1 turns the drawn pencil end over end to rub out the drawn wave and draw it again, with a rest-hidden stretch of the note edge behind it.",
  means: "A short pencil gives its first mark a second chance: it rubs the wave out, turns over and draws it again in one sure stroke.",
  says: "The pencil flips, erases the wave with its eraser, flips back and draws it anew as the two marks answer.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn note, wave, pencil and two marks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: poised pencil, folded corner and one mark" },
    { at: 320, label: "The pencil rocks back and unweights" },
    { at: 960, label: "A half turn puts the eraser on the end of the wave" },
    { at: 1700, label: "The eraser clears the last curl" },
    { at: 2440, label: "The turn goes on and brings the nib to the blank start" },
    { at: 3040, label: "One stroke draws the wave again" },
    { at: 3320, label: "Exactly the drawn pose again" },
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
    const pose = poser(stage, ctx);
    const [tx, ty] = REST_TIP;
    const tilt = flow([[0, 0], [130, 2.5], [320, -9], [480, -6], [960, 182], [1120, 177], [1310, 184], [1500, 176], [1700, 181], [2360, 357], [2500, 356], [2800, 361], [3040, 364], [3180, 357.5], [DURATION, 360]]);
    const hover = flow([[0, 0], [320, 0], [480, 1], [960, 1], [DURATION, 0]]);

    /** Offsets that put the nib (first half of a turn) or the eraser (second half) on `[px, py]`. */
    const nibAt = ([px, py]) => [px - tx, py - ty];
    const eraserAt = ([px, py], deg) => {
      const [ax, ay] = turned(HALF, deg);
      return [px - tx - ax * 2, py - ty - ay * 2];
    };
    /** In the air the middle of the pencil travels on an arc while it turns. */
    const fly = (ms, t0, t1, from, to, lift) => {
      const u = smoother((ms - t0) / (t1 - t0));
      const a = turned(HALF, tilt(t0));
      const b = turned(HALF, tilt(t1));
      const h = turned(HALF, tilt(ms));
      const c0 = [tx + from[0] + a[0], ty + from[1] + a[1]];
      const c1 = [tx + to[0] + b[0], ty + to[1] + b[1]];
      return [c0[0] + (c1[0] - c0[0]) * u - h[0] - tx, c0[1] + (c1[1] - c0[1]) * u - lift * Math.sin(Math.PI * u) - h[1] - ty];
    };
    const erased = (ms) => 1 - EASES.inOut((ms - 960) / 740);
    const drawn = (ms) => EASES.inOut((ms - 2500) / 540);

    const place = (ms) => {
      if (ms <= 0 || ms >= DURATION) return [0, 0];
      if (ms < 480) return [0, -26 * smoother((ms - 280) / 200) * hover(ms)];
      if (ms < 960) return fly(ms, 480, 960, [0, -26], eraserAt(REST_TIP, tilt(960)), 80);
      if (ms < 1700) return eraserAt(onWave(erased(ms)), tilt(ms));
      if (ms < 2360) return fly(ms, 1700, 2360, eraserAt(WAVE_START, tilt(1700)), nibAt([WAVE_START[0], WAVE_START[1] - 22]), 55);
      if (ms < 2500) return nibAt([WAVE_START[0], WAVE_START[1] - 22 * (1 - smoother((ms - 2360) / 140))]);
      if (ms < 3040) return nibAt(onWave(drawn(ms)));
      return [0, 0];
    };
    const pencil = { x: (ms) => place(ms)[0], y: (ms) => place(ms)[1], rotate: (ms) => (ms >= DURATION ? 0 : tilt(ms)) };

    const occ = mountOccluder(stage, {
      name: "pencil-over-note",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PENCIL_PAGE_OCCLUDER,
    });
    pose("pencil", pencil);
    if (occ?.mover) pose(occ.mover, pencil);

    ctx.sweepReveal("ink-stroke", {
      axis: "width",
      from: 0,
      to: REVEAL_FULL_W,
      duration: DURATION,
      ease: (u) => {
        const ms = u * DURATION;
        if (ms <= 960 || ms >= 3040) return 1;
        const q = ms < 1700 ? erased(ms) : ms < 2500 ? 0 : drawn(ms);
        if (q <= 0.01) return 0;
        return q >= 0.99 ? 1 : clamp01((onWave(q)[0] - REVEAL_X0) / REVEAL_FULL_W);
      },
    });

    const bridge = flow([[0, 0], [480, 0], [700, 1], [3040, 1], [3150, 0], [DURATION, 0]]);
    pose("note-edge-bridge", { opacity: bridge });

    // The note gives a little under the eraser and springs back late.
    pose("base", { rotate: flow([[0, 0], [960, 0], [1100, -1.5], [1300, -0.4], [1500, -1.6], [1810, 0.8], [2100, -0.2], [2500, 0], [2700, -0.7], [3150, 0.4], [DURATION, 0]]) });

    [["tick-left", -12, -26, 3040], ["tick-right", 10, -28, 3120]].forEach(([name, dx, dy, at]) => {
      const answer = flow([[0, 0], [320, 0.2], [900, -0.7], [2400, -0.55], [at - 120, -0.4], [at + 80, 1], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * answer(ms), y: (ms) => dy * answer(ms) });
    });
  },
};
