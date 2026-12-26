import {
  clamp01,
  invXformPt,
  keys,
  loopBeat,
  loopEnvelope,
  rotatePt,
  sum,
  xformPt,
} from "../../../../animation/engine/physics.mjs";
import {
  mountDynamicClip,
  mountOccluder,
} from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5600;

// Exact anatomical & craft landmarks measured from document-writing-v1.svg (1448x1086):
// - Both planted shoes and solid-ink trousers (`y >= 561` of island #0) stay 100% locked in `base`.
// - Articulated editorial chain (`writer-torso` -> `writer-head`, `right-upper-arm`, `right-forearm`,
//   `pen-and-arms`) keeps both hands fixed along the single rigid pen barrel and keeps the right wrist
//   pinned with 0.000 px slip while transferring weight naturally from back leg to front leg.
const WAIST_PIVOT = [378, 561];
const NECK_PIVOT = [432, 258];
const R_SHOULDER = [488, 296];
const R_WRIST = [613, 496];
const PEN_PIVOT = [620, 540];
const NIB_TIP = [876, 696];
const CURL_PIVOT = [1190, 898];

// Opaque theme-neutral occluder strictly inside the hollow white pen barrel, nib interior,
// both hands, and left forearm.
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

// Opaque occluder strictly inside the hollow white sweater torso so the leaning right sweater
// hem never lets solid trousers bleed through in light or dark mode.
const TORSO_OCCLUDER_POLY = [
  [280, 272],
  [470, 272],
  [474, 548],
  [276, 548],
];

// Opaque occluder for the hollow white right forearm underside across the manuscript border.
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
  rung: 1,
  rungWhy:
    "All moving elements come directly from the brush-pen artwork with rest-hidden Rung-1 seam continuations and theme-neutral luminance occluders: the planted shoes and trousers remain locked in base while the articulated torso, lagging head, right upper arm, sliding right forearm, oversized split-nib fountain pen, and bottom-right manuscript page curl perform a full 3-act drafting and reading-back cycle.",
  means:
    "A focused standing writer shifts weight back on planted shoes to poise the oversized fountain pen over the short bottom line, transfers weight smoothly forward to lay down one decisive stroke across the baseline as the manuscript curl yields, then lifts the nib for a quiet satisfied reading nod before settling cleanly to rest.",
  says:
    "Writer shifts weight back on planted feet to load the oversized fountain pen, leans decisively forward to sweep the split nib across the manuscript's bottom line as the curled page corner cushions, then lifts the point for a quiet satisfied reading nod before returning to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing writer, oversized split-nib fountain pen, and tall manuscript page remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Planted writer on the left, oversized fountain pen across both hands, split nib poised at the short final line.",
    },
    {
      at: 620,
      label: "Finding the words — the writer inhales gently, head inclining toward the manuscript as weight shifts back without moving either shoe.",
    },
    {
      at: 1450,
      label: "Loaded stance — the heavy nib glides back along a shallow arc to the retained start of the short final stroke.",
    },
    {
      at: 2350,
      label: "Weight transfer — pelvis and torso lean smoothly forward as the articulated arms drive the heavy barrel across the page.",
    },
    {
      at: 3280,
      label: "The decisive stroke — the split nib sweeps cleanly to the end of the line while the lower-right page curl cushions beneath.",
    },
    {
      at: 4200,
      label: "Read it back — the nib lifts slightly off the phrase, the writer gives one quiet satisfied head nod, and the page curl relaxes.",
    },
    {
      at: 5600,
      label: "Original profile, hands, oversized barrel, split nib, manuscript curl, and planted stance restored in exact stillness.",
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
    // Act I (0..1650 ms): Writer inhales & shifts weight back (-3.4 deg) on planted shoes
    //   while guiding the heavy nib back to the retained left start of the short line (-56u).
    // Act II (1650..3520 ms): Forward weight transfer (+5.8 deg) drives the oversized fountain pen
    //   along one deliberate rightward stroke across the baseline (+54u past rest -> crisp flourish).
    // Act III (3520..5360 ms): Nib lifts softly (-16u), writer pauses and gives a modest satisfied
    //   reading nod (head +4.8 deg -> -1.4 deg -> 0), then exhales smoothly into exact rest.
    // -------------------------------------------------------------------------
    const torsoRot = keys(
      [
        [0, 0],
        [680, -2.0],
        [1560, -3.4],
        [2080, -2.2],
        [3380, 5.6],
        [4060, 4.4],
        [4780, 1.1],
        [5360, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );
    ctx.track("writer-torso", { rotate: torsoRot }, DURATION);
    if (torsoOcc?.mover) ctx.track(torsoOcc.mover, { rotate: torsoRot }, DURATION);

    // Head trails torso by ~100 ms, tracks the nib across the page, then delivers a quiet reading nod.
    const headRot = sum(
      keys(
        [
          [0, 0],
          [780, 2.4],
          [1660, 0.8],
          [2220, 2.2],
          [3480, 6.4],
          [4080, 3.6],
          [4880, 0.8],
          [5380, 0],
          [DURATION, 0],
        ],
        "cinematic"
      ),
      (ms) => loopBeat(ms, { at: 3820, out: 380, hold: 120, back: 620, amp: 3.4, easeOut: "soft", easeBack: "cinematic" })
    );
    ctx.track("writer-head", { rotate: headRot }, DURATION);

    // World nib trajectory (C2 quintic throughout, returning cleanly to exact [876, 696]):
    // - 0..1620 ms: subtle lift & load back to (820, 696) [dx: -56, dy: 0]
    // - 1620..2080 ms: settle onto baseline at (820, 696)
    // - 2080..3380 ms: steady decisive rightward pass across the line to (938, 699) [dx: +62, dy: +3]
    // - 3380..4180 ms: gentle reading lift off the page to (928, 678) [dx: +52, dy: -18]
    // - 4180..5360 ms: smooth curving glide back to exact resting contact (876, 696) [dx: 0, dy: 0]
    const nibDx = keys(
      [
        [0, 0],
        [620, -18],
        [1580, -56],
        [2040, -56],
        [3380, 62],
        [4140, 50],
        [4840, 12],
        [5360, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );
    const nibDy = keys(
      [
        [0, 0],
        [580, -14],
        [1180, -18],
        [1680, 2],
        [2040, 1],
        [2720, 3.5],
        [3380, 3.0],
        [4060, -18],
        [4780, -7],
        [5360, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );
    const nibWorldAt = (ms) => [NIB_TIP[0] + nibDx(ms), NIB_TIP[1] + nibDy(ms)];

    // Oversized barrel pitch shifts gently under grip & writing pressure.
    const penWorldRot = keys(
      [
        [0, 0],
        [660, -1.6],
        [1620, -2.6],
        [2100, -1.2],
        [3380, 2.8],
        [4120, 0.8],
        [4880, 0.2],
        [5360, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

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
      const nibInTorso = invXformPt([nx, ny], WAIST_PIVOT, 0, 0, tDeg);
      const nibRotLocal = rotatePt(NIB_TIP, PEN_PIVOT, localDeg);
      return [nibInTorso[0] - nibRotLocal[0], nibInTorso[1] - nibRotLocal[1], localDeg];
    };

    const penLocalX = (ms) => penLocalAt(ms)[0];
    const penLocalY = (ms) => penLocalAt(ms)[1];
    const penLocalRot = (ms) => penLocalAt(ms)[2];

    ctx.track("pen-and-arms", { x: penLocalX, y: penLocalY, rotate: penLocalRot }, DURATION);
    if (penOcc?.mover) {
      ctx.track(
        penOcc.mover,
        {
          x: (ms) => penWorldAt(ms)[0],
          y: (ms) => penWorldAt(ms)[1],
          rotate: (ms) => penWorldAt(ms)[2],
        },
        DURATION
      );
    }

    // Articulated right arm (`right-upper-arm` + `right-forearm`) pinned 0.000 px to the moving wrist.
    const shoulderReachX = keys(
      [
        [0, 0],
        [1580, -4.5],
        [2080, -3.0],
        [3380, 14.0],
        [4180, 9.5],
        [5360, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );
    const shoulderReachY = keys(
      [
        [0, 0],
        [680, -3.5],
        [1580, -1.5],
        [3380, 2.2],
        [4180, 0.5],
        [5360, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    const wristLocalAt = (ms) => {
      const [px, py, pDeg] = penLocalAt(ms);
      return xformPt(R_WRIST, PEN_PIVOT, px, py, pDeg);
    };

    const upperArmAngle0 = Math.atan2(R_WRIST[1] - R_SHOULDER[1], R_WRIST[0] - R_SHOULDER[0]);
    const upperArmRot = (ms) => {
      if (ms <= 0 || ms >= 5360) return 0;
      const sx = R_SHOULDER[0] + shoulderReachX(ms);
      const sy = R_SHOULDER[1] + shoulderReachY(ms);
      const [wx, wy] = wristLocalAt(ms);
      return ((Math.atan2(wy - sy, wx - sx) - upperArmAngle0) * 180) / Math.PI;
    };

    ctx.track("right-upper-arm", { x: shoulderReachX, y: shoulderReachY, rotate: upperArmRot }, DURATION);

    const forearmLocalX = (ms) => wristLocalAt(ms)[0] - R_WRIST[0];
    const forearmLocalY = (ms) => wristLocalAt(ms)[1] - R_WRIST[1];
    ctx.track("right-forearm", { x: forearmLocalX, y: forearmLocalY, rotate: upperArmRot }, DURATION);

    if (forearmOcc?.mover) {
      const forearmWorldAt = (ms) => {
        const tDeg = torsoRot(ms);
        const wLocal = wristLocalAt(ms);
        const wWorld = xformPt(wLocal, WAIST_PIVOT, 0, 0, tDeg);
        const deg = upperArmRot(ms) + tDeg;
        return [wWorld[0] - R_WRIST[0], wWorld[1] - R_WRIST[1], deg];
      };
      ctx.track(
        forearmOcc.mover,
        {
          x: (ms) => forearmWorldAt(ms)[0],
          y: (ms) => forearmWorldAt(ms)[1],
          rotate: (ms) => forearmWorldAt(ms)[2],
        },
        DURATION
      );
    }

    // Symmetrically open/close left-edge-bridge clip so the manuscript left border stays unbroken
    // whenever the barrel moves and returns to exact rest geometry at t=0 and t=DURATION.
    ctx.tween({
      duration: DURATION,
      onUpdate: (_u, ms) => {
        if (leftEdgeClip?.poly) {
          const b = clamp01(loopEnvelope(ms, 40, 5340, 260, 260));
          const yTop = 564 - 36 * b;
          const yBot = 622 + 42 * b;
          leftEdgeClip.poly.setAttribute(
            "points",
            `670,${yTop.toFixed(1)} 715,${yTop.toFixed(1)} 715,${yBot.toFixed(1)} 670,${yBot.toFixed(1)}`
          );
        }
      },
    });

    // Secondary paper response: bottom-right manuscript curl responds gently during Act I load,
    // cushions decisively during Act II stroke completion (+5.4 deg), and relaxes 130 ms after lift.
    ctx.track(
      "page-curl",
      {
        rotate: sum(
          (ms) => loopBeat(ms, { at: 460, out: 640, hold: 240, back: 720, amp: -1.4, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2420, out: 920, hold: 560, back: 1220, amp: 5.4, easeOut: "soft", easeBack: "cinematic" })
        ),
      },
      DURATION
    );
  },
};
