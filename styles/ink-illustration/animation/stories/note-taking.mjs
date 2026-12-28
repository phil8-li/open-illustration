import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope, smoother, spatialArc } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4600;

const APPROACH_START_MS = 180;
const LAND_MS = 1040;
const DRAW_START_MS = 1120;
const DRAW_END_MS = 2480;
const LIFT_END_MS = 2740;
const HOLD_END_MS = 3240;
const RETURN_END_MS = 3980;

const REST_TIP = [818, 667];

// Measured centerline of island #4 (shorthand underline) extending cleanly to the resting nib apex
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
  [819.0, 665.2],
];

const START_PT = UNDERLINE_CENTERLINE[0];
const END_PT = UNDERLINE_CENTERLINE[UNDERLINE_CENTERLINE.length - 1];
const APPROACH_DX = START_PT[0] - REST_TIP[0];
const APPROACH_DY = START_PT[1] - REST_TIP[1];

const LIFT_TARGET_DX = 30;
const LIFT_TARGET_DY = -78;
const LIFT_STEP_DX = LIFT_TARGET_DX - (END_PT[0] - REST_TIP[0]);
const LIFT_STEP_DY = LIFT_TARGET_DY - (END_PT[1] - REST_TIP[1]);

const TAB_UPPER_PIVOT = [1037, 551];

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

function buildPenCruise(a = 0.14, b = 0.24) {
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

const penCruise = buildPenCruise(0.14, 0.24);
const sampleUnderline = buildCenterlineSampler(UNDERLINE_CENTERLINE);

export default {
  key: "ink/note-taking",
  style: "ink",
  name: "note-taking",
  id: "A21",
  title: "Catch the thought",
  src: "artwork/note-taking-v1.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Glides the clip-top pen low across the steno pad to write one steady calligraphic stroke with light paper-pressure give, subtle height-coupled nib shadow, and a quiet direct return while the index tabs remain still.",
  means:
    "A rollerball pen glides close over the notepad to the start of the shorthand line, draws one clean, sure stroke in wet ink, lifts lightly off the paper, and settles back to rest.",
  says:
    "The pen glides low across the page to the start of the line, writes one steady ink stroke while the tab stays still, lifts cleanly, and returns to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the spiral steno notepad, shorthand marks, staggered index tabs, and clip-top pen remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Pen tip poised just clear of the shorthand stroke; notepad and index tabs at rest.",
    },
    {
      at: 260,
      label: "Low glide — pen skims close to the paper across to the left start of the line.",
    },
    {
      at: 1220,
      label: "Touchdown — nib meets the page and begins one measured calligraphic stroke.",
    },
    {
      at: 2520,
      label: "Stroke complete — pen lifts lightly clear of the fresh line.",
    },
    {
      at: 3000,
      label: "Quiet return — pen glides smoothly back to its resting point as wet ink fades into the drawing.",
    },
    {
      at: 4600,
      label: "Complete stillness with pen, notepad, and index tabs at exact rest.",
    },
  ],
  rig: {
    basePivot: [640, 560],
    actors: [
      {
        name: "shorthand-line",
        islands: [4],
        parent: "base",
        pivot: [699, 695],
        layer: "front",
        reveal: { name: "shorthand-line", rect: [586, 654, 232, 84] },
      },
    ],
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
    restUncut(stage, ctx);
    const occ = mountOccluder(stage, {
      name: "pen-over-pad",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PEN_OCCLUDER,
    });

    // Subtle writing-pressure weight on the notepad (no bounce; settled by 3000 ms).
    const baseY = (ms) => loopBeat(ms, { at: 1120, out: 180, hold: 1180, back: 460, amp: 2.2, easeOut: "soft", easeBack: "cinematic" });
    const baseRot = flow([
      [0, 0],
      [1120, 0],
      [1480, -0.5],
      [2380, 0.4],
      [2940, 0],
      [DURATION, 0],
    ]);
    move(ctx, "base", { y: baseY, rotate: baseRot });

    // Stronger localized paper give under the nib (zero snag recoil).
    const pageBuckle = (ms) =>
      loopBeat(ms, { at: 1100, out: 240, hold: 1160, back: 440, amp: 11.0, easeOut: "soft", easeBack: "cinematic" });
    bend(stage, ctx, "base", [
      {
        amount: pageBuckle,
        shape: (x, y) => {
          const right = clamp01((x - 560) / 420);
          const low = clamp01((y - 540) / 380);
          const w = right * low;
          return w > 0 ? [-w * 0.35, w * 0.85] : [0, 0];
        },
      },
    ]);

    // High curved airborne lift clear of the page from rest to the left entrance of the line.
    const approachArc = spatialArc(APPROACH_DX, APPROACH_DY, {
      bow: 82,
      progress: (ms) => smoother(clamp01((ms - APPROACH_START_MS) / (LAND_MS - APPROACH_START_MS))),
      profile: "smooth",
    });

    // Steady calligraphic stroke along UNDERLINE_CENTERLINE.
    const writeProg = (ms) => {
      if (ms <= DRAW_START_MS) return 0;
      if (ms >= DRAW_END_MS) return 1;
      return penCruise((ms - DRAW_START_MS) / (DRAW_END_MS - DRAW_START_MS));
    };

    // High poised lift-off, brief reading ma (2820..3120 ms), then calm monotonic glide directly home.
    const liftProg = (ms) => smoother(clamp01((ms - DRAW_END_MS) / (LIFT_END_MS - DRAW_END_MS)));
    const returnProg = (ms) => smoother(clamp01((ms - HOLD_END_MS) / (RETURN_END_MS - HOLD_END_MS)));

    const penLocalXY = (ms) => {
      if (ms <= APPROACH_START_MS || ms >= RETURN_END_MS) return [0, 0];
      if (ms < LAND_MS) {
        return [approachArc.x(ms), approachArc.y(ms)];
      }
      if (ms <= LIFT_END_MS) {
        const [sx, sy] = sampleUnderline(writeProg(ms));
        const lp = liftProg(ms);
        return [
          sx - REST_TIP[0] + LIFT_STEP_DX * lp,
          sy - REST_TIP[1] + LIFT_STEP_DY * lp,
        ];
      }
      if (ms <= HOLD_END_MS) {
        return [LIFT_TARGET_DX, LIFT_TARGET_DY];
      }
      const k = 1 - returnProg(ms);
      return [LIFT_TARGET_DX * k, LIFT_TARGET_DY * k];
    };

    // Point on the paper directly beneath the nib so shadow tracks vertically and separates in 3D on lift.
    const paperContact = (ms) => {
      if (ms <= APPROACH_START_MS || ms >= RETURN_END_MS) return REST_TIP;
      if (ms < LAND_MS) {
        const p = smoother(clamp01((ms - APPROACH_START_MS) / (LAND_MS - APPROACH_START_MS)));
        return [REST_TIP[0] + APPROACH_DX * p, REST_TIP[1] + APPROACH_DY * p];
      }
      if (ms <= DRAW_END_MS) return sampleUnderline(writeProg(ms));
      if (ms <= LIFT_END_MS) {
        const lp = liftProg(ms);
        return [END_PT[0] + (REST_TIP[0] + LIFT_TARGET_DX - END_PT[0]) * lp, END_PT[1]];
      }
      if (ms <= HOLD_END_MS) return [REST_TIP[0] + LIFT_TARGET_DX, END_PT[1]];
      const k = 1 - returnProg(ms);
      return [REST_TIP[0] + LIFT_TARGET_DX * k, REST_TIP[1] + (END_PT[1] - REST_TIP[1]) * k];
    };

    // Natural writing tilt with expressive calligraphic cadence during the stroke and poised +8 deg lift-back ma.
    const penRotBase = flow([
      [0, 0],
      [180, 0],
      [560, -10.0],
      [1040, -6.2],
      [1180, -4.6],
      [2460, 3.6],
      [2740, 8.0],
      [HOLD_END_MS, 7.6],
      [3580, 2.4],
      [RETURN_END_MS, 0],
      [DURATION, 0],
    ]);
    const penCadence = (ms) => {
      if (ms <= DRAW_START_MS || ms >= DRAW_END_MS) return 0;
      const u = (ms - DRAW_START_MS) / (DRAW_END_MS - DRAW_START_MS);
      return 5.0 * Math.sin(u * Math.PI * 3) * Math.sin(u * Math.PI);
    };
    const penRot = (ms) => penRotBase(ms) + penCadence(ms);

    const penTracks = {
      x: (ms) => penLocalXY(ms)[0],
      y: (ms) => penLocalXY(ms)[1] + baseY(ms),
      rotate: penRot,
    };

    move(ctx, "pen", penTracks);
    if (occ?.mover) move(ctx, occ.mover, penTracks);

    move(ctx, "notepad-edge-bridge", {
      opacity: (ms) => loopEnvelope(ms, APPROACH_START_MS, RETURN_END_MS, 140, 180),
    });

    // Promote standalone island #4 to a clean reveal actor — zero double-ink artifact.
    move(ctx, "shorthand-line", {
      opacity: flow([
        [0, 1],
        [200, 1],
        [520, 0],
        [1080, 0],
        [1120, 1],
        [DURATION, 1],
      ]),
    });
    ctx.sweepReveal("shorthand-line", {
      axis: "width",
      from: 0,
      to: 232,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: (u) => {
        const ms = u * DURATION;
        if (ms <= 520) return 1;
        if (ms < DRAW_START_MS) return 0;
        if (ms >= DRAW_END_MS) return 1;
        return clamp01((sampleUnderline(writeProg(ms))[0] - 586) / 232);
      },
    });

    // Height-coupled nib contact shadow tracking vertically on the paper plane.
    if (stage.svg?.ownerDocument && stage.layers) {
      const shadowNodes = mountContactShadow(stage, ctx, {
        at: [REST_TIP[0], REST_TIP[1] + 18],
        width: 72,
        strokes: 2,
        lift: (ms) => {
          if (ms >= LAND_MS && ms <= DRAW_END_MS) return 0.06;
          const nibY = REST_TIP[1] + penLocalXY(ms)[1];
          return clamp01((paperContact(ms)[1] - nibY) / 72);
        },
        travel: (ms) => paperContact(ms)[0] - REST_TIP[0],
        show: (ms) => loopEnvelope(ms, APPROACH_START_MS + 20, RETURN_END_MS - 40, 180, 220) * 0.62,
        duration: DURATION,
      });
      for (const node of shadowNodes) {
        move(ctx, node, { y: (ms) => paperContact(ms)[1] - REST_TIP[1] });
      }
    }
  },
};
