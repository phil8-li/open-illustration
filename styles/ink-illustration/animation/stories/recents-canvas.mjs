import {
  PHYSICS_STEP_MS,
  clamp01,
  keys,
  loopBeat,
  loopPendulum,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5600;
let recentsCanvasUid = 0;

// Exact 3D spine hinge for the bold brush-pen upright project binder cover:
// Spine runs from front outer spine corner A(565, 558) to back inner crease B(732, 480).
// An exact 2x2 affine hinge keeps A and B in place while the cover opens 13 deg outwards, so its far corner stays
// clear of the folder rack and the ink keeps its weight (L-33).
const SPINE_A = [565, 558];
const SPINE_B = [732, 480];
const COVER_TL = [501, 381];
const COVER_GRIP = [695, 326];
const RIBBON_PIVOT = [560, 360];
const COVER_OPEN_DEG = -13;

// Hierarchical skeletal pivots for the seated person:
// person-torso (lower-back/desk hinge) -> person-head (neck)
//                                      -> left-upper-arm (left shoulder) -> left-forearm-hand (left elbow)
//                                      -> right-upper-arm (right shoulder) -> right-forearm-hand (right elbow)
const TORSO_PIVOT = [1092, 544];
const HEAD_PIVOT = [945, 316];
const LEFT_SHOULDER = [1034, 376];
// Exact osculating center of the drawn outer left-elbow curve (R_outer = 46.6, R_inner = 41.6)
// so both concentric elbow attachPaths stay seamlessly tangent across all forearm angles.
const LEFT_ELBOW = [1050, 498];
const LEFT_HAND_TIP = [892, 535];
const EYE_PIVOT = [877, 280];
// The two ends of the underside of the left elbow: on the upper arm and on the forearm.
const ELBOW_UNDER_UPPER = [1060, 542.8];
const ELBOW_UNDER_FORE = [1018, 547.6];
const LEFT_ARM_L1 = Math.hypot(LEFT_ELBOW[0] - LEFT_SHOULDER[0], LEFT_ELBOW[1] - LEFT_SHOULDER[1]);
const LEFT_ARM_L2 = Math.hypot(LEFT_HAND_TIP[0] - LEFT_ELBOW[0], LEFT_HAND_TIP[1] - LEFT_ELBOW[1]);
const RIGHT_SHOULDER = [886, 360];
const RIGHT_ELBOW = [796, 418];
const ARM_L1 = Math.hypot(RIGHT_ELBOW[0] - RIGHT_SHOULDER[0], RIGHT_ELBOW[1] - RIGHT_SHOULDER[1]);
const ARM_L2 = Math.hypot(COVER_GRIP[0] - RIGHT_ELBOW[0], COVER_GRIP[1] - RIGHT_ELBOW[1]);

// Inset opaque interior silhouette of the upright binder cover (strictly inside solid ink borders,
// so 0 pixels are masked at rest; occludes the stationary back-left desk edge behind the opening cover).
const COVER_OCCLUDER = [
  [505, 383],
  [544, 371],
  [580, 359],
  [691, 330],
  [728, 478],
  [569, 554],
];

// Inset opaque interior silhouette of the hanging notched silk ribbon bookmark (occludes the
// cover's rest-hidden top-edge bridge directly behind the swinging silk loop).
const RIBBON_OCCLUDER = [
  [547, 360],
  [564, 355],
  [575, 365],
  [584, 420],
  [573, 412],
  [565, 428],
  [554, 375],
];

// Inset opaque interior silhouette of the stationary open flat book on the desk so the leaning
// person's lower front chest edge tucks cleanly behind the full open book in light and dark themes.
const OPEN_BOOK_OCCLUDER = [
  [572, 558],
  [732, 483],
  [807, 490],
  [890, 503],
  [946, 512],
  [954, 518],
  [915, 565],
  [865, 616],
  [572, 608],
];

// Inset opaque interior silhouette of person-torso's back/right side (x >= 994) ONLY,
// so chair backrest & back-right desk continuations stay cleanly hidden behind her leaning back
// while NEVER overlapping or erasing the open flat binder page (x <= 958) in front of her chest.
const TORSO_OCCLUDER = [
  [994, 318],
  [1002, 318],
  [1046, 354],
  [1066, 388],
  [1081, 440],
  [1083, 500],
  [1078, 541],
  [994, 540],
];

// Inset opaque interior silhouette of left-upper-arm (strictly inside its ink outline)
// so chair backrest and desk edge stay cleanly occluded behind the swinging sleeve.
const LEFT_UPPER_OCCLUDER = [
  [1014, 394],
  [1070, 390],
  [1088, 456],
  [1096, 502],
  [1084, 526],
  [1068, 536],
  [1054, 541],
  [1020, 464],
];

// Tightly inset opaque interior silhouette of left-forearm-hand (strictly inside sp#70 hand,
// sp#67 cuff, and sp#32 forearm white interiors so 0 rest pixels are masked and zero open-book
// pixels outside her fingers are ever erased while blocking notebook lines behind her hand).
const LEFT_FOREARM_OCCLUDER = [
  [893, 535],
  [902, 516],
  [922, 505],
  [952, 505],
  [962, 496],
  [972, 494],
  [1002, 481],
  [1015, 476],
  [1050, 498],
  [1055, 541],
  [1016, 544],
  [976, 544],
  [963, 539],
  [939, 543],
  [922, 547],
  [910, 551],
  [898, 545],
];

// The sleeve of the right arm, inside its outline. It hides the desk and the book when the lean lowers it.
const RIGHT_UPPER_OCCLUDER = [
  [798, 378],
  [872, 336],
  [870, 426],
  [850, 438],
  [820, 452],
  [798, 457],
];
const RIGHT_FOREARM_OCCLUDER = [
  [722, 392],
  [744, 382],
  [760, 356],
  [800, 380],
  [800, 457],
  [772, 450],
  [744, 428],
];

// The right half of the cover below the gripping fingers. It hides the sleeve that passes behind it.
const COVER_OVER_ARM_OCCLUDER = [
  [600, 440],
  [692, 356],
  [702, 356],
  [733, 478],
  [569, 554],
];

// Opaque interior occluder in person-torso local coordinates masking right-upper-arm's deep
// shoulder-top & armpit continuations strictly past the collar and vertical chest-wall centerline.
const TORSO_SHOULDER_OCCLUDER = [
  [878, 316],
  [960, 316],
  [960, 496],
  [873, 496],
  [873, 434],
  [874, 422],
  [875, 380],
  [878, 336],
];

// Opaque interior occluder in person-torso local coordinates masking left-upper-arm's deep
// shoulder-cap continuation strictly above the shoulder seam y=388..396.
const TORSO_LEFT_SH_OCCLUDER = [
  [995, 310],
  [1088, 310],
  [1088, 386],
  [1078, 388],
  [1004, 396],
  [995, 396],
];

// Opaque interior occluder in left-upper-arm local coordinates masking left-forearm-hand's deep
// concentric inner-elbow & outer-elbow attachPaths strictly inside left-upper-arm (1px past the
// diagonal elbow seam so 0 rest pixels are masked and zero black spike ever protrudes across her sleeve).
const LEFT_UPPER_ELBOW_OCCLUDER = [
  [1017, 444],
  [1110, 444],
  [1110, 560],
  [1057, 560],
  [1057, 540],
  [1051, 498],
  [1017, 478],
];

// Opaque interior occluder in right-upper-arm local coordinates masking right-forearm-hand's deep
// inner-elbow & outer-elbow continuations strictly past the elbow ink centerline.
const UPPER_ARM_OCCLUDER = [
  [798, 354],
  [870, 326],
  [870, 466],
  [798, 466],
  [798, 418],
  [795, 382],
  [798, 372],
];

// Exact disjoint cut polygons (baseExcludePolygon covers every moving region with zero ghost slivers)
const POLY_BINDER_COVER = [
  [486, 378],
  [535, 365],
  [544.5, 367.5],
  [547, 373.4],
  [554, 440],
  [592, 429],
  [584, 385],
  [577.5, 363],
  [574.5, 356],
  [571, 351],
  [572, 344],
  [644, 326],
  [652, 336],
  [688, 331],
  [698.4, 331],
  [703.4, 352.5],
  [709, 366],
  [716, 392],
  [737, 478],
  [727, 483],
  [566, 558],
  [555, 559],
  [536, 501],
  [532, 485],
];

const POLY_RIBBON = [
  [536, 356],
  [566, 348],
  [571, 351],
  [574.5, 356],
  [577.5, 363],
  [584, 385],
  [592, 429],
  [554, 440],
  [547, 373.4],
  [544.5, 367.5],
  [535, 365],
];

// Seated person's torso (collar, chest, upper left shoulder cap), carved cleanly clear of
// left-upper-arm, left-forearm-hand, and stationary chair/open flat binder top border.
const POLY_TORSO = [
  [876, 327.2],
  [885, 323.2],
  [900, 323],
  [912, 323.2],
  [917, 325],
  [921, 331],
  [929, 335],
  [945, 326],
  [974, 304],
  [1024, 304],
  [1066, 346],
  [1078, 388],
  [1004, 396],
  [1004, 471],
  [990, 475],
  [967, 481.5],
  [958, 486],
  [946, 493.6],
  [930, 493.4],
  [914, 495],
  [905, 501.5],
  [872, 495.5],
  [864, 493],
  [864, 468],
  [867, 436],
  [869, 424],
  [870, 380],
  [876, 336],
];

const POLY_HEAD = [
  [788, 150],
  [1035, 150],
  [1035, 304],
  [974, 304],
  [945, 326],
  [929, 335],
  [921, 331],
  [917, 325],
  [912, 323.2],
  [900, 323],
  [885, 323.2],
  [868, 330.6],
  [850, 330],
  [788, 286],
];

// Extends 1.5px into adjacent moving POLY_TORSO/POLY_RIGHT_UPPER along the internal neck/chin cut
// so Chromium's anti-aliased base SVG mask never leaves a subpixel hairline along y=316 or y=304.
const POLY_HEAD_BASE_EXCLUDE = [
  [788, 150],
  [1035, 150],
  [1035, 305.5],
  [974, 305.5],
  [945, 328],
  [929, 337],
  [860, 334],
  [788, 286],
];

// Articulated left upper arm (vertical inner sleeve seam + horizontal inner-elbow fold + outer sleeve
// + rounded outer elbow), split cleanly along the diagonal through LEFT_ELBOW [1050, 498] so the
// horizontal inner-elbow fold stays naturally on the upper sleeve instead of protruding as a spike.
const POLY_LEFT_UPPER = [
  [1004, 396],
  [1078, 388],
  [1082, 405],
  [1096, 450],
  [1104, 496],
  [1101, 518],
  [1088, 536],
  [1068, 544],
  [1056, 554],
  [1056, 540],
  [1050, 498],
  [1016, 478],
  [1011, 469],
  [1004, 462],
];

// Extends 1.5px strictly into adjacent moving POLY_TORSO & POLY_LEFT_FOREARM (never into chair/desk).
const POLY_LEFT_UPPER_BASE_EXCLUDE = [
  [1002.5, 394.5],
  [1078, 386.5],
  [1082, 405],
  [1096, 450],
  [1104, 496],
  [1101, 518],
  [1088, 536],
  [1068, 544],
  [1054.5, 554],
  [1054.5, 540],
  [1048.5, 498.8],
  [1014.6, 479.0],
  [1009.8, 470.0],
  [1002.5, 463.2],
];

// Articulated left forearm, sleeve cuff, and hand, tightly contoured through the white interior
// of sp#65 right outside her fingertips so 100% of her finger outlines move with her hand (zero
// ghost fingertip slivers left on the open book) while keeping the open-book border & inner box intact.
const POLY_LEFT_FOREARM = [
  [905, 502.5],
  [914, 496],
  [930, 494.4],
  [946, 494.6],
  [958, 487],
  [967, 482.5],
  [990, 476],
  [1004, 472],
  [1011, 469],
  [1016, 478],
  [1050, 498],
  [1056, 540],
  [1056, 554],
  [966, 558],
  [934, 549],
  [914, 557],
  [901, 555],
  [889, 549],
  [886, 543],
  [884, 535],
  [885, 528],
  [890, 520],
  [894, 512],
];

const POLY_LEFT_FOREARM_BASE_EXCLUDE = [
  [903, 505],
  [912, 493.5],
  [930, 492],
  [946, 492],
  [957, 484.5],
  [967, 480],
  [990, 473.5],
  [1004, 460.5],
  [1012.2, 468.0],
  [1017.2, 477.0],
  [1051.5, 497.2],
  [1057.5, 540],
  [1057.5, 554],
  [966, 558],
  [934, 549],
  [914, 557],
  [901, 555],
  [889, 549],
  [884.5, 543.5],
  [882.4, 535],
  [883, 528],
  [888, 519],
  [892, 511],
];

const POLY_RIGHT_UPPER = [
  [796, 336],
  [850, 330],
  [868, 330.6],
  [876, 327.2],
  [876, 336],
  [870, 380],
  [869, 424],
  [867, 436],
  [864, 468],
  [796, 468],
  [796, 418],
  [791, 380],
  [796, 372],
];

const POLY_RIGHT_FORE_HAND = [
  [628, 276],
  [742, 276],
  [796, 336],
  [796, 372],
  [791, 380],
  [796, 418],
  [796, 468],
  [733, 460],
  [717, 392],
  [710, 366],
  [704.4, 352.5],
  [699.4, 333],
  [688, 334.5],
  [652, 338],
  [643, 328],
  [628, 326],
];

// What the base layer loses: every cut above and a little of the white around it, so no soft edge of it stays behind.
const POLY_BINDER_COVER_BASE_EXCLUDE = [
  [482, 378],
  [534, 356],
  [566, 345],
  [580, 344],
  [644, 326],
  [652, 336],
  [688, 331],
  [698, 331],
  [738, 478],
  [727, 483],
  [566, 558],
  [553, 559],
  [534.4, 501],
  [532.4, 487],
];

const POLY_TORSO_BASE_EXCLUDE = [
  [874, 326],
  [884, 321],
  [917, 321],
  [929, 333],
  [945, 324],
  [973, 299],
  [1027, 299],
  [1071, 342],
  [1082, 388],
  [1004, 398],
  [1004, 472],
  [990, 476],
  [967, 482.5],
  [958, 487],
  [946, 494.6],
  [930, 494.4],
  [914, 496],
  [905, 502.5],
  [872, 496],
  [864, 493],
  [863, 468],
  [866, 436],
  [868, 424],
  [869, 380],
  [874, 336],
];

const POLY_RIGHT_UPPER_BASE_EXCLUDE = [
  [794.5, 333],
  [850, 327],
  [868, 328],
  [877.5, 325],
  [877.5, 336],
  [871.5, 380],
  [870.5, 424],
  [868.5, 436],
  [865.5, 472],
  [794.5, 472],
  [794.5, 418],
  [789.5, 380],
  [794.5, 372],
];

const POLY_RIGHT_FORE_HAND_BASE_EXCLUDE = [
  [625, 273],
  [744, 273],
  [797.5, 333],
  [797.5, 372],
  [792.5, 380],
  [797.5, 418],
  [797.5, 472],
  [730, 464],
  [694, 332],
  [688, 331],
  [652, 336],
  [644, 326],
  [625, 326],
];

function solveHingeMatrix(angleDeg) {
  const ux = SPINE_B[0] - SPINE_A[0];
  const uy = SPINE_B[1] - SPINE_A[1];
  const vx = COVER_TL[0] - SPINE_A[0];
  const vy = COVER_TL[1] - SPINE_A[1];
  const rad = (angleDeg * Math.PI) / 180;
  const vpx = vx * Math.cos(rad) - vy * Math.sin(rad);
  const vpy = vx * Math.sin(rad) + vy * Math.cos(rad);
  const det = ux * vy - uy * vx;
  return [
    (ux * vy - vpx * uy) / det,
    (-ux * vx + vpx * ux) / det,
    (uy * vy - vpy * uy) / det,
    (-uy * vx + vpy * ux) / det,
  ];
}

function invert2x2([a, b, c, d]) {
  const det = a * d - b * c || 1;
  return [d / det, -b / det, -c / det, a / det];
}

function mul2x2([a0, b0, c0, d0], [a1, b1, c1, d1]) {
  return [
    a0 * a1 + b0 * c1,
    a0 * b1 + b0 * d1,
    c0 * a1 + d0 * c1,
    c0 * b1 + d0 * d1,
  ];
}

function rotMat(deg) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, -s, s, c];
}

function decompose2x2([a, b, c, d]) {
  const sx = Math.hypot(a, c);
  const rot = Math.atan2(c, a);
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const p = b * cr + d * sr;
  const q = -b * sr + d * cr;
  return {
    rotate: (rot * 180) / Math.PI,
    skewX: (Math.atan2(p, q) * 180) / Math.PI,
    scaleX: sx,
    scaleY: q,
  };
}

function apply2x2([a, b, c, d], pt, piv) {
  const x = pt[0] - piv[0];
  const y = pt[1] - piv[1];
  return [piv[0] + a * x + b * y, piv[1] + c * x + d * y];
}

function rotPt(pt, piv, deg) {
  const r = (deg * Math.PI) / 180;
  const x = pt[0] - piv[0];
  const y = pt[1] - piv[1];
  return [piv[0] + x * Math.cos(r) - y * Math.sin(r), piv[1] + x * Math.sin(r) + y * Math.cos(r)];
}

function wrapDeg(deg) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function solveRightArmIK(shoulderWorld, gripWorld) {
  const dx = gripWorld[0] - shoulderWorld[0];
  const dy = gripWorld[1] - shoulderWorld[1];
  const d = Math.max(10, Math.min(Math.hypot(dx, dy), ARM_L1 + ARM_L2 - 0.1));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (ARM_L1 * ARM_L1 + d * d - ARM_L2 * ARM_L2) / (2 * ARM_L1 * d)));
  const a1 = baseAng - Math.acos(cosA);
  const ex = shoulderWorld[0] + ARM_L1 * Math.cos(a1);
  const ey = shoulderWorld[1] + ARM_L1 * Math.sin(a1);
  const a2 = Math.atan2(gripWorld[1] - ey, gripWorld[0] - ex);
  return { a1Deg: (a1 * 180) / Math.PI, a2Deg: (a2 * 180) / Math.PI };
}

const IK_REST = solveRightArmIK(RIGHT_SHOULDER, COVER_GRIP);

function solveLeftArmIK(shoulderWorld, tipWorld) {
  const dx = tipWorld[0] - shoulderWorld[0];
  const dy = tipWorld[1] - shoulderWorld[1];
  const d = Math.max(10, Math.min(Math.hypot(dx, dy), LEFT_ARM_L1 + LEFT_ARM_L2 - 0.1));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(
    -1,
    Math.min(1, (LEFT_ARM_L1 * LEFT_ARM_L1 + d * d - LEFT_ARM_L2 * LEFT_ARM_L2) / (2 * LEFT_ARM_L1 * d))
  );
  // Left elbow bends outward-right (smaller screen-space angle -> baseAng - acos)
  const a1 = baseAng - Math.acos(cosA);
  const ex = shoulderWorld[0] + LEFT_ARM_L1 * Math.cos(a1);
  const ey = shoulderWorld[1] + LEFT_ARM_L1 * Math.sin(a1);
  const a2 = Math.atan2(tipWorld[1] - ey, tipWorld[0] - ex);
  return { a1Deg: (a1 * 180) / Math.PI, a2Deg: (a2 * 180) / Math.PI };
}

const LEFT_IK_REST = solveLeftArmIK(LEFT_SHOULDER, LEFT_HAND_TIP);

function buildMaskMover(doc, pivot, polygon) {
  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${pivot[0]}, ${pivot[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-pivot[0]}, ${-pivot[1]})`);
  if (polygon) {
    const poly = doc.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
    poly.setAttribute("fill", "#000000");
    inner.append(poly);
  }
  mover.append(inner);
  outer.append(mover);
  return { outer, mover, inner };
}

function makeMask(doc, defs, id, w, h) {
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", "0");
  mask.setAttribute("y", "0");
  mask.setAttribute("width", String(w));
  mask.setAttribute("height", String(h));
  const bg = doc.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(w));
  bg.setAttribute("height", String(h));
  bg.setAttribute("fill", "#ffffff");
  mask.append(bg);
  defs.append(mask);
  return mask;
}

function wrapChildWithStaticMask(doc, defs, childOuter, parentInner, maskId, polygon, w, h) {
  if (!childOuter || childOuter.parentElement !== parentInner) return;
  const mask = makeMask(doc, defs, maskId, w, h);
  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  mask.append(poly);
  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${maskId})`);
  parentInner.insertBefore(holder, childOuter);
  holder.append(childOuter);
}

/**
 * Mount theme-neutral pure-black-on-white SVG occlusion masks (strictly guarded for Node dry-runs):
 * 1) Base & back layer behind the cover, the leaning torso and both jointed arms
 * 2) The whole person behind the right half of the cover, where the sleeve passes it
 * 3) The chest behind the open book, and both shoulder continuations inside the torso
 * 4) Both elbow continuations inside their upper arms
 * 5) The top edge of the cover behind the fold of the ribbon
 */
function mountOcclusionMasks(stage) {
  const doc = stage?.svg?.ownerDocument;
  const defs = stage?.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const backLayer = stage.svg.querySelector?.('[data-layer-order="back"]');
  const out = {
    coverMasks: [],
    torsoMasks: [],
    leftUpperMasks: [],
    leftForearmMasks: [],
  };

  // 1) Base & back layer occluder: binder cover + hierarchical torso -> left-upper -> left-forearm
  if (baseLayer) {
    const id = `oi-recents-base-occ-${++recentsCanvasUid}`;
    const mask = makeMask(doc, defs, id, stage.width, stage.height);
    const coverPart = buildMaskMover(doc, SPINE_A, COVER_OCCLUDER);
    const torsoPart = buildMaskMover(doc, TORSO_PIVOT, TORSO_OCCLUDER);
    const leftUpPart = buildMaskMover(doc, LEFT_SHOULDER, LEFT_UPPER_OCCLUDER);
    const leftFoPart = buildMaskMover(doc, LEFT_ELBOW, LEFT_FOREARM_OCCLUDER);
    const rightUpPart = buildMaskMover(doc, RIGHT_SHOULDER, RIGHT_UPPER_OCCLUDER);
    const rightFoPart = buildMaskMover(doc, RIGHT_ELBOW, RIGHT_FOREARM_OCCLUDER);
    leftUpPart.inner.append(leftFoPart.outer);
    rightUpPart.inner.append(rightFoPart.outer);
    torsoPart.inner.append(leftUpPart.outer, rightUpPart.outer);
    mask.append(coverPart.outer, torsoPart.outer);
    baseLayer.setAttribute("mask", `url(#${id})`);
    if (backLayer) backLayer.setAttribute("mask", `url(#${id})`);
    out.coverMasks.push(coverPart.mover);
    out.rightUpperMask = rightUpPart.mover;
    out.rightForearmMask = rightFoPart.mover;
    out.torsoMasks.push(torsoPart.mover);
    out.leftUpperMasks.push(leftUpPart.mover);
    out.leftForearmMasks.push(leftFoPart.mover);
  }

  // 2) The right sleeve passes behind the open cover. The mask is in the space of the stage, around the whole person.
  const personOuter = stage.actors.get("person-torso")?.parentElement;
  if (personOuter?.parentElement) {
    const id = `oi-recents-cover-over-arm-${++recentsCanvasUid}`;
    const mask = makeMask(doc, defs, id, stage.width, stage.height);
    const coverPart = buildMaskMover(doc, SPINE_A, COVER_OVER_ARM_OCCLUDER);
    mask.append(coverPart.outer);
    const holder = doc.createElementNS(SVG_NS, "g");
    holder.setAttribute("mask", `url(#${id})`);
    personOuter.parentElement.insertBefore(holder, personOuter);
    holder.append(personOuter);
    out.coverMasks.push(coverPart.mover);
  }

  // 3) Person-torso internal masks: chest tucked behind open book + shoulder seam masks + torso-back-bridge mask
  const torsoMover = stage.actors.get("person-torso");
  const torsoInner = torsoMover?.firstElementChild;
  if (torsoInner) {
    const ownNodes = [...torsoInner.children].filter(
      (ch) => !ch.hasAttribute?.("data-actor") && !ch.hasAttribute?.("data-extra-wrap")
    );
    if (ownNodes.length) {
      const id = `oi-recents-chest-occ-${++recentsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const invBook = buildMaskMover(doc, TORSO_PIVOT, OPEN_BOOK_OCCLUDER);
      mask.append(invBook.outer);
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${id})`);
      torsoInner.insertBefore(holder, ownNodes[0]);
      for (const n of ownNodes) holder.append(n);
      out.chestInvMask = invBook.mover;
    }

    // The back line shows only where the sleeve has left it.
    const backLineOuter = stage.actors.get("torso-back-line")?.parentElement;
    if (backLineOuter?.parentElement === torsoInner) {
      const id = `oi-recents-back-line-${++recentsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const upPart = buildMaskMover(doc, LEFT_SHOULDER, LEFT_UPPER_OCCLUDER);
      mask.append(upPart.outer);
      backLineOuter.setAttribute("mask", `url(#${id})`);
      out.leftUpperMasks.push(upPart.mover);
    }

    const rightUpperOuter = stage.actors.get("right-upper-arm")?.parentElement;
    wrapChildWithStaticMask(
      doc,
      defs,
      rightUpperOuter,
      torsoInner,
      `oi-recents-rsh-occ-${++recentsCanvasUid}`,
      TORSO_SHOULDER_OCCLUDER,
      stage.width,
      stage.height
    );

    const leftUpperOuter = stage.actors.get("left-upper-arm")?.parentElement;
    wrapChildWithStaticMask(
      doc,
      defs,
      leftUpperOuter,
      torsoInner,
      `oi-recents-lsh-occ-${++recentsCanvasUid}`,
      TORSO_LEFT_SH_OCCLUDER,
      stage.width,
      stage.height
    );
  }

  // 4) Right-upper-arm & left-upper-arm elbow seam masks
  const rightUpperInner = stage.actors.get("right-upper-arm")?.firstElementChild;
  if (rightUpperInner) {
    const rightForeOuter = stage.actors.get("right-forearm-hand")?.parentElement;
    wrapChildWithStaticMask(
      doc,
      defs,
      rightForeOuter,
      rightUpperInner,
      `oi-recents-rel-occ-${++recentsCanvasUid}`,
      UPPER_ARM_OCCLUDER,
      stage.width,
      stage.height
    );
  }

  const leftUpperInner = stage.actors.get("left-upper-arm")?.firstElementChild;
  if (leftUpperInner) {
    const leftForeOuter = stage.actors.get("left-forearm-hand")?.parentElement;
    wrapChildWithStaticMask(
      doc,
      defs,
      leftForeOuter,
      leftUpperInner,
      `oi-recents-lel-occ-${++recentsCanvasUid}`,
      LEFT_UPPER_ELBOW_OCCLUDER,
      stage.width,
      stage.height
    );
  }

  // 5) Cover top-edge bridge occluded behind the swinging silk ribbon fold
  const coverBridge = stage.extras.get("cover-top-bridge");
  const coverBridgeOuter = coverBridge?.parentElement?.parentElement?.parentElement;
  if (coverBridgeOuter) {
    const id = `oi-recents-rib-occ-${++recentsCanvasUid}`;
    const mask = makeMask(doc, defs, id, stage.width, stage.height);
    const ribPart = buildMaskMover(doc, RIBBON_PIVOT, RIBBON_OCCLUDER);
    mask.append(ribPart.outer);
    coverBridgeOuter.setAttribute("mask", `url(#${id})`);
    out.ribbonLocalMask = ribPart.mover;
  }

  return out;
}

function animateExtraOpacity(ctx, name, opFn, duration) {
  const pathEl = ctx.extra(name);
  if (!pathEl) return;
  const steps = Math.max(4, Math.round(duration / PHYSICS_STEP_MS));
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * duration;
    frames.push({
      offset: i / steps,
      opacity: Number(clamp01(opFn(t)).toFixed(4)),
    });
  }
  ctx.waapi(pathEl, frames, { duration, easing: "linear", fill: "forwards" });
}

/** Move every edge of a polygon out by `by`. */
function grown(polygon, by) {
  const n = polygon.length;
  const area = polygon.reduce((all, [x, y], i) => all + x * polygon[(i + 1) % n][1] - polygon[(i + 1) % n][0] * y, 0);
  const side = area > 0 ? 1 : -1;
  const normal = ([ax, ay], [bx, cy]) => {
    const len = Math.hypot(bx - ax, cy - ay) || 1;
    return [(side * (cy - ay)) / len, (side * (ax - bx)) / len];
  };
  return polygon.map((pt, i) => {
    const [a, b] = [normal(polygon[(i + n - 1) % n], pt), normal(pt, polygon[(i + 1) % n])];
    const [mx, my] = [a[0] + b[0], a[1] + b[1]];
    const k = by / Math.max(0.5, (mx * mx + my * my) / 2);
    return [Number((pt[0] + mx * k).toFixed(2)), Number((pt[1] + my * k).toFixed(2))];
  });
}

/** Each cut takes a hair more than the base gives up, so no soft edge shows between two parts at rest. */
const withOverlap = (cuts) =>
  cuts.map((cut) => (cut.polygon ? { ...cut, polygon: grown(cut.polygon, 0.6), baseExcludePolygon: cut.baseExcludePolygon ?? cut.polygon } : cut));

/** The strokes that bridge the joints show only while the joints move. At rest, only the drawn ink is there. */
function showBridgesInMotion(stage, ctx) {
  for (const { inner } of stage.frames?.values?.() ?? []) {
    for (const node of inner?.children ?? []) {
      if (!node.getAttribute("stroke") || node.style.opacity) continue;
      const frames = [[0, 0], [90, 1], [DURATION - 90, 1], [DURATION, 0]].map(([at, opacity]) => ({ offset: at / DURATION, opacity }));
      ctx.waapi(node, frames, { duration: DURATION, easing: "linear", fill: "forwards" });
    }
  }
}

export default {
  key: "ink/recents-canvas",
  style: "ink",
  name: "recents-canvas",
  id: "A17",
  title: "Return to a project",
  src: "artwork/recents-canvas-v2.svg",
  format: "canvas",
  rung: 1,
  rungWhy:
    "Act with what is already drawn (L-31): the seated reader, the bookmarked cover and the ribbon tell the return to a project. The cover opens around its drawn spine, the ribbon follows late, and the free hand finds the next task. The papers stay where they lie.",
  means:
    "A seated reader spots the ribbon, grips the cover and braces a palm on the page. The cover opens wider around its spine and the ribbon swings after it while the palm smooths the page to its outer edge. The reader leans across to the first line of the checklist, stops there and nods. Then the hand comes home around the book, and the cover rises to its reading angle with one last swing of the ribbon.",
  says:
    "The reader opens the bookmarked cover wider, smooths the page and reaches across to the next item on the checklist, then brings the cover home as the ribbon swings to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the seated person, bookmarked project binder, notched silk ribbon, folder rack, loose working pages, and open notebook stay legible with motion off.",
  beats: [
    { at: 0, label: "The reader sits behind the open project with one hand on the cover and one on the page" },
    { at: 640, label: "Anticipation: the eye finds the ribbon, the cover lifts a little and the palm braces the page" },
    { at: 1480, label: "The cover opens outwards around the spine, and the ribbon stays behind for a moment" },
    { at: 2360, label: "The cover is wide open; the ribbon swings down while the palm smooths the page outwards" },
    { at: 3260, label: "Discovery: the reader leans across and the hand stops above the first line of the checklist" },
    { at: 3920, label: "A small nod, and the hand returns around the outside of the book" },
    { at: 4560, label: "The cover rises to its reading angle and the ribbon overshoots once" },
    { at: 5600, label: "Hands, cover, ribbon and eye are back at the drawn pose" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      {
        // The eye leads every look by a few frames.
        name: "person-eye",
        islands: [54],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Upright bookmarked project binder cover + interior diagram card (#7, #15, #16).
        name: "binder-cover",
        fromIsland: 0,
        polygon: POLY_BINDER_COVER,
        baseExcludePolygon: POLY_BINDER_COVER_BASE_EXCLUDE,
        includeIslands: [7, 15, 16],
        pivot: SPINE_A,
        layer: "front",
      },
      {
        // Skeletal child notched silk ribbon bookmark mounted directly inside binder-cover.
        name: "ribbon-bookmark",
        parent: "binder-cover",
        fromIsland: 0,
        polygon: POLY_RIBBON,
        baseExcludePolygon: POLY_RIBBON,
        pivot: RIBBON_PIVOT,
        layer: "front",
      },
      {
        // Seated person's torso, carved cleanly clear of the stationary chair backrest,
        // back-right desk edge, flat open book, and both articulated 2-link arms.
        name: "person-torso",
        fromIsland: 0,
        polygon: POLY_TORSO,
        baseExcludePolygon: POLY_TORSO_BASE_EXCLUDE,
        // The shoulder line under the jaw, and the side of the chest behind the open book.
        attachPaths: [
          { d: "M 874 331 Q 892 322.4 913 322.2", strokeWidth: 7.4 },
          { d: "M 871 478 L 868 516", strokeWidth: 7.4 },
        ],
        pivot: TORSO_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (hair, face, ear, neck + eye #54), pivoting cleanly in the neck.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_HEAD,
        baseExcludePolygon: POLY_HEAD_BASE_EXCLUDE,
        attachPaths: [
          {
            d: "M 888,319.4 Q 902,321.4 918,320.6",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 6.6,
            strokeLinecap: "round",
          },
          {
            d: "M 917,319 L 919,330",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7,
            strokeLinecap: "round",
          },
          {
            d: "M 970,302 L 976,317",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7,
            strokeLinecap: "round",
          },
        ],
        pivot: HEAD_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child left upper arm pivoting at the left shoulder for the sweeping page layout.
        name: "left-upper-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_LEFT_UPPER,
        baseExcludePolygon: POLY_LEFT_UPPER_BASE_EXCLUDE,
        // Deep round-capped shoulder continuation tucked inside person-torso and masked by
        // TORSO_LEFT_SH_OCCLUDER for 0.00% rest delta and seamless forward shoulder reach.
        attachPaths: [
          {
            d: "M 1074.4,398 Q 1066,370 1050,344 Q 1034,326 1012,318",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
        ],
        pivot: LEFT_SHOULDER,
        layer: "front",
      },
      {
        // Skeletal grandchild left forearm, cuff & hand mounted inside left-upper-arm.
        name: "left-forearm-hand",
        parent: "left-upper-arm",
        fromIsland: 0,
        polygon: POLY_LEFT_FOREARM,
        baseExcludePolygon: POLY_LEFT_FOREARM_BASE_EXCLUDE,
        // Concentric round-capped inner-elbow & outer-elbow continuations around LEFT_ELBOW [1050, 498],
        // strictly masked inside LEFT_UPPER_ELBOW_OCCLUDER for 0.00% rest delta and zero elbow spike.
        attachPaths: [
          {
            d: "M 1002,477 Q 1010,475 1016,474 Q 1024,467 1032,463",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 6.4,
            strokeLinecap: "round",
          },
          {
            d: "M 1020,548 Q 1050,546 1078,535 Q 1094,521 1096,498",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 6.6,
            strokeLinecap: "round",
          },
        ],
        pivot: LEFT_ELBOW,
        layer: "front",
      },
      {
        // Skeletal child right upper arm (shoulder to elbow crease), driven by exact 2-link IK.
        name: "right-upper-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_RIGHT_UPPER,
        baseExcludePolygon: POLY_RIGHT_UPPER_BASE_EXCLUDE,
        // Deep round-capped shoulder-top & armpit continuations (>= 36px into person-torso interior),
        // masked cleanly by TORSO_SHOULDER_OCCLUDER for 0.00% rest delta and 100% sealed rotation.
        attachPaths: [
          {
            d: "M 858,340 Q 874,331 894,324 L 916,321",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
          {
            d: "M 848,442 Q 868,431 888,425 Q 902,422 918,420",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
        ],
        pivot: RIGHT_SHOULDER,
        layer: "front",
      },
      {
        // Skeletal grandchild right forearm, cuff & gripping hand mounted inside right-upper-arm.
        name: "right-forearm-hand",
        parent: "right-upper-arm",
        fromIsland: 0,
        polygon: POLY_RIGHT_FORE_HAND,
        baseExcludePolygon: POLY_RIGHT_FORE_HAND_BASE_EXCLUDE,
        // Deep round-capped inner-elbow & outer-elbow continuations (>= 32px into right-upper-arm),
        // masked cleanly by UPPER_ARM_OCCLUDER for 0.00% rest delta and zero elbow stub/kink.
        attachPaths: [
          {
            d: "M 776,360 Q 788,371 798,374 Q 814,375 828,368",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.2,
            strokeLinecap: "round",
          },
          {
            d: "M 774,455 Q 796,460 818,455 L 832,448",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.2,
            strokeLinecap: "round",
          },
        ],
        pivot: RIGHT_ELBOW,
        layer: "front",
      },
    ]),
    extras: [
      {
        // Rest-hidden top-edge bridge on binder-cover revealed cleanly behind the swinging silk ribbon.
        name: "cover-top-bridge",
        parent: "binder-cover",
        d: "M 534,368.6 L 584,350.6 M 540,374.2 L 584,360.6",
        strokeWidth: 3.8,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: RIBBON_PIVOT,
        layer: "back",
      },
      {
        // Rest-hidden open flat right binder page corner aligned seamlessly with base's top border
        // (centerline slope 0.1636 through (884, 501.8) -> (944, 511.6)) and right page edge
        // ((944, 511.6) -> (901, 558)), plus closed outer thickness corner ((944, 511.6) -> (947, 516.5) -> (921, 557)).
        name: "open-book-right-edge-bridge",
        d: "M 894,503.5 L 944,511.6 L 901,558 M 944,511.6 L 947,516.5 L 921,557",
        strokeWidth: 4.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        initialOpacity: 0,
        pivot: [924, 532],
        layer: "back",
      },
      {
        // Her back, hidden under the left sleeve until the arm reaches forward.
        name: "torso-back-line",
        parent: "person-torso",
        d: "M 1070,388 Q 1086,440 1086,500 Q 1085,526 1079,546",
        strokeWidth: 7,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [0, 0],
        layer: "back",
      },
      {
        // The underside of the elbow, stretched between its two moving ends.
        name: "elbow-under",
        parent: "person-torso",
        d: "M 1060,542.8 L 1018,547.6",
        strokeWidth: 6.2,
        strokeLinecap: "round",
        pivot: ELBOW_UNDER_UPPER,
        layer: "front",
      },
      {
        // The corner of the drawn box on the page, hidden under the fingertips at rest.
        name: "page-box-bridge",
        d: "M 884 522.4 L 896 524.8 L 880 545",
        strokeWidth: 3,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        initialOpacity: 0,
        pivot: [888, 534],
        layer: "back",
      },
      {
        // The left edge of the chair back, hidden under the drawn sleeve at rest.
        name: "chair-back-bridge",
        d: "M 1088,402.4 Q 1079,400 1080.5,409 L 1093,460 L 1100.5,506 L 1107.6,547",
        strokeWidth: 7.4,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [1060, 400],
        layer: "back",
      },
      {
        // Rest-hidden back-right desk edge continuation revealed behind her lower back.
        name: "desk-back-right-bridge",
        d: "M 1118,550.6 L 1084,545.4",
        strokeWidth: 4.8,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [1090, 546],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    showBridgesInMotion(stage, ctx);

    // Poses at the extremes, with a C2 ease between them, so no part stops on the way.
    const pose = (points) => keys(points, "cinematic");

    // -------------------------------------------------------------------------
    // The seated lean: a breath in, over the book, across to the checklist, and back into the chair.
    // -------------------------------------------------------------------------
    const torsoRot = pose([[0, 0], [660, 1.7], [2260, -6.5], [3260, -12.6], [3640, -12.6], [4900, 0.9], [5460, 0]]);
    const torsoTrack = { rotate: torsoRot };
    ctx.track("person-torso", torsoTrack, DURATION);

    // -------------------------------------------------------------------------
    // The cover: a 2 deg lift, a weighted opening, and a slower lift home. Both spine corners stay in place.
    // -------------------------------------------------------------------------
    const coverDegAt = pose([[0, 0], [640, 2], [2360, COVER_OPEN_DEG], [3640, COVER_OPEN_DEG], [5080, 0]]);
    const coverMatAt = (ms) => solveHingeMatrix(coverDegAt(ms));
    const coverDecAt = (ms) => decompose2x2(coverMatAt(ms));
    const coverTrack = {
      rotate: (ms) => coverDecAt(ms).rotate,
      skewX: (ms) => coverDecAt(ms).skewX,
      scaleX: (ms) => coverDecAt(ms).scaleX,
      scaleY: (ms) => coverDecAt(ms).scaleY,
    };
    ctx.track("binder-cover", coverTrack, DURATION);

    // The right hand stays on the corner of the cover: shoulder and elbow are solved from the lean and the hinge.
    const armAnglesAt = (ms) => {
      const tDeg = torsoRot(ms);
      const ik = solveRightArmIK(rotPt(RIGHT_SHOULDER, TORSO_PIVOT, tDeg), apply2x2(coverMatAt(ms), COVER_GRIP, SPINE_A));
      const upWorld = wrapDeg(ik.a1Deg - IK_REST.a1Deg);
      const foWorld = wrapDeg(ik.a2Deg - IK_REST.a2Deg);
      return { upRel: wrapDeg(upWorld - tDeg), foRel: wrapDeg(foWorld - upWorld) };
    };
    const rightUpperTrack = { rotate: (ms) => armAnglesAt(ms).upRel };
    const rightForearmTrack = { rotate: (ms) => armAnglesAt(ms).foRel };
    ctx.track("right-upper-arm", rightUpperTrack, DURATION);
    ctx.track("right-forearm-hand", rightForearmTrack, DURATION);

    // The ribbon hangs in the room, not in the cover: 90 ms late, with one clear swing after each move of the cover.
    // Its loose end is 60 ms later still, which bends it.
    const ribbonWorldDeg = (ms) =>
      -0.45 * coverDegAt(ms - 90) +
      loopPendulum(ms, { peak: 12, period: 700, decay: 0.42, at: 1160, dur: 2000 }) +
      loopPendulum(ms, { peak: -12.5, period: 700, decay: 0.4, at: 3980, dur: 1400 });
    const ribbonLocalDecAt = (ms) => {
      const bend = Math.tan((0.5 * (ribbonWorldDeg(ms) - ribbonWorldDeg(ms - 60)) * Math.PI) / 180);
      return decompose2x2(mul2x2(invert2x2(coverMatAt(ms)), mul2x2(rotMat(ribbonWorldDeg(ms)), [1, bend, 0, 1])));
    };
    const ribbonTrack = {
      rotate: (ms) => ribbonLocalDecAt(ms).rotate,
      skewX: (ms) => ribbonLocalDecAt(ms).skewX,
      scaleX: (ms) => ribbonLocalDecAt(ms).scaleX,
      scaleY: (ms) => ribbonLocalDecAt(ms).scaleY,
    };
    ctx.track("ribbon-bookmark", ribbonTrack, DURATION);

    // -------------------------------------------------------------------------
    // The left hand: brace, smooth the page from the fold to the edge, reach to the checklist, come home around it.
    // -------------------------------------------------------------------------
    const handX = pose([[0, 0], [620, 7], [1420, -46], [2260, -10], [3180, -76], [3640, -76], [4480, 9], [5180, 0]]);
    const handY = pose([[0, 0], [620, 4], [1300, -2], [2300, 34], [2720, 26], [3260, 66], [3640, 66], [4300, 40], [5180, 0]]);
    const leftArmAnglesAt = (ms) => {
      const tDeg = torsoRot(ms);
      const tip = [LEFT_HAND_TIP[0] + handX(ms), LEFT_HAND_TIP[1] + handY(ms)];
      const ik = solveLeftArmIK(rotPt(LEFT_SHOULDER, TORSO_PIVOT, tDeg), tip);
      const upWorld = wrapDeg(ik.a1Deg - LEFT_IK_REST.a1Deg);
      const foWorld = wrapDeg(ik.a2Deg - LEFT_IK_REST.a2Deg);
      return { upRel: wrapDeg(upWorld - tDeg), foRel: wrapDeg(foWorld - upWorld) };
    };
    const leftUpperTrack = { rotate: (ms) => leftArmAnglesAt(ms).upRel };
    const leftForearmTrack = { rotate: (ms) => leftArmAnglesAt(ms).foRel };
    ctx.track("left-upper-arm", leftUpperTrack, DURATION);
    ctx.track("left-forearm-hand", leftForearmTrack, DURATION);

    // The link under the elbow: its length changes along the line, so the ink keeps its weight.
    const [linkX, linkY] = [ELBOW_UNDER_FORE[0] - ELBOW_UNDER_UPPER[0], ELBOW_UNDER_FORE[1] - ELBOW_UNDER_UPPER[1]];
    const elbowUnderAt = (ms) => {
      const { upRel, foRel } = leftArmAnglesAt(ms);
      const from = rotPt(ELBOW_UNDER_UPPER, LEFT_SHOULDER, upRel);
      const to = rotPt(rotPt(ELBOW_UNDER_FORE, LEFT_ELBOW, foRel), LEFT_SHOULDER, upRel);
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const scaleX = Math.sqrt(Math.max(1, dx * dx + dy * dy - linkY * linkY)) / Math.abs(linkX);
      const turn = Math.atan2(dy, dx) - Math.atan2(linkY, linkX * scaleX);
      return { x: from[0] - ELBOW_UNDER_UPPER[0], y: from[1] - ELBOW_UNDER_UPPER[1], rotate: wrapDeg((turn * 180) / Math.PI), scaleX };
    };
    ctx.track(
      "elbow-under",
      {
        x: (ms) => elbowUnderAt(ms).x,
        y: (ms) => elbowUnderAt(ms).y,
        rotate: (ms) => elbowUnderAt(ms).rotate,
        scaleX: (ms) => elbowUnderAt(ms).scaleX,
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // The look: ribbon, page, checklist, one nod, and back to the bookmark.
    // -------------------------------------------------------------------------
    ctx.track(
      "person-head",
      {
        rotate: pose([[0, 0], [560, 4], [1500, 1], [2300, -5.5], [3140, -7], [3440, -4], [3820, -11.5], [4300, 1.5], [4760, 3], [5400, 0]]),
      },
      DURATION
    );
    ctx.track(
      "person-eye",
      {
        x: pose([[0, 0], [380, -4.5], [1500, -4], [2200, -1], [2960, -4], [3700, -4], [4500, -3], [5300, 0]]),
        y: pose([[0, 0], [380, 1.5], [1500, 2.5], [2200, 5], [2960, 6.5], [3700, 6.5], [4500, 1], [5300, 0]]),
        scaleY: (ms) => 1 - loopBeat(ms, { at: 1980, out: 80, hold: 24, back: 110, amp: 0.86 }) - loopBeat(ms, { at: 3680, out: 90, hold: 130, back: 140, amp: 0.86 }),
      },
      DURATION
    );

    // Theme-neutral masks, and the drawn lines that the moving parts uncover.
    const occ = mountOcclusionMasks(stage);
    if (occ) {
      for (const m of occ.coverMasks) ctx.track(m, coverTrack, DURATION);
      if (occ.rightUpperMask) ctx.track(occ.rightUpperMask, rightUpperTrack, DURATION);
      if (occ.rightForearmMask) ctx.track(occ.rightForearmMask, rightForearmTrack, DURATION);
      for (const m of occ.torsoMasks) ctx.track(m, torsoTrack, DURATION);
      for (const m of occ.leftUpperMasks) ctx.track(m, leftUpperTrack, DURATION);
      for (const m of occ.leftForearmMasks) ctx.track(m, leftForearmTrack, DURATION);
      if (occ.chestInvMask) ctx.track(occ.chestInvMask, { rotate: (ms) => -torsoRot(ms) }, DURATION);
      if (occ.ribbonLocalMask) ctx.track(occ.ribbonLocalMask, ribbonTrack, DURATION);
    }
    const uncovered = keys([[0, 0], [15, 0], [110, 1], [DURATION - 260, 1], [DURATION - 120, 0]], "out");
    for (const name of ["cover-top-bridge", "chair-back-bridge", "desk-back-right-bridge", "open-book-right-edge-bridge", "page-box-bridge", "torso-back-line"]) {
      animateExtraOpacity(ctx, name, uncovered, DURATION);
    }
  },
};
