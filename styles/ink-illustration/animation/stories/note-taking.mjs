import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, mountContactShadow, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { EASES, clamp01, loopBeat, loopEnvelope, loopPendulum, smoother, spatialArc, sum } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4600;

// 3-Act timeline milestones (0..4600 ms):
// - Act I (0..1240 ms):
//     0..460 ms: pole-vault anticipation coil (+22u, -32u, +15.5 deg)
//     460..1240 ms: high catching leap over the page with 3D barrel foreshortening to [596, 725.2]
// - Act II (1240..2600 ms):
//     1240..1580 ms: touchdown & nib snag — barrel pitches forward while point catches paper tooth
//     1580..2560 ms: authoritative calligraphic flourish along UNDERLINE_CENTERLINE writing fresh wet inkStroke!
// - Act III (2560..4420 ms):
//     2560..3120 ms: poised flourish overshoot (+54u, -78u, +14 deg) + afterthought pause (3120..3480 ms)
//     2660..4180 ms: lagging upper sticky tab perk (+52u along pad normal, -9.5 deg) & calm settle
//     3460..4400 ms: smooth curved return to exact resting gap (0, 0, 0 deg)
const COCK_END_MS = 460;
const LAND_MS = 1240;
const DRAW_START_MS = 1580;
const DRAW_END_MS = 2560;
const LIFT_END_MS = 3120;
const RETURN_START_MS = 3420;
const RETURN_END_MS = 4400;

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
const COCK_DX = 22;
const COCK_DY = -32;
const APPROACH_STEP_DX = START_PT[0] - REST_TIP[0] - COCK_DX;
const APPROACH_STEP_DY = START_PT[1] - REST_TIP[1] - COCK_DY;

const LIFT_TARGET_DX = 54;
const LIFT_TARGET_DY = -78;
const LIFT_STEP_DX = LIFT_TARGET_DX - (END_PT[0] - REST_TIP[0]);
const LIFT_STEP_DY = LIFT_TARGET_DY - (END_PT[1] - REST_TIP[1]);

const TAB_UPPER_PIVOT = [1037, 551];
const TAB_PERK_DIST = 52;
const TAB_NORMAL_X = 0.8846;
const TAB_NORMAL_Y = -0.4664;
const TAB_PERK_DEG = -9.5;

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
    "Drives the existing clip-top pen, steno notepad with local writing-pressure paper flex, and lagging upper index tab, plus a fresh tapered calligraphic wet-ink stroke drawn live behind the moving nib, a dynamic height-responsive nib contact shadow, and brief dry-brush speed lines.",
  means:
    "A clip-top rollerball winds back like a pole-vaulter, leaps in a high arc to the left entrance of the shorthand line, catches briefly on the paper tooth, then breaks free in an authoritative calligraphic flourish laying down fresh wet ink while the upper tab perks in reply before settling home.",
  says:
    "Pen coils back and leaps in a high arc to the start of the line, snags briefly on the paper tooth, then sweeps free in a bold calligraphic flourish writing a fresh tapered ink stroke before lifting in afterthought as the upper tab perks.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the spiral steno notepad, shorthand marks, staggered index tabs, and clip-top pen remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Pen tip poised just clear of the shorthand stroke; spiral steno pad, bullets, and tabs at rest.",
    },
    {
      at: 460,
      label: "Pole-vault coil — barrel winds back steeply toward its clip, loading energy before launch.",
    },
    {
      at: 860,
      label: "High catch-up leap — pen arcs cleanly across the page, foreshortening slightly through perspective.",
    },
    {
      at: 1420,
      label: "Touchdown & snag — nib catches the tooth of the page while the barrel pitches forward in loaded tension.",
    },
    {
      at: 2120,
      label: "Calligraphic flourish — nib breaks free and sweeps across the page, laying down a fresh tapered ink mark.",
    },
    {
      at: 3080,
      label: "Afterthought & tab perk — pen hovers off the right taper deciding whether to add more as the upper tab springs out.",
    },
    {
      at: 4600,
      label: "Wet ink retracts cleanly and tip, barrel, spiral rings, and staggered index tabs rest exactly at source.",
    },
  ],
  rig: {
    basePivot: [640, 560],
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
    restUncut(stage, ctx);
    const occ = mountOccluder(stage, {
      name: "pen-over-pad",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PEN_OCCLUDER,
    });

    // Notepad experiences the weight of nib landing, snag pressure, and writing release!
    const baseY = sum(
      (ms) => loopBeat(ms, { at: 1200, out: 140, hold: 1180, back: 460, amp: 5.5, easeOut: "soft", easeBack: "cinematic" }),
      (ms) => loopPendulum(ms, { peak: 2.2, period: 340, decay: 0.3, at: 2560, dur: 740 })
    );
    const baseRot = flow([
      [0, 0],
      [1220, 0],
      [1480, -1.4],
      [2460, 1.1],
      [2920, -0.4],
      [3480, 0],
      [DURATION, 0],
    ]);
    move(ctx, "base", { y: baseY, rotate: baseRot });

    // Subtle localized top-sheet buckle around the writing zone (spiral rings y < 350 stay locked).
    const pageBuckle = sum(
      (ms) => loopBeat(ms, { at: 1240, out: 220, hold: 240, back: 260, amp: 9.0, easeOut: "soft", easeBack: "cinematic" }),
      (ms) => loopBeat(ms, { at: 2460, out: 180, hold: 120, back: 560, amp: -7.5, easeOut: "soft", easeBack: "cinematic" })
    );
    bend(stage, ctx, "base", [
      {
        amount: pageBuckle,
        shape: (x, y) => {
          const right = clamp01((x - 560) / 420);
          const low = clamp01((y - 540) / 380);
          const w = right * low;
          return w > 0 ? [-w * 0.45, w * 1.0] : [0, 0];
        },
      },
    ]);

    // Act I-a (0..460 ms): Pole-vault anticipation coil.
    const cockArc = spatialArc(COCK_DX, COCK_DY, {
      bow: -10,
      progress: (ms) => smoother(clamp01(ms / COCK_END_MS)),
      profile: "smooth",
    });

    // Act I-b (460..1240 ms): High asymmetric leap to the left start of the stroke.
    const approachArc = spatialArc(APPROACH_STEP_DX, APPROACH_STEP_DY, {
      bow: 96,
      progress: (ms) => smoother(clamp01((ms - COCK_END_MS) / (LAND_MS - COCK_END_MS))),
      profile: "smooth",
    });

    // Act II (1580..2560 ms): Authoritative calligraphic flourish along UNDERLINE_CENTERLINE.
    const writeProg = (ms) => {
      if (ms <= DRAW_START_MS) return 0;
      if (ms >= DRAW_END_MS) return 1;
      return penCruise((ms - DRAW_START_MS) / (DRAW_END_MS - DRAW_START_MS));
    };

    // Act III-a (2560..3120 ms): Generous flourish lift beyond the taper.
    const liftArc = spatialArc(LIFT_STEP_DX, LIFT_STEP_DY, {
      bow: 24,
      progress: (ms) => EASES.soft(clamp01((ms - DRAW_END_MS) / (LIFT_END_MS - DRAW_END_MS))),
      profile: "smooth",
    });

    // Act III-b (3420..4400 ms): Afterthought pause ends, curved return to exact rest.
    const returnArc = spatialArc(-LIFT_TARGET_DX, -LIFT_TARGET_DY, {
      bow: -18,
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

    // Barrel pitch: steep pole-vault windup (+15.5 deg), airborne pitch (-14.5 deg),
    // snag forward tension (-14.5 -> -3.5 deg while nib stays stuck!), brisk writing lean,
    // flourish overshoot (+14 deg), afterthought check (+11 deg), and crisp return.
    const penRot = flow([
      [0, 0],
      [460, 15.5],
      [880, -7.5],
      [1240, -14.5],
      [1560, -3.5],
      [2540, 5.2],
      [3080, 14.2],
      [3440, 11.4],
      [3980, 2.4],
      [RETURN_END_MS, 0],
      [DURATION, 0],
    ]);

    // Restrained 3D airborne roll foreshortening at the peak of the high catch-up arc.
    const penScaleX = (ms) =>
      1 - 0.1 * loopBeat(ms, { at: 460, out: 380, hold: 80, back: 360, amp: 1, easeOut: "cinematic", easeBack: "cinematic" });

    const penTracks = {
      x: (ms) => penLocalXY(ms)[0],
      y: (ms) => penLocalXY(ms)[1] + baseY(ms),
      rotate: penRot,
      scaleX: penScaleX,
    };

    move(ctx, "pen", penTracks);
    if (occ?.mover) move(ctx, occ.mover, penTracks);

    move(ctx, "notepad-edge-bridge", {
      opacity: (ms) => loopEnvelope(ms, 20, RETURN_END_MS - 20, 110, 140),
    });

    // Lagged upper index tab perks boldly 90 ms after the flourish and settles with paper bounce.
    const tabPerk = sum(
      (ms) => loopBeat(ms, { at: 2640, out: 280, hold: 200, back: 920, amp: 1, easeOut: "soft", easeBack: "cinematic" }),
      (ms) => loopPendulum(ms, { peak: 0.14, period: 360, decay: 0.34, at: 2920, dur: 940 })
    );
    move(ctx, "tab-upper", {
      x: (ms) => TAB_PERK_DIST * TAB_NORMAL_X * tabPerk(ms),
      y: (ms) => TAB_PERK_DIST * TAB_NORMAL_Y * tabPerk(ms),
      rotate: (ms) => TAB_PERK_DEG * tabPerk(ms),
    });

    // Living calligraphic wet-ink stroke + height-coupled nib contact shadow + dry-brush speed lines!
    if (stage.svg?.ownerDocument) {
      inkStroke(stage, ctx, {
        points: UNDERLINE_CENTERLINE,
        widths: [4.5, 16.5, 19.0, 14.0, 5.0],
        at: DRAW_START_MS,
        dur: DRAW_END_MS - DRAW_START_MS,
        hold: 920,
        fadeAt: 3480,
        fadeDur: 480,
        settle: 180,
        duration: DURATION,
      });

      mountContactShadow(stage, ctx, {
        at: [REST_TIP[0], REST_TIP[1] + 18],
        width: 74,
        strokes: 2,
        lift: (ms) => {
          if (ms >= LAND_MS && ms <= DRAW_END_MS) return 0.08;
          const dy = penLocalXY(ms)[1];
          return clamp01(-dy / 85);
        },
        travel: (ms) => penLocalXY(ms)[0],
        show: (ms) => loopEnvelope(ms, 80, RETURN_END_MS - 40, 220, 260) * 0.72,
        duration: DURATION,
      });

      smear(stage, ctx, {
        of: (ms) => [REST_TIP[0] + penLocalXY(ms)[0] + 95, REST_TIP[1] + penLocalXY(ms)[1] - 135],
        at: 520,
        dur: 2080,
        bristles: 2,
        threshold: 0.38,
        colorOpacity: 0.68,
        duration: DURATION,
      });
    }
  },
};
