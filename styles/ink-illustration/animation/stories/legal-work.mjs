import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope, loopPendulum, rotatePt, sum } from "../../../../animation/engine/physics.mjs";

const DURATION = 5400;

// Exact integer mechanical landmarks measured on legal-work-v1.svg (1448x1086):
const FULCRUM = [666, 252];
const HOOK_L = [334, 276];
const HOOK_R = [999, 276];

const BEAM_END_MS = 4960;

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
    "Drives the existing rigid brass crossbeam, independently swinging suspended pans with phase-shifted spring inertia, aerodynamically fluttering right folio, and reacting left folio against the immovable law volume, plus grounded plinth and pan elevation contact shadow strokes.",
  means:
    "A sudden draft peels the right legal folio aloft, unloading its pan and plunging the heavy brass beam dramatically left while both pans trail plumb; the folio flutters down and lands with authority, driving a crisp opposite counterweight bounce and asymmetrical damped recovery into earned equilibrium.",
  says:
    "Right legal folio flutters aerodynamically aloft, plunging the brass beam -11 deg left with delayed plumb pan swing before landing back on the pan to drive a bold opposite counterweight bounce and earned equilibrium.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the balanced scale, folded legal folios, and closed ribbed-spine law volume remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Exact original symmetry — dead-level brass beam, equal suspended pans, folded folios, and immovable law book.",
    },
    {
      at: 480,
      label: "A sudden draft — the right legal folio peels upward off its stack, unloading the right pan.",
    },
    {
      at: 1180,
      label: "Bold imbalance — heavy left pan plunges while the right rises, both bowls lagging plumb behind their hooks.",
    },
    {
      at: 1760,
      label: "Suspense at -11.2 deg — the fluttered folio hangs aloft rolling in air above the dramatically tilted brass beam.",
    },
    {
      at: 2260,
      label: "WHACK! — the folio drops decisively onto the right pan, jolting the bowl and launching a strong opposite swing.",
    },
    {
      at: 3020,
      label: "Counterweight bounce — beam swings +7.8 deg right-down while the left folio hops slightly and pans swing out of phase.",
    },
    {
      at: 4060,
      label: "Asymmetrical recovery — heavy brass settles first through smaller swings while the suspended pans finish trailing.",
    },
    {
      at: 5400,
      label: "Earned equilibrium — beam, pointer, hooks, pans, folios, and immovable law volume restored in stillness.",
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
    // -------------------------------------------------------------------------
    // Heavy rigid brass beam (0..5160 ms, zero squash, pure fulcrum rotation):
    // - 0..1760 ms: accelerates into a bold -11.2 deg left-down tilt as right folio lifts
    // - 1760..2240 ms: suspense hold near peak imbalance while folio descends
    // - 2240..3020 ms: WHACK impact drives swift sweep into +7.8 deg counterweight bounce!
    // - 3020..5160 ms: asymmetrical damped recovery (-3.4 -> +1.3 -> -0.35 -> 0.000 deg).
    // -------------------------------------------------------------------------
    const beamRot = flow([
      [0, 0],
      [420, -2.4],
      [1120, -8.4],
      [1740, -11.2],
      [2140, -9.6],
      [2520, 1.4],
      [2960, 7.8],
      [3760, -3.2],
      [4360, 1.1],
      [4720, -0.25],
      [BEAM_END_MS, 0],
      [DURATION, 0],
    ]);

    move(ctx, "beam", { rotate: beamRot });

    // Independent delayed plumb pan swings via followChain (different frequencies & lags so
    // the two suspended pans reverse out of phase with the beam and with each other!).
    const [, leftLag] = followChain(beamRot, { joints: 2, lag: 80, freq: 1.65, zeta: 0.42, duration: DURATION, fade: 340 });
    const [, rightLag] = followChain(beamRot, { joints: 2, lag: 98, freq: 1.95, zeta: 0.38, duration: DURATION, fade: 340 });

    const panLeftSway = (ms) => Math.max(-13, Math.min(13, leftLag(ms) * 0.85));
    const panRightSway = sum(
      (ms) => Math.max(-13, Math.min(13, rightLag(ms) * 0.85)),
      (ms) => loopPendulum(ms, { peak: 6.2, period: 520, decay: 0.36, at: 2220, dur: 1480 })
    );

    const panLeftY = (ms) => hookOffset(HOOK_L, beamRot(ms))[1];
    const panRightY = (ms) => hookOffset(HOOK_R, beamRot(ms))[1];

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

    // Aerodynamic right legal folio flutter: stays cohesive with the billowing top sheet while
    // peeling upward off the stack (0..1860 ms), curling in air, then WHACKING back at 2220 ms!
    const rightFolioLift = flow([
      [0, 0],
      [440, -14],
      [1120, -40],
      [1720, -46],
      [2040, -22],
      [2220, 3],
      [2440, -5],
      [2720, 0],
      [DURATION, 0],
    ]);
    const rightFolioX = flow([
      [0, 0],
      [560, -6],
      [1260, -14],
      [1780, -8],
      [2220, 0],
      [DURATION, 0],
    ]);
    const rightFolioRot = flow([
      [0, 0],
      [480, -8],
      [1160, -14],
      [1740, 10],
      [2100, -5],
      [2240, 2.0],
      [2640, 0],
      [DURATION, 0],
    ]);
    const rightFolioRoll = (ms) =>
      1 - 0.24 * loopBeat(ms, { at: 720, out: 620, hold: 360, back: 480, amp: 1, easeOut: "cinematic", easeBack: "soft" });

    move(ctx, "folio-right-lines", {
      x: rightFolioX,
      y: rightFolioLift,
      rotate: rightFolioRot,
      scaleY: rightFolioRoll,
    });

    // Billow the upper right paper sheet contour inside pan-right strictly between the chains (x: 882..1108, y: 590..654)
    // so chains and brass bowl stay 100% rigid while the paper stack visibly lifts & flattens on impact!
    const sheetFlutter = (ms) =>
      loopBeat(ms, { at: 60, out: 980, hold: 740, back: 420, amp: 1, easeOut: "soft", easeBack: "soft" });
    bend(stage, ctx, "pan-right", [
      {
        amount: sheetFlutter,
        shape: (x, y) => {
          const horiz = Math.sin(Math.PI * clamp01((x - 880) / 225));
          const vert = clamp01((656 - y) / 56) * clamp01((y - 585) / 20);
          const w = horiz * vert;
          return w > 0 ? [w * -12, w * -34] : [0, 0];
        },
      },
    ]);

    // Left folio hops lightly in reaction to the abrupt 2260 ms upward counterweight surge.
    move(ctx, "folio-left-lines", {
      y: sum(
        (ms) => loopBeat(ms, { at: 1680, out: 280, hold: 120, back: 560, amp: -5.5, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2680, out: 340, hold: 140, back: 720, amp: -18, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 3960, out: 260, hold: 80, back: 620, amp: -4.0, easeOut: "cinematic", easeBack: "cinematic" })
      ),
      rotate: sum(
        (ms) => loopBeat(ms, { at: 2680, out: 340, hold: 140, back: 720, amp: 9.2, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 3960, out: 260, hold: 80, back: 620, amp: -2.4, easeOut: "cinematic", easeBack: "cinematic" })
      ),
    });

    // Grounded contact shadow under the heavy brass plinth + elevation-coupled pan shadows!
    if (stage.svg?.ownerDocument) {
      mountContactShadow(stage, ctx, {
        at: [666, 974],
        width: 345,
        strokes: 2,
        lift: () => 0.12,
        travel: (ms) => beamRot(ms) * 0.45,
        show: (ms) => loopEnvelope(ms, 180, BEAM_END_MS - 80, 260, 320) * 0.72,
        duration: DURATION,
      });
      mountContactShadow(stage, ctx, {
        at: [334, 836],
        width: 215,
        strokes: 2,
        lift: (ms) => clamp01(0.45 - panLeftY(ms) / 145),
        travel: (ms) => hookOffset(HOOK_L, beamRot(ms))[0] + panLeftSway(ms) * 2.2,
        show: (ms) => loopEnvelope(ms, 180, BEAM_END_MS - 80, 260, 320) * 0.65,
        duration: DURATION,
      });
      mountContactShadow(stage, ctx, {
        at: [999, 836],
        width: 215,
        strokes: 2,
        lift: (ms) => clamp01(0.45 - panRightY(ms) / 145),
        travel: (ms) => hookOffset(HOOK_R, beamRot(ms))[0] + panRightSway(ms) * 2.2,
        show: (ms) => loopEnvelope(ms, 180, BEAM_END_MS - 80, 260, 320) * 0.65,
        duration: DURATION,
      });
    }
  },
};
