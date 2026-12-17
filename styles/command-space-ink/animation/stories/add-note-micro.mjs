import {
  EASES,
  SPRINGS,
  clamp01,
  smoother,
  settle,
  pathTrack,
  spatialArc,
  tickBreath,
  go,
} from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 1220;
const APPROACH_MS = 200; // Crisp purposeful repositioning (16% of clock, not a long erase)
const DRAW_DUR = 580; // Calm painterly S-wave stroke (200..780 ms)
const DRAW_END_MS = APPROACH_MS + DRAW_DUR; // 780 ms (63.9% of clock)
const LIFT_AT = DRAW_END_MS; // 780 ms — strictly after stroke completes (zero premature nib detachment)
const LIFT_DUR = 360; // Settles calmly by 1140 ms (93.4% of clock), leaving poised stillness to 1220 ms
const ROLL_END_MS = 1140;
const TICK_BREATH_AT = 420;
const TICK_BREATH_DUR = 680; // Settles cleanly at 1100 ms alongside the poised lift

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

const START_X = S_WAVE_CENTERLINE[0][0]; // 515
const START_DX = START_X - REST_TIP[0]; // -181
const START_DY = S_WAVE_CENTERLINE[0][1] - REST_TIP[1]; // -3
const TOUCHDOWN_DEG = -3.0;
const LIFTOFF_DEG = 2.4; // Gentle 5.4 deg monotonic wrist arc with follow-through after liftoff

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

/** Crisp launch ease for approach: zero initial jerk, quick travel, zero-velocity touch-down. */
const approachEase = (u) => EASES.inOut(u) ** 1.35;

/** Calm, unhurried painterly cadence: zero-velocity touch-down, steady flowing middle, silky release. */
const drawCadence = (u) => {
  const v = clamp01(u);
  return 0.6 * EASES.inOut(v) + 0.4 * smoother(v);
};

export default {
  key: "ink/add-note-micro",
  style: "ink",
  name: "add-note-micro",
  id: "A20",
  title: "Make the first mark",
  src: "artwork/add-note-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy:
    "Rung 1 expresses one unhurried, painterly brush gesture using only the illustration's bold ink and a rest-hidden note-edge continuation: the pencil repositions briskly to the mark's start, draws the S-wave strictly under the graphite nib in one soft monotonic wrist arc (-3.0 to +2.4 deg), and lifts ~23u cleanly after stroke completion into poised stillness as both ink ticks breathe gently outward.",
  means:
    "A tilted note page with a folded corner, a bold flowing S-wave brush stroke, a short pencil, and two bold ink ticks: the pencil repositions cleanly to the mark's start, paints the S-wave strictly beneath the nib in one calm wrist arc, and lifts into poised stillness above the finished mark as both ticks breathe gently outward.",
  says:
    "Pencil repositions briskly, paints one calm S-wave strictly under the nib, and lifts into poised stillness as both ticks breathe.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the tilted note page, completed bold brush S-wave, pencil, and two ink ticks stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Purposeful approach (0–16%): pencil lifts slightly along a low arc to the left start tip (-3.0 deg touch-down) while clearing the prior mark cleanly beneath the nib",
    },
    {
      at: 200,
      label: "Painterly brush stroke (16–64%): pencil paints the S-wave end-to-end with the reveal clip locked 1:1 to the graphite nib and one calm monotonic wrist roll",
    },
    {
      at: 780,
      label: "Poised wrist lift & calm closure (64–93%): after completing the stroke, the pencil lifts ~23u along its barrel axis on a near-critical wrist spring while both ink ticks settle into a quiet ~11u breath",
    },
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
    const occ = mountOccluder(stage, {
      name: "pencil-over-note",
      targets: [{ layer: "base" }, { layer: "back" }],
      pivot: REST_TIP,
      polygon: PENCIL_PAGE_OCCLUDER,
    });

    // Beat 1 (0..200 ms): Crisp, slightly elevated repositioning arc to the left start tip [515, 641]
    const approachArc = spatialArc(START_DX, START_DY, {
      bow: 14,
      progress: go(1, { at: 0, dur: APPROACH_MS, ease: approachEase }),
      profile: "sine",
    });

    // Beat 2 (200..780 ms): Single unhurried, painterly brush stroke tracing the S-wave end-to-end
    const waveTrack = pathTrack(S_WAVE_CENTERLINE, {
      rest: REST_TIP,
      at: APPROACH_MS,
      dur: DRAW_DUR,
      ease: drawCadence,
      hold: true,
    });

    // Beat 3 (780..1140 ms): Near-critical ~23u poised wrist lift strictly AFTER stroke completion
    const liftArc = spatialArc(17, -16, {
      bow: 5,
      progress: settle(1, { from: 0, at: LIFT_AT, spring: SPRINGS.wrist, within: LIFT_DUR }),
      profile: "smooth",
    });

    const rollSpan = ROLL_END_MS - APPROACH_MS;
    const tipDx = (ms) => {
      if (ms <= 0) return 0;
      if (ms < APPROACH_MS) return approachArc.x(ms);
      return waveTrack.x(ms) + liftArc.x(ms);
    };
    const tipDy = (ms) => {
      if (ms <= 0) return 0;
      if (ms < APPROACH_MS) return approachArc.y(ms);
      return waveTrack.y(ms) + liftArc.y(ms);
    };
    const pencilTracks = {
      x: tipDx,
      y: tipDy,
      rotate: (ms) => {
        if (ms <= 0) return 0;
        if (ms < APPROACH_MS) {
          return TOUCHDOWN_DEG * approachEase(ms / APPROACH_MS);
        }
        const u = clamp01((ms - APPROACH_MS) / rollSpan);
        return TOUCHDOWN_DEG + (LIFTOFF_DEG - TOUCHDOWN_DEG) * EASES.inOut(u);
      },
    };

    ctx.track("pencil", pencilTracks, DURATION);
    if (occ?.mover) ctx.track(occ.mover, pencilTracks, DURATION);

    // Smoothly fade the sticky note's right-edge continuation 0->1 once the pencil moves off REST_TIP
    ctx.track(
      "note-edge-bridge",
      {
        opacity: (ms) => {
          if (ms <= 16) return 0;
          if (ms < 100) return EASES.inOut((ms - 16) / 84);
          return 1;
        },
      },
      DURATION
    );

    // Unified geometric nib-to-ink evaluator: reveal width tracks `tipX - REVEAL_X0 + capAt(ms)`
    // so ink never draws ahead of the graphite tip or detaches behind it on touchdown/liftoff.
    ctx.sweepReveal("ink-stroke", {
      axis: "width",
      from: 0,
      to: REVEAL_FULL_W,
      duration: DURATION,
      delay: 0,
      retractFirst: false,
      ease: (u) => {
        const ms = u * DURATION;
        if (ms <= 0 || ms >= DRAW_END_MS) return 1;
        const nibX = REST_TIP[0] + (ms < APPROACH_MS ? approachArc.x(ms) : waveTrack.x(ms));
        if (ms < APPROACH_MS) {
          const retractU = clamp01(ms / APPROACH_MS);
          const cap = 18 * (1 - retractU);
          return clamp01((nibX - REVEAL_X0 + cap) / REVEAL_FULL_W);
        }
        // Strict 1:1 nib-to-ink reveal with zero premature end-cap lead ahead of the pencil tip
        return clamp01((nibX - REVEAL_X0) / REVEAL_FULL_W);
      },
    });

    // Both ink ticks breathe quietly outward (~11u) at steady opacity: 1
    ctx.track(
      "tick-left",
      tickBreath({ dx: -5, dy: -10.5, rotate: -2.2, at: TICK_BREATH_AT, dur: TICK_BREATH_DUR, ease: "inOut" }),
      DURATION
    );
    ctx.track(
      "tick-right",
      tickBreath({ dx: 3.5, dy: -11, rotate: 2.2, at: TICK_BREATH_AT, dur: TICK_BREATH_DUR, ease: "inOut" }),
      DURATION
    );
  },
};
