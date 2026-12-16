import {
  PHYSICS_STEP_MS,
  clamp01,
  go,
  swing,
  sum,
  arc,
  keys,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1720;
let recentsCanvasUid = 0;

// Exact 3D spine hinge for the bold brush-pen upright project binder cover:
// Spine runs from front outer spine corner A(565, 558) to back inner crease B(732, 480).
// Exact 2x2 affine hinge locks BOTH A and B to <0.001px drift while opening the cover
// -15 deg CCW so COVER_TL keeps 15px clearance from the stationary upright folder rack
// (scaleY = 0.900, preserving constant bold brush-pen weight, L-33).
const SPINE_A = [565, 558];
const SPINE_B = [732, 480];
const COVER_TL = [501, 381];
const COVER_GRIP = [695, 326];
const RIBBON_PIVOT = [560, 360];
const COVER_OPEN_DEG = -15;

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
const LEFT_ARM_L1 = Math.hypot(LEFT_ELBOW[0] - LEFT_SHOULDER[0], LEFT_ELBOW[1] - LEFT_SHOULDER[1]);
const LEFT_ARM_L2 = Math.hypot(LEFT_HAND_TIP[0] - LEFT_ELBOW[0], LEFT_HAND_TIP[1] - LEFT_ELBOW[1]);
const NB_PIVOT = [1043, 666];
const NB_CONTACT_LOCAL = [956, 614];
const LEFT_HAND_SETTLE = [914, 560];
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
  [1068, 384],
  [1072, 456],
  [1064, 540],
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
  [534, 362],
  [543, 377],
  [554, 440],
  [591, 429],
  [582, 356],
  [582, 344],
  [644, 326],
  [652, 336],
  [688, 331],
  [696, 332],
  [736, 478],
  [727, 483],
  [566, 558],
  [555, 559],
  [536, 501],
  [532, 485],
];

const POLY_RIBBON = [
  [531, 344],
  [583, 344],
  [591, 429],
  [554, 440],
  [543, 377],
  [534, 362],
];

// Seated person's torso (collar, chest, upper left shoulder cap), carved cleanly clear of
// left-upper-arm, left-forearm-hand, and stationary chair/open flat binder top border.
const POLY_TORSO = [
  [876, 316],
  [918, 316],
  [945, 326],
  [974, 304],
  [1024, 304],
  [1066, 346],
  [1078, 388],
  [1004, 396],
  [1004, 462],
  [995, 474],
  [956, 496],
  [920, 497],
  [906, 499],
  [872, 494],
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
  [918, 316],
  [856, 316],
  [788, 286],
];

// Extends 1.5px into adjacent moving POLY_TORSO/POLY_RIGHT_UPPER along the internal neck/chin cut
// so Chromium's anti-aliased base SVG mask never leaves a subpixel hairline along y=316 or y=304.
const POLY_HEAD_BASE_EXCLUDE = [
  [788, 150],
  [1035, 150],
  [1035, 305.5],
  [974, 305.5],
  [945, 327.5],
  [918, 317.5],
  [856, 317.5],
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
  [903, 506],
  [920, 497],
  [956, 496],
  [995, 474],
  [1004, 462],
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
  [903, 506],
  [920, 497],
  [956, 496],
  [995, 472.5],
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
  [886, 543],
  [884, 535],
  [885, 528],
  [890, 520],
  [894, 512],
];

const POLY_RIGHT_UPPER = [
  [796, 336],
  [876, 316],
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
  [730, 460],
  [696, 332],
  [688, 331],
  [652, 336],
  [644, 326],
  [628, 326],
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
 * 1) Base & back layer occluded behind opening binder cover, leaning torso, and 2-link left arm/hand
 * 2) Working sheets & right notebook occluded behind the sweeping left forearm & hand (zero bleed-through!)
 * 3) Person-torso's own ink occluded behind the stationary flat open book
 * 4) Person-torso's rest-hidden torso-back-bridge occluded behind the swinging left upper arm
 * 5) Right-upper-arm & left-upper-arm shoulder continuations occluded inside person-torso
 * 6) Right-forearm-hand & left-forearm-hand elbow continuations occluded inside their parent upper arms
 * 7) Binder-cover's rest-hidden top-edge bridge occluded behind the swinging silk ribbon fold
 */
function mountOcclusionMasks(stage) {
  const doc = stage?.svg?.ownerDocument;
  const defs = stage?.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const backLayer = stage.svg.querySelector?.('[data-layer-order="back"]');
  const out = {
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
    leftUpPart.inner.append(leftFoPart.outer);
    torsoPart.inner.append(leftUpPart.outer);
    mask.append(coverPart.outer, torsoPart.outer);
    baseLayer.setAttribute("mask", `url(#${id})`);
    if (backLayer) backLayer.setAttribute("mask", `url(#${id})`);
    out.coverBaseMask = coverPart.mover;
    out.torsoMasks.push(torsoPart.mover);
    out.leftUpperMasks.push(leftUpPart.mover);
    out.leftForearmMasks.push(leftFoPart.mover);
  }

  // 2) Occlude foreground open notebook (notebook-right) cleanly behind the sweeping left hand
  const paperMaskId = `oi-recents-hand-over-papers-${++recentsCanvasUid}`;
  const paperMask = makeMask(doc, defs, paperMaskId, stage.width, stage.height);
  const pTorso = buildMaskMover(doc, TORSO_PIVOT, null);
  const pLeftUp = buildMaskMover(doc, LEFT_SHOULDER, null);
  const pLeftFo = buildMaskMover(doc, LEFT_ELBOW, LEFT_FOREARM_OCCLUDER);
  pLeftUp.inner.append(pLeftFo.outer);
  pTorso.inner.append(pLeftUp.outer);
  paperMask.append(pTorso.outer);
  out.torsoMasks.push(pTorso.mover);
  out.leftUpperMasks.push(pLeftUp.mover);
  out.leftForearmMasks.push(pLeftFo.mover);

  const notebookOuter = stage.actors.get("notebook-right")?.parentElement;
  if (notebookOuter?.parentElement) {
    const holder = doc.createElementNS(SVG_NS, "g");
    holder.setAttribute("mask", `url(#${paperMaskId})`);
    notebookOuter.parentElement.insertBefore(holder, notebookOuter);
    holder.append(notebookOuter);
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
    "Act with what is already drawn (L-31): a calm, critically damped seated reopening sequence with 100% physical contact and complete closure—warm forward torso lean as her articulated right arm hinges the spine-locked bookmarked binder smoothly open while its silk ribbon settles in one weighted swing, an articulated 2-link IK left arm sweeping across the desk to plant squarely on the open working notebook and slide it neatly into place, followed by true closure as her left hand relaxes back beside the page, her torso eases into comfortable seated focus, and her head settles in a quiet downward look.",
  means:
    "A seated person calmly reopening a bookmarked project at a studio desk: they lean warmly forward as their right arm hinges the upright binder cover smoothly open and its silk ribbon settles in one weighted swing, then sweep their left hand onto the open notebook to guide it neatly into place before relaxing their hand back beside the page and settling into quiet, focused posture.",
  says:
    "The seated person leans forward to hinge the bookmarked binder smoothly open while its silk ribbon settles in one calm swing, guides the open notebook neatly into place with her left hand, then relaxes her hand back beside the page into quiet seated focus.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the seated person, bookmarked project binder, notched silk ribbon, folder rack, loose working pages, and open notebook stay legible with motion off.",
  beats: [
    {
      at: 0,
      label: "Beat 1 Calm Binder Open (0-46%): seated person leans warmly forward from the lower back (-9.8 deg) as her 2-link IK right arm hinges the upright bookmarked binder smoothly open (-15 deg, both spine corners locked, critically damped weight)",
    },
    {
      at: 120,
      label: "Silk ribbon follow-through: child notched silk ribbon bookmark trails smoothly from inertia on the opening cover and settles into gravity hang with one calm weighted swing (1.35 damped cycles)",
    },
    {
      at: 440,
      label: "Beat 2 Causal Left-Hand Page Layout (26-65%): articulated 2-link IK left arm sweeps across the desk, plants fingertips squarely on the open working notebook (640ms), and slides it neatly inward (-34px, +3.2 deg) in continuous physical contact while untouched sheets stay still",
    },
    {
      at: 1110,
      label: "Beat 3 True Closure (65-95%): left hand releases the notebook and glides calmly back to a natural bent-elbow resting pose beside the page, torso eases softly back (-8.0 deg) into comfortable seated focus, and head settles in a quiet downward look over the ready workspace",
    },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      {
        // Right foreground open working notebook with pen + interior text lines (12 islands)
        name: "notebook-right",
        islands: [1, 14, 17, 18, 23, 27, 28, 31, 32, 33, 46, 49],
        pivot: NB_PIVOT,
        layer: "front",
      },
    ],
    cuts: [
      {
        // Upright bookmarked project binder cover + interior diagram card (#7, #15, #16).
        name: "binder-cover",
        fromIsland: 0,
        polygon: POLY_BINDER_COVER,
        baseExcludePolygon: POLY_BINDER_COVER,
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
        baseExcludePolygon: POLY_TORSO,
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
        includeIslands: [54],
        attachPaths: [
          {
            d: "M 917,315 L 919,330",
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
            d: "M 1077,396 Q 1068,366 1050,340 Q 1034,324 1012,316",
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
            d: "M 1002,477 Q 1010,475 1016,474 Q 1030,460 1050,456",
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
        baseExcludePolygon: POLY_RIGHT_UPPER,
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
        baseExcludePolygon: POLY_RIGHT_FORE_HAND,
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
    ],
    extras: [
      {
        // Rest-hidden top-edge bridge on binder-cover revealed cleanly behind the swinging silk ribbon.
        name: "cover-top-bridge",
        parent: "binder-cover",
        d: "M 534,369 L 584,355 M 538,375 L 584,361",
        strokeWidth: 4.5,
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
        // Rest-hidden chair backrest upper-left continuation revealed behind her leaning back.
        name: "chair-back-bridge",
        d: "M 1082,402 Q 1046,396 1004,392",
        strokeWidth: 6.5,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [1060, 400],
        layer: "back",
      },
      {
        // Rest-hidden back-right desk edge continuation revealed behind her lower back.
        name: "desk-back-right-bridge",
        d: "M 1116,552 L 1026,538",
        strokeWidth: 6.0,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [1090, 546],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    // -------------------------------------------------------------------------
    // BEAT 1 (0..790ms, 0..46%): Calm Forward Lean + Spine-Locked Binder Open
    // -------------------------------------------------------------------------
    // Critically damped forward torso lean (-9.8 deg by 790ms) from the lower back,
    // then easing gently back (+1.8 deg -> -8.0 deg) during Beat 3 into comfortable
    // seated focus. Zero stacked sine waves or backward anticipation jerk.
    const torsoRot = sum(
      go(-9.8, { at: 0, spring: { freq: 0.92, zeta: 0.94 }, within: 790 }),
      go(1.8, { at: 1080, spring: { freq: 1.05, zeta: 0.95 }, within: 560 })
    );
    const torsoTrack = { rotate: torsoRot };
    ctx.track("person-torso", torsoTrack, DURATION);

    // Spine-locked upright binder cover hinges smoothly open to -15.0 deg with
    // critically damped weight (both spine corners A & B locked to <0.001px drift).
    const coverDegAt = go(COVER_OPEN_DEG, {
      at: 0,
      spring: { freq: 0.96, zeta: 0.93 },
      within: 790,
    });
    const coverMatAt = (ms) => solveHingeMatrix(coverDegAt(ms));
    const coverDecAt = (ms) => decompose2x2(coverMatAt(ms));

    const coverTrack = {
      rotate: (ms) => coverDecAt(ms).rotate,
      skewX: (ms) => coverDecAt(ms).skewX,
      scaleX: (ms) => coverDecAt(ms).scaleX,
      scaleY: (ms) => coverDecAt(ms).scaleY,
    };
    ctx.track("binder-cover", coverTrack, DURATION);

    // Exact 2-link analytical IK for the right arm (person-torso -> right-upper-arm -> right-forearm-hand)
    // hinging the binder cover open, then gently relaxing at the elbow as the torso eases back
    // into seated focus while her fingers rest comfortably on the opened cover's top corner.
    const armAnglesAt = (ms) => {
      if (ms <= 0) return { upRel: 0, foRel: 0 };
      const tDeg = torsoRot(ms);
      const shW = rotPt(RIGHT_SHOULDER, TORSO_PIVOT, tDeg);
      const gripW = apply2x2(coverMatAt(ms), COVER_GRIP, SPINE_A);
      const ik = solveRightArmIK(shW, gripW);
      const upWorld = wrapDeg(ik.a1Deg - IK_REST.a1Deg);
      const foWorld = wrapDeg(ik.a2Deg - IK_REST.a2Deg);
      return {
        upRel: wrapDeg(upWorld - tDeg),
        foRel: wrapDeg(foWorld - upWorld),
      };
    };

    ctx.track(
      "right-upper-arm",
      { rotate: (ms) => armAnglesAt(ms).upRel },
      DURATION
    );
    ctx.track(
      "right-forearm-hand",
      { rotate: (ms) => armAnglesAt(ms).foRel },
      DURATION
    );

    // Overlapping Follow-Through (120..1080ms):
    // Child notched silk ribbon trails smoothly from inertia on the opening cover and
    // settles into a natural gravity hang with ONE calm weighted swing (1.35 damped cycles).
    const ribbonWorldDeg = sum(
      go(8.5, { at: 140, spring: { freq: 0.95, zeta: 0.9 }, within: 940 }),
      swing({ peak: -11.5, period: 640, decay: 0.38, cycles: 1.35, at: 120 })
    );
    const ribbonLocalDecAt = (ms) =>
      decompose2x2(mul2x2(invert2x2(coverMatAt(ms)), rotMat(ribbonWorldDeg(ms))));

    const ribbonTrack = {
      rotate: (ms) => ribbonLocalDecAt(ms).rotate,
      skewX: (ms) => ribbonLocalDecAt(ms).skewX,
      scaleX: (ms) => ribbonLocalDecAt(ms).scaleX,
      scaleY: (ms) => ribbonLocalDecAt(ms).scaleY,
    };
    ctx.track("ribbon-bookmark", ribbonTrack, DURATION);

    // -------------------------------------------------------------------------
    // BEAT 2 (380..1110ms, 22..65%): Causal 2-Link IK Left-Hand Notebook Layout
    // -------------------------------------------------------------------------
    // Open working notebook (notebook-right) stays completely stationary until her left
    // fingertips visibly plant on NB_CONTACT_LOCAL at 640ms, then slides neatly inward-left
    // (-34px, +3px, +3.2 deg) with critically damped desk friction and zero flutter.
    const NB_DX = -34;
    const NB_DY = 3;
    const NB_ROT_DEG = 3.2;
    const nbArc = arc(NB_DX, NB_DY, {
      bow: -4,
      at: 640,
      dur: 470,
      spring: { freq: 1.3, zeta: 0.94 },
    });
    const nbRot = go(NB_ROT_DEG, {
      at: 640,
      spring: { freq: 1.3, zeta: 0.94 },
      within: 470,
    });
    ctx.track(
      "notebook-right",
      {
        x: nbArc.x,
        y: nbArc.y,
        rotate: nbRot,
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // BEAT 2 & 3 Left Arm Choreography (Exact 2-Link IK with True Closure):
    // 1) 0..380ms: stays grounded near the open binder edge, gliding softly with the torso lean.
    // 2) 380..640ms: smooth curved sweep onto NB_CONTACT_LOCAL [956, 614].
    // 3) 640..1110ms: 0.00px contact lock guiding notebook-right neatly into place.
    // 4) 1110..1630ms (Beat 3 Closure): releases the notebook and glides calmly back along a
    //    natural arc to LEFT_HAND_SETTLE [914, 560] beside the page with a relaxed bent elbow.
    // -------------------------------------------------------------------------
    const driftX = go(4, { at: 0, dur: 380, ease: "inOut" });
    const driftY = go(13, { at: 0, dur: 380, ease: "inOut" });
    const reachArc = arc(
      NB_CONTACT_LOCAL[0] - (LEFT_HAND_TIP[0] + 4),
      NB_CONTACT_LOCAL[1] - (LEFT_HAND_TIP[1] + 13),
      { bow: 12, at: 380, dur: 260, ease: "inOut" }
    );
    const nbFinalRot = rotPt(NB_CONTACT_LOCAL, NB_PIVOT, NB_ROT_DEG);
    const nbFinalTip = [nbFinalRot[0] + NB_DX, nbFinalRot[1] + NB_DY];
    const leftRelaxArc = arc(
      LEFT_HAND_SETTLE[0] - nbFinalTip[0],
      LEFT_HAND_SETTLE[1] - nbFinalTip[1],
      { bow: 5, at: 1110, dur: 520, spring: { freq: 1.25, zeta: 0.94 } }
    );

    const leftArmAnglesAt = (ms) => {
      if (ms <= 0) return { upRel: 0, foRel: 0 };
      const tDeg = torsoRot(ms);
      const shW = rotPt(LEFT_SHOULDER, TORSO_PIVOT, tDeg);
      const nbContactRot = rotPt(NB_CONTACT_LOCAL, NB_PIVOT, nbRot(ms));
      const nbDx = nbContactRot[0] + nbArc.x(ms) - NB_CONTACT_LOCAL[0];
      const nbDy = nbContactRot[1] + nbArc.y(ms) - NB_CONTACT_LOCAL[1];
      const tipW = [
        LEFT_HAND_TIP[0] + driftX(ms) + reachArc.x(ms) + nbDx + leftRelaxArc.x(ms),
        LEFT_HAND_TIP[1] + driftY(ms) + reachArc.y(ms) + nbDy + leftRelaxArc.y(ms),
      ];
      const ik = solveLeftArmIK(shW, tipW);
      const upWorld = wrapDeg(ik.a1Deg - LEFT_IK_REST.a1Deg);
      const foWorld = wrapDeg(ik.a2Deg - LEFT_IK_REST.a2Deg);
      return {
        upRel: wrapDeg(upWorld - tDeg),
        foRel: wrapDeg(foWorld - upWorld),
      };
    };

    const leftUpperTrack = { rotate: (ms) => leftArmAnglesAt(ms).upRel };
    const leftForearmTrack = { rotate: (ms) => leftArmAnglesAt(ms).foRel };
    ctx.track("left-upper-arm", leftUpperTrack, DURATION);
    ctx.track("left-forearm-hand", leftForearmTrack, DURATION);

    // -------------------------------------------------------------------------
    // BEAT 3 (1080..1640ms, 63..95%): Quiet, Settled Downward Gaze
    // -------------------------------------------------------------------------
    // Head trails the forward lean naturally while watching the binder open, then lowers
    // smoothly with critically damped weight into a quiet, settled downward look (-6.8 deg
    // relative; -14.8 deg world) over her open workspace with zero bounce.
    ctx.track(
      "person-head",
      {
        rotate: sum(
          go(-3.2, { at: 40, spring: { freq: 0.95, zeta: 0.92 }, within: 750 }),
          go(-3.6, { at: 520, spring: { freq: 0.9, zeta: 0.93 }, within: 1080 })
        ),
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // Theme-neutral SVG occlusion masks & rest-hidden seam bridge reveals
    // -------------------------------------------------------------------------
    const occ = mountOcclusionMasks(stage);
    if (occ) {
      if (occ.coverBaseMask) ctx.track(occ.coverBaseMask, coverTrack, DURATION);
      for (const m of occ.torsoMasks) ctx.track(m, torsoTrack, DURATION);
      for (const m of occ.leftUpperMasks) ctx.track(m, leftUpperTrack, DURATION);
      for (const m of occ.leftForearmMasks) ctx.track(m, leftForearmTrack, DURATION);
      if (occ.chestInvMask) {
        ctx.track(occ.chestInvMask, { rotate: (ms) => -torsoRot(ms) }, DURATION);
      }
      if (occ.ribbonLocalMask) ctx.track(occ.ribbonLocalMask, ribbonTrack, DURATION);
    }

    const revealEarly = keys([[0, 0], [15, 0], [90, 1], [DURATION, 1]], "out");
    animateExtraOpacity(ctx, "cover-top-bridge", revealEarly, DURATION);
    animateExtraOpacity(ctx, "chair-back-bridge", revealEarly, DURATION);
    animateExtraOpacity(ctx, "desk-back-right-bridge", revealEarly, DURATION);

    const revealBookEdge = keys([[0, 0], [35, 0], [115, 1], [DURATION, 1]], "out");
    animateExtraOpacity(ctx, "open-book-right-edge-bridge", revealBookEdge, DURATION);
  },
};
