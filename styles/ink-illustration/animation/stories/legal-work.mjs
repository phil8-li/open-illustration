import {
  keys,
  loopBeat,
  loopPendulum,
  rotatePt,
  smoother,
  sum,
} from "../../../../animation/engine/physics.mjs";

const DURATION = 5400;

// Exact integer mechanical landmarks measured directly from artwork/legal-work-v1.svg (1448x1086):
// - Stationary circular fulcrum bearing ring & center pin #6 at FULCRUM = [666, 252]
// - Left hook-to-ring contact neck: HOOK_L = [334, 276]
// - Right hook-to-ring contact neck: HOOK_R = [999, 276]
const FULCRUM = [666, 252];
const HOOK_L = [334, 276];
const HOOK_R = [999, 276];

const BEAM_END_MS = 5160;

function polarFulcrum(r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [
    Number((FULCRUM[0] + r * Math.cos(rad)).toFixed(1)),
    Number((FULCRUM[1] + r * Math.sin(rad)).toFixed(1)),
  ];
}

function arcFulcrum(r, degStart, degEnd, step) {
  const pts = [];
  if (step < 0) {
    for (let d = degStart; d > degEnd + 1e-6; d += step) pts.push(polarFulcrum(r, d));
  } else {
    for (let d = degStart; d < degEnd - 1e-6; d += step) pts.push(polarFulcrum(r, d));
  }
  pts.push(polarFulcrum(r, degEnd));
  return pts;
}

const BEAM_POLYGON = [
  [280, 276],
  [280, 195],
  [618, 195],
  [618, 60],
  [714, 60],
  [714, 195],
  [1052, 195],
  [1052, 276],
  [1005.0, 276.0],
  [1004.0, 278.5],
  [999.0, 279.5],
  [993.5, 278.5],
  [992.0, 276.0],
  [730, 286],
  polarFulcrum(55, 33.3),
  ...arcFulcrum(42.0, 33.3, -212.6, -8),
  polarFulcrum(55, 147.4),
  [602, 286],
  [341.0, 276.0],
  [339.5, 278.5],
  [334.0, 279.5],
  [328.5, 278.5],
  [327.0, 276.0],
];

const BEAM_BASE_EXCLUDE = [
  [280, 286],
  [280, 195],
  [618, 195],
  [618, 60],
  [714, 60],
  [714, 195],
  [1052, 195],
  [1052, 286],
  [730, 286],
  polarFulcrum(55, 33.3),
  ...arcFulcrum(49.5, 33.3, 22.0, -3),
  ...arcFulcrum(44.5, 22.0, -202.0, -8),
  ...arcFulcrum(50.2, -202.0, -212.6, -3),
  polarFulcrum(55, 147.4),
  [602, 286],
];

const PAN_LEFT_POLYGON = [
  [140, 276],
  [327.0, 276.0],
  [328.5, 273.0],
  [334.0, 272.0],
  [337.0, 273.5],
  [339.8, 275.3],
  [341.0, 276.0],
  [540, 276],
  [540, 760],
  [140, 760],
];

const PAN_LEFT_BASE_EXCLUDE = [
  [140, 268],
  [540, 268],
  [540, 760],
  [140, 760],
];

const PAN_RIGHT_POLYGON = [
  [800, 276],
  [992.0, 276.0],
  [993.5, 273.0],
  [999.0, 272.0],
  [1004.0, 273.0],
  [1005.0, 276.0],
  [1190, 276],
  [1190, 760],
  [800, 760],
];

const PAN_RIGHT_BASE_EXCLUDE = [
  [800, 268],
  [1190, 268],
  [1190, 760],
  [800, 760],
];

function hookOffset(hook, beamDeg) {
  const [wx, wy] = rotatePt(hook, FULCRUM, beamDeg);
  return [wx - hook[0], wy - hook[1]];
}

export default {
  key: "ink/legal-work",
  style: "ink",
  name: "legal-work",
  id: "A23",
  title: "Weigh the terms",
  src: "artwork/legal-work-v1.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "All mechanical actors exist natively in the brush-pen artwork: the rigid crossbeam with its central pointer needle (#10, #23, #27), both suspended bowls and chains (#15, #18, #22 and #5, #19) coupled 1:1 to their moving hooks, child folio text lines (#9/#11 and #13/#14) showing lightweight paper breath ahead of and trailing the heavy brass, and the completely stationary plinth, pillar, fulcrum bearing pin (#6), and closed ribbed-spine law volume (#1, #2, #3).",
  means:
    "A breath of air stirs the right legal folio and sets a sculptural brass balance scale in motion: the beam dips decisively left, sweeps through horizontal into a smaller opposite overshoot, and settles through one final quiet correction into earned equilibrium beside the immovable law volume.",
  says:
    "Right legal folio flutters first, tipping the brass balance beam deliberately left while both suspended pans trail plumb; restoring torque sweeps the beam through level into one restrained right-side overshoot and a final quiet correction into earned equilibrium beside the still law volume.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the balanced scale, folded legal folios, and closed ribbed-spine law volume remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Exact original symmetry — bearing at (666,252), dead-level beam, equal suspended pans, folded folios, and closed law volume.",
    },
    {
      at: 540,
      label: "A question of weight — the right folio stirs upward first, briefly unloading its pan as the heavy beam begins its turn.",
    },
    {
      at: 1200,
      label: "The left pan descends and the right rises; suspension rings and bowls trail plumb with quiet inertial lag.",
    },
    {
      at: 1850,
      label: "Maximum imbalance at -7.2 deg — the beam reaches its dignified peak while the lifted right folio settles back onto its stack.",
    },
    {
      at: 2710,
      label: "Restoring sweep — the beam crosses horizontal at peak angular speed into a restrained +3.1 deg opposite overshoot.",
    },
    {
      at: 3900,
      label: "Final quiet correction — a -1.0 deg breath brings the heavy brass almost home while both hanging pans finish their smaller arcs.",
    },
    {
      at: 5400,
      label: "Earned stillness — beam, pointer, hooks, pans, folios, and immovable law volume restored in exact equilibrium.",
    },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "folio-left-lines", islands: [9, 11], pivot: [346, 639], parent: "pan-left", layer: "front" },
      { name: "folio-right-lines", islands: [13, 14], pivot: [1010, 636], parent: "pan-right", layer: "front" },
    ],
    cuts: [
      {
        name: "beam",
        fromIsland: 0,
        polygon: BEAM_POLYGON,
        baseExcludePolygon: BEAM_BASE_EXCLUDE,
        includeIslands: [10, 23, 27],
        pivot: FULCRUM,
        layer: "back",
      },
      {
        name: "pan-left",
        fromIsland: 0,
        polygon: PAN_LEFT_POLYGON,
        baseExcludePolygon: PAN_LEFT_BASE_EXCLUDE,
        includeIslands: [15, 18, 22],
        pivot: HOOK_L,
        layer: "front",
      },
      {
        name: "pan-right",
        fromIsland: 0,
        polygon: PAN_RIGHT_POLYGON,
        baseExcludePolygon: PAN_RIGHT_BASE_EXCLUDE,
        includeIslands: [5, 19],
        pivot: HOOK_R,
        layer: "front",
      },
    ],
    continuations: [],
    extras: [],
  },
  animate(_stage, ctx) {
    // -------------------------------------------------------------------------
    // Heavy cast-brass balance beam (0..5160 ms, exact 0 at t=0 and t=5400):
    // - Act I (0..1200 ms): gentle initial loading impulse into -3.8 deg (already visibly
    //   tilted at 8% = 432ms so early anticipation reads cleanly)
    // - Act II (1200..3320 ms): reaches dignified -7.2 deg maximum imbalance at 1860 ms,
    //   then sweeps through horizontal (~2680 ms) into a restrained +3.1 deg right overshoot
    // - Act III (3320..5160 ms): one refined -1.05 deg counter-correction at 4180 ms,
    //   gliding smoothly to dead-level 0.000 deg by 5160 ms (240 ms serene hold to 5400 ms).
    // -------------------------------------------------------------------------
    const beamRot = keys(
      [
        [0, 0],
        [450, -1.5],
        [1180, -4.8],
        [1860, -7.2],
        [2720, 0.2],
        [3300, 3.1],
        [4180, -1.05],
        [4740, 0.28],
        [BEAM_END_MS, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    const beamVelDegPerSec = (ms) => {
      if (ms <= 0 || ms >= BEAM_END_MS) return 0;
      return (beamRot(ms + 0.5) - beamRot(ms - 0.5)) * 1000;
    };

    // Plumb inertial pendulum sway lagging 95–112 ms behind beam motion (always opposing
    // beam velocity so suspended pans read freely plumb), plus subtle differential decay.
    const makePanSway = (lagMs, gain, extraAt) => (ms) => {
      if (ms <= lagMs || ms >= BEAM_END_MS) return 0;
      const tail = 1 - smoother((ms - (BEAM_END_MS - 360)) / 360);
      const velTerm = -gain * beamVelDegPerSec(ms - lagMs);
      const residual = loopPendulum(ms, { peak: 0.9, period: 820, decay: 0.42, at: extraAt, dur: 1750 });
      return (velTerm + residual) * tail;
    };

    const panLeftSway = makePanSway(95, 0.095, 2900);
    const panRightSway = makePanSway(110, 0.088, 3020);

    ctx.track("beam", { rotate: beamRot }, DURATION);

    ctx.track(
      "pan-left",
      {
        x: (ms) => hookOffset(HOOK_L, beamRot(ms))[0],
        y: (ms) => hookOffset(HOOK_L, beamRot(ms))[1],
        rotate: panLeftSway,
      },
      DURATION
    );

    ctx.track(
      "pan-right",
      {
        x: (ms) => hookOffset(HOOK_R, beamRot(ms))[0],
        y: (ms) => hookOffset(HOOK_R, beamRot(ms))[1],
        rotate: panRightSway,
      },
      DURATION
    );

    // Lightweight paper folio lines inside each bowl:
    // - Right folio stirs first in Act I (the aerodynamic cause before the brass moves),
    //   then both folios answer pan turnarounds with restrained 2.5–4.5u paper lag.
    ctx.track(
      "folio-right-lines",
      {
        y: sum(
          (ms) => loopBeat(ms, { at: 0, out: 520, hold: 240, back: 780, amp: -5.2, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2660, out: 340, hold: 120, back: 740, amp: -2.6, easeOut: "cinematic", easeBack: "cinematic" })
        ),
        rotate: sum(
          (ms) => loopBeat(ms, { at: 0, out: 520, hold: 240, back: 780, amp: -2.6, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 3250, out: 380, hold: 100, back: 820, amp: 1.4, easeOut: "cinematic", easeBack: "cinematic" })
        ),
      },
      DURATION
    );

    ctx.track(
      "folio-left-lines",
      {
        y: sum(
          (ms) => loopBeat(ms, { at: 1780, out: 340, hold: 160, back: 720, amp: -3.0, easeOut: "soft", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 3980, out: 320, hold: 100, back: 740, amp: -1.4, easeOut: "cinematic", easeBack: "cinematic" })
        ),
        rotate: (ms) => loopBeat(ms, { at: 1780, out: 380, hold: 160, back: 780, amp: 1.8, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );
  },
};
