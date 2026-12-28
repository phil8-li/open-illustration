import { flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopEnvelope, rotatePt } from "../../../../animation/engine/physics.mjs";

const DURATION = 5400;

// Exact integer mechanical landmarks measured on legal-work-v1.svg (1448x1086):
const FULCRUM = [666, 252];
const HOOK_L = [334, 276];
const HOOK_R = [999, 276];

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
  rung: 2,
  rungWhy:
    "Drives the rigid brass crossbeam in one measured tip and damped counterweight recovery while both suspended pans hang plumb with well-damped follow-through and the folded folios remain seated and still.",
  means:
    "A heavy brass balance weighs two equal folios: the beam tips deliberately to the left, carries the hanging pans plumb beneath their hooks, returns through one small damped counterweight swing, and settles calmly level.",
  says:
    "The heavy brass beam tips once to the left and damps cleanly back into level balance while the suspended pans trail plumb and the folios rest still.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the balanced scale, folded legal folios, and closed ribbed-spine law volume remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Level brass beam, suspended pans, seated folios, and immovable law volume at rest.",
    },
    {
      at: 420,
      label: "Measured tip — the heavy brass crossbeam begins tipping slowly to the left.",
    },
    {
      at: 1460,
      label: "Weighted peak — left pan lowers and right pan rises while both hang plumb from their hooks.",
    },
    {
      at: 2520,
      label: "Damped counterweight — beam swings gently through level to a smaller right tilt.",
    },
    {
      at: 3500,
      label: "Earned equilibrium — beam and trailing pans settle calmly toward level without wobble.",
    },
    {
      at: 5400,
      label: "Dead-level balance restored in complete stillness.",
    },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "folio-left-lines", islands: [9, 11, 18], pivot: [346, 639], parent: "pan-left", layer: "front" },
      { name: "folio-right-lines", islands: [13, 14, 19], pivot: [1010, 636], parent: "pan-right", layer: "front" },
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
        includeIslands: [15, 22],
        pivot: HOOK_L,
        layer: "front",
      },
      {
        name: "pan-right",
        fromIsland: 0,
        polygon: PAN_RIGHT_POLYGON,
        baseExcludePolygon: PAN_RIGHT_BASE_EXCLUDE,
        includeIslands: [5],
        pivot: HOOK_R,
        layer: "front",
      },
    ],
    continuations: [],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Act I (240..720 ms): left folio visibly settles/drops weight into left pan (+16u), triggering the tip.
    // Act II (720..2640 ms): heavy brass beam tips deeply left (-13 deg) holding bottom-out ma (1320..1980 ms), counter-dips right (+5.2 deg at F6), settles cleanly by 4460 ms.
    const beamRot = flow([
      [0, 0],
      [640, 0],
      [1320, -13.0],
      [1980, -12.6],
      [2780, 4.6],
      [3180, 5.2],
      [3672, 2.0],
      [4460, 0],
      [DURATION, 0],
    ]);

    move(ctx, "beam", { rotate: beamRot });

    // Strict gravity-plumb chains with only a subtle damped inertial whisper (±3.8 deg max, zeta: 0.72) — zero sideways welding!
    const [, leftLag] = followChain(beamRot, { joints: 2, lag: 70, freq: 1.85, zeta: 0.72, duration: DURATION, fade: 320 });
    const [, rightLag] = followChain(beamRot, { joints: 2, lag: 84, freq: 2.0, zeta: 0.72, duration: DURATION, fade: 320 });

    const panLeftSway = (ms) => Math.max(-3.8, Math.min(3.8, leftLag(ms) * 0.52));
    const panRightSway = (ms) => Math.max(-3.8, Math.min(3.8, rightLag(ms) * 0.52));

    const panLeftY = (ms) => hookOffset(HOOK_L, beamRot(ms))[1];
    const panRightY = (ms) => hookOffset(HOOK_R, beamRot(ms))[1];
    // Pan base hangs ~540u below its hook pivot; exact horizontal center tracks rigid-body swing.
    const panBottomTravel = (hook, swayDeg, ms) =>
      hookOffset(hook, beamRot(ms))[0] - 540 * Math.sin((swayDeg(ms) * Math.PI) / 180);

    move(ctx, "pan-left", {
      x: (ms) => hookOffset(HOOK_L, beamRot(ms))[0],
      y: panLeftY,
      rotate: panLeftSway,
    });

    move(ctx, "pan-right", {
      x: (ms) => hookOffset(HOOK_R, beamRot(ms))[0],
      y: panRightY,
      rotate: panRightSway,
    });

    // Act I physical cause: left folio drops weight (+16u) into left pan, then both stacks lag subtly behind pan tilt.
    const folioLeftY = flow([
      [0, 0],
      [240, 0],
      [580, 16],
      [1480, 12],
      [2120, 4],
      [3180, -3],
      [3672, -1],
      [4460, 0],
      [DURATION, 0],
    ]);
    const folioLeftLag = flow([
      [0, 0],
      [420, 0],
      [1480, 2.2],
      [2060, 1.7],
      [2940, -1.4],
      [3672, -0.4],
      [4460, 0],
      [DURATION, 0],
    ]);
    const folioRightLag = flow([
      [0, 0],
      [440, 0],
      [1500, -2.0],
      [2080, -1.5],
      [2960, 1.4],
      [3672, 0.4],
      [4460, 0],
      [DURATION, 0],
    ]);
    move(ctx, "folio-left-lines", { y: folioLeftY, rotate: folioLeftLag });
    move(ctx, "folio-right-lines", { rotate: folioRightLag });

    // Honest elevation-coupled pan shadows centered cleanly beneath each pan's true bottom position.
    if (stage.svg?.ownerDocument && stage.layers) {
      mountContactShadow(stage, ctx, {
        at: [334, 836],
        width: 215,
        strokes: 2,
        lift: (ms) => clamp01(1 - panLeftY(ms) / 68),
        travel: (ms) => panBottomTravel(HOOK_L, panLeftSway, ms),
        show: (ms) => clamp01(panLeftY(ms) / 34) * 0.65 * loopEnvelope(ms, 220, 4480, 160, 220),
        duration: DURATION,
      });
      mountContactShadow(stage, ctx, {
        at: [999, 836],
        width: 215,
        strokes: 2,
        lift: (ms) => clamp01(1 - panRightY(ms) / 40),
        travel: (ms) => panBottomTravel(HOOK_R, panRightSway, ms),
        show: (ms) => clamp01(panRightY(ms) / 20) * 0.58 * loopEnvelope(ms, 220, 4480, 160, 220),
        duration: DURATION,
      });
    }
  },
};
