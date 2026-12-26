import {
  PHYSICS_STEP_MS,
  clamp01,
  keys,
  lerpPt,
  loopArc,
  loopBeat,
  loopPendulum,
  rotatePt,
  shortestAngleDeg,
  twoBoneIK,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5400;
let automationsCanvasUid = 0;

// Full-body hierarchical skeletal pivots for the standing person (front shoe planted flat on floor):
// person-legs (front ankle) -> person-back-shoe (back ankle, heel lift over a still toe)
//                           -> person-torso (waist hem)
//                              -> person-head (neck) -> person-eye
//                              -> reaching-upper-arm (shoulder) -> reaching-forearm (elbow), solved to the note
//                              -> clipboard-and-hand (left wrist)
// sticky-note: turns around its black pin, which never moves. The hand passes in front of it.
const FRONT_ANKLE_PIVOT = [1034, 928];
const BACK_ANKLE_PIVOT = [1218, 910];
const WAIST_PIVOT = [1045, 602];
const HEAD_PIVOT = [982, 324];
const SHOULDER_PIVOT = [945, 355];
const ELBOW_PIVOT = [824.5, 324.5];
const FINGERTIP_PIVOT = [686, 224];
const WRIST_PIVOT = [1076, 574];
const NOTE_PIN = [637, 200];
const EYE_PIVOT = [940, 259];
const armBone = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const UPPER_ARM_LEN = armBone(SHOULDER_PIVOT, ELBOW_PIVOT);
const FOREARM_LEN = armBone(ELBOW_PIVOT, FINGERTIP_PIVOT);
// The two ends of the inner side of the elbow: on the upper arm and on the forearm.
const ELBOW_INNER_UPPER = [852, 298.2];
const ELBOW_INNER_FORE = [834, 287.6];
const solveArm = (target, root = SHOULDER_PIVOT) =>
  twoBoneIK({ root, target, upperLen: UPPER_ARM_LEN, lowerLen: FOREARM_LEN, bend: -1 });
const ARM_REST = solveArm(FINGERTIP_PIVOT);

// Inset opaque interior silhouettes of reaching-upper-arm & reaching-forearm (strictly inside sleeve
// & hand contours so 0 static base pixels are masked at rest; occlude calendar borders behind arm).
const UPPER_ARM_OCCLUDER = [
  [844, 294],
  [908, 322],
  [920, 360],
  [908, 404],
  [856, 382],
  [805, 355],
];

const FOREARM_OCCLUDER = [
  [706, 214],
  [742, 206],
  [772, 236],
  [844, 294],
  [805, 355],
  [774, 324],
  [736, 274],
  [708, 250],
];

// The hand and its fingers, inside their outline. They hide the note and the calendar behind them.
const HAND_OCCLUDER = [
  [677, 210],
  [684, 202],
  [700, 196],
  [724, 196],
  [738, 206],
  [758, 238],
  [742, 262],
  [730, 254],
  [712, 249],
  [703, 238],
  [694, 230],
  [688, 221],
];

// Inset opaque interior silhouette of sticky-note (occludes calendar Row 1 top & Col 2/3 grid lines
// behind the opaque moving/stuck sticky note in both light and dark themes with 0.00% rest delta).
const NOTE_OCCLUDER = [
  [593, 210],
  [682, 199],
  [695, 283],
  [603, 298],
];

// Inset opaque interior silhouette of the spiral checklist clipboard (occludes her left forearm &
// sleeve behind the clipboard as it gently counterbalances).
const CLIPBOARD_OCCLUDER = [
  [974, 440],
  [1092, 408],
  [1126, 524],
  [1014, 560],
];

// The hand below the checklist, inside its outline. It hides the hem of the sweater behind it.
const CLIP_HAND_OCCLUDER = [
  [1010, 562],
  [1030, 545],
  [1064, 550],
  [1077, 577],
  [1050, 591],
  [1034, 593],
  [1012, 588],
];

// Inset opaque lower-torso sweater silhouette masking pant-hip continuations on person-legs right
// down to the sweater hem line (y=604) so zero notch, step, or double-line opens at front or back waist.
const TORSO_HEM_OCCLUDER = [
  [950, 536],
  [1150, 536],
  [1148, 600],
  [1136, 603],
  [1078, 604],
  [1002, 604],
  [978, 604],
  [956, 602],
];

// Inset opaque front pant leg silhouette on baseLayer so the desk right edge can never bleed through
// the hollow white pant leg if the person shifts forward near the desk corner.
const LEGS_OCCLUDER = [
  [974, 616],
  [1060, 616],
  [1078, 912],
  [986, 912],
];

// Opaque interior occluder in person-torso local coordinates masking reaching-upper-arm's deep
// shoulder-cap arc at rest AND cleanly tucking the inner side of the lowered far sleeve behind her
// front sweater chest wall centerline (0.00% rest delta, zero crossing strokes).
const TORSO_BODY_OCCLUDER = [
  [936, 300],
  [1220, 300],
  [1220, 604],
  [945, 604],
  [938, 581],
  [927, 497],
  [922, 445],
  [920, 418],
  [922, 384],
  [936, 376],
];

// Interior of the upper sleeve, in reaching-upper-arm coordinates. Its top edge follows the middle of the
// drawn sleeve line, so the bent forearm runs down to that line and stops there.
const UPPER_ARM_ELBOW_OCCLUDER = [
  [843, 299],
  [850, 300],
  [862, 304],
  [885, 311.5],
  [912, 318.5],
  [946, 324],
  [946, 428],
  [800, 371],
];

// Opaque interior occluder in person-legs local coordinates following the sloped back pant cuff
// bottom so person-back-shoe's upward ankle continuations tuck cleanly inside the cuff (0.00% rest delta).
const BACK_CUFF_OCCLUDER = [
  [1152, 862],
  [1252, 862],
  [1246, 878],
  [1214, 898],
  [1188, 912],
  [1152, 912],
];

// Exact disjoint cut polygons (baseExcludePolygon === polygon so zero ghost slivers stay in base)
const POLY_LEGS = [
  [936, 603],
  [978, 605],
  [1002, 604],
  [1002, 608],
  [1078, 608],
  [1078, 604],
  [1136, 603],
  [1156, 601],
  [1215, 720],
  [1274, 868],
  [1268, 886],
  [1254, 886],
  [1222, 906],
  [1192, 922],
  [1144, 926],
  [1084, 765],
  [1095, 928],
  [972, 928],
  [964, 790],
  [958, 700],
];

const POLY_BACK_SHOE = [
  [1144, 926],
  [1192, 922],
  [1222, 906],
  [1254, 886],
  [1268, 886],
  [1284, 930],
  [1278, 995],
  [1152, 995],
];

const POLY_TORSO = [
  [934, 314.3],
  [942, 319.2],
  [955, 319.5],
  [964, 322],
  [990, 326],
  [1006, 318],
  [1018, 314],
  [1026, 317.5],
  [1070, 314],
  [1206, 408],
  [1220, 524],
  [1156, 601],
  [1136, 603],
  [1078, 604],
  [1064, 601],
  [1061.4, 597],
  [1072, 592],
  [1079, 590],
  [1083, 590],
  [1083, 585.6],
  [1092, 585.6],
  [1090.8, 576.5],
  [1086.4, 562],
  [1082.2, 550],
  [1076.4, 541.6],
  [1085, 539.4],
  [1113, 519],
  [1137, 499],
  [1154, 481],
  [1153, 471.4],
  [1140, 466.6],
  [1135, 468.6],
  [1126, 446],
  [1110, 400],
  [1104, 374],
  [950, 412],
  [956, 468],
  [996, 572],
  [1003, 585.6],
  [1011.6, 593.4],
  [1017, 600],
  [1002, 604],
  [978, 605],
  [936, 603],
  [911, 418],
  [907, 402],
  [907, 384],
  [934, 376],
];

const POLY_HEAD = [
  [886, 150],
  [1098, 150],
  [1098, 314],
  [1026, 317.5],
  [1018, 319.5],
  [1006, 323.5],
  [990, 327],
  [964, 324],
  [955, 321.5],
  [942, 320.8],
  [934, 315.4],
  [918, 310],
  [886, 286],
];

const POLY_UPPER_ARM = [
  [856, 275.4],
  [918, 310],
  [934, 314.3],
  [934, 376],
  [907, 384],
  [907, 402],
  [911, 418],
  [890, 422],
  [844, 396],
  [796, 369.1],
];

const POLY_FOREARM = [
  [690, 190],
  [736, 191],
  [748, 200],
  [772, 226],
  [772, 237],
  [779.8, 241.6],
  [782, 240],
  [857, 275.8],
  [797, 369.7],
  [780, 350],
  [779, 340.4],
  [773, 335.6],
  [770, 338],
  [758, 324],
  [744, 306],
  [726, 282],
  [726, 262],
  [704, 258],
  [697.6, 248.6],
  [693.6, 245.6],
  [690.6, 239],
  [687, 231],
  [684.4, 226.4],
  [679.4, 221.4],
  [674.4, 216.4],
  [672.6, 212],
  [673, 208.5],
  [677, 202.6],
  [680.5, 200.5],
  [684.6, 197.2],
];

const POLY_NOTE = [
  [576, 188],
  [682, 188],
  [684.6, 197.6],
  [680.4, 201.2],
  [677.6, 203.2],
  [673.8, 208.8],
  [673.4, 212],
  [675, 215.8],
  [680, 220.8],
  [685, 225.8],
  [687.8, 230.6],
  [691.6, 231.6],
  [694, 239],
  [696.6, 247],
  [704, 258],
  [704, 294],
  [650, 301.6],
  [618, 303.8],
  [600, 304.4],
  [592, 304],
  [578, 248],
];

// The note and the fingertips on it, without the ink that both share.
const NOTE_BASE_EXCLUDE = [
  [576, 188],
  [690, 188],
  [690, 226],
  [698, 232],
  [703, 246],
  [706, 258],
  [704, 294],
  [650, 301.6],
  [618, 303.8],
  [600, 304.4],
  [592, 304],
  [578, 248],
];

// The checklist, the hand under it, and the whole drawn line of the sleeve with its cuff.
const POLY_CLIPBOARD = [
  [951, 414],
  [1103, 376],
  [1108.6, 400],
  [1124.6, 446],
  [1134.3, 470],
  [1140, 468],
  [1152, 472.4],
  [1153, 480.4],
  [1136.5, 498],
  [1112.5, 518],
  [1084.5, 538],
  [1075, 541.2],
  [1081, 550],
  [1085.2, 562],
  [1089.6, 576.5],
  [1091.8, 586.4],
  [1086, 594.5],
  [1081.5, 591.5],
  [1079, 589],
  [1072.5, 593],
  [1062, 598],
  [1050, 603.5],
  [1040, 606],
  [1024, 604.5],
  [1016, 599.5],
  [1011, 593],
  [1003, 585],
  [996, 572],
  [956, 468],
];

// What the base layer loses around the joints of the person: the cuts and a little of the white around them,
// so no soft edge stays behind.
const BODY_BASE_EXCLUDE = [
  [916, 304],
  [934, 308],
  [963, 318],
  [990, 326],
  [1014, 310],
  [1074, 310],
  [1212, 404],
  [1226, 524],
  [1160, 604],
  [1140, 608],
  [1078, 611],
  [1000, 611],
  [976, 608],
  [930, 606],
  [905, 426],
  [890, 428],
  [842, 402],
  [788, 370],
  [850, 269],
];

const HEAD_BASE_EXCLUDE = [
  [883, 147],
  [1101, 147],
  [1101, 317],
  [1014, 322],
  [990, 328],
  [934, 318],
  [915, 312],
  [883, 288],
];

// All 16 dry-brush pant crease & fleck islands strictly enclosed inside POLY_LEGS
const LEG_ISLANDS = [12, 13, 17, 18, 23, 27, 28, 29, 32, 33, 35, 36, 37, 38, 40, 42];

/** Exact CSS transform-order forward step around pivot (matches transformStr: translate -> rotate -> skewX). */
function applyLocalTransform(pt, pivot, { x = 0, y = 0, rotate = 0, skewX = 0 }) {
  const lx = pt[0] - pivot[0];
  const ly = pt[1] - pivot[1];
  const sk = (skewX * Math.PI) / 180;
  const sx = lx + ly * Math.tan(sk);
  const sy = ly;
  const rad = (rotate * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const rx = sx * c - sy * s;
  const ry = sx * s + sy * c;
  return [pivot[0] + x + rx, pivot[1] + y + ry];
}

/** The way back of `applyLocalTransform`. */
function invLocalTransform(pt, pivot, { x = 0, y = 0, rotate = 0, skewX = 0 }) {
  const [rx, ry] = rotatePt([pt[0] - x, pt[1] - y], pivot, -rotate);
  return [rx - (ry - pivot[1]) * Math.tan((skewX * Math.PI) / 180), ry];
}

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

/**
 * Mount hierarchical theme-neutral SVG occlusion masks (strictly guarded for Node dry-runs):
 * 1) Base & back layer occluded by nested legs -> torso -> upper-arm -> forearm AND sticky-note
 * 2) Person-legs own ink occluded behind moving child person-torso sweater hem (clean hip bridges)
 * 3) Person-back-shoe ankle continuations masked behind stationary back pant cuff inside person-legs
 * 4) Person-torso own ink occluded behind child clipboard-and-hand, and far arm tucked cleanly behind
 *    the front torso sweater chest wall & shoulder cap mask
 * 5) Reaching-forearm elbow continuation arcs masked cleanly behind reaching-upper-arm at the elbow
 */
function mountOcclusionMasks(stage) {
  const doc = stage?.svg?.ownerDocument;
  const defs = stage?.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const backLayer = stage.svg.querySelector?.('[data-layer-order="back"]');
  const out = {};

  if (baseLayer) {
    const id = `oi-auto-cal-occ-${++automationsCanvasUid}`;
    const mask = makeMask(doc, defs, id, stage.width, stage.height);

    const legsMask = buildMaskMover(doc, FRONT_ANKLE_PIVOT, LEGS_OCCLUDER);
    const torsoMask = buildMaskMover(doc, WAIST_PIVOT, TORSO_HEM_OCCLUDER);
    const upperArmMask = buildMaskMover(doc, SHOULDER_PIVOT, UPPER_ARM_OCCLUDER);
    const forearmMask = buildMaskMover(doc, ELBOW_PIVOT, FOREARM_OCCLUDER);
    const noteMask = buildMaskMover(doc, NOTE_PIN, NOTE_OCCLUDER);
    const handPoly = doc.createElementNS(SVG_NS, "polygon");
    handPoly.setAttribute("points", HAND_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
    handPoly.setAttribute("fill", "#000000");
    forearmMask.inner.append(handPoly);

    upperArmMask.inner.append(forearmMask.outer);
    torsoMask.inner.append(upperArmMask.outer);
    legsMask.inner.append(torsoMask.outer);
    mask.append(legsMask.outer);
    mask.append(noteMask.outer);

    baseLayer.setAttribute("mask", `url(#${id})`);
    if (backLayer) backLayer.setAttribute("mask", `url(#${id})`);
    out.legsBaseMask = legsMask.mover;
    out.torsoBaseMask = torsoMask.mover;
    out.upperArmBaseMask = upperArmMask.mover;
    out.forearmBaseMask = forearmMask.mover;
    out.noteBaseMask = noteMask.mover;
  }

  // The hand passes in front of the note, so the note is masked by the same chain of joints.
  const noteOuter = stage.actors.get("sticky-note")?.parentElement;
  if (noteOuter?.parentElement) {
    const id = `oi-auto-hand-occ-${++automationsCanvasUid}`;
    const mask = makeMask(doc, defs, id, stage.width, stage.height);
    const chain = [
      buildMaskMover(doc, FRONT_ANKLE_PIVOT, null),
      buildMaskMover(doc, WAIST_PIVOT, null),
      buildMaskMover(doc, SHOULDER_PIVOT, null),
      buildMaskMover(doc, ELBOW_PIVOT, HAND_OCCLUDER),
    ];
    chain.reduce((outer, part) => (outer.inner.append(part.outer), part));
    mask.append(chain[0].outer);
    const holder = doc.createElementNS(SVG_NS, "g");
    holder.setAttribute("mask", `url(#${id})`);
    noteOuter.parentElement.insertBefore(holder, noteOuter);
    holder.append(noteOuter);
    [out.legsNoteMask, out.torsoNoteMask, out.upperArmNoteMask, out.forearmNoteMask] = chain.map((part) => part.mover);
  }

  const legsMover = stage.actors.get("person-legs");
  const legsInner = legsMover?.firstElementChild;
  if (legsInner) {
    const ownLegNodes = [...legsInner.children].filter((ch) => !ch.hasAttribute?.("data-actor"));
    if (ownLegNodes.length) {
      const id = `oi-auto-waist-occ-${++automationsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const hemPart = buildMaskMover(doc, WAIST_PIVOT, TORSO_HEM_OCCLUDER);
      mask.append(hemPart.outer);
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${id})`);
      legsInner.insertBefore(holder, ownLegNodes[0]);
      for (const n of ownLegNodes) holder.append(n);
      out.waistLocalMask = hemPart.mover;
    }

    const backShoeOuter = stage.actors.get("person-back-shoe")?.parentElement;
    if (backShoeOuter && backShoeOuter.parentElement === legsInner) {
      const id = `oi-auto-cuff-occ-${++automationsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const poly = doc.createElementNS(SVG_NS, "polygon");
      poly.setAttribute("points", BACK_CUFF_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
      poly.setAttribute("fill", "#000000");
      mask.append(poly);
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${id})`);
      legsInner.insertBefore(holder, backShoeOuter);
      holder.append(backShoeOuter);
    }
  }

  const torsoMover = stage.actors.get("person-torso");
  const torsoInner = torsoMover?.firstElementChild;
  if (torsoInner) {
    const ownNodes = [...torsoInner.children].filter((ch) => !ch.hasAttribute?.("data-actor"));
    if (ownNodes.length) {
      const id = `oi-auto-clip-occ-${++automationsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const clipPart = buildMaskMover(doc, WRIST_PIVOT, CLIPBOARD_OCCLUDER);
      const hand = doc.createElementNS(SVG_NS, "polygon");
      hand.setAttribute("points", CLIP_HAND_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
      hand.setAttribute("fill", "#000000");
      clipPart.inner.append(hand);
      mask.append(clipPart.outer);
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${id})`);
      torsoInner.insertBefore(holder, ownNodes[0]);
      for (const n of ownNodes) holder.append(n);
      out.clipLocalMask = clipPart.mover;
    }

    const upperArmOuter = stage.actors.get("reaching-upper-arm")?.parentElement;
    if (upperArmOuter && upperArmOuter.parentElement === torsoInner) {
      const id = `oi-auto-sh-occ-${++automationsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const poly = doc.createElementNS(SVG_NS, "polygon");
      poly.setAttribute("points", TORSO_BODY_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
      poly.setAttribute("fill", "#000000");
      mask.append(poly);
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${id})`);
      torsoInner.insertBefore(holder, upperArmOuter);
      holder.append(upperArmOuter);
    }
  }

  const upperArmMover = stage.actors.get("reaching-upper-arm");
  const upperArmInner = upperArmMover?.firstElementChild;
  if (upperArmInner) {
    const forearmOuter = stage.actors.get("reaching-forearm")?.parentElement;
    if (forearmOuter && forearmOuter.parentElement === upperArmInner) {
      const id = `oi-auto-el-occ-${++automationsCanvasUid}`;
      const mask = makeMask(doc, defs, id, stage.width, stage.height);
      const poly = doc.createElementNS(SVG_NS, "polygon");
      poly.setAttribute("points", UPPER_ARM_ELBOW_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
      poly.setAttribute("fill", "#000000");
      mask.append(poly);
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${id})`);
      upperArmInner.insertBefore(holder, forearmOuter);
      holder.append(forearmOuter);
    }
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
  key: "ink/automations-canvas",
  style: "ink",
  name: "automations-canvas",
  id: "A18",
  title: "Give work a schedule",
  src: "artwork/automations-canvas-v2.svg",
  format: "canvas",
  rung: 1,
  rungWhy:
    "Act with what is already drawn (L-31): one careful adjustment of the pinned note links the calendar to the finished list. The note turns only around its pin, the hand solves the rest, and the clock keeps its time, because nobody sets it.",
  means:
    "A person glances at the clock, gathers weight and straightens the pinned note on the calendar. The hand smooths the right edge of the paper with three measured presses, lets go and holds back to look. The eyes drop to the three finished entries of the checklist, which gets a small hug. Then the hand returns in a wide arc and turns the note back to its familiar tilt.",
  says:
    "The person straightens the checked note on the calendar, smooths it with three presses, checks the finished list and gives the note one last careful touch: the routine is set.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the wall calendar, checked sticky note, tabletop analog clock, standing person holding a spiral checklist clipboard, and desk result tray stay legible with motion off.",
  beats: [
    { at: 0, label: "The person holds the corner of the checked note, with the checklist under the other arm" },
    { at: 560, label: "Anticipation: a glance down at the clock, a soft knee, and the checklist comes closer" },
    { at: 1280, label: "The shoulder reaches and the note turns straight around its black pin" },
    { at: 1560, label: "First press at the top; the hand slides down the right edge for the second press" },
    { at: 2600, label: "Third press at the lower corner, small and decisive, and the fingers let go" },
    { at: 3340, label: "The person looks down at three finished entries and hugs the checklist" },
    { at: 4220, label: "The hand returns in a wide arc and turns the note back to its own tilt" },
    { at: 5400, label: "Note, hand, heel and eye are back at the drawn pose" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      {
        // Upper bold ink excitement tick (#4) beside the person's head
        name: "tick-top",
        islands: [4],
        pivot: [1124, 250],
        layer: "front",
      },
      {
        // Lower bold ink excitement tick (#11) bursting sequentially after tick-top
        name: "tick-bottom",
        islands: [11],
        pivot: [1125, 282],
        layer: "front",
      },
      {
        // The eye leads every look by a few frames.
        name: "person-eye",
        islands: [19],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Grounded full-body lower skeleton (front & back pant legs + all 16 enclosed pant crease
        // flecks), pivoting cleanly at the planted front ankle [1034, 928] while the front shoe stays
        // 100% flat on the floor in base.
        name: "person-legs",
        fromIsland: 0,
        polygon: POLY_LEGS,
        baseExcludePolygon: POLY_LEGS,
        includeIslands: LEG_ISLANDS,
        attachPaths: [
          // Deep front & back pant hip continuations extending 18px deeper upward (to y=552) along
          // exact pant outer-wall centerlines, masked cleanly behind TORSO_HEM_OCCLUDER at rest (0.00% delta).
          {
            d: "M 965.5,622 Q 962.5,590 959,552",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
          {
            d: "M 1147,620 Q 1137,596 1118,552",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
          // Solid front-sock overlap stubs aligned to exact front ankle contours into the planted shoe
          {
            d: "M 1011,924 L 1010,938 M 1057,924 L 1059,938",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 5.8,
            strokeLinecap: "round",
          },
        ],
        pivot: FRONT_ANKLE_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child back shoe pivoting at true back ankle center [1218, 910] so the back heel
        // lifts cleanly onto tiptoe while the back toe stays planted on the floor line.
        name: "person-back-shoe",
        parent: "person-legs",
        fromIsland: 0,
        polygon: POLY_BACK_SHOE,
        baseExcludePolygon: POLY_BACK_SHOE,
        attachPaths: [
          // Smooth back-ankle continuations following exact front & Achilles edges behind BACK_CUFF_OCCLUDER
          {
            d: "M 1199,923 Q 1197,910 1192,892 M 1249,901 Q 1243,891 1235,876",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 5.5,
            strokeLinecap: "round",
          },
        ],
        pivot: BACK_ANKLE_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child upper torso & left arm mounted inside person-legs at waist hem [1045, 602].
        name: "person-torso",
        parent: "person-legs",
        fromIsland: 0,
        polygon: POLY_TORSO,
        baseExcludePolygon: BODY_BASE_EXCLUDE,
        attachPaths: [
          {
            // A round end for the shoulder line, inside the ink of the arm at rest.
            d: "M 935,323 L 950,324.6",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7,
            strokeLinecap: "round",
          },
          {
            // The hem behind the hand, inside the ink of the hand at rest.
            d: "M 1000,596.3 Q 1018,596.8 1035,600.5 Q 1050,599.5 1062,596.3 L 1092,596.3",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 6.4,
            strokeLinecap: "round",
          },
        ],
        pivot: WAIST_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (hair, face, ear, neck + eye #19) mounted inside person-torso.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_HEAD,
        baseExcludePolygon: HEAD_BASE_EXCLUDE,
        attachPaths: [
          {
            d: "M 961,318 Q 964,328 967,338",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.8,
            strokeLinecap: "round",
          },
          {
            d: "M 1011,312 L 1020,331",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.5,
            strokeLinecap: "round",
          },
        ],
        pivot: HEAD_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child reaching upper right arm mounted inside person-torso at anatomical shoulder
        // socket [945, 355]. Compact shoulder cap arc (R=34.12, sloping ~19 deg down from collar
        // [934, 322.7]) stays hidden behind TORSO_BODY_OCCLUDER at rest and rolls into a soft,
        // sloped shoulder contour without any boxy horizontal shelf during downward lower.
        name: "reaching-upper-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_UPPER_ARM,
        baseExcludePolygon: POLY_UPPER_ARM,
        includeIslands: [34],
        attachPaths: [
          {
            // Compact shoulder cap arc centered at SHOULDER_PIVOT [945, 355], R=34.12, sweeping CW
            // (-109..+20 deg) inside TORSO_BODY_OCCLUDER so lowered shoulder slopes softly from collar.
            d: "M 934.00,322.70 A 34.12,34.12 0 0,1 977.06,366.67",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 8.2,
            strokeLinecap: "round",
          },
          {
            // Armpit lower continuation masked behind TORSO_BODY_OCCLUDER at rest for seamless CW reach.
            d: "M 902,410 Q 924,420 950,432",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 8.2,
            strokeLinecap: "round",
          },
        ],
        pivot: SHOULDER_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child reaching right forearm & hand mounted inside reaching-upper-arm at exact
        // elbow joint [824.5, 324.5]. Circular elbow arcs (R=36.1) stay hidden behind
        // UPPER_ARM_ELBOW_OCCLUDER at rest and bridge both upward reach and relaxed downward hang.
        name: "reaching-forearm",
        parent: "reaching-upper-arm",
        fromIsland: 0,
        polygon: POLY_FOREARM,
        baseExcludePolygon: POLY_FOREARM,
        attachPaths: [
          {
            // Outer/top elbow circular arc centered at ELBOW_PIVOT [824.5, 324.5], R=36.1.
            d: "M 840.33,292.05 A 36.1,36.1 0 0,1 860.05,318.23",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 8.2,
            strokeLinecap: "round",
          },
          {
            // Inner/bottom elbow circular arc centered at ELBOW_PIVOT [824.5, 324.5], R=36.1 (+129..+32 deg)
            // hidden behind UPPER_ARM_ELBOW_OCCLUDER at rest to bridge natural CW elbow flexion cleanly.
            d: "M 801.78,352.55 A 36.1,36.1 0 0,0 855.11,343.63",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 8.4,
            strokeLinecap: "round",
          },
        ],
        pivot: ELBOW_PIVOT,
        layer: "front",
      },
      {
        // The checked note with its pin and its check mark (#3). It turns around the pin, behind the hand.
        name: "sticky-note",
        fromIsland: 0,
        polygon: POLY_NOTE,
        baseExcludePolygon: NOTE_BASE_EXCLUDE,
        includeIslands: [3],
        pivot: NOTE_PIN,
        layer: "front",
      },
      {
        // Skeletal child spiral checklist clipboard + gripping left hand (#5..#10) at wrist [1076, 574].
        name: "clipboard-and-hand",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_CLIPBOARD,
        baseExcludePolygon: POLY_CLIPBOARD,
        includeIslands: [5, 6, 7, 8, 9, 10],
        pivot: WRIST_PIVOT,
        layer: "front",
      },
    ]),
    extras: [
      {
        // Calendar outer right vertical border continuation behind the moving reaching arm.
        name: "calendar-border-right",
        d: "M 776.0,226 L 776.0,352",
        strokeWidth: 6.2,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [776, 289],
        layer: "back",
      },
      {
        // Calendar inner right column border continuation behind the moving arm/hand.
        name: "calendar-inner-right",
        d: "M 740.5,186 L 740.5,326",
        strokeWidth: 2.6,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [740.5, 256],
        layer: "back",
      },
      {
        // Calendar Column 2/3 vertical grid continuation behind the moving sticky note.
        name: "calendar-grid-col23",
        d: "M 616.0,180 L 616.0,312",
        strokeWidth: 2.6,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [616, 246],
        layer: "back",
      },
      {
        // The top-right corner of the note, hidden under the fingers at rest.
        name: "note-corner-complete",
        parent: "sticky-note",
        d: "M 676,196.8 L 685.2,195.4 L 693,253",
        strokeWidth: 4.2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        initialOpacity: 0,
        pivot: NOTE_PIN,
        layer: "front",
      },
      {
        // The inner side of the elbow, stretched between its two moving ends.
        name: "elbow-inner",
        parent: "person-torso",
        d: "M 852,298.2 L 834,287.6",
        strokeWidth: 8,
        strokeLinecap: "round",
        pivot: ELBOW_INNER_UPPER,
        layer: "front",
      },
    ],
  },
  animate(stage, ctx) {
    showBridgesInMotion(stage, ctx);

    // Poses at the extremes, with a C2 ease between them, so no part stops on the way.
    const pose = (points) => keys(points, "cinematic");

    // -------------------------------------------------------------------------
    // Weight: into the standing leg, towards the calendar, back with a breath, and one small reach home.
    // -------------------------------------------------------------------------
    const reach = pose([[0, 0], [580, -0.4], [1460, 1], [2620, 1.1], [3440, -0.5], [4420, 0.4], [5120, 0]]);
    const legsTrack = { rotate: (ms) => -1.3 * reach(ms), skewX: (ms) => 2.6 * reach(ms) };
    ctx.track("person-legs", legsTrack, DURATION);
    // The heel gives way as the weight leaves it.
    ctx.track("person-back-shoe", { rotate: (ms) => -6 * reach(ms - 70) }, DURATION);

    const torsoTrack = {
      y: pose([[0, 0], [560, 4], [1480, -2.5], [2640, -2], [3400, 3.5], [4440, -1], [5120, 0]]),
      rotate: pose([[0, 0], [600, 1.3], [1520, -3.6], [2680, -4], [3480, 2.4], [4460, -1.2], [5160, 0]]),
    };
    ctx.track("person-torso", torsoTrack, DURATION);

    // -------------------------------------------------------------------------
    // The note turns around its pin only: straightened, pressed three times, and tilted back at the end.
    // -------------------------------------------------------------------------
    const PRESSES = [
      { at: 1400, out: 170, hold: 60, back: 200, amp: 1 },
      { at: 1920, out: 170, hold: 60, back: 200, amp: 0.85 },
      { at: 2440, out: 180, hold: 170, back: 240, amp: 0.7 },
    ];
    const press = (ms) => PRESSES.reduce((all, beat) => all + loopBeat(ms, beat), 0);
    const noteTurn = pose([[0, 0], [620, -1.6], [1360, 6], [4260, 6], [4940, 0]]);
    const noteTrack = {
      rotate: (ms) => noteTurn(ms) + 1.5 * press(ms) + loopPendulum(ms, { peak: -1.8, period: 300, decay: 0.4, at: 2800, dur: 900 }),
      // The free lower edge curls under the pressure and springs back.
      skewX: (ms) => -2.6 * press(ms) + loopPendulum(ms, { peak: 2.4, period: 300, decay: 0.4, at: 2760, dur: 900 }),
    };
    ctx.track("sticky-note", noteTrack, DURATION);

    // -------------------------------------------------------------------------
    // The hand: on the corner, down the right edge, away to look, and back to the corner in a wide arc.
    // -------------------------------------------------------------------------
    const alongEdge = {
      x: pose([[0, 0], [1520, 0], [2560, 7], [3300, 7], [3900, 0], [DURATION, 0]]),
      y: pose([[0, 0], [1520, 2], [2060, 24], [2600, 46], [3300, 46], [3900, 0], [DURATION, 0]]),
    };
    const awayPath = {
      x: pose([[0, 0], [2720, 0], [3380, 70], [4160, 0], [DURATION, 0]]),
      y: pose([[0, 0], [2720, 0], [3300, 62], [3820, -14], [4260, 0], [DURATION, 0]]),
    };
    const away = pose([[0, 0], [2720, 0], [3140, 1], [3560, 1], [4180, 0], [DURATION, 0]]);
    const fingertipAt = (ms) => {
      const onNote = [FINGERTIP_PIVOT[0] + alongEdge.x(ms) - 3 * press(ms), FINGERTIP_PIVOT[1] + alongEdge.y(ms)];
      const held = applyLocalTransform(onNote, NOTE_PIN, { rotate: noteTurn(ms) });
      const free = [FINGERTIP_PIVOT[0] + awayPath.x(ms) + 14, FINGERTIP_PIVOT[1] + awayPath.y(ms) + 30];
      return lerpPt(held, free, away(ms));
    };
    const armAt = (ms) => {
      const inLegs = invLocalTransform(fingertipAt(ms), FRONT_ANKLE_PIVOT, { rotate: legsTrack.rotate(ms), skewX: legsTrack.skewX(ms) });
      const target = invLocalTransform(inLegs, WAIST_PIVOT, { y: torsoTrack.y(ms), rotate: torsoTrack.rotate(ms) });
      // The shoulder gives a little in its seam when the note is beyond the reach of the arm.
      const [dx, dy] = [target[0] - SHOULDER_PIVOT[0], target[1] - SHOULDER_PIVOT[1]];
      const far = Math.hypot(dx, dy);
      const slide = Math.max(0, far - (UPPER_ARM_LEN + FOREARM_LEN - 1.5)) / far;
      const [x, y] = [dx * slide, dy * slide];
      const ik = solveArm(target, [SHOULDER_PIVOT[0] + x, SHOULDER_PIVOT[1] + y]);
      const upper = shortestAngleDeg(ARM_REST.upperDeg, ik.upperDeg);
      return { x, y, upper, fore: shortestAngleDeg(ARM_REST.lowerDeg, ik.lowerDeg) - upper };
    };
    const upperArmTrack = { x: (ms) => armAt(ms).x, y: (ms) => armAt(ms).y, rotate: (ms) => armAt(ms).upper };
    const forearmTrack = { rotate: (ms) => armAt(ms).fore };
    ctx.track("reaching-upper-arm", upperArmTrack, DURATION);
    ctx.track("reaching-forearm", forearmTrack, DURATION);

    // The link inside the elbow: its length changes along the line, so the ink keeps its weight.
    // It works when the arm opens. In a bent arm the two sleeve lines cross and need no link.
    const [linkX, linkY] = [ELBOW_INNER_FORE[0] - ELBOW_INNER_UPPER[0], ELBOW_INNER_FORE[1] - ELBOW_INNER_UPPER[1]];
    const elbowInnerAt = (ms) => {
      const { x, y, upper, fore } = armAt(ms);
      const inTorso = (pt) => applyLocalTransform(pt, SHOULDER_PIVOT, { x, y, rotate: upper });
      const from = inTorso(ELBOW_INNER_UPPER);
      const to = inTorso(rotatePt(ELBOW_INNER_FORE, ELBOW_PIVOT, Math.min(fore, 22)));
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const scaleX = Math.sqrt(Math.max(1, dx * dx + dy * dy - linkY * linkY)) / Math.abs(linkX);
      const turn = ((Math.atan2(dy, dx) - Math.atan2(linkY, linkX * scaleX)) * 180) / Math.PI;
      return { x: from[0] - ELBOW_INNER_UPPER[0], y: from[1] - ELBOW_INNER_UPPER[1], rotate: shortestAngleDeg(0, turn), scaleX };
    };
    ctx.track(
      "elbow-inner",
      {
        x: (ms) => elbowInnerAt(ms).x,
        y: (ms) => elbowInnerAt(ms).y,
        rotate: (ms) => elbowInnerAt(ms).rotate,
        scaleX: (ms) => elbowInnerAt(ms).scaleX,
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // The look: clock, note, a beat with each press, the finished list, and up again.
    // -------------------------------------------------------------------------
    const look = pose([[0, 0], [520, -9], [1300, 6.5], [2700, 5], [3260, -11], [3700, -11], [4360, 4], [5220, 0]]);
    ctx.track("person-head", { rotate: (ms) => look(ms) - 2.6 * press(ms - 60) }, DURATION);
    ctx.track(
      "person-eye",
      {
        x: pose([[0, 0], [340, -3], [1160, -3.5], [2620, -3], [3040, 5], [3700, 5], [4200, -2.5], [5100, 0]]),
        y: pose([[0, 0], [340, 6], [1160, -4], [2620, 0], [3040, 6.5], [3700, 6.5], [4200, -3], [5100, 0]]),
        scaleY: (ms) => 1 - loopBeat(ms, { at: 860, out: 80, hold: 24, back: 110, amp: 0.86 }) - loopBeat(ms, { at: 3820, out: 90, hold: 130, back: 140, amp: 0.86 }),
      },
      DURATION
    );

    // The checklist follows the chest by 120 ms: a balance during the reach, then a hug.
    const clipTrack = {
      x: pose([[0, 0], [640, 4], [1600, -2], [2760, -1], [3520, 7], [3960, 6], [5200, 0]]),
      y: pose([[0, 0], [640, -2], [1600, 2], [2760, 1], [3520, -5], [3960, -4], [5200, 0]]),
      rotate: pose([[0, 0], [680, -4], [1640, 7], [2800, 5.5], [3560, -5.5], [4000, -4.5], [5200, 0]]),
    };
    ctx.track("clipboard-and-hand", clipTrack, DURATION);

    // Each press gets one accent, and the last one opens both ticks.
    const tick = (dx, dy, turn, beats) => {
      const arcs = beats.map((beat) => loopArc(dx, dy, { bow: -3, ...beat }));
      return {
        x: (ms) => arcs.reduce((all, arc) => all + arc.x(ms), 0),
        y: (ms) => arcs.reduce((all, arc) => all + arc.y(ms), 0),
        rotate: (ms) => turn * beats.reduce((all, beat) => all + loopBeat(ms, beat), 0),
      };
    };
    const last = { at: 2460, out: 300, hold: 520, back: 1100 };
    ctx.track("tick-top", tick(12, -8, -7, [{ at: 1420, out: 220, hold: 40, back: 420 }, last]), DURATION);
    ctx.track("tick-bottom", tick(13, 5, 7, [{ at: 1940, out: 200, hold: 40, back: 300 }, { ...last, at: 2520 }]), DURATION);

    // Theme-neutral masks, and the drawn lines that the arm and the note uncover.
    const occ = mountOcclusionMasks(stage);
    if (occ) {
      for (const mover of [occ.legsBaseMask, occ.legsNoteMask]) if (mover) ctx.track(mover, legsTrack, DURATION);
      for (const mover of [occ.torsoBaseMask, occ.torsoNoteMask, occ.waistLocalMask]) if (mover) ctx.track(mover, torsoTrack, DURATION);
      for (const mover of [occ.upperArmBaseMask, occ.upperArmNoteMask]) if (mover) ctx.track(mover, upperArmTrack, DURATION);
      for (const mover of [occ.forearmBaseMask, occ.forearmNoteMask]) if (mover) ctx.track(mover, forearmTrack, DURATION);
      if (occ.noteBaseMask) ctx.track(occ.noteBaseMask, noteTrack, DURATION);
      if (occ.clipLocalMask) ctx.track(occ.clipLocalMask, clipTrack, DURATION);
    }
    const uncovered = keys([[0, 0], [15, 0], [110, 1], [DURATION - 260, 1], [DURATION - 120, 0]], "out");
    for (const name of ["calendar-border-right", "calendar-inner-right", "calendar-grid-col23", "note-corner-complete"]) {
      animateExtraOpacity(ctx, name, uncovered, DURATION);
    }
  },
};
