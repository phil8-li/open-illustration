import {
  EASES,
  SPRINGS,
  clamp01,
  smoother,
  springResponse,
  lunge,
  go,
  spatialArc,
} from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 1260;
const APPROACH_MS = 185; // Crisp wrist lift & swing to left margin (0..14.7%)
const RESET_START_MS = 132; // Keeps #4 100% intact past 8% (101 ms); resets right before touchdown
const RESET_END_MS = 180; // Clean pre-touchdown reset (132..180 ms) right as pen lands at left start
const DRAW_DUR = 590; // Unhurried 3-phase penCruise writing sweep (185..775 ms, 46.8% of clock)
const DRAW_END_MS = APPROACH_MS + DRAW_DUR; // 775 ms (61.5%)
const LIFT_AT = DRAW_END_MS; // 775 ms — strictly AFTER stroke completes (zero premature detachment)
const LIFT_DUR = 155; // Poised follow-through lift off the finished line (775..930 ms)
const RETURN_AT = 900; // Overlaps lift apex by 30 ms for one continuous curved wrist return
const RETURN_DUR = 300; // C2-feathered SPRINGS.home settle reaching exact (0,0,0°) at 1200 ms (95.2%)
const RETURN_END_MS = RETURN_AT + RETURN_DUR; // 1200 ms

// Lagged upper sticky tab (80 ms behind stroke finish), peaking squarely at 72%..75% (907..948 ms)
// and settling smoothly with C2-feathered SPRINGS.paperCalm to exact 0 at 1200 ms.
const TAB_AT = 855;
const TAB_OUT_DUR = 68; // 855..923 ms tactile perk out (already ~34u at 907 ms = 72%)
const TAB_HOLD_DUR = 25; // 923..948 ms brief paper apex breath
const TAB_BACK_AT = TAB_AT + TAB_OUT_DUR + TAB_HOLD_DUR; // 948 ms
const TAB_BACK_DUR = RETURN_END_MS - TAB_BACK_AT; // 252 ms (948..1200 ms)

// Exact integer resting rollerball nib apex (eliminates fractional-pivot subpixel raster shimmer)
const REST_TIP = [818, 667];

// Exact measured centerline of island #4 (lower shorthand underline, x=595..809, chord angle -15.4 deg)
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
const START_DX = START_PT[0] - REST_TIP[0]; // -222.0
const START_DY = START_PT[1] - REST_TIP[1]; // +58.2

// Lift-off follow-through target above the completed underline (relative to REST_TIP)
const LIFT_TARGET_DX = 26;
const LIFT_TARGET_DY = -46;
const LIFT_STEP_DX = LIFT_TARGET_DX - (END_PT[0] - REST_TIP[0]); // +33.0
const LIFT_STEP_DY = LIFT_TARGET_DY - (END_PT[1] - REST_TIP[1]); // -45.8

const TOUCHDOWN_DEG = -5.2;
const DRAW_END_DEG = 1.8;
const LIFTOFF_DEG = 5.2;

// Upper sticky tab integer root midpoint on the notepad's outer right edge & outward normal (+0.885, -0.466)
const TAB_UPPER_PIVOT = [1037, 551];
const TAB_PERK_DIST = 36;
const TAB_NORMAL_X = 0.8846;
const TAB_NORMAL_Y = -0.4664;
const TAB_PERK_DEG = -4.8;

// Rotated progressive-reveal clip geometry aligned strictly to island #4's -15.4 deg brush axis.
// Origin placed 26u perpendicular-above [594.5, 725.9] so width=0 sits right at the left tip
// and width=224 aligns smoothly with END_PT [811.0, 666.8] (projection 224.2) with zero end-pop.
const REVEAL_ANGLE_DEG = -15.4;
const REVEAL_RAD = (REVEAL_ANGLE_DEG * Math.PI) / 180;
const REVEAL_COS = Math.cos(REVEAL_RAD);
const REVEAL_SIN = Math.sin(REVEAL_RAD);
const REVEAL_X0 = 587.6;
const REVEAL_Y0 = 700.8;
const REVEAL_FULL_W = 224;
const REVEAL_H = 54;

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

/** Crisp zero-jerk launch for approach arc; lands softly at the stroke start. */
const approachEase = (u) => EASES.inOut(clamp01(u)) ** 1.25;

/**
 * 3-phase C1 distributed glide (`penCruise`):
 * cosine ramp-in [0, a] -> steady editorial writing cruise [a, 1-b] -> zero-velocity cosine slow-out [1-b, 1].
 */
function buildPenCruise(a = 0.12, b = 0.22) {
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

/**
 * C2-feathered near-critical spring decay from 1 -> 0 over `[at, at + dur]`:
 * zero terminal velocity and zero terminal acceleration into exact rest (no late snap).
 */
function c2SpringDecay(at, dur, spring) {
  return (ms) => {
    const t = ms - at;
    if (t <= 0) return 1;
    if (t >= dur) return 0;
    const resp = Math.max(0, springResponse(spring, 1, 0, t / 1000));
    const feather = 1 - smoother((t - 0.5 * dur) / (0.5 * dur));
    return resp * feather;
  };
}

/** Precompute arc-length sampler along a polyline so pen nib & ink reveal share one exact evaluator. */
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

const penCruise = buildPenCruise(0.12, 0.22);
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
    "Rung 1 uses only the existing brush-pen artwork plus rest-hidden structural continuations: a notepad right-edge rim bridge concealed behind the pen's theme-neutral luminance occluder at rest, and two upper-tab root continuations tucked deeply behind a stationary notepad-rim slotClip. The rollerball lifts cleanly to the margin while the underline stays intact, resets right at touchdown, sweeps the underline across a 590 ms 3-phase penCruise glide on one shared progress evaluator locked 1:1 beneath the nib, lifts cleanly off the page so the one-shot return never erases ink, and cues a single lagged 36u perk on the upper sticky tab.",
  means:
    "An open top-spiral steno notepad with five bold wire rings, shorthand bullet rows, two staggered sticky tabs, and a clip-top rollerball pen: the pen lifts along a wrist arc, writes the quick capture underline strictly under its nib in one measured sweep, and lifts cleanly away as the upper sticky tab perks outward in delayed response before both settle smoothly to rest.",
  says:
    "Clip-top rollerball lifts to the margin, sweeps the shorthand underline cleanly under its nib, and lifts off the finished mark as the upper sticky tab perks outward on a calm paper lag before settling home.",
  trigger: "hover",
  holds: false,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the spiral steno notepad, shorthand marks, staggered index tabs, and clip-top pen remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Wrist lift & approach (0–15%): rollerball lifts cleanly off the page along a C1 curved arc to the left margin (-5.2° writing tilt) while the existing underline remains intact through 8% until pre-touchdown reset",
    },
    {
      at: 185,
      label: "Measured 3-phase capture sweep (15–62%): notepad cushions softly (2u) on touchdown as pen nib and underline reveal glide left-to-right across 590 ms on one shared penCruise progress curve",
    },
    {
      at: 775,
      label: "Clean lift-off & lagged tab accent (62–75%): pen lifts cleanly off the permanently inked line (+5.2° follow-through); 80 ms later the upper sticky tab perks 36u (-4.8°) outward along the pad normal",
    },
    {
      at: 900,
      label: "C2-feathered settle home (71–95%): pen and upper sticky tab decelerate monotonically on SPRINGS.home / SPRINGS.paperCalm with quintic feathering into exact rest before 96%",
    },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      {
        name: "capture-underline",
        islands: [4],
        parent: "base",
        pivot: [699, 695],
        layer: "front",
        reveal: {
          name: "capture-underline",
          rect: [REVEAL_X0, REVEAL_Y0, REVEAL_FULL_W, REVEAL_H],
          angle: REVEAL_ANGLE_DEG,
        },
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
          // Deeply extended inward behind stationary slotClip so 36u perk stays 100% seam-free
          { d: "M 1015 501.3 L 948 514.1", strokeWidth: 11.0, strokeLinecap: "butt" },
          { d: "M 1070 596.3 L 1002 638.3", strokeWidth: 12.6, strokeLinecap: "butt" },
        ],
        pivot: TAB_UPPER_PIVOT,
        layer: "back",
      },
    ],
    continuations: [
      // Rest-hidden Rung-1 notepad right-edge rim bridge concealed behind PEN_OCCLUDER at t=0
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
    // Theme-neutral luminance occluder locked 1:1 to the moving pen so the hollow barrel, cap,
    // clip, and nose cone stay 100% opaque over the notepad rim and bullet rows in light & dark themes.
    const occ = mountOccluder(stage, {
      name: "pen-over-pad",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PEN_OCCLUDER,
    });

    // Whisper-soft 2u tactile cushion on the thick spiral steno notepad as the pen touches down,
    // returning cleanly to exact 0 by 575 ms (well before final convergence).
    const baseY = lunge(2.0, {
      at: APPROACH_MS - 5,
      out: 110,
      hold: 25,
      ease: "soft",
      spring: SPRINGS.home,
      backWithin: 260,
    });
    ctx.track("base", { y: baseY }, DURATION);

    // Beat 1 (0..185 ms): Pen lifts cleanly along a C1 curved wrist arc to the stroke's left start.
    const approachArc = spatialArc(START_DX, START_DY, {
      bow: 38,
      progress: go(1, { at: 0, dur: APPROACH_MS, ease: approachEase }),
      profile: "smooth",
    });

    // Shared authoritative progress function coupling BOTH pen nib contact and #4 underline reveal
    // strictly 1:1 across the unhurried 590 ms 3-phase penCruise writing sweep (185..775 ms).
    const writeProg = (ms) => {
      if (ms <= APPROACH_MS) return 0;
      if (ms >= DRAW_END_MS) return 1;
      return penCruise((ms - APPROACH_MS) / DRAW_DUR);
    };

    // Beat 3 (775..930 ms): Clean upward-right follow-through lift strictly AFTER stroke completion.
    const liftArc = spatialArc(LIFT_STEP_DX, LIFT_STEP_DY, {
      bow: 10,
      progress: go(1, { at: LIFT_AT, dur: LIFT_DUR, ease: "soft" }),
      profile: "smooth",
    });

    // Beat 4 (900..1200 ms): C2-feathered SPRINGS.home return arriving smoothly at exact (0, 0, 0°)
    // by 1200 ms (95.2%) with zero terminal velocity/acceleration and zero late snap.
    const returnDecay = c2SpringDecay(RETURN_AT, RETURN_DUR, SPRINGS.home);
    const returnProg = (ms) => 1 - returnDecay(ms);
    const returnArc = spatialArc(-LIFT_TARGET_DX, -LIFT_TARGET_DY, {
      bow: 5,
      progress: returnProg,
      profile: "smooth",
    });

    // Pen-local nib displacement relative to REST_TIP (before notepad cushion).
    const penLocalXY = (ms) => {
      if (ms <= 0 || ms >= RETURN_END_MS) return [0, 0];
      if (ms < APPROACH_MS) return [approachArc.x(ms), approachArc.y(ms)];
      const [sx, sy] = sampleUnderline(writeProg(ms));
      const dx = sx - REST_TIP[0] + liftArc.x(ms) + returnArc.x(ms);
      const dy = sy - REST_TIP[1] + liftArc.y(ms) + returnArc.y(ms);
      return [dx || 0, dy || 0];
    };

    // World pen tracks include `baseY(ms)` (non-zero strictly during pen-down contact) for 0px nib slip.
    const liftRotProg = go(1, { at: LIFT_AT, dur: LIFT_DUR, ease: "soft" });
    const penTracks = {
      x: (ms) => penLocalXY(ms)[0],
      y: (ms) => penLocalXY(ms)[1] + baseY(ms) || 0,
      rotate: (ms) => {
        if (ms <= 0 || ms >= RETURN_END_MS) return 0;
        if (ms < APPROACH_MS) return TOUCHDOWN_DEG * approachEase(ms / APPROACH_MS) || 0;
        if (ms < DRAW_END_MS) {
          const u = (ms - APPROACH_MS) / DRAW_DUR;
          return TOUCHDOWN_DEG + (DRAW_END_DEG - TOUCHDOWN_DEG) * EASES.inOut(u) || 0;
        }
        const liftRot = DRAW_END_DEG + (LIFTOFF_DEG - DRAW_END_DEG) * liftRotProg(ms);
        return liftRot * returnDecay(ms) || 0;
      },
    };

    ctx.track("pen", penTracks, DURATION);
    if (occ?.mover) ctx.track(occ.mover, penTracks, DURATION);

    // Reveal the notepad right-edge rim bridge strictly while the pen is off rest (0 at t=0 and
    // already 0 by 1196 ms while PEN_OCCLUDER completely covers the rim, yielding clean 96% & rest identity).
    ctx.track(
      "notepad-edge-bridge",
      {
        opacity: (ms) => {
          if (ms <= 4 || ms >= RETURN_END_MS - 4) return 0;
          if (ms < 24) return EASES.inOut((ms - 4) / 20);
          if (ms > RETURN_END_MS - 24) {
            return EASES.inOut((RETURN_END_MS - 4 - ms) / 20);
          }
          return 1;
        },
      },
      DURATION
    );

    // Progressive brush reveal on island #4 aligned to its -15.4 deg stroke axis:
    // - 0..132 ms: stays 100% intact during initial wrist lift (no abrupt disappearance at 8%)
    // - 132..180 ms: brisk pre-touchdown reset right as the pen descends onto the left margin
    // - 185..775 ms: driven strictly by the SAME `writeProg(ms)` as the pen nib (0px drift)
    // - 775..1260 ms: permanently 100% visible throughout lift-off and one-shot return (zero erasure)
    ctx.sweepReveal("capture-underline", {
      axis: "width",
      from: 0,
      to: REVEAL_FULL_W,
      duration: DURATION,
      delay: 0,
      retractFirst: false,
      ease: (u) => {
        const ms = u * DURATION;
        if (ms <= RESET_START_MS || ms >= DRAW_END_MS) return 1;
        if (ms < RESET_END_MS) return 1 - EASES.inOut((ms - RESET_START_MS) / (RESET_END_MS - RESET_START_MS));
        if (ms < APPROACH_MS) return 0;
        const [nibX, nibY] = sampleUnderline(writeProg(ms));
        const proj = (nibX - REVEAL_X0) * REVEAL_COS + (nibY - REVEAL_Y0) * REVEAL_SIN;
        return clamp01(proj / REVEAL_FULL_W);
      },
    });

    // One unmistakable lagging secondary accent: ONLY the upper sticky tab perks 36u (-4.8 deg)
    // outward along the notepad right-edge normal (lagging 80 ms behind stroke finish, peaking
    // squarely around 72%..75%), then glides home via C2-feathered SPRINGS.paperCalm by 1200 ms.
    const tabBackDecay = c2SpringDecay(TAB_BACK_AT, TAB_BACK_DUR, SPRINGS.paperCalm);
    const tabPerk = (ms) => {
      if (ms <= TAB_AT || ms >= RETURN_END_MS) return 0;
      if (ms < TAB_AT + TAB_OUT_DUR) return EASES.soft((ms - TAB_AT) / TAB_OUT_DUR);
      if (ms < TAB_BACK_AT) return 1;
      return tabBackDecay(ms);
    };
    ctx.track(
      "tab-upper",
      {
        x: (ms) => TAB_PERK_DIST * TAB_NORMAL_X * tabPerk(ms) || 0,
        y: (ms) => TAB_PERK_DIST * TAB_NORMAL_Y * tabPerk(ms) || 0,
        rotate: (ms) => TAB_PERK_DEG * tabPerk(ms) || 0,
      },
      DURATION
    );
  },
};
