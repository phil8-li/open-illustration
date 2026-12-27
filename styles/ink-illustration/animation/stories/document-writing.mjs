import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { breath, followChain, inkStroke, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, invXformPt, loopBeat, loopEnvelope, loopPendulum, rotatePt, sum, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountDynamicClip, mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5600;

// Exact anatomical landmarks verified on document-writing-v1.svg (1448x1086):
const WAIST_PIVOT = [378, 561];
const NECK_PIVOT = [432, 258];
const R_SHOULDER = [488, 296];
const R_WRIST = [613, 496];
const PEN_PIVOT = [620, 540];
const NIB_TIP = [876, 696];
const CURL_PIVOT = [1190, 898];

// Calligraphic line written live across the open manuscript baseline by the moving split nib
const DRAFT_LINE_POINTS = [
  [798, 696],
  [854, 697],
  [916, 698],
  [974, 699],
  [1024, 700],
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
    "Drives the existing writer with waist-locked hip & knee trouser deformation, dramatic torso weight transfer, lagging head & articulated right arm, oversized fountain pen, buckling manuscript sheet, and snapping page curl, plus a fresh calligraphic wet-ink stroke written live under the moving nib and grounded contact strokes beneath both planted shoes.",
  means:
    "A writer shifts his weight deep back onto his heels to load an oversized fountain pen, snags briefly on the manuscript paper, then lunges dramatically forward as the nib breaks free and slices a fresh calligraphic stroke across the draft while the page bellies and curls before he catches his balance and nods in quiet satisfaction.",
  says:
    "Writer crouches back to load the oversized pen, snags briefly, then lunges forward with delayed trouser follow-through as the split nib writes a fresh calligraphic stroke across the buckling page before he catches his balance and nods.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing writer, oversized split-nib fountain pen, and tall manuscript page remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Balanced standing writer holding the oversized split-nib fountain pen beside the tall manuscript at rest.",
    },
    {
      at: 640,
      label: "Gathering breath — chest lifts and chin inclines toward the blank line as weight begins shifting backward.",
    },
    {
      at: 1480,
      label: "Deep backward load — hips drop into a bent-knee crouch and torso coils back while pulling the giant nib left.",
    },
    {
      at: 1960,
      label: "Resistance snag — nib catches on the paper tooth as shoulders surge forward loading force into the barrel.",
    },
    {
      at: 2940,
      label: "The runaway stroke! — nib breaks free, writing a fresh tapered ink line as the writer lunges dramatically forward.",
    },
    {
      at: 3680,
      label: "Caught balance — awkward forward hold as the page curl snaps outward, then a quiet satisfied reading nod.",
    },
    {
      at: 4680,
      label: "Dignified recovery — hips shift back through an opposing S-curve as wet ink retracts cleanly before rest.",
    },
    {
      at: 5600,
      label: "Original stance, hands, oversized barrel, split nib, manuscript curl, and planted shoes restored at rest.",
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
          { d: "M 553 431 L 601 482", strokeWidth: 8.5 },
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

    // -------------------------------------------------------------------------
    // Full-body weight transfer:
    // - Act I (0..1580 ms): Hips shift back & down (-24u, +14u), torso coils -10.5 deg
    // - Act II (1580..3240 ms): Snag load -> explosive forward lunge (+36u, +16u, +14.2 deg)
    //   as the oversized split nib sweeps a 210u fresh calligraphic line across the draft!
    // - Act III (3240..5380 ms): Awkward catch hold (3240..3780 ms), satisfied reading nod,
    //   then opposing S-curve recovery back to balanced rest.
    // -------------------------------------------------------------------------
    const hipX = flow([
      [0, 0],
      [640, -10],
      [1520, -24],
      [1980, -8],
      [3220, 36],
      [3780, 32],
      [4580, -5],
      [5120, 2],
      [5380, 0],
      [DURATION, 0],
    ]);
    const hipY = flow([
      [0, 0],
      [640, 4],
      [1520, 14],
      [1980, 18],
      [3220, 16],
      [3780, 14],
      [4640, 3],
      [5380, 0],
      [DURATION, 0],
    ]);
    const torsoRot = flow([
      [0, 0],
      [640, -4.6],
      [1520, -10.5],
      [1980, -3.5],
      [3220, 14.2],
      [3780, 12.6],
      [4560, -2.4],
      [5120, 0.8],
      [5380, 0],
      [DURATION, 0],
    ]);

    move(ctx, "writer-torso", { x: hipX, y: hipY, rotate: torsoRot });
    if (torsoOcc?.mover) move(ctx, torsoOcc.mover, { x: hipX, y: hipY, rotate: torsoRot });

    // Subtle living chest breath on the writer's sweater torso.
    bend(stage, ctx, "writer-torso", [
      breath(
        (x, y) => {
          const w = clamp01((535 - y) / 210) * clamp01((y - 255) / 140) * clamp01((x - 265) / 200);
          return [w * 4.5, -w * 3.5];
        },
        { amp: 1, period: 2800, duration: DURATION }
      ),
    ]);

    // Waist-locked trouser weight shift + delayed knee/trouser follow-through + manuscript page buckle!
    // At y <= 561 (waist seam), weight = 1.0 (exact match to writer-torso hipX/hipY, zero tear).
    // At y >= 935 (planted shoes), weight = 0.0 (both shoes stay 100% glued to the floor).
    const [, trouserLagX] = followChain(hipX, { joints: 2, lag: 78, freq: 2.3, zeta: 0.42, duration: DURATION, fade: 240 });
    const pageBuckle = sum(
      (ms) => loopBeat(ms, { at: 1860, out: 360, hold: 960, back: 720, amp: 11.5, easeOut: "soft", easeBack: "cinematic" }),
      (ms) => loopPendulum(ms, { peak: -4.2, period: 420, decay: 0.32, at: 3220, dur: 940 })
    );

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
        amount: (ms) => trouserLagX(ms) * 0.65,
        shape: (x, y) => {
          if (x > 605) return [0, 0];
          const t = clamp01((935 - y) / (935 - 561));
          const knee = 4 * t * (1 - t);
          return knee > 0 ? [knee, 0] : [0, 0];
        },
      },
      {
        amount: pageBuckle,
        shape: (x, y) => {
          // Keep left-edge-bridge (x ~ 692) locked while the interior & right body of the page buckles.
          if (x < 740) return [0, 0];
          const horiz = Math.sin(Math.PI * clamp01((x - 740) / 510));
          const vert = Math.sin(Math.PI * clamp01((y - 440) / 480));
          const w = horiz * vert;
          return w > 0 ? [w * 0.85, w * 0.5] : [0, 0];
        },
      },
    ]);

    // Head leads attention along the draft, trails the lunge with whip, and gives a proud reading nod!
    const headRot = sum(
      flow([
        [0, 0],
        [560, 5.2],
        [1560, 4.2],
        [2040, 8.8],
        [3340, 12.0],
        [3860, 6.2],
        [4680, -1.8],
        [5380, 0],
        [DURATION, 0],
      ]),
      (ms) => loopBeat(ms, { at: 3760, out: 320, hold: 140, back: 560, amp: 7.4, easeOut: "soft", easeBack: "cinematic" })
    );
    move(ctx, "writer-head", { rotate: headRot });

    // World nib trajectory:
    // - 0..1580 ms: lifts & pulls back to [798, 696] (dx: -78)
    // - 1580..2020 ms: plants & snags briefly on [798, 696] while shoulders build drive
    // - 2020..3220 ms: breaks free and sweeps decisively across to [1008, 700] (dx: +132, 210u stroke!)
    // - 3220..4120 ms: catches balance & lifts nib off fresh ink (+114u, -24u) during reading nod
    // - 4120..5380 ms: composed curved return to exact [876, 696]
    const nibDx = flow([
      [0, 0],
      [620, -28],
      [1540, -78],
      [2020, -78],
      [3220, 132],
      [3760, 128],
      [4220, 96],
      [4860, 18],
      [5380, 0],
      [DURATION, 0],
    ]);
    const nibDy = flow([
      [0, 0],
      [620, -22],
      [1140, -28],
      [1580, 2],
      [2020, 2],
      [2640, 4],
      [3220, 4],
      [3860, -24],
      [4640, -12],
      [5380, 0],
      [DURATION, 0],
    ]);
    const nibWorldAt = (ms) => [NIB_TIP[0] + nibDx(ms), NIB_TIP[1] + nibDy(ms)];

    const penWorldRot = flow([
      [0, 0],
      [660, -3.0],
      [1560, -5.2],
      [2020, -1.8],
      [3220, 6.2],
      [3840, 2.2],
      [4760, -0.6],
      [5380, 0],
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

    // Articulated right arm pinned 0.000 px to the moving wrist inside the shifting torso frame.
    const shoulderReachX = flow([
      [0, 0],
      [1540, -6.5],
      [2020, -3.5],
      [3220, 16.0],
      [3880, 12.0],
      [5380, 0],
      [DURATION, 0],
    ]);
    const shoulderReachY = flow([
      [0, 0],
      [660, -4.5],
      [1540, -2.5],
      [3220, 3.5],
      [3880, 1.0],
      [5380, 0],
      [DURATION, 0],
    ]);

    const wristLocalAt = (ms) => {
      const [px, py, pDeg] = penLocalAt(ms);
      return xformPt(R_WRIST, PEN_PIVOT, px, py, pDeg);
    };

    const upperArmAngle0 = Math.atan2(R_WRIST[1] - R_SHOULDER[1], R_WRIST[0] - R_SHOULDER[0]);
    const upperArmRot = (ms) => {
      if (ms <= 0 || ms >= 5380) return 0;
      const sx = R_SHOULDER[0] + shoulderReachX(ms);
      const sy = R_SHOULDER[1] + shoulderReachY(ms);
      const [wx, wy] = wristLocalAt(ms);
      return ((Math.atan2(wy - sy, wx - sx) - upperArmAngle0) * 180) / Math.PI;
    };

    move(ctx, "right-upper-arm", { x: shoulderReachX, y: shoulderReachY, rotate: upperArmRot });
    move(ctx, "right-forearm", {
      x: (ms) => wristLocalAt(ms)[0] - R_WRIST[0],
      y: (ms) => wristLocalAt(ms)[1] - R_WRIST[1],
      rotate: upperArmRot,
    });

    if (forearmOcc?.mover) {
      const forearmWorldAt = (ms) => {
        const tDeg = torsoRot(ms);
        const wLocal = wristLocalAt(ms);
        const wWorld = xformPt(wLocal, WAIST_PIVOT, hipX(ms), hipY(ms), tDeg);
        const deg = upperArmRot(ms) + tDeg;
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
          const b = clamp01(loopEnvelope(ms, 40, 5360, 240, 240));
          const yTop = 564 - 44 * b;
          const yBot = 622 + 50 * b;
          leftEdgeClip.poly.setAttribute(
            "points",
            `670,${yTop.toFixed(1)} 715,${yTop.toFixed(1)} 715,${yBot.toFixed(1)} 670,${yBot.toFixed(1)}`
          );
        }
      },
    });

    // Bottom-right manuscript curl tightens slightly on load, then snaps outward boldly on stroke release!
    move(ctx, "page-curl", {
      rotate: sum(
        (ms) => loopBeat(ms, { at: 460, out: 620, hold: 360, back: 560, amp: -3.2, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2380, out: 760, hold: 580, back: 1360, amp: 14.5, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopPendulum(ms, { peak: 3.4, period: 420, decay: 0.34, at: 3180, dur: 980 })
      ),
    });

    // Living ink stroke written live by the moving nib + grounded contact strokes beneath both shoes!
    if (stage.svg?.ownerDocument) {
      inkStroke(stage, ctx, {
        points: DRAFT_LINE_POINTS,
        widths: [4.0, 13.0, 16.0, 12.0, 4.5],
        at: 2020,
        dur: 1200,
        hold: 1120,
        fadeAt: 4340,
        fadeDur: 540,
        settle: 200,
        duration: DURATION,
      });

      mountContactShadow(stage, ctx, {
        at: [338, 1006],
        width: 148,
        strokes: 2,
        lift: (ms) => clamp01(hipX(ms) / 55),
        travel: (ms) => hipX(ms) * 0.14,
        show: (ms) => loopEnvelope(ms, 180, 5240, 260, 320) * 0.78,
        duration: DURATION,
      });
      mountContactShadow(stage, ctx, {
        at: [486, 983],
        width: 132,
        strokes: 2,
        lift: (ms) => clamp01(-hipX(ms) / 48),
        travel: (ms) => hipX(ms) * 0.14,
        show: (ms) => loopEnvelope(ms, 180, 5240, 260, 320) * 0.78,
        duration: DURATION,
      });
    }
  },
};
