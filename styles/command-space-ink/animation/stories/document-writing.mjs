import {
  SPRINGS,
  spatialArc,
  paperSettle,
  sum,
  go,
  xformPt,
  invXformPt,
  rotatePt,
  clamp01,
} from "../../../../animation/engine/physics.mjs";
import {
  mountOccluder,
  mountDynamicClip,
} from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 1520;

// Exact anatomical & craft landmarks measured from document-writing-v1.svg (1448x1086):
// - Both planted shoes and solid-ink trousers (`y >= 561` of island #0) stay 100% locked
//   in `base` (zero foot skating, zero skewX leg shear).
// - Articulated Tier-2 editorial chain (`writer-torso` -> `writer-head`, `right-upper-arm`,
//   `right-forearm`, `pen-and-arms`):
//   * `writer-torso` pivots at `WAIST_PIVOT = [378, 561]` leaning calmly +5.6 deg forward.
//   * `writer-head` (with dot eye #20) pivots at `NECK_PIVOT = [432, 258]`, trailing 85 ms
//     to track the moving split-nib contact rightward/downward with quiet focus.
//   * `pen-and-arms` carries the oversized split-nib fountain pen (including all 15 interior
//     barrel/nib islands #2, #11, #13..#19, #21..#26 so zero flecks detach) + both hands +
//     left forearm, gliding the split nib tip `NIB_TIP = [876, 696]` smoothly +142 u rightward
//     along the active manuscript line (`[876, 696] -> [1018, 701.5]`), cleanly above the
//     already-inked start of the line (`x = 751..875, y = 695..700` stationary in `base`).
//   * `right-upper-arm` + `right-forearm` share the exact shoulder-to-wrist rotation angle so
//     the forearm sleeve extends cleanly along its own constant-width brush line from the elbow
//     with zero angular kink, zero scaling, and zero detachment at shoulder, elbow, or wrist.
//   * `draft-stroke` (Rung 2 prose continuation in exact Tertiary ~7.5 u weight) is clipped
//     dynamically to the exact world X of `NIB_TIP` traversed through `writer-torso -> pen-and-arms`,
//     so ink emerges strictly from beneath the nib tip with zero gap and zero lead.
//   * `page-curl` on `#1` (bottom-right turned corner) gives one calm `SPRINGS.paperCalm`
//     laid-cotton settle synchronized with the final stretch of the stroke into poised stillness.
const WAIST_PIVOT = [378, 561];
const NECK_PIVOT = [432, 258];
const R_SHOULDER = [488, 296];
const R_WRIST = [613, 496];
const PEN_PIVOT = [620, 540];
const NIB_TIP = [876, 696];
const CURL_PIVOT = [1190, 898];

/**
 * C1-smooth editorial pen-drafting cadence: cosine ramp-in `[0, a]`, steady measured writing
 * cruise `[a, 1 - b]`, and silky zero-terminal-velocity cosine slow-out `[1 - b, 1]`.
 * Delivers ~82% nib travel by 72% (1094 ms) and glides the final ~25 u smoothly across
 * 72%–96% (1094–1459 ms) before settling into calm poised stillness (96%–100%).
 */
function penCruise(a = 0.08, b = 0.22) {
  const area = 1 - 0.5 * (a + b);
  return (uRaw) => {
    const u = clamp01(uRaw);
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    let s;
    if (u < a) {
      s = 0.5 * (u - (a / Math.PI) * Math.sin((Math.PI * u) / a));
    } else if (u <= 1 - b) {
      s = 0.5 * a + (u - a);
    } else {
      const w = u - (1 - b);
      s = 0.5 * a + (1 - a - b) + 0.5 * (w + (b / Math.PI) * Math.sin((Math.PI * w) / b));
    }
    return clamp01(s / area);
  };
}

const draftEase = penCruise(0.08, 0.22);
const torsoEase = penCruise(0.08, 0.26);
const headEase = penCruise(0.10, 0.24);

// Opaque theme-neutral occluder strictly inside the hollow white pen barrel, nib interior,
// both hands, and left forearm. Synced to `pen-and-arms` world motion and applied to `base`,
// `left-edge-bridge`, and `writer-torso` (`scope: "art"`) so neither manuscript edges, prose
// lines, nor rest-hidden sweater continuations ever bleed through in light or dark mode.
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
// hem never lets solid trousers bleed through in light or dark mode (`0.00%` rest delta).
const TORSO_OCCLUDER_POLY = [
  [280, 272],
  [470, 272],
  [474, 548],
  [276, 548],
];

// Opaque occluder for the hollow white right forearm underside as the wrist sweeps across
// the manuscript left border (`x ~ 698, y ~ 440..505`).
const FOREARM_OCCLUDER_POLY = [
  [526, 422],
  [556, 434],
  [614, 498],
  [594, 506],
  [514, 456],
];

const DRAFT_START_X = 870;
const DRAFT_END_X = 1018;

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
    "Rung 2 adds one pure currentColor Tertiary-weight prose continuation (`draft-stroke`, 7.5 u) extending rightward from the resting split-nib contact so the act of drafting a real line across the tall standing manuscript reads unmistakably caption-free; all human limbs, pen geometry, interior barrel details, and the curled paper corner come directly from the brush-pen artwork with rest-hidden Rung-1 seam continuations and theme-neutral luminance occluders.",
  means:
    "A focused standing writer leans smoothly forward from planted feet, guiding an oversized split-nib fountain pen across a tall self-standing manuscript to extend the active paragraph line cleanly from under the nib tip while the curled lower corner settles gently into poised stillness.",
  says:
    "Writer leans calmly forward from locked feet to glide the oversized split-nib pen rightward across the manuscript, extending a crisp prose line directly from under the nib tip as the curled paper corner settles into poised stillness.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing writer, oversized split-nib fountain pen, and tall manuscript page remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Grounded lean & draft launch (0–10%): planted feet stay locked as the upper torso leans calmly forward (+5.6°) and the split nib engages smoothly onto the active manuscript line",
    },
    {
      at: 85,
      label: "Focused gaze & rhythmic prose glide (6–95%): head trails 85 ms (+6.4°) tracking the nib as articulated right arm and two-handed fountain pen sweep +142 u rightward (~83% by 72%, final ~25 u gliding smoothly across 72%–95%) revealing the crisp Tertiary prose stroke directly from beneath the moving nib tip",
    },
    {
      at: 760,
      label: "Cotton-paper cushion & poised closure (50–98%): bottom-right manuscript curl responds with one calm SPRINGS.paperCalm settle while the writer eases nib pressure (-3.0 u) into composed editorial stillness",
    },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [],
    cuts: [
      {
        // Bottom-right turned-up manuscript corner flap on island #1: pivots cleanly at the
        // right border hinge `CURL_PIVOT = [1190, 898]` with a rest-hidden black-on-black
        // lower seam tucked strictly inside the thick bottom page edge (`y = 970..984`).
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
          {
            // Rest-hidden black-on-black seam strictly inside the thick bottom page border (0.00% rest delta)
            d: "M 1076 969 L 1058 981",
            strokeWidth: 8,
          },
        ],
        pivot: CURL_PIVOT,
        layer: "front",
      },
      {
        // Upper sweater torso cut cleanly above the solid-ink trousers (`y <= 561`) of island #0,
        // excluding head, articulated right sleeve, and pen+hands+left forearm.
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
          {
            // Rest-hidden black-on-black waist anchor tucked strictly inside solid trousers (y=561..575, 0.00% rest delta)
            d: "M 276 561 L 471 561 L 471 575 L 276 575 Z",
            fill: "currentColor",
            stroke: "none",
          },
          {
            // Rest-hidden back sweater contour tangent to back shoulder (concealed at t=0 by PEN_OCCLUDER_POLY)
            d: "M 273 291 Q 257 340 261 396 Q 264 446 273 489",
            strokeWidth: 9.5,
          },
          {
            // Rest-hidden front sweater chest contour behind pen barrel (concealed at t=0 by PEN_OCCLUDER_POLY)
            d: "M 477 426 L 479 526",
            strokeWidth: 10,
          },
        ],
        pivot: WAIST_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (`parent: "writer-torso"`) cut cleanly at the crewneck collar seam
        // with unified dot-eye island #20. Trails torso by 85 ms to follow the moving nib tip.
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
          {
            // Rest-hidden black-on-black collar seals tucked strictly inside existing neck strokes (0.00% rest delta)
            d: "M 388 234 Q 383 244 388 256",
            strokeWidth: 5.5,
          },
          {
            d: "M 443 251 L 443 268",
            strokeWidth: 6,
          },
        ],
        pivot: NECK_PIVOT,
        layer: "front",
      },
      {
        // Articulated upper right sleeve (`parent: "writer-torso"`), rotating CCW from R_SHOULDER
        // with natural subtle forward shoulder protraction. Carries a rest-hidden straight forearm
        // continuation strictly inside the existing forearm ink `(553, 431) -> (601, 482)` so
        // `right-forearm` slides cleanly along the exact same angle with zero elbow kink or gap!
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
          {
            // Rest-hidden concentric shoulder curve strictly inside existing shoulder stroke (0.00% rest delta)
            d: "M 472 275 Q 492 287 502 308",
            strokeWidth: 7.5,
          },
          {
            // Rest-hidden forearm slide track strictly inside existing forearm stroke `(553, 431) -> (601, 482)`
            d: "M 553 431 L 601 482",
            strokeWidth: 8.5,
          },
        ],
        pivot: R_SHOULDER,
        layer: "front",
      },
      {
        // Articulated right forearm (`parent: "writer-torso"`), sharing the exact same rotation
        // angle as `right-upper-arm` while keeping `R_WRIST` locked 0.000 px to the moving right hand,
        // sliding smoothly along `right-upper-arm`'s forearm track with constant brush-pen stroke weight!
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
          {
            // Rest-hidden circular wrist joint seal strictly inside existing wrist ink `(613, 496)`
            d: "M 610 493 L 616 499",
            strokeWidth: 9,
          },
        ],
        pivot: R_WRIST,
        layer: "front",
      },
      {
        // Oversized split-nib fountain pen + both gripping hands + left forearm/elbow (`parent: "writer-torso"`),
        // carrying ALL 15 interior barrel/nib islands so zero flecks float behind. Cuts strictly ABOVE
        // the already-inked active stroke `(751, 695)..(874, 700)` so existing ink remains stationary in `base`.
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
        // Rung-1 rest-hidden bridge closing the left manuscript border gap (`y ~ 547..641`)
        // behind the moving pen barrel. Clipped strictly inside the pen barrel at t=0 (0.00% rest delta)
        // and masked by PEN_OCCLUDER_POLY so the border reveals seamlessly as the pen glides rightward.
        name: "left-edge-bridge",
        d: "M 697 532 Q 691 592 686 660",
        stroke: "currentColor",
        strokeWidth: 14.5,
        strokeLinecap: "round",
        pivot: [692, 595],
        layer: "back",
      },
    ],
    extras: [
      {
        // Rung-2 pure currentColor Tertiary prose continuation matching the exact ~7.5 u weight
        // and subtle organic undulation of lines #3, #4, #5. Dynamically clipped strictly to the
        // exact world X of the moving split-nib point (`0.0 px` gap, `0.0 px` lead, `0.00%` rest delta).
        name: "draft-stroke",
        d: "M 870 700 Q 908 699 945 702 T 1018 703",
        stroke: "currentColor",
        strokeWidth: 7.5,
        strokeLinecap: "round",
        pivot: [944, 701],
        layer: "back",
        initialOpacity: 0,
      },
    ],
  },
  animate(stage, ctx) {
    // Theme-neutral luminance occluders (`userSpaceOnUse` masks — light & dark safe):
    // 1. Hollow white pen barrel, nib, hands & left arm mask `base`, `left-edge-bridge`, and
    //    `writer-torso`'s own art (`scope: "art"` so skeletal children are never masked).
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
    // 2. Hollow white sweater torso masks `base` trousers as the right waist leans gently forward.
    const torsoOcc = mountOccluder(stage, {
      name: "torso-occ",
      targets: [{ layer: "base" }],
      pivot: WAIST_PIVOT,
      polygon: TORSO_OCCLUDER_POLY,
    });
    // 3. Hollow white right forearm masks `base` manuscript left border as the wrist glides right.
    const forearmOcc = mountOccluder(stage, {
      name: "forearm-occ",
      targets: [{ layer: "base" }, { actor: "left-edge-bridge" }],
      pivot: R_WRIST,
      polygon: FOREARM_OCCLUDER_POLY,
    });

    // Dynamic clips driven synchronously by the single StoryClock:
    // - `leftEdgeClip`: strictly inside the pen barrel at t=0 (`y=564..622`), expanding cleanly to
    //   `y=528..664` as the pen moves right so the manuscript left border stays unbroken.
    const leftEdgeClip = mountDynamicClip(stage, "left-edge-bridge", {
      name: "left-edge-clip",
      polygon: [
        [670, 564],
        [715, 564],
        [715, 622],
        [670, 622],
      ],
    });
    // - `draftClip`: right edge locked mathematically to the moving split-nib world X.
    const draftClip = mountDynamicClip(stage, "draft-stroke", {
      name: "draft-clip",
      polygon: [
        [DRAFT_START_X, 680],
        [DRAFT_START_X, 680],
        [DRAFT_START_X, 726],
        [DRAFT_START_X, 726],
      ],
    });
    const draftEl = ctx.extra("draft-stroke");

    // -------------------------------------------------------------------------
    // Beat 1 (0..1460 ms):
    // Upper torso leans smoothly forward (+5.6 deg) synchronized across the entire drafting
    // sweep from locked waist/feet, easing gently -0.35 deg into calm poised stillness by 1495 ms.
    // -------------------------------------------------------------------------
    const torsoRot = sum(
      go(5.6, { at: 0, dur: 1410, ease: torsoEase }),
      go(-0.35, { at: 1220, dur: 275, ease: "inOut" })
    );
    ctx.track("writer-torso", { rotate: torsoRot }, DURATION);
    if (torsoOcc?.mover) ctx.track(torsoOcc.mover, { rotate: torsoRot }, DURATION);

    // -------------------------------------------------------------------------
    // Beat 1b (85..1495 ms):
    // Skeletal child head trails 85 ms, rotating +6.4 deg relative to torso to track the moving
    // split-nib contact across the full line (83% by 72%, finishing smoothly through 96%),
    // easing -0.5 deg into composed editorial appraisal at closure.
    // -------------------------------------------------------------------------
    const headRot = sum(
      go(6.4, { at: 85, dur: 1375, ease: headEase }),
      go(-0.5, { at: 1240, dur: 255, ease: "inOut" })
    );
    ctx.track("writer-head", { rotate: headRot }, DURATION);

    // -------------------------------------------------------------------------
    // Beat 2 (0..1475 ms) + Gentle Finish Pressure Release (1240..1495 ms):
    // Author world nib trajectory FIRST with C1 cosine-ramped drafting cadence `draftEase`:
    //   8% (+7u) -> 25% (+36u) -> 48% (+76u) -> 72% (+117u, 82.7%) -> 96% (+142u, +25u smooth finish!)
    // so the split nib glides continuously along `[876, 696] -> [1018, 701.5]` with zero 72%–96%
    // plateau, then releases nib pressure gently (-3.0 u) right at stroke completion into poised stillness.
    // -------------------------------------------------------------------------
    const strokeProg = go(1, { at: 0, dur: 1475, ease: draftEase });
    const nibSweep = spatialArc(142, 5.5, {
      bow: -4.2,
      progress: strokeProg,
      profile: "smooth",
    });
    const nibFinishLiftY = go(-3.0, { at: 1240, dur: 255, ease: "inOut" });

    const nibWorldAt = (ms) => [
      NIB_TIP[0] + nibSweep.x(ms),
      NIB_TIP[1] + nibSweep.y(ms) + nibFinishLiftY(ms),
    ];

    // Gentle natural pen-pitch inclination (+2.6 deg CW during reach, relaxing -1.0 deg at finish)
    const penWorldRot = sum(
      go(2.6, { at: 10, dur: 1445, ease: headEase }),
      go(-1.0, { at: 1240, dur: 255, ease: "inOut" })
    );

    // Compute exact world rigid transform of `pen-and-arms` around `PEN_PIVOT` that places
    // `NIB_TIP` at `nibWorldAt(ms)` with world angle `penWorldRot(ms)`.
    const penWorldAt = (ms) => {
      const deg = penWorldRot(ms);
      const [nx, ny] = nibWorldAt(ms);
      const [rx, ry] = rotatePt(NIB_TIP, PEN_PIVOT, deg);
      return [nx - rx, ny - ry, deg];
    };

    // Convert exact world pose of `pen-and-arms` into `writer-torso`-local `(tx, ty, localDeg)`
    // so `pen-and-arms` (child of `writer-torso`) hits `nibWorldAt(ms)` with 0.000 px error!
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

    // -------------------------------------------------------------------------
    // Beat 2b: Articulated right arm (`right-upper-arm` + `right-forearm`, children of `writer-torso`):
    // - Synchronized 1:1 with `draftEase` so shoulder reach and arm rotation finish cleanly with the stroke.
    // - `right-forearm` pins `R_WRIST` with 0.000 px error to the moving right hand and glides
    //   co-linearly along `right-upper-arm`'s rest-hidden forearm track (constant brush-pen stroke weight!).
    // -------------------------------------------------------------------------
    const shoulderReachX = go(18.5, { at: 0, dur: 1475, ease: draftEase });
    const shoulderReachY = go(2.0, { at: 0, dur: 1475, ease: draftEase });

    const wristLocalAt = (ms) => {
      const [px, py, pDeg] = penLocalAt(ms);
      return xformPt(R_WRIST, PEN_PIVOT, px, py, pDeg);
    };

    const upperArmAngle0 = Math.atan2(R_WRIST[1] - R_SHOULDER[1], R_WRIST[0] - R_SHOULDER[0]);
    const upperArmRot = (ms) => {
      if (ms <= 0) return 0;
      const sx = R_SHOULDER[0] + shoulderReachX(ms);
      const sy = R_SHOULDER[1] + shoulderReachY(ms);
      const [wx, wy] = wristLocalAt(ms);
      return ((Math.atan2(wy - sy, wx - sx) - upperArmAngle0) * 180) / Math.PI;
    };

    ctx.track(
      "right-upper-arm",
      {
        x: shoulderReachX,
        y: shoulderReachY,
        rotate: upperArmRot,
      },
      DURATION
    );

    const forearmLocalX = (ms) => wristLocalAt(ms)[0] - R_WRIST[0];
    const forearmLocalY = (ms) => wristLocalAt(ms)[1] - R_WRIST[1];
    ctx.track(
      "right-forearm",
      {
        x: forearmLocalX,
        y: forearmLocalY,
        rotate: upperArmRot,
      },
      DURATION
    );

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

    // -------------------------------------------------------------------------
    // Beat 2c: Nib-tip-coupled prose reveal + left-edge bridge reveal (single StoryClock `ctx.tween`):
    // Traverses the exact `writer-torso -> pen-and-arms` chain via `xformPt` to get the true
    // world X of the moving split-nib point so ink emerges strictly from under the nib tip!
    // -------------------------------------------------------------------------
    const bridgeOpen = go(1, { at: 15, dur: 240, ease: "out" });
    ctx.tween({
      duration: DURATION,
      onUpdate: (_u, ms) => {
        // Exact forward kinematics through `writer-torso` -> `pen-and-arms` chain:
        const localNib = xformPt(NIB_TIP, PEN_PIVOT, penLocalX(ms), penLocalY(ms), penLocalRot(ms));
        const worldNib = xformPt(localNib, WAIST_PIVOT, 0, 0, torsoRot(ms));

        if (draftClip?.poly) {
          const leadX = Math.max(DRAFT_START_X, Math.min(DRAFT_END_X + 6, worldNib[0] - 1));
          const drawn = ms > 0 && leadX > NIB_TIP[0] - 0.5;
          if (draftEl) draftEl.style.opacity = drawn ? "1" : "0";
          const rx = drawn ? leadX : DRAFT_START_X;
          draftClip.poly.setAttribute(
            "points",
            `${DRAFT_START_X},680 ${rx.toFixed(2)},680 ${rx.toFixed(2)},726 ${DRAFT_START_X},726`
          );
        }

        if (leftEdgeClip?.poly) {
          const b = clamp01(bridgeOpen(ms));
          const yTop = 564 - 36 * b;
          const yBot = 622 + 42 * b;
          leftEdgeClip.poly.setAttribute(
            "points",
            `670,${yTop.toFixed(1)} 715,${yTop.toFixed(1)} 715,${yBot.toFixed(1)} 670,${yBot.toFixed(1)}`
          );
        }
      },
    });

    // -------------------------------------------------------------------------
    // Beat 3 (760..1490 ms): Quiet secondary paper response on bottom-right manuscript curl:
    // Begins softly as the nib enters the right half of the page, actively cushioning across
    // 72% (+2.9°) -> 96% (+4.8°) with one calm `SPRINGS.paperCalm` settle into poised stillness.
    // -------------------------------------------------------------------------
    ctx.track(
      "page-curl",
      {
        rotate: paperSettle(4.8, {
          dragDeg: -2.0,
          at: 760,
          dur: 730,
          spring: SPRINGS.paperCalm,
        }),
      },
      DURATION
    );
  },
};
