import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { breath, followChain, inkStroke } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, invXformPt, loopEnvelope, rotatePt, smooth, twoBoneIK, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountDynamicClip, mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5600;

// Exact anatomical landmarks verified on document-writing-v1.svg (1448x1086):
const WAIST_PIVOT = [378, 561];
const NECK_PIVOT = [432, 258];
const R_SHOULDER = [488, 296];
const R_ELBOW = [555, 434];
const R_WRIST = [613, 496];
const PEN_PIVOT = [620, 540];
const NIB_TIP = [876, 696];
const CURL_PIVOT = [1190, 898];

// Bold fresh calligraphic line written live across the open blank baseline beneath line #5 (270 u span, matching fude line weight)
const DRAFT_LINE_POINTS = [
  [752, 702],
  [820, 703],
  [888, 704],
  [956, 705],
  [1022, 706],
];

const PEN_OCCLUDER_POLY = [
  [186, 316],
  [202, 299],
  [254, 299],
  [272, 296],
  [310, 319],
  [415, 375],
  [420, 392],
  [495, 444],
  [598, 502],
  [628, 508],
  [662, 524],
  [672, 548],
  [754, 594],
  [762, 610],
  [825, 636],
  [864, 689],
  [846, 688],
  [790, 684],
  [742, 648],
  [714, 646],
  [650, 610],
  [618, 608],
  [586, 590],
  [572, 570],
  [478, 514],
  [440, 512],
  [394, 510],
  [356, 498],
  [242, 470],
  [210, 440],
  [214, 398],
  [226, 375],
  [186, 336],
];

const TORSO_OCCLUDER_POLY = [
  [280, 272],
  [470, 272],
  [474, 548],
  [276, 548],
];

const FOREARM_OCCLUDER_POLY = [
  [526, 422],
  [556, 434],
  [614, 498],
  [594, 506],
  [514, 456],
];

export default {
  key: "ink/document-writing",
  style: "ink",
  name: "document-writing",
  id: "A22",
  title: "Shape the draft",
  src: "artwork/document-writing-v1.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 2 adds one bold fude-weight calligraphic ink line written live beneath the moving split nib across the open blank baseline. The standing writer shifts weight over planted shoes, lifts the nib clear to the left margin, draws one sustained stroke with articulated IK arm follow-through, and holds a high lifted-nib admiration ma before easing home.",
  means:
    "A craftsman shifts weight back and lifts the oversized fountain pen clear to the left margin, holds their breath to draw one confident fresh calligraphic line across the open baseline, lifts the nib high in an admiring pause as the page corner curls gently, and eases back to stance.",
  says:
    "The writer lifts the nib high to the margin, draws one bold fresh calligraphic line across the open baseline, pauses with the nib lifted high to admire the stroke, and returns calmly to stance.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing writer, oversized split-nib fountain pen, and tall manuscript page remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Balanced standing writer holding the oversized split-nib fountain pen beside the manuscript at rest.",
    },
    {
      at: 560,
      label: "Weight shifts back and the wrist lifts the nib clear above the page toward the left margin.",
    },
    {
      at: 1180,
      label: "The nib touches down at the margin and begins one sustained, confident calligraphic stroke.",
    },
    {
      at: 2100,
      label: "Torso leans forward with articulated arm and head tracking the bold fresh ink line across the page.",
    },
    {
      at: 2920,
      label: "The stroke finishes cleanly and the wrist lifts the nib high into a poised admiration ma as the page curls.",
    },
    {
      at: 3660,
      label: "Hand leads an unhurried monotonic recovery as torso, head, and pen glide smoothly back to rest.",
    },
    {
      at: 4880,
      label: "Stance, articulated arm, fountain pen, manuscript, and planted shoes rest cleanly at start.",
    },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [],
    cuts: [
      {
        name: "page-curl",
        fromIsland: 1,
        polygon: [
          [1066, 972],
          [1086, 930],
          [1102, 884],
          [1198, 884],
          [1198, 910],
          [1174, 915],
          [1122, 915],
          [1092, 971],
        ],
        baseExcludePolygon: [
          [1070, 968],
          [1088, 930],
          [1104, 886],
          [1194, 886],
          [1194, 907],
          [1174, 912],
          [1122, 912],
          [1090, 967],
        ],
        attachPaths: [
          { d: "M 1076 969 L 1058 981", strokeWidth: 8 },
        ],
        pivot: CURL_PIVOT,
        layer: "front",
      },
      {
        name: "writer-torso",
        fromIsland: 0,
        polygon: [
          [262, 290],
          [276, 244],
          [374, 224],
          [392, 240],
          [400, 252],
          [444, 261],
          [453, 259],
          [474, 266],
          [488, 286],
          [490, 426],
          [472, 426],
          [426, 370],
          [355, 322],
          [282, 290],
          [262, 290],
          [262, 491],
          [282, 491],
          [286, 522],
          [470, 522],
          [483, 522],
          [488, 563],
          [262, 563],
          [262, 491],
        ],
        baseExcludePolygon: [
          [262, 290],
          [276, 244],
          [374, 224],
          [392, 240],
          [400, 252],
          [444, 261],
          [453, 259],
          [474, 266],
          [488, 286],
          [490, 426],
          [472, 426],
          [426, 370],
          [355, 322],
          [282, 290],
          [262, 290],
          [262, 491],
          [282, 491],
          [286, 522],
          [470, 522],
          [483, 522],
          [488, 561],
          [262, 561],
          [262, 491],
        ],
        attachPaths: [
          { d: "M 276 561 L 471 561 L 471 575 L 276 575 Z", fill: "currentColor", stroke: "none" },
          { d: "M 273 291 Q 257 340 261 396 Q 264 446 273 489", strokeWidth: 9.5 },
          { d: "M 477 426 L 479 526", strokeWidth: 10 },
        ],
        pivot: WAIST_PIVOT,
        layer: "front",
      },
      {
        name: "writer-head",
        parent: "writer-torso",
        fromIsland: 0,
        polygon: [
          [368, 66],
          [566, 66],
          [566, 256],
          [482, 264],
          [460, 263],
          [451, 259],
          [444, 261],
          [400, 252],
          [392, 240],
          [374, 224],
        ],
        baseExcludePolygon: [
          [368, 66],
          [566, 66],
          [566, 256],
          [482, 264],
          [460, 263],
          [451, 259],
          [444, 261],
          [400, 252],
          [392, 240],
          [374, 224],
        ],
        includeIslands: [20],
        attachPaths: [
          { d: "M 388 234 Q 383 244 388 256", strokeWidth: 5.5 },
          { d: "M 443 251 L 443 268", strokeWidth: 6 },
        ],
        pivot: NECK_PIVOT,
        layer: "front",
      },
      {
        name: "right-upper-arm",
        parent: "writer-torso",
        fromIsland: 0,
        polygon: [
          [480, 274],
          [526, 274],
          [568, 436],
          [536, 436],
          [490, 326],
        ],
        baseExcludePolygon: [
          [480, 274],
          [526, 274],
          [568, 434],
          [536, 434],
          [490, 326],
        ],
        attachPaths: [
          { d: "M 472 275 Q 492 287 502 308", strokeWidth: 7.5 },
          { d: "M 552 431 L 558 437", strokeWidth: 10 },
        ],
        pivot: R_SHOULDER,
        layer: "front",
      },
      {
        name: "right-forearm",
        parent: "writer-torso",
        fromIsland: 0,
        polygon: [
          [536, 432],
          [572, 432],
          [632, 500],
          [594, 500],
        ],
        baseExcludePolygon: [
          [536, 434],
          [572, 434],
          [632, 499],
          [594, 499],
        ],
        attachPaths: [
          { d: "M 610 493 L 616 499", strokeWidth: 9 },
        ],
        pivot: R_WRIST,
        layer: "front",
      },
      {
        name: "pen-and-arms",
        parent: "writer-torso",
        fromIsland: 0,
        polygon: [
          [166, 286],
          [262, 290],
          [282, 290],
          [355, 322],
          [426, 370],
          [472, 426],
          [502, 434],
          [594, 499],
          [636, 499],
          [682, 514],
          [774, 586],
          [842, 622],
          [886, 688],
          [886, 697],
          [878, 698],
          [858, 697],
          [846, 694],
          [790, 693],
          [742, 690],
          [704, 658],
          [576, 616],
          [484, 540],
          [483, 522],
          [470, 522],
          [286, 522],
          [282, 491],
          [262, 491],
          [194, 468],
          [166, 360],
        ],
        baseExcludePolygon: [
          [166, 286],
          [262, 290],
          [282, 290],
          [355, 322],
          [426, 370],
          [472, 426],
          [502, 434],
          [594, 499],
          [636, 499],
          [682, 514],
          [774, 586],
          [842, 622],
          [886, 688],
          [886, 695],
          [878, 696],
          [858, 695],
          [846, 692],
          [790, 691],
          [742, 689],
          [704, 658],
          [576, 616],
          [484, 540],
          [483, 522],
          [470, 522],
          [286, 522],
          [282, 491],
          [262, 491],
          [194, 468],
          [166, 360],
        ],
        includeIslands: [2, 11, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26],
        pivot: PEN_PIVOT,
        layer: "front",
      },
    ],
    continuations: [
      {
        name: "left-edge-bridge",
        d: "M 697 532 Q 691 592 686 660",
        stroke: "currentColor",
        strokeWidth: 14.5,
        strokeLinecap: "round",
        pivot: [692, 595],
        layer: "back",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    const penOcc = mountOccluder(stage, {
      name: "pen-occ",
      targets: [
        { layer: "base" },
        { actor: "left-edge-bridge" },
        { actor: "writer-torso", scope: "art" },
      ],
      pivot: PEN_PIVOT,
      polygon: PEN_OCCLUDER_POLY,
    });
    const torsoOcc = mountOccluder(stage, {
      name: "torso-occ",
      targets: [{ layer: "base" }],
      pivot: WAIST_PIVOT,
      polygon: TORSO_OCCLUDER_POLY,
    });
    const forearmOcc = mountOccluder(stage, {
      name: "forearm-occ",
      targets: [{ layer: "base" }, { actor: "left-edge-bridge" }],
      pivot: R_WRIST,
      polygon: FOREARM_OCCLUDER_POLY,
    });

    const leftEdgeClip = mountDynamicClip(stage, "left-edge-bridge", {
      name: "left-edge-clip",
      polygon: [
        [670, 564],
        [715, 564],
        [715, 622],
        [670, 622],
      ],
    });

    // Grounded weight shift over planted shoes: gather back -> committed lean through sustained stroke -> lifted-nib ma -> monotonic return.
    const hipX = flow([
      [0, 0],
      [580, -10],
      [1180, -12],
      [2920, 35],
      [3260, 32],
      [3660, 30],
      [3808, 26.5],
      [4380, 7.2],
      [4720, 0.7],
      [4880, 0],
      [DURATION, 0],
    ]);
    const hipY = flow([
      [0, 0],
      [580, 6],
      [1180, 7],
      [2920, 7],
      [3260, 5],
      [3660, 4.8],
      [3808, 4.2],
      [4380, 1.2],
      [4720, 0.12],
      [4880, 0],
      [DURATION, 0],
    ]);
    const torsoRot = flow([
      [0, 0],
      [580, -4],
      [1180, -5],
      [2920, 13.5],
      [3260, 11.5],
      [3660, 11],
      [3808, 9.6],
      [4380, 2.6],
      [4720, 0.25],
      [4880, 0],
      [DURATION, 0],
    ]);

    move(ctx, "writer-torso", { x: hipX, y: hipY, rotate: torsoRot });
    if (torsoOcc?.mover) move(ctx, torsoOcc.mover, { x: hipX, y: hipY, rotate: torsoRot });

    // Subtle chest breath that pauses quietly during the focused writing stroke (1050..3550 ms).
    const breathMode = breath(
      (x, y) => {
        const w = clamp01((535 - y) / 210) * clamp01((y - 255) / 140) * clamp01((x - 265) / 200);
        return [w * 2.4, -w * 2.0];
      },
      { amp: 1, period: 2800, duration: DURATION }
    );
    const breathWindow = (ms) => 1 - smooth((ms - 950) / 300) * (1 - smooth((ms - 3550) / 360));
    bend(stage, ctx, "writer-torso", [
      {
        amount: (ms) => breathMode.amount(ms) * breathWindow(ms),
        shape: breathMode.shape,
      },
    ]);

    // Waist-locked trouser weight shift + critically damped knee follow-through + tactile paper press.
    const [, trouserLagX] = followChain(hipX, { joints: 2, lag: 72, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 260 });
    const pagePress = flow([
      [0, 0],
      [1180, 0],
      [1620, 6.5],
      [2920, 7],
      [3560, 1.5],
      [4240, 0],
      [DURATION, 0],
    ]);

    bend(stage, ctx, "base", [
      {
        amount: hipX,
        shape: (x, y) => {
          if (x > 605) return [0, 0];
          const t = clamp01((935 - y) / (935 - 561));
          return t > 0 ? [t, 0] : [0, 0];
        },
      },
      {
        amount: hipY,
        shape: (x, y) => {
          if (x > 605) return [0, 0];
          const t = clamp01((935 - y) / (935 - 561));
          return t > 0 ? [0, t] : [0, 0];
        },
      },
      {
        amount: (ms) => trouserLagX(ms) * 0.28,
        shape: (x, y) => {
          if (x > 605) return [0, 0];
          const t = clamp01((935 - y) / (935 - 561));
          const knee = 4 * t * (1 - t);
          return knee > 0 ? [knee, 0] : [0, 0];
        },
      },
      {
        amount: pagePress,
        shape: (x, y) => {
          if (x < 740) return [0, 0];
          const horiz = Math.sin(Math.PI * clamp01((x - 740) / 510));
          const vert = Math.sin(Math.PI * clamp01((y - 440) / 480));
          const w = horiz * vert;
          return w > 0 ? [w * 0.55, w * 0.35] : [0, 0];
        },
      },
    ]);

    // Head tracks smoothly along the fresh ink line, pauses in admiration ma, then returns monotonically.
    const headRot = flow([
      [0, 0],
      [580, -3.5],
      [1180, -4.5],
      [2920, 9.5],
      [3660, 9],
      [3808, 7.8],
      [4380, 2.2],
      [4720, 0.2],
      [4880, 0],
      [DURATION, 0],
    ]);
    move(ctx, "writer-head", { rotate: headRot });

    // ONE sustained stroke: high nib approach lift (-34 u) to margin [752, 702], sweep cleanly to [1022, 706], wrist-pivoted high lift-off ma (-42 u), monotonic home.
    const nibDx = flow([
      [0, 0],
      [580, -64],
      [1080, -124],
      [1180, -124],
      [2920, 146],
      [3260, 142],
      [3660, 136],
      [3808, 119],
      [4380, 32],
      [4720, 3.2],
      [4880, 0],
      [DURATION, 0],
    ]);
    const nibDy = flow([
      [0, 0],
      [560, -34],
      [960, -32],
      [1180, 6],
      [2050, 8],
      [2920, 10],
      [3240, -42],
      [3660, -39],
      [3808, -34],
      [4380, -9],
      [4720, -0.9],
      [4880, 0],
      [DURATION, 0],
    ]);
    const nibWorldAt = (ms) => [NIB_TIP[0] + nibDx(ms), NIB_TIP[1] + nibDy(ms)];

    // Natural wrist pitch: tilts nib up counterclockwise (-7 deg) on approach and post-stroke lift so the pen tail stays low and clear of the face.
    const penWorldRot = flow([
      [0, 0],
      [560, -7],
      [1020, -5.5],
      [1180, -4],
      [2050, 0],
      [2920, 2.5],
      [3240, -7],
      [3660, -6.5],
      [3808, -5.7],
      [4380, -1.5],
      [4720, -0.15],
      [4880, 0],
      [DURATION, 0],
    ]);

    const penWorldAt = (ms) => {
      const deg = penWorldRot(ms);
      const [nx, ny] = nibWorldAt(ms);
      const [rx, ry] = rotatePt(NIB_TIP, PEN_PIVOT, deg);
      return [nx - rx, ny - ry, deg];
    };

    const penLocalAt = (ms) => {
      const tDeg = torsoRot(ms);
      const [nx, ny] = nibWorldAt(ms);
      const localDeg = penWorldRot(ms) - tDeg;
      const nibInTorso = invXformPt([nx, ny], WAIST_PIVOT, hipX(ms), hipY(ms), tDeg);
      const nibRotLocal = rotatePt(NIB_TIP, PEN_PIVOT, localDeg);
      return [nibInTorso[0] - nibRotLocal[0], nibInTorso[1] - nibRotLocal[1], localDeg];
    };

    move(ctx, "pen-and-arms", {
      x: (ms) => penLocalAt(ms)[0],
      y: (ms) => penLocalAt(ms)[1],
      rotate: (ms) => penLocalAt(ms)[2],
    });
    if (penOcc?.mover) {
      move(ctx, penOcc.mover, {
        x: (ms) => penWorldAt(ms)[0],
        y: (ms) => penWorldAt(ms)[1],
        rotate: (ms) => penWorldAt(ms)[2],
      });
    }

    // Two-bone articulated right arm: distinct upper-arm and forearm angles pinned cleanly at shoulder, elbow, and wrist.
    const upperLen = Math.hypot(R_ELBOW[0] - R_SHOULDER[0], R_ELBOW[1] - R_SHOULDER[1]);
    const lowerLen = Math.hypot(R_WRIST[0] - R_ELBOW[0], R_WRIST[1] - R_ELBOW[1]);
    const restIK = twoBoneIK({ root: R_SHOULDER, target: R_WRIST, upperLen, lowerLen, bend: 1 });

    // Natural scapula glide keeps elbow flexion smooth and anatomical (zero reach error, zero shoulder seam) throughout the sweep and return.
    const shoulderReachX = flow([
      [0, 0],
      [1180, -3],
      [2050, 2],
      [2920, 6],
      [3260, 4],
      [3660, 3.8],
      [3808, 3.3],
      [4380, 0.9],
      [4720, 0.08],
      [4880, 0],
      [DURATION, 0],
    ]);
    const shoulderReachY = flow([
      [0, 0],
      [580, -2],
      [1180, 0],
      [2050, -1],
      [2920, 2],
      [3260, -2],
      [3660, -1.8],
      [3808, -1.6],
      [4380, -0.4],
      [4720, -0.04],
      [4880, 0],
      [DURATION, 0],
    ]);

    const wristLocalAt = (ms) => {
      const [px, py, pDeg] = penLocalAt(ms);
      return xformPt(R_WRIST, PEN_PIVOT, px, py, pDeg);
    };

    const armIK = (ms) => {
      if (ms <= 0 || ms >= 4880) return { upper: 0, lower: 0 };
      const sLocal = [R_SHOULDER[0] + shoulderReachX(ms), R_SHOULDER[1] + shoulderReachY(ms)];
      const ik = twoBoneIK({ root: sLocal, target: wristLocalAt(ms), upperLen, lowerLen, bend: 1 });
      return { upper: ik.upperDeg - restIK.upperDeg, lower: ik.lowerDeg - restIK.lowerDeg };
    };

    move(ctx, "right-upper-arm", { x: shoulderReachX, y: shoulderReachY, rotate: (ms) => armIK(ms).upper });
    move(ctx, "right-forearm", {
      x: (ms) => wristLocalAt(ms)[0] - R_WRIST[0],
      y: (ms) => wristLocalAt(ms)[1] - R_WRIST[1],
      rotate: (ms) => armIK(ms).lower,
    });

    if (forearmOcc?.mover) {
      const forearmWorldAt = (ms) => {
        const tDeg = torsoRot(ms);
        const wLocal = wristLocalAt(ms);
        const wWorld = xformPt(wLocal, WAIST_PIVOT, hipX(ms), hipY(ms), tDeg);
        const deg = armIK(ms).lower + tDeg;
        return [wWorld[0] - R_WRIST[0], wWorld[1] - R_WRIST[1], deg];
      };
      move(ctx, forearmOcc.mover, {
        x: (ms) => forearmWorldAt(ms)[0],
        y: (ms) => forearmWorldAt(ms)[1],
        rotate: (ms) => forearmWorldAt(ms)[2],
      });
    }

    ctx.tween({
      duration: DURATION,
      onUpdate: (_u, ms) => {
        if (leftEdgeClip?.poly) {
          const b = clamp01(loopEnvelope(ms, 40, 5020, 240, 240));
          const yTop = 564 - 44 * b;
          const yBot = 622 + 50 * b;
          leftEdgeClip.poly.setAttribute(
            "points",
            `670,${yTop.toFixed(1)} 715,${yTop.toFixed(1)} 715,${yBot.toFixed(1)} 670,${yBot.toFixed(1)}`
          );
        }
      },
    });

    // Tactile page curl responding to the bold calligraphic stroke, peaking at 3100 ms and easing cleanly home.
    const pageCurl = flow([
      [0, 0],
      [1180, 0],
      [2200, 6.5],
      [3100, 11.5],
      [3660, 10.5],
      [3808, 9.2],
      [4380, 2.2],
      [4720, 0.2],
      [4880, 0],
      [DURATION, 0],
    ]);
    move(ctx, "page-curl", { rotate: pageCurl });

    // Bold fude-weight fresh ink line drawn in 1:1 sync beneath the moving nib, holding cleanly through admiration ma.
    if (stage.svg?.ownerDocument) {
      inkStroke(stage, ctx, {
        points: DRAFT_LINE_POINTS,
        widths: [4, 16, 17, 15, 4],
        at: 1180,
        dur: 1740,
        hold: 740,
        fadeAt: 3660,
        fadeDur: 640,
        settle: 180,
        duration: DURATION,
      });
    }
  },
};
