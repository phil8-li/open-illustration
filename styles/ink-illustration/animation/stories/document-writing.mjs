import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { breath, followChain, inkStroke, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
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

// Calligraphic line written live across the open manuscript baseline by the moving split nib
const DRAFT_LINE_POINTS = [
  [842, 696],
  [868, 697],
  [894, 698],
  [918, 698],
  [938, 699],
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
    "Drives the standing writer with subtle grounded hip shift over planted shoes, articulated upper-arm, elbow, and wrist follow-through guiding the oversized fountain pen, a calm manuscript surface, a fresh tapered calligraphic stroke written beneath the nib, and quiet contact strokes under both shoes.",
  means:
    "A craftsman shifts weight subtly onto the rear foot to position an oversized fountain pen, holds their breath as elbow and wrist guide a steady calligraphic stroke across the draft while their gaze follows the nib, lifts the pen cleanly, and returns quietly to stance.",
  says:
    "The writer shifts weight subtly to set the nib, holds a quiet breath as shoulder, elbow, and wrist guide a deliberate calligraphic stroke across the calm page, then lifts the pen and eases back to stance.",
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
      at: 520,
      label: "Gaze settles onto the start of the line as weight shifts slightly back and the elbow lifts the nib into place.",
    },
    {
      at: 1300,
      label: "Breath pauses quietly as the nib touches down and begins a steady, controlled calligraphic stroke.",
    },
    {
      at: 2300,
      label: "Torso leans gently forward while upper arm, forearm, and wrist unfold in sequence, eyes tracking the nib.",
    },
    {
      at: 3160,
      label: "The stroke finishes cleanly on the calm page and the wrist lifts the nib clear of the fresh ink.",
    },
    {
      at: 3640,
      label: "Hand leads an unhurried recovery as torso, head, and weight glide smoothly back with no overshoot.",
    },
    {
      at: 5280,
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

    // Grounded craftsman weight shift (hipX <= 14 u, hipY <= 7 u, torsoRot <= 6.2 deg); no crouch, snag, or lunge.
    const hipX = flow([
      [0, 0],
      [600, -4],
      [1120, -7],
      [1340, -6.5],
      [3120, 14],
      [3580, 13],
      [4300, 3.8],
      [4760, 0.3],
      [4960, 0],
      [DURATION, 0],
    ]);
    const hipY = flow([
      [0, 0],
      [600, 3],
      [1120, 5.5],
      [1340, 6],
      [3120, 7],
      [3580, 6],
      [4300, 1.8],
      [4760, 0.15],
      [4960, 0],
      [DURATION, 0],
    ]);
    const torsoRot = flow([
      [0, 0],
      [600, -1.6],
      [1120, -3],
      [1340, -2.5],
      [3120, 6.2],
      [3580, 5.6],
      [4300, 1.6],
      [4760, 0.15],
      [4960, 0],
      [DURATION, 0],
    ]);

    move(ctx, "writer-torso", { x: hipX, y: hipY, rotate: torsoRot });
    if (torsoOcc?.mover) move(ctx, torsoOcc.mover, { x: hipX, y: hipY, rotate: torsoRot });

    // Subtle chest breath that pauses quietly during the focused writing stroke (1100..3500 ms).
    const breathMode = breath(
      (x, y) => {
        const w = clamp01((535 - y) / 210) * clamp01((y - 255) / 140) * clamp01((x - 265) / 200);
        return [w * 2.4, -w * 2.0];
      },
      { amp: 1, period: 2800, duration: DURATION }
    );
    const breathWindow = (ms) => 1 - smooth((ms - 950) / 300) * (1 - smooth((ms - 3450) / 360));
    bend(stage, ctx, "writer-torso", [
      {
        amount: (ms) => breathMode.amount(ms) * breathWindow(ms),
        shape: breathMode.shape,
      },
    ]);

    // Waist-locked trouser weight shift + critically damped knee follow-through + whisper-calm paper pressure.
    const [, trouserLagX] = followChain(hipX, { joints: 2, lag: 72, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 260 });
    const pagePress = flow([
      [0, 0],
      [1300, 0],
      [1680, 2.2],
      [3080, 2.4],
      [3580, 0.4],
      [4260, 0],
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
          return w > 0 ? [w * 0.4, w * 0.25] : [0, 0];
        },
      },
    ]);

    // Eyes and head track smoothly along the nib from stroke start to finish, then ease calmly home.
    const headRot = flow([
      [0, 0],
      [560, -2.2],
      [1120, -2.4],
      [1360, -1.6],
      [3180, 5.4],
      [3600, 4.9],
      [4320, 1.4],
      [4760, 0.12],
      [4960, 0],
      [DURATION, 0],
    ]);
    move(ctx, "writer-head", { rotate: headRot });

    // Controlled calligraphic stroke: lift to line start [842, 696], glide smoothly to [938, 699], lift clean, ease home.
    const nibDx = flow([
      [0, 0],
      [580, -18],
      [1120, -34],
      [1340, -34],
      [3120, 62],
      [3560, 56],
      [4300, 16],
      [4760, 1.2],
      [4960, 0],
      [DURATION, 0],
    ]);
    const nibDy = flow([
      [0, 0],
      [580, -10],
      [1040, -9],
      [1340, 1],
      [2240, 2],
      [3120, 3],
      [3560, -8],
      [3760, -7],
      [4300, -2],
      [4760, -0.15],
      [4960, 0],
      [DURATION, 0],
    ]);
    const nibWorldAt = (ms) => [NIB_TIP[0] + nibDx(ms), NIB_TIP[1] + nibDy(ms)];

    // Wrist/pen pitch trails the nib glide by ~80 ms for organic calligraphic lead and follow-through.
    const penWorldRot = flow([
      [0, 0],
      [640, -1.4],
      [1200, -2.2],
      [1420, -1.5],
      [3200, 3.4],
      [3580, 2.2],
      [4300, 0.6],
      [4760, 0.05],
      [4960, 0],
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

    // Natural scapula glide keeps elbow flexion smooth and anatomical throughout the stroke and return.
    const shoulderReachX = flow([
      [0, 0],
      [1120, -3],
      [1340, -2],
      [2200, -4],
      [3120, -2],
      [3580, -2],
      [4300, -0.6],
      [4760, -0.05],
      [4960, 0],
      [DURATION, 0],
    ]);
    const shoulderReachY = flow([
      [0, 0],
      [600, -3],
      [1120, -4],
      [1340, -2],
      [2200, -6.5],
      [3120, -4],
      [3580, -7],
      [4300, -2],
      [4760, -0.15],
      [4960, 0],
      [DURATION, 0],
    ]);

    const wristLocalAt = (ms) => {
      const [px, py, pDeg] = penLocalAt(ms);
      return xformPt(R_WRIST, PEN_PIVOT, px, py, pDeg);
    };

    const armIK = (ms) => {
      if (ms <= 0 || ms >= 4960) return { upper: 0, lower: 0 };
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

    // Calm paper curl: gentle sympathetic shift as the stroke finishes, easing back cleanly with zero wobble.
    const pageCurl = flow([
      [0, 0],
      [1340, 0],
      [2500, 1.8],
      [3260, 3.2],
      [3600, 2.9],
      [4300, 0.8],
      [4760, 0.1],
      [4960, 0],
      [DURATION, 0],
    ]);
    move(ctx, "page-curl", { rotate: pageCurl });

    // Living ink stroke written beneath the moving nib + subtle grounded contact strokes under both planted shoes.
    if (stage.svg?.ownerDocument) {
      inkStroke(stage, ctx, {
        points: DRAFT_LINE_POINTS,
        widths: [3.5, 11.5, 14.0, 10.5, 4.0],
        at: 1340,
        dur: 1800,
        hold: 620,
        fadeAt: 3760,
        fadeDur: 600,
        settle: 180,
        duration: DURATION,
      });

      mountContactShadow(stage, ctx, {
        at: [338, 1006],
        width: 148,
        strokes: 2,
        lift: (ms) => clamp01(hipX(ms) / 55),
        travel: (ms) => hipX(ms) * 0.14,
        show: (ms) => loopEnvelope(ms, 180, 5040, 260, 320) * 0.65,
        duration: DURATION,
      });
      mountContactShadow(stage, ctx, {
        at: [486, 983],
        width: 132,
        strokes: 2,
        lift: (ms) => clamp01(-hipX(ms) / 48),
        travel: (ms) => hipX(ms) * 0.14,
        show: (ms) => loopEnvelope(ms, 180, 5040, 260, 320) * 0.65,
        duration: DURATION,
      });
    }
  },
};
