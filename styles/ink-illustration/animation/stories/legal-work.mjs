import {
  EASES,
  SPRINGS,
  rotatePt,
  smoother,
  springResponse,
} from "../../../../animation/engine/physics.mjs";

const DURATION = 1640;

// Exact integer mechanical landmarks measured directly from artwork/legal-work-v1.svg (1448×1086):
// - Stationary circular fulcrum housing inner ring sp[2] center (665.88, 251.00) and center pin #6
//   centroid (666.36, 251.68) share exact integer concentric pivot FULCRUM = [666, 252] with an
//   unbroken 360° solid-ink annulus across r ∈ [39, 46] and smooth outer rim r ≈ 49.5–50.5.
//   Integer pivot + basePivot: [0, 0] eliminate subpixel .5 raster shimmer on stationary geometry.
// - Left hook-to-ring contact neck: HOOK_L = [334, 276] (dx = -332, dy = +24 from FULCRUM).
// - Right hook-to-ring contact neck: HOOK_R = [999, 276] (dx = +333, dy = +24 from FULCRUM).
const FULCRUM = [666, 252];
const HOOK_L = [334, 276];
const HOOK_R = [999, 276];

// Tier 2 Dignified Weighted Calibration timing (heavy cast-brass poise, holds: false):
// - 0..475 ms: deliberate weighted tilt left-down to -7.80° (harmonic half-cycle from rest).
// - 475..1150 ms: smooth inertial counter-swing past center (0° at ~915 ms) to ONE diminishing
//   right-side overshoot (+2.85°, ratio 0.365) with >= 52 px clearance above closed law volume #1.
// - 1150..1568 ms: strictly monotonic near-critical SPRINGS.home convergence (freq 1.90, ζ = 0.92,
//   C2 quintic tail feather from 50% of settle window, zero rebound / zero terminal velocity bump)
//   arriving at exact 0.000° before 96% (1574 ms) with zero WAAPI transform raster shimmer into 1640 ms.
const T_PEAK = 475;
const T_OVER = 1150;
const PEAK_DEG = -7.8;
const OVER_DEG = 2.85;
const SETTLE_WITHIN = 418; // 1150 -> 1568 ms (strictly monotonic arrival before 96% = 1574 ms)
const BEAM_END_MS = T_OVER + SETTLE_WITHIN; // 1568 ms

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

// Beam cut polygon: encloses left beam arm + left curled hook, upright central pointer needle, and
// right beam arm + right curled hook. Curves cleanly around the top of the circular fulcrum housing
// at r = 42.0 (strictly inside the solid-ink annulus r ∈ [39, 46]) and includes rounded downward
// tongues inside the solid-ink cores of HOOK_L and HOOK_R so zero crack opens at ±9° relative tilt.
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

// Base exclusion mask for beam: keeps the entire circular fulcrum bearing ring stationary on base
// (r <= 44.5 around the top, matching the outer circular rim r = 49.5 right / 50.2 left across the
// lower fillets so lifting either arm reveals the smooth circular bearing collar with zero notch).
// Extends to y = 286 under both hooks to overlap cleanly with pan exclusion masks (no DPR hairlines).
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

// Left pan & suspension chains cut polygon (rises smoothly into solid-ink core of HOOK_L while
// leaving the 2.4×0.8 dry-brush pinpoint at (338.6, 274.5) exclusively on the beam hook).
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

// Right pan & suspension chains cut polygon (rises smoothly into solid-ink core of HOOK_R).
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
    "All mechanical actors exist natively in the fude-ink artwork: the rigid crossbeam with its upright central pointer needle and dry-brush accents (#10, #23, #27), the left and right suspended folio pans (#9, #11, #15, #18, #22 and #5, #13, #14, #19), and the stationary stepped plinth, pillar, circular fulcrum bearing ring with center pin (#6, #20), and closed ribbed-spine law volume (#1, #2, #3, #7, #12, #17, #24, #29, #30). Concentric circular bearing overlap and solid-core hook tongues seal every joint seamlessly at 0.00% rest delta without added marks.",
  means:
    "A sculptural brass balance scale weighs two folded legal folios beside a closed ribbed-spine law volume: the beam dips deliberately to the left, counterswings past center in one diminishing right-side overshoot, and settles level against the fixed fulcrum center pin while both pans hang plumb.",
  says:
    "Balance beam and rigid central pointer tip left in weighted deliberation, sweep through one diminishing right-side overshoot with freely plumb hanging folio pans, and lock cleanly back to dead-level equilibrium beside the still law volume.",
  trigger: "hover",
  holds: false,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the balanced scale, folded legal folios, and closed ribbed-spine law volume remain clear with motion off.",
  beats: [
    {
      at: 0,
      label:
        "Weighted deliberation (0–29%): crossbeam and rigid upright pointer tip deliberately left-down to -7.8° around the stationary fulcrum pin while both pans track their exact moving hooks and hang plumb with gentle trailing inertia",
    },
    {
      at: 475,
      label:
        "Diminishing counter-swing (29–70%): beam rises smoothly back through center (~915 ms) into one restrained +2.85° right-side overshoot, maintaining generous open air above the stationary law volume",
    },
    {
      at: 1150,
      label:
        "Equilibrium lock (70–96%): strictly monotonic near-critical SPRINGS.home convergence (ζ = 0.92) glides pointer and beam squarely to dead-level 0.00° against the fixed fulcrum bearing and settles both pans dead-plumb with zero idle swing",
    },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [],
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
        includeIslands: [9, 11, 15, 18, 22],
        pivot: HOOK_L,
        layer: "front",
      },
      {
        name: "pan-right",
        fromIsland: 0,
        polygon: PAN_RIGHT_POLYGON,
        baseExcludePolygon: PAN_RIGHT_BASE_EXCLUDE,
        includeIslands: [5, 13, 14, 19],
        pivot: HOOK_R,
        layer: "front",
      },
    ],
    continuations: [],
    extras: [],
  },
  animate(_stage, ctx) {
    // C1-smooth heavy-brass balance rotation around FULCRUM (exact 0° at t = 0 and t >= 1568 ms):
    // Stage 1: harmonic half-cycle 0° -> -7.80° (0..475 ms)
    // Stage 2: harmonic counter-swing -7.80° -> +2.85° (475..1150 ms)
    // Stage 3: strictly monotonic near-critical SPRINGS.home convergence +2.85° -> 0.00°
    //          (1150..1568 ms, C2 quintic tail feather from 50% of settle window, zero rebound)
    const beamRot = (ms) => {
      if (ms <= 0 || ms >= BEAM_END_MS) return 0;
      if (ms < T_PEAK) {
        return PEAK_DEG * EASES.inOut(ms / T_PEAK);
      }
      if (ms < T_OVER) {
        return PEAK_DEG + (OVER_DEG - PEAK_DEG) * EASES.inOut((ms - T_PEAK) / (T_OVER - T_PEAK));
      }
      const dt = ms - T_OVER;
      const val = springResponse(SPRINGS.home, OVER_DEG, 0, dt / 1000);
      const feather = 1 - smoother((dt - 0.5 * SETTLE_WITHIN) / (0.5 * SETTLE_WITHIN));
      return val * feather;
    };

    const beamVelDegPerSec = (ms) => {
      if (ms <= 0 || ms >= BEAM_END_MS) return 0;
      return (beamRot(ms + 0.5) - beamRot(ms - 0.5)) * 1000;
    };

    // Restrained plumb inertial pendulum sway lagging ~90–98 ms behind beam motion
    // (capped well within ±1.15°, opposing beam tilt direction so pans always read freely plumb,
    // with C2 quintic terminal decay to exact 0.00° by 1568 ms for zero raster shimmer).
    const makePanSway = (lagMs, gain) => (ms) => {
      if (ms <= lagMs || ms >= BEAM_END_MS) return 0;
      const tail = 1 - smoother((ms - (BEAM_END_MS - 200)) / 200);
      return -gain * beamVelDegPerSec(ms - lagMs) * tail;
    };

    const panLeftSway = makePanSway(90, 0.044);
    const panRightSway = makePanSway(98, 0.040);

    ctx.track(
      "beam",
      {
        rotate: beamRot,
      },
      DURATION
    );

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
  },
};
