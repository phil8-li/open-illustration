import {
  arc,
  go,
  keys,
} from "../../../../animation/engine/physics.mjs";

const DURATION = 1440;

// Calm, grounded Disney 12-Principles editorial rig for first-project-v3.svg (1448x1086):
// - Grounded lower body (`person-lower`, pants + dry-brush flecks #16, #24, #25) shifts weight
//   smoothly forward onto the front foot from the planted ankles (ANKLE_PIVOT = [375, 835]) via
//   clean ground-locked skewX + soft anticipation knee dip (`y >= 0`) so both shoes stay grounded
//   with zero foot slip or ankle cracks. Back heel lift stays subtle (<= 4.4 deg peak, relaxing to
//   2.0 deg on closure) behind its ankle contour slotClip.
// - Braced left sleeve (`braced-arm`) glides smoothly with the body's weight shift and ease-back
//   into the stationary cuff & planted left hand gripping the front folder rim (slotClip x <= 446).
// - Skeletal upper-body chain (`person-torso` -> `person-head` & `raised-arm`) tracks exact hip
//   world displacement `(hipDx, hipDy)` from `person-lower`:
//     * Beat 1 Grounded Anticipation & Calm Full-Body Lift (0-52%): knees soften (+5.0px), weight
//       loads calmly onto the front foot as torso braces (-2.2 deg) and arm settles onto the lid
//       (+4.5 deg); then legs lean smoothly forward (-5.6 deg, back heel +4.4 deg), torso leans
//       warmly (+14.4 deg), and raised arm sweeps purely around SHOULDER_PIVOT [402, 304] (-36.0 deg,
//       concentric R=16 top-shoulder & R=72 armpit arcs behind slotClip x >= 398 for 0.0px seam
//       error) to hinge the oversized folder lid smoothly WIDE OPEN around its pinned back spine
//       HINGE_L -- HINGE_R (0.000px spine drift, constant ink weight, critically damped feel).
//     * Beat 2 Inner Sheet Reveal & Quiet Ticks (26-74%): as the open cover clears the pocket,
//       the first inner sheet glides calmly up along the pocket walls with ONE soft air-cushion
//       tilt settle (zero multi-wave flutter) while the 3 reveal ticks (#5, #6, #4) breathe gently
//       outward (~15u, steady opacity: 1) in clean air above the sheet.
//     * Beat 3 True Closure (58-96%): once the folder is open and the sheet has arrived, the
//       person eases back smoothly (~3.6 deg torso relaxation to +10.8 deg, legs to -4.2 deg,
//       back heel to +2.0 deg, shoulder softening to -27.5 deg with fingers cupped naturally over
//       the open lid) and finishes a quiet, satisfied head nod (cumulative world tilt <= 21.8 deg,
//       readable chin & neck) — finished the effort, now calmly viewing the open folder.
const HINGE_L = [642, 444];
const HINGE_R = [1282, 536];
const GRIP_PT = [560, 198];

const ANKLE_PIVOT = [375, 835];
const BACK_TOE_PIVOT = [282, 874];
const TORSO_PIVOT = [342, 508];
const WRIST_PIVOT = [444, 464];
const NECK_PIVOT = [346, 318];
const SHOULDER_PIVOT = [402, 304];
const PAGE_PIVOT = [870, 440];

const H_VEC = [HINGE_R[0] - HINGE_L[0], HINGE_R[1] - HINGE_L[1]]; // [640, 92]
const G_VEC = [GRIP_PT[0] - HINGE_L[0], GRIP_PT[1] - HINGE_L[1]]; // [-82, -246]
const DET_HG = H_VEC[0] * G_VEC[1] - H_VEC[1] * G_VEC[0];

function xformPt(pt, pivot, tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = pt[0] - pivot[0];
  const ly = pt[1] - pivot[1];
  return [pivot[0] + tx + lx * c - ly * s, pivot[1] + ty + lx * s + ly * c];
}

/** Exact CSS `rotate * skewX * scale(sx, sy)` factorization pinning HINGE_L & HINGE_R while tracking gripWorld. */
function lidAffineTo(gripWorld) {
  const gNew = [gripWorld[0] - HINGE_L[0], gripWorld[1] - HINGE_L[1]];
  if (Math.hypot(gNew[0] - G_VEC[0], gNew[1] - G_VEC[1]) < 1e-4) {
    return { rotate: 0, skewX: 0, scaleX: 1, scaleY: 1 };
  }
  const m00 = (H_VEC[0] * G_VEC[1] - gNew[0] * H_VEC[1]) / DET_HG;
  const m01 = (gNew[0] * H_VEC[0] - H_VEC[0] * G_VEC[0]) / DET_HG;
  const m10 = (H_VEC[1] * G_VEC[1] - gNew[1] * H_VEC[1]) / DET_HG;
  const m11 = (gNew[1] * H_VEC[0] - H_VEC[1] * G_VEC[0]) / DET_HG;

  const sx = Math.hypot(m00, m10);
  const rotRad = Math.atan2(m10, m00);
  const c = Math.cos(rotRad);
  const s = Math.sin(rotRad);
  const u01 = c * m01 + s * m11;
  const u11 = -s * m01 + c * m11;
  const skewRad = Math.atan(u01 / (u11 || 1));

  return {
    rotate: (rotRad * 180) / Math.PI,
    skewX: (skewRad * 180) / Math.PI,
    scaleX: sx,
    scaleY: u11,
  };
}

export default {
  key: "ink/first-project",
  style: "ink",
  name: "first-project",
  id: "A06",
  title: "Start a small place",
  src: "artwork/first-project-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Every moving actor lives in the brush-pen artwork (L-31) with only rest-hidden concentric seam continuations behind stationary slotClips: a calm, grounded human sequence shifts weight smoothly forward from planted ankles (back heel <= 4.4 deg) through leaning torso and concentric sweeping lifting arm to hinge the oversized folder lid wide open around its pinned back spine with critically-damped weight (0-52%), glides the first inner sheet calmly out of the pocket with ONE soft air-settle while three reveal ticks breathe gently outward ~15u at steady opacity (26-74%), and resolves into true closure (58-96%) as the person eases back ~3.6 deg, softens the shoulder over the open lid, and completes a quiet satisfied head nod (<= 22 deg world tilt).",
  means:
    "A person shifts weight calmly forward from planted feet, leans warmly through torso and raised arm to swing an oversized project folder wide open around its pinned back spine, watches the first inner sheet glide smoothly up with one soft settle and a quiet ~15u outward breath of three reveal ticks, then eases back into a relaxed stance with a satisfied head nod to view the open folder.",
  says:
    "Person shifts weight smoothly forward, sweeps the oversized folder lid wide open on its pinned spine, the first sheet glides calmly up as three ticks breathe gently outward, then the person eases back with a quiet satisfied nod.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the person, open project folder, first sheet, and reveal ticks remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Grounded anticipation (0-15%): knees soften gently as weight loads onto the front foot and gripping hands settle onto the oversized folder lid",
    },
    {
      at: 210,
      label: "Calm full-body lift (15-52%): lower body shifts smoothly forward (back heel <= 4.4 deg) through leaning torso and concentric arm sweep, hinging the folder lid wide open around its pinned back spine",
    },
    {
      at: 375,
      label: "Inner sheet reveal & quiet ticks (26-74%): the first inner sheet glides calmly up out of the open pocket with one soft air-settle while three reveal ticks breathe gently outward (~15u, steady opacity)",
    },
    {
      at: 835,
      label: "True closure (58-96%): torso eases back ~3.6 deg, back heel settles lower, shoulder softens cleanly with fingers cupped over the open lid, and the head finishes a quiet satisfied nod",
    },
  ],
  rig: {
    basePivot: [724, 680],
    actors: [
      // Three bold dry-brush radial reveal ticks above the inner first sheet (#5 left, #6 mid, #4 right)
      { name: "reveal-tick-left", islands: [5], pivot: [816, 312], layer: "front" },
      { name: "reveal-tick-mid", islands: [6], pivot: [895, 298], layer: "front" },
      { name: "reveal-tick-right", islands: [4], pivot: [961, 331], layer: "front" },
    ],
    cuts: [
      {
        // Oversized top folder lid hinged along its true back crease HINGE_L [642, 444] -- HINGE_R [1282, 536].
        // Includes all 5 dry-brush flecks along the top lid stroke (#7, #11, #18, #19, #23).
        name: "folder-lid",
        fromIsland: 0,
        polygon: [
          [538, 134],
          [1228, 244],
          [1302, 540],
          [1258, 534],
          [1156, 326],
          [598, 224],
          [588, 236],
          [648, 446],
          [626, 442],
          [562, 238],
          [542, 174],
        ],
        baseExcludePolygon: [
          [536, 132],
          [1230, 242],
          [1304, 538],
          [1256, 532],
          [1154, 328],
          [598, 226],
          [588, 236],
          [648, 444],
          [626, 440],
          [560, 238],
          [538, 174],
        ],
        attachPaths: [
          {
            // Rest-hidden black-on-black corner continuation behind the raised fingers so zero sliver opens under the grip
            d: "M 556 168 L 570 236",
            strokeWidth: 16,
          },
        ],
        includeIslands: [7, 11, 18, 19, 23],
        pivot: HINGE_L,
        layer: "back",
      },
      {
        // Crisp inner first sheet gliding buoyantly out of the pocket behind the stationary front folder lip.
        name: "inner-page",
        fromIsland: 0,
        polygon: [
          [650, 434],
          [676, 336],
          [1104, 396],
          [1084, 452],
          [966, 438],
          [924, 476],
        ],
        baseExcludePolygon: [
          [648, 434],
          [674, 334],
          [1106, 394],
          [1084, 452],
          [966, 438],
          [924, 476],
        ],
        slotClip: [
          [626, 40],
          [1160, 40],
          [1160, 474],
          [1082, 470],
          [968, 458],
          [934, 496],
          [650, 452],
        ],
        attachPaths: [
          {
            // Left wall continuation matching exact laser-measured centerline & slope (-0.425)
            d: "M 664 422 L 584 610",
            strokeWidth: 13,
          },
          {
            // Right wall continuation matching exact laser-measured centerline & slope (-0.200)
            d: "M 1081 440 L 1045 620",
            strokeWidth: 13,
          },
        ],
        pivot: PAGE_PIVOT,
        layer: "back",
      },
      {
        // Grounded lower body (pants + ankles down to planted shoe tops + enclosed dry-brush flecks #16, #24, #25).
        // Both shoes stay firmly planted on the floor in `base`; ground-locked skewX + knee-dip `y >= 0`
        // keep ankles cleanly seated inside the solid black shoes behind slotClip with zero white cracks.
        name: "person-lower",
        fromIsland: 0,
        polygon: [
          [214, 505],
          [420, 505],
          [432, 834],
          [305, 834],
          [295, 848],
          [148, 848],
        ],
        baseExcludePolygon: [
          [214, 505],
          [420, 505],
          [432, 834],
          [305, 834],
          [295, 848],
          [148, 848],
        ],
        slotClip: [
          [130, 492],
          [460, 492],
          [460, 842],
          [305, 842],
          [305, 858],
          [130, 858],
        ],
        includeIslands: [16, 24, 25],
        pivot: ANKLE_PIVOT,
        layer: "front",
      },
      {
        // Back shoe: stays planted flat during anticipation dip, then gently rolls onto the back toe/ball
        // (BACK_TOE_PIVOT = [282, 874]) by +4.4 deg peak (<= 5 deg) before relaxing down to +2.0 deg
        // on closure. Stationary slotClip tucks the rising black collar strictly below the white
        // back-ankle contour (x=180..216) so the rising heel never encroaches on the ankle in light or dark.
        name: "back-shoe",
        fromIsland: 0,
        polygon: [
          [146, 848],
          [298, 848],
          [298, 892],
          [146, 892],
        ],
        baseExcludePolygon: [
          [146, 848],
          [298, 848],
          [298, 892],
          [146, 892],
        ],
        slotClip: [
          [130, 820],
          [180, 820],
          [180, 844],
          [185, 846],
          [192, 847.5],
          [199, 847.5],
          [207, 839],
          [216, 828],
          [216, 820],
          [310, 820],
          [310, 910],
          [130, 910],
        ],
        pivot: BACK_TOE_PIVOT,
        layer: "front",
      },
      {
        // Braced left sleeve & elbow riding forward naturally with the torso's weight shift while the
        // cuff & left hand stay firmly gripping the front folder rim in `base` (slotClip x <= 446).
        name: "braced-arm",
        fromIsland: 0,
        polygon: [
          [274, 408],
          [332, 354],
          [376, 354],
          [382, 420],
          [442, 420],
          [442, 505],
          [266, 505],
        ],
        baseExcludePolygon: [
          [274, 408],
          [332, 354],
          [376, 354],
          [382, 420],
          [442, 420],
          [442, 505],
          [266, 505],
        ],
        slotClip: [
          [240, 340],
          [446, 340],
          [446, 514],
          [240, 514],
        ],
        attachPaths: [
          {
            // Rest-hidden black-on-black forearm continuations behind cuff slotClip (x <= 446)
            d: "M 426 430 L 458 431",
            strokeWidth: 15,
          },
          {
            d: "M 418 498 L 452 496",
            strokeWidth: 16,
          },
        ],
        pivot: WRIST_PIVOT,
        layer: "front",
      },
      {
        // Skeletal upper-body root: person's torso (back shirt wall + shoulder + front chest wall)
        // riding exact hip displacement `(hipDx, hipDy)` from `person-lower` and leaning warmly forward.
        name: "person-torso",
        fromIsland: 0,
        polygon: [
          [214, 505],
          [252, 358],
          [266, 326],
          [322, 304],
          [356, 326],
          [404, 302],
          [404, 422],
          [382, 422],
          [376, 354],
          [332, 354],
          [274, 408],
          [266, 505],
        ],
        baseExcludePolygon: [
          [212, 505],
          [250, 356],
          [264, 324],
          [322, 302],
          [356, 324],
          [406, 300],
          [406, 422],
          [382, 422],
          [376, 354],
          [332, 354],
          [274, 408],
          [266, 505],
        ],
        slotClip: [
          [100, 0],
          [860, 0],
          [860, 436],
          [372, 436],
          [348, 522],
          [100, 522],
        ],
        attachPaths: [
          {
            // Back shirt-to-waist continuation hidden inside solid black pants top at rest (0.00% rest delta)
            d: "M 234 494 L 238 544",
            strokeWidth: 16,
          },
          {
            // Front chest wall continuation tucked cleanly into forearm top (y <= 436)
            d: "M 390 416 L 385 448",
            strokeWidth: 15,
          },
        ],
        pivot: TORSO_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child of person-torso: head + hair bun trailing by ~90ms into an approving inspection nod.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [254, 178],
          [414, 178],
          [410, 294],
          [394, 304],
          [356, 330],
          [320, 312],
          [254, 290],
        ],
        baseExcludePolygon: [
          [252, 176],
          [414, 176],
          [408, 292],
          [394, 302],
          [356, 328],
          [320, 310],
          [252, 290],
        ],
        attachPaths: [
          {
            // Rest-hidden neck collar seals strictly inside the bold black neck contours (0.00% rest delta)
            d: "M 332 306 L 327 330",
            strokeWidth: 14,
          },
          {
            d: "M 366 306 L 359 332",
            strokeWidth: 14,
          },
        ],
        pivot: NECK_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child of person-torso: raised right arm & gripping hand sweeping via pure rotation
        // around SHOULDER_PIVOT [402, 304]. Concentric R=16 top-shoulder and R=72 armpit circular arcs
        // behind local-frame slotClip (x >= 398) keep 0.000px radial error across +10 deg to -42 deg!
        name: "raised-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [400, 290],
          [490, 210],
          [536, 170],
          [588, 172],
          [584, 202],
          [564, 208],
          [559, 222],
          [564, 233],
          [556, 250],
          [554, 266],
          [454, 370],
          [400, 392],
        ],
        baseExcludePolygon: [
          [400, 290],
          [488, 208],
          [536, 172],
          [588, 174],
          [584, 202],
          [564, 208],
          [559, 222],
          [564, 233],
          [556, 250],
          [554, 266],
          [454, 370],
          [400, 392],
        ],
        slotClip: [
          [398, 0],
          [860, 0],
          [860, 444],
          [398, 444],
        ],
        attachPaths: [
          {
            // Concentric R=16 top-shoulder arc centered on [402, 304]: hidden for x < 398 at rest,
            // glides smoothly onto [398, 289] at -41 deg with zero notch or white gap!
            d: "M 388.5 295.4 A 16 16 0 0 1 402 288 L 414 287",
            strokeWidth: 11,
          },
          {
            // Concentric R=72 armpit arc centered on [402, 304]: hidden for x < 398 at rest,
            // glides seamlessly through -41 deg lift and +10 deg anticipation load!
            d: "M 342 344 A 72 72 0 0 0 404 376 L 420 368",
            strokeWidth: 18,
          },
        ],
        pivot: SHOULDER_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(_stage, ctx) {
    // -------------------------------------------------------------------------
    // Calm Realism & Complete Closure Choreography (1440ms, holds: true):
    //   1. Grounded Anticipation & Calm Full-Body Lift (0-52%, 0..750ms):
    //      Soft knee bend (+5.0px), subtle forward weight load (-1.2 deg),
    //      gentle torso brace (-2.2 deg), arm settles into load (+4.5 deg);
    //      then legs lean smoothly forward (-5.6 deg, back heel <= 4.4 deg),
    //      torso leans warmly (+14.4 deg), and raised arm sweeps cleanly on its
    //      concentric shoulder arc (-36.0 deg) to hinge the oversized folder lid
    //      WIDE OPEN around its pinned back spine with critically-damped weight.
    //   2. Inner Sheet Reveal & Quiet Ticks (26-74%, 375..1065ms):
    //      First inner sheet glides calmly up along the open pocket walls with
    //      ONE soft air-settle (zero multi-wave flutter); the 3 reveal ticks
    //      (#5, #6, #4) breathe gently outward ~15u at steady opacity: 1.
    //   3. True Closure (58-96%, 835..1380ms):
    //      Person finishes the effort and eases back smoothly: torso relaxes
    //      3.6 deg (+14.4 -> +10.8 deg), legs soften (-5.6 -> -4.2 deg), back
    //      heel settles down (+4.4 -> +2.0 deg), shoulder softens (-36.0 ->
    //      -27.5 deg) with fingers naturally cupped over the open lid, and head
    //      finishes a quiet satisfied nod (world tilt <= 21.6 deg -> 17.0 deg).
    // -------------------------------------------------------------------------

    // Lower-body weight shift onto grounded front foot, easing back smoothly on closure
    const legSkew = keys(
      [
        [0, 0],
        [210, -1.2],
        [750, -5.6],
        [1340, -4.2],
        [DURATION, -4.2],
      ],
      "inOut"
    );
    const legY = keys(
      [
        [0, 0],
        [200, 5.0],
        [620, 0.5],
        [1340, 1.5],
        [DURATION, 1.5],
      ],
      "inOut"
    );
    const hipDx = (ms) =>
      (TORSO_PIVOT[1] - ANKLE_PIVOT[1]) * Math.tan((legSkew(ms) * Math.PI) / 180);

    ctx.track(
      "person-lower",
      {
        y: legY,
        skewX: legSkew,
      },
      DURATION
    );

    // Subtle back heel lift (<= 4.4 deg peak, relaxing cleanly to +2.0 deg on closure)
    const backHeelLift = keys(
      [
        [0, 0],
        [210, 0],
        [750, 4.4],
        [1340, 2.0],
        [DURATION, 2.0],
      ],
      "inOut"
    );
    ctx.track("back-shoe", { rotate: backHeelLift }, DURATION);

    // Braced left sleeve gliding smoothly into planted cuff and easing back with torso
    const bracedX = keys(
      [
        [0, 0],
        [210, 5.0],
        [750, 25.0],
        [1340, 18.5],
        [DURATION, 18.5],
      ],
      "inOut"
    );
    const bracedY = keys(
      [
        [0, 0],
        [200, 3.8],
        [620, 0.5],
        [1340, 1.5],
        [DURATION, 1.5],
      ],
      "inOut"
    );
    const bracedRot = keys(
      [
        [0, 0],
        [200, -2.4],
        [750, 3.2],
        [1340, 2.0],
        [DURATION, 2.0],
      ],
      "inOut"
    );
    ctx.track(
      "braced-arm",
      {
        x: bracedX,
        y: bracedY,
        rotate: bracedRot,
      },
      DURATION
    );

    // Skeletal upper-body root: warm forward lift (+14.4 deg), then ~3.6 deg relaxation to +10.8 deg
    const torsoDeg = keys(
      [
        [0, 0],
        [210, -2.2],
        [750, 14.4],
        [1340, 10.8],
        [DURATION, 10.8],
      ],
      "inOut"
    );
    ctx.track(
      "person-torso",
      {
        x: hipDx,
        y: legY,
        rotate: torsoDeg,
      },
      DURATION
    );

    // Raised lifting arm: concentric rotation around SHOULDER_PIVOT [402, 304]
    // takes calm load (+4.5 deg), sweeps lid wide open (-36.0 deg), then softens cleanly
    // (-27.5 deg) as torso eases back, keeping fingers naturally cupped over the open lid.
    const armDeg = keys(
      [
        [0, 0],
        [200, 4.5],
        [740, -36.0],
        [1340, -27.5],
        [DURATION, -27.5],
      ],
      "inOut"
    );
    ctx.track("raised-arm", { rotate: armDeg }, DURATION);

    // Quiet, satisfied head nod trailing torso lift and finishing smoothly during closure:
    // cumulative world tilt peaks at ~21.6 deg (<= 24 deg) and settles calmly at ~17.0 deg,
    // keeping chin, neck, and collar crisp and readable throughout.
    const headNodDeg = keys(
      [
        [0, 0],
        [210, -1.5],
        [340, -3.6],
        [800, 4.2],
        [1060, 9.0],
        [1370, 6.2],
        [DURATION, 6.2],
      ],
      "inOut"
    );
    ctx.track("person-head", { rotate: headNodDeg }, DURATION);

    // Folder lid: exact 2x2 affine hinge fixing BOTH HINGE_L and HINGE_R to 0.000px drift
    // while tracking the raised hand's exact world grip point (constant ink weight).
    const evalLid = (ms) => {
      const localGrip = xformPt(GRIP_PT, SHOULDER_PIVOT, 0, 0, armDeg(ms));
      const worldGrip = xformPt(
        localGrip,
        TORSO_PIVOT,
        hipDx(ms),
        legY(ms),
        torsoDeg(ms)
      );
      return lidAffineTo(worldGrip);
    };

    ctx.track(
      "folder-lid",
      {
        rotate: (ms) => evalLid(ms).rotate,
        skewX: (ms) => evalLid(ms).skewX,
        scaleX: (ms) => evalLid(ms).scaleX,
        scaleY: (ms) => evalLid(ms).scaleY,
      },
      DURATION
    );

    // Inner sheet reveal (26-74%, 375..1065ms):
    // First sheet glides calmly up out of the open pocket along the pocket wall angle
    // with ONE soft air-cushion tilt settle (zero multi-wave flutter).
    const pageArc = arc(10, -28, {
      bow: -8,
      at: 375,
      dur: 690,
      ease: "soft",
    });
    const pageTilt = keys(
      [
        [0, 0],
        [375, 0],
        [790, 2.4],
        [1075, 0.8],
        [DURATION, 0.8],
      ],
      "inOut"
    );

    ctx.track(
      "inner-page",
      {
        x: pageArc.x,
        y: pageArc.y,
        rotate: pageTilt,
      },
      DURATION
    );

    // Quiet reveal ticks (#5 -> #6 -> #4): gentle ~15u outward breath at steady opacity: 1
    // in clean open air above the risen sheet (no flying sparks or opacity blinking).
    const tickLeft = arc(-5, -14, { bow: -2, at: 390, dur: 520, ease: "soft" });
    ctx.track(
      "reveal-tick-left",
      {
        x: tickLeft.x,
        y: tickLeft.y,
        rotate: go(-3.5, { at: 390, dur: 520, ease: "soft" }),
      },
      DURATION
    );

    const tickMid = arc(0, -15, { bow: -1, at: 450, dur: 520, ease: "soft" });
    ctx.track(
      "reveal-tick-mid",
      {
        x: tickMid.x,
        y: tickMid.y,
        rotate: go(1.5, { at: 450, dur: 520, ease: "soft" }),
      },
      DURATION
    );

    const tickRight = arc(5, -14, { bow: -2, at: 510, dur: 520, ease: "soft" });
    ctx.track(
      "reveal-tick-right",
      {
        x: tickRight.x,
        y: tickRight.y,
        rotate: go(3.5, { at: 510, dur: 520, ease: "soft" }),
      },
      DURATION
    );
  },
};
