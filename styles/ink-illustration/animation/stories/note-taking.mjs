import {
  EASES,
  clamp01,
  keys,
  loopBeat,
  loopEnvelope,
  smoother,
  spatialArc,
} from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4200;

// 3-Act timeline milestones (0..4200 ms):
// - Act I (0..1240 ms):
//     0..430 ms: pen floats off the page (+16u, -24u) and tips back toward its clip (+4.2 deg)
//     430..1240 ms: high catching crescent above the page to left start [596, 725.2] (-5.8 deg)
// - Act II (1240..2520 ms):
//     1240..1360 ms: delicate touchdown & notepad cushion (+2.8u)
//     1340..2480 ms: practiced 3-phase penCruise trace along the exact curved centerline of #4
// - Act III (2480..4000 ms):
//     2480..3080 ms: poised flourish lift beyond the right taper (+34u, -50u, +6.2 deg)
//     2590..3880 ms: delayed upper sticky tab perk (38u along pad normal, -5.0 deg) & calm settle
//     3020..3990 ms: curved C2 return to exact resting gap (0, 0, 0 deg); 3990..4200 ms serene hold
const COCK_END_MS = 430;
const LAND_MS = 1240;
const DRAW_START_MS = 1320;
const DRAW_END_MS = 2480;
const LIFT_END_MS = 3040;
const RETURN_START_MS = 2960;
const RETURN_END_MS = 3990;

// Exact integer resting rollerball nib apex
const REST_TIP = [818, 667];

// Exact measured centerline of island #4 (lower shorthand underline, x=595..809)
const UNDERLINE_CENTERLINE = [
  [596.0, 725.2],
  [612.0, 720.8],
  [628.0, 715.7],
  [644.0, 711.3],
  [660.0, 706.1],
  [676.0, 700.8],
  [692.0, 696.2],
  [708.0, 691.8],
  [724.0, 687.3],
  [740.0, 683.3],
  [756.0, 679.6],
  [772.0, 676.1],
  [788.0, 672.0],
  [804.0, 668.6],
  [811.0, 666.8],
];

const START_PT = UNDERLINE_CENTERLINE[0];
const END_PT = UNDERLINE_CENTERLINE[UNDERLINE_CENTERLINE.length - 1];
const COCK_DX = 16;
const COCK_DY = -24;
const APPROACH_STEP_DX = START_PT[0] - REST_TIP[0] - COCK_DX;
const APPROACH_STEP_DY = START_PT[1] - REST_TIP[1] - COCK_DY;

const LIFT_TARGET_DX = 34;
const LIFT_TARGET_DY = -50;
const LIFT_STEP_DX = LIFT_TARGET_DX - (END_PT[0] - REST_TIP[0]);
const LIFT_STEP_DY = LIFT_TARGET_DY - (END_PT[1] - REST_TIP[1]);

const TAB_UPPER_PIVOT = [1037, 551];
const TAB_PERK_DIST = 38;
const TAB_NORMAL_X = 0.8846;
const TAB_NORMAL_Y = -0.4664;
const TAB_PERK_DEG = -5.0;

// Midline interior silhouette of the clip-top rollerball pen (strictly inset inside the outer ink walls
// of island #0, covering the hollow barrel, cap, clip, and nose cone). Keeps the pen 100% opaque in
// both light and dark themes over the notepad rim continuation and bullet rows with 0.00% rest delta.
const PEN_OCCLUDER = [
  [824, 654],
  [832, 622],
  [843, 591],
  [869, 546],
  [918, 478],
  [957, 424],
  [994, 375],
  [1004, 355],
  [1041, 302],
  [1056, 282],
  [1140, 175],
  [1168, 154],
  [1184, 151],
  [1201, 163],
  [1205, 178],
  [1197, 206],
  [1209, 226],
  [1208, 242],
  [1133, 351],
  [1100, 391],
  [1096, 386],
  [1094, 366],
  [1076, 382],
  [1060, 400],
  [1045, 415],
  [1007, 466],
  [992, 488],
  [956, 535],
  [892, 612],
  [850, 645],
  [836, 653],
  [827, 660],
];

function buildPenCruise(a = 0.16, b = 0.24) {
  const V = 1 / (1 - 0.5 * (a + b));
  return (u) => {
    const v = clamp01(u);
    if (v <= 0) return 0;
    if (v >= 1) return 1;
    if (v < a) return V * 0.5 * (v - (a / Math.PI) * Math.sin((Math.PI * v) / a));
    if (v < 1 - b) return V * (0.5 * a + (v - a));
    const s = v - (1 - b);
    return V * (1 - 0.5 * a - b + 0.5 * (s + (b / Math.PI) * Math.sin((Math.PI * s) / b)));
  };
}

function buildCenterlineSampler(waypoints) {
  const segLens = [];
  let total = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const l = Math.hypot(waypoints[i][0] - waypoints[i - 1][0], waypoints[i][1] - waypoints[i - 1][1]);
    segLens.push(l);
    total += l;
  }
  return (u) => {
    const dist = clamp01(u) * total;
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      if (acc + segLens[i] >= dist || i === segLens.length - 1) {
        const local = segLens[i] > 0 ? (dist - acc) / segLens[i] : 0;
        const a = waypoints[i];
        const b = waypoints[i + 1];
        return [a[0] + (b[0] - a[0]) * local, a[1] + (b[1] - a[1]) * local];
      }
      acc += segLens[i];
    }
    return waypoints[waypoints.length - 1];
  };
}

const penCruise = buildPenCruise(0.16, 0.24);
const sampleUnderline = buildCenterlineSampler(UNDERLINE_CENTERLINE);

export default {
  key: "ink/note-taking",
  style: "ink",
  name: "note-taking",
  id: "A21",
  title: "Catch the thought",
  src: "artwork/note-taking-v1.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 uses only the existing brush-pen artwork plus rest-hidden structural continuations: a notepad right-edge rim bridge concealed behind the pen's theme-neutral luminance occluder at rest, and two upper-tab root continuations tucked deeply behind a stationary notepad-rim slotClip. The visible shorthand stroke #4 stays solid across every loop while the clip-top rollerball lifts, arcs to its start, traces its curved centerline under pressure, flourishes off the taper, cues the lagging upper sticky tab, and settles cleanly home.",
  means:
    "A clip-top rollerball pen pauses poised beside a shorthand stroke, floats up and swings through a high catch-up arc to the stroke's entrance, reinforces the rising curve in one practiced pass while the sheet yields softly, then lifts in an elegant flourish that wakes the upper index tab before settling home.",
  says:
    "Clip-top pen floats up and arcs back over the page to catch the shorthand stroke's start, traces the rising curve with practiced speed as the sheet yields softly, lifts in a crisp flourish that perks the upper sticky tab, and settles cleanly back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the spiral steno notepad, shorthand marks, staggered index tabs, and clip-top pen remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Original pen tip poised just clear of shorthand stroke #4; notepad, five rings, bullets, and tabs unchanged.",
    },
    {
      at: 430,
      label: "Gathering hesitation — the nib floats off the page while the clip end tilts back in anticipation.",
    },
    {
      at: 820,
      label: "High catch-up crescent — the pen travels cleanly above the page clear of the bullets toward the stroke's left entrance.",
    },
    {
      at: 1240,
      label: "Delicate touchdown — the tip meets the left end of #4, the top sheet cushions softly, and the barrel leans into writing pitch.",
    },
    {
      at: 2030,
      label: "Practiced capture pass — the nib glides along the exact rising curve of #4, gathering speed through the middle before tapering.",
    },
    {
      at: 2920,
      label: "The flourish — the nib clears the paper with clip follow-through as the upper index tab perks outward on a calm paper lag.",
    },
    {
      at: 4200,
      label: "Tip, clip, shorthand marks, spiral rings, and staggered index tabs restored exactly to rest.",
    },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [],
    cuts: [
      {
        name: "pen",
        fromIsland: 0,
        polygon: [
          [960.1, 408.3],
          [982, 346],
          [1112, 136],
          [1238, 122],
          [1238, 258],
          [1118, 416],
          [1058, 434],
          [1018, 476],
          [1000.9, 486.1],
          [991.7, 502.3],
          [968, 560],
          [900, 640],
          [824, 680],
          [806, 666],
          [818, 595],
          [858, 520],
          [950.0, 422.6],
        ],
        baseExcludePolygon: [
          [961.5, 410.5],
          [982, 346],
          [1112, 136],
          [1238, 122],
          [1238, 258],
          [1118, 416],
          [1058, 434],
          [1018, 476],
          [999.5, 484.0],
          [990.5, 500.0],
          [968, 560],
          [900, 640],
          [824, 680],
          [806, 666],
          [818, 595],
          [858, 520],
          [951.5, 424.5],
        ],
        pivot: REST_TIP,
        layer: "front",
      },
      {
        name: "tab-upper",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [1007.2, 496.0],
          [1015.0, 508.0],
          [1036.5, 546.5],
          [1062.5, 594.5],
          [1066.8, 606.3],
          [1086, 601.5],
          [1118, 591],
          [1118, 558],
          [1072, 478],
          [1034, 480],
        ],
        baseExcludePolygon: [
          [1009.0, 495.5],
          [1016.0, 508.0],
          [1037.5, 546.5],
          [1063.5, 594.5],
          [1068.5, 605.8],
          [1086, 601.5],
          [1118, 591],
          [1118, 558],
          [1072, 478],
          [1034, 480],
        ],
        slotClip: [
          [995, 474],
          [1007.2, 496.0],
          [1013.2, 506.6],
          [1033.5, 547.5],
          [1053.8, 584.2],
          [1060.3, 595.9],
          [1074, 618],
          [1220, 618],
          [1220, 440],
          [995, 458],
        ],
        attachPaths: [
          { d: "M 1015 501.3 L 948 514.1", strokeWidth: 11.0, strokeLinecap: "butt" },
          { d: "M 1070 596.3 L 1002 638.3", strokeWidth: 12.6, strokeLinecap: "butt" },
        ],
        pivot: TAB_UPPER_PIVOT,
        layer: "back",
      },
    ],
    continuations: [
      {
        name: "notepad-edge-bridge",
        parent: "base",
        layer: "back",
        d: "M 952.5 413.0 L 997.5 496.5",
        strokeWidth: 14.8,
        strokeLinecap: "butt",
        pivot: [975, 455],
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    const occ = mountOccluder(stage, {
      name: "pen-over-pad",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PEN_OCCLUDER,
    });

    // Subtle paper pressure cushion on the steno notepad during touchdown and writing contact.
    const baseY = (ms) =>
      loopBeat(ms, { at: 1210, out: 180, hold: 1020, back: 460, amp: 2.6, easeOut: "soft", easeBack: "cinematic" });
    ctx.track("base", { y: baseY }, DURATION);

    // Act I-a (0..430 ms): Pen floats up and cocks gently back toward its clip (alive well before 8% = 336ms).
    const cockArc = spatialArc(COCK_DX, COCK_DY, {
      bow: -6,
      progress: (ms) => smoother(clamp01(ms / COCK_END_MS)),
      profile: "smooth",
    });

    // Act I-b (430..1240 ms): High, flowing catch-up crescent above the blank lower page to START_PT.
    const approachArc = spatialArc(APPROACH_STEP_DX, APPROACH_STEP_DY, {
      bow: 62,
      progress: (ms) => smoother(clamp01((ms - COCK_END_MS) / (LAND_MS - COCK_END_MS))),
      profile: "smooth",
    });

    // Act II (1320..2480 ms): Practiced 3-phase writing trace along the exact curved centerline of #4.
    const writeProg = (ms) => {
      if (ms <= DRAW_START_MS) return 0;
      if (ms >= DRAW_END_MS) return 1;
      return penCruise((ms - DRAW_START_MS) / (DRAW_END_MS - DRAW_START_MS));
    };

    // Act III-a (2480..3040 ms): Poised flourish lift beyond the right-hand taper.
    const liftArc = spatialArc(LIFT_STEP_DX, LIFT_STEP_DY, {
      bow: 14,
      progress: (ms) => EASES.soft(clamp01((ms - DRAW_END_MS) / (LIFT_END_MS - DRAW_END_MS))),
      profile: "smooth",
    });

    // Act III-b (2960..3990 ms): Curved C2 settling glide back into the exact resting poise.
    const returnArc = spatialArc(-LIFT_TARGET_DX, -LIFT_TARGET_DY, {
      bow: -10,
      progress: (ms) => smoother(clamp01((ms - RETURN_START_MS) / (RETURN_END_MS - RETURN_START_MS))),
      profile: "smooth",
    });

    const penLocalXY = (ms) => {
      if (ms <= 0 || ms >= RETURN_END_MS) return [0, 0];
      if (ms < LAND_MS) {
        return [cockArc.x(ms) + approachArc.x(ms), cockArc.y(ms) + approachArc.y(ms)];
      }
      const [sx, sy] = sampleUnderline(writeProg(ms));
      return [
        sx - REST_TIP[0] + liftArc.x(ms) + returnArc.x(ms),
        sy - REST_TIP[1] + liftArc.y(ms) + returnArc.y(ms),
      ];
    };

    const penRot = keys(
      [
        [0, 0],
        [430, 4.4],
        [920, -2.8],
        [1240, -5.8],
        [1420, -4.6],
        [2480, 2.4],
        [3020, 6.4],
        [3560, 1.8],
        [RETURN_END_MS, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    const penTracks = {
      x: (ms) => penLocalXY(ms)[0],
      y: (ms) => penLocalXY(ms)[1] + baseY(ms),
      rotate: penRot,
    };

    ctx.track("pen", penTracks, DURATION);
    if (occ?.mover) ctx.track(occ.mover, penTracks, DURATION);

    // Reveal the notepad right-edge rim bridge strictly while the pen is off rest (0 at t=0 & t=DURATION).
    ctx.track(
      "notepad-edge-bridge",
      {
        opacity: (ms) => loopEnvelope(ms, 20, RETURN_END_MS - 20, 110, 140),
      },
      DURATION
    );

    // Lagged upper sticky tab: answers the writing pass 100 ms after stroke taper with a
    // clean 38u outward perk along the pad normal and a calm paper settle home.
    const tabPerk = (ms) =>
      loopBeat(ms, { at: 2580, out: 340, hold: 180, back: 820, amp: 1, easeOut: "soft", easeBack: "cinematic" });
    ctx.track(
      "tab-upper",
      {
        x: (ms) => TAB_PERK_DIST * TAB_NORMAL_X * tabPerk(ms),
        y: (ms) => TAB_PERK_DIST * TAB_NORMAL_Y * tabPerk(ms),
        rotate: (ms) => TAB_PERK_DEG * tabPerk(ms),
      },
      DURATION
    );
  },
};
