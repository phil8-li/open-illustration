import {
  SPRINGS,
  arc,
  hoist,
  settle,
  sum,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1280;

// Exact anatomical & mechanical pivots measured from pixel scans of team-v3.svg (1448x1086):
// - Both people use full ground-anchored lower-body poise (`sender-legs` / `receiver-legs` skewing gently
//   from exact floor sole baseline y=958 so all four shoes remain 100.000% planted flat on the ground)
//   paired with exact waist carry + true hierarchical skeletal chains (`torso -> head` and 4 IK-locked arms).
// - `envelope` rises along ONE smooth critically-damped upward arc while its skeletal children (`invitation-card`
//   with locked V-pocket slotClip strictly above the front V-fold rim, and `envelope-flap` behind it)
//   ride 100% locked to the envelope.
const P_SEND_FLOOR = [340, 958];
const P_SEND_WAIST = [318, 594];
const P_SEND_NECK = [310, 362];
const P_SEND_SH_BACK = [355, 382];
const P_SEND_SH_FRONT = [308, 446];
const P_SEND_WR_BACK = [466, 466];
const P_SEND_WR_FRONT = [455, 535];

const P_RECV_FLOOR = [1100, 958];
const P_RECV_WAIST = [1115, 592];
const P_RECV_NECK = [1084, 416];
const P_RECV_SH_BACK = [1054, 416];
const P_RECV_SH_FRONT = [1118, 474];
const P_RECV_WR_BACK = [946, 464];
const P_RECV_WR_FRONT = [956, 526];

const P_ENV = [700, 415];
const P_CARD = [700, 300];
const P_FLAP = [692, 200];

// Card interior quad (in envelope local rest coords) to mask `envelope-flap` cleanly behind the opaque rising card
const CARD_INTERIOR_QUAD = [
  [514, 206],
  [862, 174],
  [884, 476],
  [558, 498],
];

// Torso interiors (in each torso's local rest coords) masking back-arm shoulder continuations so sleeves emerge flush from collars
const SEND_TORSO_MASK = [
  [200, 300],
  [352, 300],
  [362, 376],
  [376, 460],
  [384, 596],
  [200, 596],
];
const RECV_TORSO_MASK = [
  [1072, 350],
  [1220, 350],
  [1220, 598],
  [1046, 598],
  [1054, 448],
  [1072, 434],
  [1068, 418],
];

// Hollow white sleeve interiors (in each torso's local rest coords) masking rest-hidden front-chest extensions
// as each person's foreground arm rises to lift the envelope, keeping sweaters solid & opaque in light and dark mode.
const SEND_SLEEVE_OCC = [
  [328, 420],
  [378, 448],
  [418, 494],
  [458, 518],
  [458, 552],
  [390, 552],
  [336, 536],
  [282, 476],
];
const RECV_SLEEVE_OCC = [
  [1096, 452],
  [1072, 478],
  [1048, 494],
  [1008, 510],
  [958, 510],
  [958, 544],
  [1008, 560],
  [1068, 560],
  [1114, 534],
  [1136, 500],
];

let teamMaskUid = 0;

/** Exact rigid-body transform of point `pt` rotated by `deg` around `pivot` and translated by `(tx, ty)`. */
function xformPt(pt, pivot, tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = pt[0] - pivot[0];
  const dy = pt[1] - pivot[1];
  return [pivot[0] + tx + dx * c - dy * s, pivot[1] + ty + dx * s + dy * c];
}

/** Inverse rigid-body transform bringing world point `wPt` into a parent torso's local coordinate frame. */
function invXformPt(wPt, pivot, tx, ty, deg) {
  const rad = (-deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = wPt[0] - pivot[0] - tx;
  const dy = wPt[1] - pivot[1] - ty;
  return [pivot[0] + dx * c - dy * s, pivot[1] + dx * s + dy * c];
}

/**
 * Analytic 2D arm-tracking IK solver for an arm mounted under `parent: "<person>-torso"` at `shoulder`.
 * Accounts for both ground-anchored torso waist translation (`torsoTxFn`) and torso lean (`torsoDegFn`),
 * rotating the arm around its anatomical shoulder to aim dead-center into `wrist` (riding `envelope`) on
 * every millisecond -> 0.000 px wrist drift and 0.00% rest delta.
 */
function buildArmIkTracks(shoulder, wrist, torsoPivot, torsoTxFn, torsoDegFn, envXFn, envYFn, envDegFn) {
  const v0x = wrist[0] - shoulder[0];
  const v0y = wrist[1] - shoulder[1];
  const L0 = Math.hypot(v0x, v0y) || 1;
  const a0 = Math.atan2(v0y, v0x);

  const solve = (ms) => {
    if (ms <= 0) return { x: 0, y: 0, deg: 0 };
    const wWorld = xformPt(wrist, P_ENV, envXFn(ms), envYFn(ms), envDegFn(ms));
    const wLocal = invXformPt(wWorld, torsoPivot, torsoTxFn(ms), 0, torsoDegFn(ms));
    const v1x = wLocal[0] - shoulder[0];
    const v1y = wLocal[1] - shoulder[1];
    const L1 = Math.hypot(v1x, v1y) || 1;
    const a1 = Math.atan2(v1y, v1x);
    let dRad = a1 - a0;
    while (dRad > Math.PI) dRad -= 2 * Math.PI;
    while (dRad < -Math.PI) dRad += 2 * Math.PI;
    const dl = L1 - L0;
    return {
      x: (v1x / L1) * dl,
      y: (v1y / L1) * dl,
      deg: (dRad * 180) / Math.PI,
    };
  };

  return {
    x: (ms) => solve(ms).x,
    y: (ms) => solve(ms).y,
    rotate: (ms) => solve(ms).deg,
  };
}

/** Wraps an actor in a holder with a static SVG mask in its parent's local rest space (safe in Node dry-runs). */
function attachStaticMask(stage, actorName, polygon) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const mover = stage.actors.get(actorName);
  const outer = mover?.parentElement;
  if (!doc || !defs || !outer || !outer.parentElement) return;

  const target = outer.parentElement.hasAttribute?.("clip-path") ? outer.parentElement : outer;
  const parent = target.parentElement;
  if (!parent) return;

  const id = `oi-team-s-${++teamMaskUid}-${actorName}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", "0");
  mask.setAttribute("y", "0");
  mask.setAttribute("width", String(stage.width));
  mask.setAttribute("height", String(stage.height));

  const bg = doc.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(stage.width));
  bg.setAttribute("height", String(stage.height));
  bg.setAttribute("fill", "#ffffff");
  mask.append(bg);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  mask.append(poly);
  defs.append(mask);

  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${id})`);
  parent.insertBefore(holder, target);
  holder.append(target);
}

/** Wraps an actor in an untransformed holder with a dynamic moving SVG mask (safe in Node dry-runs). */
function attachMovingMask(stage, actorName, pivot, polygon) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const mover = stage.actors.get(actorName);
  const outer = mover?.parentElement;
  if (!doc || !defs || !outer || !outer.parentElement) return null;

  const target = outer.parentElement.hasAttribute?.("clip-path") ? outer.parentElement : outer;
  const parent = target.parentElement;
  if (!parent) return null;

  const id = `oi-team-m-${++teamMaskUid}-${actorName}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", "0");
  mask.setAttribute("y", "0");
  mask.setAttribute("width", String(stage.width));
  mask.setAttribute("height", String(stage.height));

  const bg = doc.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(stage.width));
  bg.setAttribute("height", String(stage.height));
  bg.setAttribute("fill", "#ffffff");
  mask.append(bg);

  const mOuter = doc.createElementNS(SVG_NS, "g");
  mOuter.setAttribute("transform", `translate(${pivot[0]}, ${pivot[1]})`);
  const mMover = doc.createElementNS(SVG_NS, "g");
  if (mMover?.style) mMover.style.transformOrigin = "0px 0px";
  const mInner = doc.createElementNS(SVG_NS, "g");
  mInner.setAttribute("transform", `translate(${-pivot[0]}, ${-pivot[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  mInner.append(poly);
  mMover.append(mInner);
  mOuter.append(mMover);
  mask.append(mOuter);
  defs.append(mask);

  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${id})`);
  parent.insertBefore(holder, target);
  holder.append(target);
  return mMover;
}

export default {
  key: "ink/team",
  style: "ink",
  name: "team",
  id: "A03",
  title: "Invite someone to join",
  src: "artwork/team-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts solely with the bold brush-pen ink plus rest-hidden card-edge, waistband, and shoulder continuations (L-31): both people shift weight from head to toe via floor-anchored lower-body poise (`skewX` at sole baseline y=958, zero foot slide) paired with skeletal torso-to-head chains and 4 IK-locked arms, while the sender smoothly offers the open envelope along one critically-damped upward arc (zeta >= 0.88), the wax-sealed card glides calmly out of the V-pocket slotClip with one whisper-soft settling tilt, and both figures settle together with warm, unhurried accepting nods into calm closure.",
  means:
    "Two grounded people share one calm, complete invitation exchange: the left sender shifts his weight warmly forward over planted feet to offer the open envelope along one smooth upward arc, the right receiver meets the offer from head to toe as the wax-sealed card glides quietly upward to presentation height, and both finish together with warm, unhurried accepting nods.",
  says:
    "Left sender shifts weight smoothly forward over planted feet offering the open envelope along one critically-damped arc as the wax-sealed card glides calmly out with a single soft tilt, met by the right receiver's grounded lean-in and shared warm accepting nods.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both people and the shared wax-sealed invitation envelope remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Left sender shifts weight smoothly forward over floor-planted feet, offering the open envelope along one critically-damped upward arc (0–69%)",
    },
    {
      at: 180,
      label: "Right receiver meets the offer naturally from head to toe with grounded lower-body poise and IK-locked arms (14–80%)",
    },
    {
      at: 220,
      label: "Wax-sealed invitation card glides smoothly upward out of the V-pocket slotClip with one whisper-soft settling tilt (17–92%)",
    },
    {
      at: 660,
      label: "Both figures settle calmly together with warm, unhurried accepting nods into a restful completed shared moment (52–96%, hold to 100%)",
    },
  ],
  rig: {
    basePivot: [724, 780],
    actors: [],
    cuts: [
      {
        // Left sender's grounded trousers & shoes pivoted at exact floor sole baseline P_SEND_FLOOR (y=958):
        // gentle skewX shifts waist forward while keeping BOTH soles 100.000% planted flat on the floor.
        name: "sender-legs",
        fromIsland: 0,
        polygon: [
          [240, 588],
          [424, 588],
          [568, 760],
          [568, 976],
          [140, 976],
          [140, 760],
        ],
        baseExcludePolygon: [
          [240, 588],
          [424, 588],
          [568, 760],
          [568, 976],
          [140, 976],
          [140, 760],
        ],
        includeIslands: [13, 17, 18, 23, 30],
        pivot: P_SEND_FLOOR,
        layer: "back",
      },
      {
        // Right receiver's grounded trousers & shoes pivoted at exact floor sole baseline P_RECV_FLOOR (y=958):
        // gentle skewX shifts waist inward while keeping both shoes 100.000% planted with zero ice-skating.
        name: "receiver-legs",
        fromIsland: 0,
        polygon: [
          [1046, 588],
          [1204, 588],
          [1310, 760],
          [1310, 976],
          [924, 976],
          [924, 760],
        ],
        baseExcludePolygon: [
          [1046, 588],
          [1204, 588],
          [1310, 760],
          [1310, 976],
          [924, 976],
          [924, 760],
        ],
        attachPaths: [
          { d: "M 1062 595 L 1188 595", strokeWidth: 14, strokeLinecap: "round" },
        ],
        includeIslands: [14, 15, 16, 20, 21, 22, 26, 29, 31],
        pivot: P_RECV_FLOOR,
        layer: "back",
      },
      {
        // Left sender's unbroken outer sweater back contour (x <= 264), collar, chest armpit crease, and solid waist hem.
        // Pivots cleanly at waist [318, 594] with rest-hidden waistband seal tucked inside solid black trousers.
        name: "sender-torso",
        fromIsland: 0,
        polygon: [
          [202, 354],
          [282, 358],
          [310, 376],
          [340, 360],
          [358, 368],
          [354, 396],
          [360, 408],
          [318, 408],
          [264, 464],
          [264, 566],
          [336, 566],
          [396, 568],
          [408, 578],
          [410, 606],
          [238, 606],
          [202, 540],
        ],
        baseExcludePolygon: [
          [202, 354],
          [282, 358],
          [310, 376],
          [340, 360],
          [358, 368],
          [354, 396],
          [386, 414],
          [388, 456],
          [370, 456],
          [360, 408],
          [318, 408],
          [264, 464],
          [264, 566],
          [336, 566],
          [396, 568],
          [408, 578],
          [408, 596],
          [242, 600],
          [202, 540],
        ],
        attachPaths: [
          { d: "M 262 592 L 398 592", strokeWidth: 16, strokeLinecap: "round" },
        ],
        pivot: P_SEND_WAIST,
        layer: "front",
      },
      {
        // Skeletal child head of left sender (`parent: "sender-torso"`) hinged at collar [310, 362].
        name: "sender-head",
        parent: "sender-torso",
        fromIsland: 0,
        polygon: [
          [230, 220],
          [380, 220],
          [380, 360],
          [338, 368],
          [310, 382],
          [280, 366],
          [230, 344],
        ],
        baseExcludePolygon: [
          [230, 220],
          [380, 220],
          [380, 358],
          [338, 364],
          [310, 378],
          [280, 362],
          [230, 344],
        ],
        attachPaths: [
          { d: "M 284 360 Q 316 375 344 364", strokeWidth: 10, strokeLinecap: "round" },
        ],
        pivot: P_SEND_NECK,
        layer: "front",
      },
      {
        // Left sender's back/upper reaching arm mounted under `parent: "sender-torso"` at shoulder P_SEND_SH_BACK.
        // Analytic 2D IK keeps wrist 0.000 px locked to envelope while shoulder continuation hides behind SEND_TORSO_MASK.
        name: "sender-back-arm",
        parent: "sender-torso",
        fromIsland: 0,
        polygon: [
          [354, 354],
          [386, 370],
          [468, 440],
          [468, 480],
          [420, 462],
          [386, 422],
          [352, 394],
        ],
        baseExcludePolygon: [
          [354, 354],
          [386, 370],
          [468, 440],
          [468, 480],
          [420, 462],
          [386, 422],
          [352, 394],
        ],
        attachPaths: [
          { d: "M 366 382 L 320 366", strokeWidth: 18, strokeLinecap: "round" },
          { d: "M 458 456 L 473 466", strokeWidth: 14, strokeLinecap: "round" },
        ],
        pivot: P_SEND_SH_BACK,
        layer: "back",
      },
      {
        // Left sender's foreground curved sleeve mounted under `parent: "sender-torso"` at anatomical shoulder P_SEND_SH_FRONT.
        // Cut stays strictly inward of his outer back contour (x >= 266) and above his trouser waist (y <= 566).
        name: "sender-front-arm",
        parent: "sender-torso",
        fromIsland: 0,
        polygon: [
          [266, 464],
          [318, 408],
          [360, 408],
          [370, 456],
          [392, 460],
          [460, 502],
          [458, 570],
          [410, 574],
          [396, 568],
          [336, 566],
          [266, 530],
        ],
        baseExcludePolygon: [
          [266, 464],
          [318, 408],
          [360, 408],
          [370, 456],
          [392, 460],
          [458, 502],
          [456, 576],
          [410, 576],
          [396, 568],
          [336, 566],
          [266, 530],
        ],
        attachPaths: [
          { d: "M 452 518 L 465 524", strokeWidth: 12, strokeLinecap: "round" },
          { d: "M 444 556 L 466 556", strokeWidth: 14, strokeLinecap: "round" },
        ],
        pivot: P_SEND_SH_FRONT,
        layer: "front",
      },
      {
        // Right receiver's unbroken outer sweater back contour (x >= 1156, y = 458..608), collar, and waistband.
        // Trimmed cleanly below her hair bottom (y >= 458) so nodding lifts the hair lobe with zero back tooth;
        // upper chest contour lives in `receiver-chest-ext` masked cleanly by moving `RECV_SLEEVE_OCC`.
        name: "receiver-torso",
        fromIsland: 0,
        polygon: [
          [1058, 416],
          [1070, 406],
          [1086, 414],
          [1118, 408],
          [1146, 424],
          [1162, 458],
          [1183, 458],
          [1204, 578],
          [1198, 608],
          [1048, 608],
          [1054, 577],
          [1156, 574],
          [1156, 452],
          [1090, 446],
          [1074, 430],
          [1068, 420],
        ],
        baseExcludePolygon: [
          [1058, 416],
          [1070, 406],
          [1086, 412],
          [1118, 406],
          [1146, 422],
          [1162, 458],
          [1183, 458],
          [1204, 578],
          [1194, 600],
          [1048, 600],
          [1054, 577],
          [1156, 574],
          [1156, 452],
          [1090, 446],
          [1062, 456],
          [1062, 486],
          [1040, 488],
          [1042, 454],
          [1074, 430],
          [1068, 420],
        ],
        attachPaths: [
          { d: "M 1173 466 Q 1170 448 1166 432", strokeWidth: 14, strokeLinecap: "round" },
          { d: "M 1062 590 L 1182 590", strokeWidth: 14, strokeLinecap: "round" },
        ],
        pivot: P_RECV_WAIST,
        layer: "front",
      },
      {
        // Skeletal child head & ponytail of right receiver (`parent: "receiver-torso"`) hinged at [1084, 416].
        // Cuts cleanly along her neck above the unbroken sweater collar and owns hair bottom through x >= 1183, y <= 458.
        name: "receiver-head",
        parent: "receiver-torso",
        fromIsland: 0,
        polygon: [
          [1018, 266],
          [1228, 266],
          [1228, 460],
          [1183, 460],
          [1183, 458],
          [1162, 458],
          [1146, 424],
          [1118, 408],
          [1086, 414],
          [1070, 406],
          [1018, 378],
        ],
        baseExcludePolygon: [
          [1018, 266],
          [1228, 266],
          [1228, 460],
          [1183, 460],
          [1183, 458],
          [1162, 458],
          [1146, 424],
          [1118, 408],
          [1086, 414],
          [1070, 406],
          [1018, 378],
        ],
        attachPaths: [
          { d: "M 1085 404 L 1084 419", strokeWidth: 11, strokeLinecap: "round" },
        ],
        pivot: P_RECV_NECK,
        layer: "front",
      },
      {
        // Right receiver's back/upper reaching arm mounted under `parent: "receiver-torso"` at shoulder P_RECV_SH_BACK.
        name: "receiver-back-arm",
        parent: "receiver-torso",
        fromIsland: 0,
        polygon: [
          [952, 440],
          [1058, 416],
          [1068, 420],
          [1068, 434],
          [1042, 456],
          [1024, 470],
          [952, 484],
        ],
        baseExcludePolygon: [
          [952, 440],
          [1058, 416],
          [1068, 420],
          [1068, 434],
          [1042, 456],
          [1024, 470],
          [952, 484],
        ],
        attachPaths: [
          { d: "M 1044 428 L 1094 418", strokeWidth: 15, strokeLinecap: "round" },
          { d: "M 964 456 L 942 458", strokeWidth: 14, strokeLinecap: "round" },
        ],
        pivot: P_RECV_SH_BACK,
        layer: "back",
      },
      {
        // Right receiver's foreground curved sleeve mounted under `parent: "receiver-torso"` at shoulder P_RECV_SH_FRONT.
        // Cut stays strictly inward of her outer back sweater contour (x <= 1154) and above her waistband (y <= 574).
        name: "receiver-front-arm",
        parent: "receiver-torso",
        fromIsland: 0,
        polygon: [
          [952, 492],
          [964, 484],
          [990, 488],
          [1044, 486],
          [1062, 484],
          [1090, 444],
          [1154, 452],
          [1154, 574],
          [1082, 574],
          [1055, 577],
          [1044, 586],
          [990, 586],
          [950, 568],
        ],
        baseExcludePolygon: [
          [952, 492],
          [964, 484],
          [990, 488],
          [1044, 486],
          [1062, 484],
          [1090, 444],
          [1154, 452],
          [1154, 574],
          [1082, 574],
          [1055, 577],
          [1044, 586],
          [990, 586],
          [950, 568],
        ],
        attachPaths: [
          { d: "M 982 500 L 948 488", strokeWidth: 10, strokeLinecap: "round" },
          { d: "M 982 553 Q 964 548 952 539", strokeWidth: 11, strokeLinecap: "round" },
        ],
        pivot: P_RECV_SH_FRONT,
        layer: "front",
      },
      {
        // Giant open envelope front V-pocket + both pairs of gripping hands + all dry-brush shading strokes.
        // Includes the complete front V-fold centerline so zero V-fold line ever rides the rising card!
        name: "envelope",
        fromIsland: 0,
        polygon: [
          [460, 294],
          [496, 298],
          [550, 342],
          [600, 372],
          [654, 400],
          [698, 388],
          [744, 398],
          [800, 364],
          [850, 326],
          [918, 282],
          [924, 264],
          [948, 264],
          [956, 444],
          [956, 474],
          [966, 486],
          [952, 492],
          [954, 578],
          [858, 578],
          [448, 582],
        ],
        baseExcludePolygon: [
          [458, 294],
          [496, 298],
          [550, 342],
          [600, 372],
          [654, 400],
          [698, 388],
          [744, 398],
          [800, 364],
          [850, 326],
          [918, 282],
          [924, 264],
          [948, 264],
          [956, 444],
          [956, 474],
          [966, 486],
          [952, 492],
          [952, 578],
          [858, 578],
          [448, 582],
        ],
        includeIslands: [4, 5, 6, 8, 9, 10, 11, 19, 24, 25, 27],
        pivot: P_ENV,
        layer: "front",
      },
      {
        // Wax-sealed invitation card mounted hierarchically inside `envelope` (`parent: "envelope"`, `layer: "back"`).
        // Polygon stays strictly INSIDE the card's own borders and ABOVE the front V-fold centerline so ZERO
        // envelope V-fold or flap-corner shard ever rises on top of the card!
        name: "invitation-card",
        parent: "envelope",
        fromIsland: 0,
        polygon: [
          [510, 206],
          [866, 170],
          [872, 316],
          [848, 326],
          [800, 362],
          [742, 396],
          [698, 386],
          [652, 398],
          [600, 370],
          [550, 340],
          [532, 330],
        ],
        baseExcludePolygon: [
          [510, 206],
          [866, 170],
          [872, 316],
          [848, 326],
          [800, 362],
          [742, 396],
          [698, 386],
          [652, 398],
          [600, 370],
          [550, 340],
          [532, 330],
        ],
        slotClip: [
          [380, -260],
          [1040, -260],
          [1040, 286],
          [918, 286],
          [850, 338],
          [800, 375],
          [748, 418],
          [698, 404],
          [656, 418],
          [600, 384],
          [550, 354],
          [478, 296],
          [380, 296],
        ],
        attachPaths: [
          // Rest-hidden lower card borders tucked cleanly below the envelope's V-pocket rim
          { d: "M 534 328 L 560 494", strokeWidth: 14.5, strokeLinecap: "round" },
          { d: "M 862 314 L 882 470", strokeWidth: 14.5, strokeLinecap: "round" },
        ],
        includeIslands: [1, 2, 3, 12, 28],
        pivot: P_CARD,
        layer: "back",
      },
      {
        // Open triangular back flap (`parent: "envelope"`, `layer: "back"`), inserted behind `invitation-card`
        // and dynamically masked by the rising card's white interior quad so zero flap ink bleeds through.
        name: "envelope-flap",
        parent: "envelope",
        fromIsland: 0,
        polygon: [
          [458, 118],
          [928, 118],
          [928, 286],
          [872, 316],
          [866, 170],
          [510, 206],
          [532, 330],
          [458, 296],
        ],
        baseExcludePolygon: [
          [458, 118],
          [928, 118],
          [928, 286],
          [872, 316],
          [866, 170],
          [510, 206],
          [532, 330],
          [458, 296],
        ],
        includeIslands: [7],
        pivot: P_FLAP,
        layer: "back",
      },
    ],
    extras: [
      {
        // Continuous front sweater chest contour bridged behind sender's moving foreground sleeve (`SEND_SLEEVE_OCC`):
        // carries the full chest crease from exact rest tip (y=420) to waistband (y=578) with zero disconnect.
        name: "sender-chest-ext",
        parent: "sender-torso",
        d: "M 375 432 Q 386 502 396 578",
        stroke: "currentColor",
        strokeWidth: 11.5,
        strokeLinecap: "round",
        initialOpacity: 1,
        pivot: P_SEND_WAIST,
        layer: "back",
      },
      {
        // Continuous front sweater chest contour bridged behind the moving foreground sleeve (`RECV_SLEEVE_OCC`):
        // carries the full chest crease from exact rest tip (y=458) to waistband (y=584) with zero disconnect.
        name: "receiver-chest-ext",
        parent: "receiver-torso",
        d: "M 1054 463 Q 1052 518 1063 584",
        stroke: "currentColor",
        strokeWidth: 12.5,
        strokeLinecap: "round",
        initialOpacity: 1,
        pivot: P_RECV_WAIST,
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    // Dynamic & parent-local theme-agnostic masks (all guarded for Node dry-run safety):
    // - opaque rising card over back flap (envelope local space)
    // - static parent-local torso masks over back-arm shoulder continuations (auto-rotate 1:1 with each torso!)
    // - moving foreground sleeve masks over rest-hidden front-chest sweater outlines
    const flapMaskMover = attachMovingMask(stage, "envelope-flap", P_CARD, CARD_INTERIOR_QUAD);
    attachStaticMask(stage, "sender-back-arm", SEND_TORSO_MASK);
    attachStaticMask(stage, "receiver-back-arm", RECV_TORSO_MASK);
    const sendChestMaskMover = attachMovingMask(stage, "sender-chest-ext", P_SEND_SH_FRONT, SEND_SLEEVE_OCC);
    const recvChestMaskMover = attachMovingMask(stage, "receiver-chest-ext", P_RECV_SH_FRONT, RECV_SLEEVE_OCC);

    // Beat 1 (0..880ms): Left sender shifts his weight warmly forward from head to toe over planted feet.
    // Floor-pivoted skewX keeps both soles 100.000% flat on y=958 while carrying his waist forward seamlessly.
    const sendLegSkew = settle(-1.45, { from: 0, at: 0, spring: { freq: 0.88, zeta: 0.92 }, within: 880 });
    const sendWaistX = (ms) => (P_SEND_WAIST[1] - P_SEND_FLOOR[1]) * Math.tan((sendLegSkew(ms) * Math.PI) / 180);
    const sendTorsoRot = settle(2.3, { from: 0, at: 0, spring: { freq: 0.88, zeta: 0.90 }, within: 880 });

    ctx.track("sender-legs", { skewX: sendLegSkew }, DURATION);
    ctx.track("sender-torso", { x: sendWaistX, rotate: sendTorsoRot }, DURATION);

    // Sender's skeletal child head trails his offer (120ms lag) and performs ONE bounded acknowledging nod
    // (hoist excursion that dips and returns cleanly instead of accumulating tilt).
    const sendHeadRot = sum(
      settle(2.2, { from: 0, at: 120, spring: SPRINGS.poised, within: 650 }),
      hoist(2.6, { at: 640, out: 175, hold: 40, back: 270, easeOut: "inOut", easeBack: "inOut" })
    );
    ctx.track("sender-head", { rotate: sendHeadRot }, DURATION);

    // Beat 1b (0..880ms): Open envelope leads the handoff cleanly along a poised upward arc (+14, -24)
    // with one gentle poise tilt (+0.9 deg) toward the recipient.
    const envArc = arc(14, -24, { bow: 3.0, at: 0, spring: { freq: 0.88, zeta: 0.90 }, within: 880 });
    const envX = envArc.x;
    const envY = envArc.y;
    const envRot = settle(0.9, { from: 0, at: 0, spring: { freq: 0.88, zeta: 0.92 }, within: 880 });
    ctx.track("envelope", { x: envX, y: envY, rotate: envRot }, DURATION);

    // Beat 2 (180..1020ms): Right receiver meets the offer naturally from head to toe with grounded
    // floor-anchored poise over planted shoes, answering with a staggered bounded nod (770..1225ms).
    const recvLegSkew = settle(1.3, { from: 0, at: 180, spring: { freq: 0.90, zeta: 0.92 }, within: 840 });
    const recvWaistX = (ms) => (P_RECV_WAIST[1] - P_RECV_FLOOR[1]) * Math.tan((recvLegSkew(ms) * Math.PI) / 180);
    const recvTorsoRot = settle(-2.0, { from: 0, at: 180, spring: { freq: 0.90, zeta: 0.90 }, within: 840 });

    ctx.track("receiver-legs", { skewX: recvLegSkew }, DURATION);
    ctx.track("receiver-torso", { x: recvWaistX, rotate: recvTorsoRot }, DURATION);

    const recvHeadRot = sum(
      settle(-2.4, { from: 0, at: 320, spring: SPRINGS.poised, within: 600 }),
      hoist(-3.0, { at: 770, out: 165, hold: 40, back: 250, easeOut: "inOut", easeBack: "inOut" })
    );
    ctx.track("receiver-head", { rotate: recvHeadRot }, DURATION);

    // Beat 3 (240..1120ms): Wax-sealed invitation card glides calmly upward (-5, -48) out of
    // the V-pocket so the envelope carries the primary handoff rather than a self-propelled card.
    const cardArc = arc(-5, -48, { bow: 2.2, at: 240, spring: { freq: 0.92, zeta: 0.90 }, within: 880 });
    const cardRot = settle(-3.2, { from: 0, at: 280, spring: { freq: 0.90, zeta: 0.88 }, within: 900 });
    const cardTrack = {
      x: cardArc.x,
      y: cardArc.y,
      rotate: cardRot,
    };
    ctx.track("invitation-card", cardTrack, DURATION);
    if (flapMaskMover) ctx.track(flapMaskMover, cardTrack, DURATION);

    // Analytic shoulder-pivoted 2D IK for all four arms (`parent: sender-torso / receiver-torso`):
    // every arm pivots at its real anatomical shoulder in the carried torso frame and locks 0.000 px to `envelope`.
    const sendBackArmTracks = buildArmIkTracks(
      P_SEND_SH_BACK,
      P_SEND_WR_BACK,
      P_SEND_WAIST,
      sendWaistX,
      sendTorsoRot,
      envX,
      envY,
      envRot
    );
    const sendFrontArmTracks = buildArmIkTracks(
      P_SEND_SH_FRONT,
      P_SEND_WR_FRONT,
      P_SEND_WAIST,
      sendWaistX,
      sendTorsoRot,
      envX,
      envY,
      envRot
    );
    const recvBackArmTracks = buildArmIkTracks(
      P_RECV_SH_BACK,
      P_RECV_WR_BACK,
      P_RECV_WAIST,
      recvWaistX,
      recvTorsoRot,
      envX,
      envY,
      envRot
    );
    const recvFrontArmTracks = buildArmIkTracks(
      P_RECV_SH_FRONT,
      P_RECV_WR_FRONT,
      P_RECV_WAIST,
      recvWaistX,
      recvTorsoRot,
      envX,
      envY,
      envRot
    );

    ctx.track("sender-back-arm", sendBackArmTracks, DURATION);
    ctx.track("sender-front-arm", sendFrontArmTracks, DURATION);
    ctx.track("receiver-back-arm", recvBackArmTracks, DURATION);
    ctx.track("receiver-front-arm", recvFrontArmTracks, DURATION);

    if (sendChestMaskMover) ctx.track(sendChestMaskMover, sendFrontArmTracks, DURATION);
    if (recvChestMaskMover) ctx.track(recvChestMaskMover, recvFrontArmTracks, DURATION);
  },
};
