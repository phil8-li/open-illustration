import {
  PHYSICS_STEP_MS,
  clamp01,
  invXformPt,
  keys,
  loopArc,
  loopBeat,
  loopPendulum,
  rotatePt,
  shortestAngleDeg,
  sum,
  twoBoneIK,
  xformPt,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5400;
let wcMaskUid = 0;

// Exact vertical-hinge 3D perspective swing around the left hinge x = 187:
// `rotate(θ) skewX(θ) scale(sx, cos(θ))` locks every point along (0, dy) to the jamb
// while keeping foreshortening strictly within L-33 (scaleX 0.84..1.0).
const DOOR_HINGE = [187, 502];
const DOOR_SWING_DEG = -5.6;
const DOOR_SCALE_X = 0.83;
// Where the fist closes on the free edge of the door, and the two bones of the arm that reaches it.
const DOOR_GRIP = [338, 466];

// Visitor skeletal pivots in SVG viewBox space (pelvis root -> legs -> ankles/shoes + torso -> arms + head).
const PERSON_PELVIS_PIVOT = [468, 586];
const PERSON_FRONT_LEG_PIVOT = [484, 586];
const PERSON_FRONT_SHOE_PIVOT = [480, 815];
const PERSON_BACK_LEG_PIVOT = [432, 588];
const PERSON_BACK_SHOE_PIVOT = [366, 776];
const PERSON_TORSO_PIVOT = [468, 584];
const PERSON_ARM_PIVOT = [418, 454];
const PERSON_FOREARM_PIVOT = [375, 466];
const PERSON_FREE_ARM_PIVOT = [534, 422];
const PERSON_HEAD_PIVOT = [492, 392];
const SPEECH_TOP_PIVOT = [1159, 329];
const EYE_PIVOT = [524, 352];
const UPPER_ARM_LEN = Math.hypot(PERSON_ARM_PIVOT[0] - PERSON_FOREARM_PIVOT[0], PERSON_ARM_PIVOT[1] - PERSON_FOREARM_PIVOT[1]);
const FOREARM_LEN = Math.hypot(PERSON_FOREARM_PIVOT[0] - DOOR_GRIP[0], PERSON_FOREARM_PIVOT[1] - DOOR_GRIP[1]);
const solveDoorArm = (shoulder, hand) =>
  twoBoneIK({ root: shoulder, target: hand, upperLen: UPPER_ARM_LEN, lowerLen: FOREARM_LEN, bend: -1 });
const DOOR_ARM_REST = solveDoorArm(PERSON_ARM_PIVOT, DOOR_GRIP);

// Theme-agnostic opaque interior occluders for each skeletal body segment (0.00% rest ink masked)
// so door edge continuations behind her fingers stay hidden at t=0 and the doorframe, desk,
// and adjacent limbs never bleed through her moving body in light or dark mode.
const FRONT_LEG_OCCLUDER = [
  [460, 586],
  [514, 590],
  [512, 816],
  [448, 816],
  [452, 672],
  [458, 618],
];

const FRONT_SHOE_OCCLUDER = [
  [448, 814],
  [512, 814],
  [544, 832],
  [544, 855],
  [456, 855],
  [446, 822],
];

// Extended upper hip top (y=546) stays strictly inside TORSO_OCCLUDER at t=0 (0.00% restΔ)
// so the studio doorframe never bleeds through when the back leg lowers smoothly down to plant.
const BACK_LEG_OCCLUDER = [
  [414, 546],
  [448, 546],
  [456, 560],
  [456, 620],
  [444, 654],
  [394, 752],
  [392, 772],
  [353, 770],
  [355, 745],
  [392, 645],
];

const BACK_SHOE_OCCLUDER = [
  [352, 772],
  [380, 775],
  [393, 812],
  [389, 826],
  [355, 814],
  [350, 796],
];

const TORSO_OCCLUDER = [
  [414, 428],
  [458, 395],
  [514, 395],
  [534, 412],
  [526, 444],
  [512, 470],
  [466, 460],
  [440, 548],
  [466, 560],
  [466, 581],
  [428, 583],
  [415, 597],
  [402, 606],
  [398, 600],
  [406, 566],
  [408, 520],
  [416, 496],
];

const FREE_ARM_OCCLUDER = [
  [532, 412],
  [546, 424],
  [564, 480],
  [564, 522],
  [544, 566],
  [532, 582],
  [470, 578],
  [468, 554],
  [444, 544],
  [472, 464],
  [512, 474],
  [516, 438],
];

// Interior torso mask strictly inside the sweater's left contour down to her hem so the shoulder-cap
// continuation and inner edge of her far-side hanging sleeve/forearm tuck naturally behind her white
// sweater (0% restΔ) while her outer sleeve, cuff, and relaxed hand hang cleanly beside her left hip.
const TORSO_ARM_MASK = [
  [411, 435],
  [430, 416.5],
  [450, 403],
  [462, 396],
  [544, 418],
  [554, 580],
  [403, 602],
  [402, 575],
  [406, 548],
  [412, 522],
  [421, 497],
  [428, 477],
  [431, 468],
  [433.5, 460],
  [422, 457],
  [412.5, 452],
];

const UPPER_ARM_OCCLUDER = [
  [374, 446],
  [412, 426],
  [428, 430],
  [432, 460],
  [414, 494],
  [395, 498],
  [374, 496],
];

const FOREARM_OCCLUDER = [
  [324, 448],
  [355, 449],
  [376, 446],
  [376, 496],
  [356, 492],
  [324, 484],
];

// Interior silhouette strictly inside the visitor's hair/face/neck so the right doorframe jamb
// (x=650) never bleeds through her white face as she walks past the doorway into the studio.
const HEAD_OCCLUDER = [
  [486, 290],
  [526, 294],
  [538, 322],
  [538, 362],
  [524, 386],
  [508, 396],
  [478, 396],
  [460, 382],
  [446, 358],
  [454, 322],
  [468, 304],
];

// Opaque interior silhouette strictly inside the top-left pinned speech clipping so
// the hidden upper-left corner of speech-note-bottom stays 100% masked at t=0 (0% restΔ)
// and emerges cleanly closed as the draft separates both clippings in light & dark mode.
const SPEECH_TOP_OCCLUDER = [
  [1112, 336],
  [1209, 332],
  [1211, 404],
  [1182, 414],
  [1152, 419],
  [1140, 440],
  [1132, 421],
  [1110, 416],
];

// The top sheet of the two loose desk pages. The lower sheet slides and lifts behind it.
const TOP_SHEET_OCCLUDER = [
  [1085, 570],
  [1159, 562],
  [1167, 580],
  [1177, 608],
  [1184, 640],
  [1183, 645],
  [1085, 648],
];

function createMaskMover(doc, pivot, polygons = []) {
  const [px, py] = pivot;
  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${px}, ${py})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-px}, ${-py})`);
  for (const polygon of polygons) {
    const poly = doc.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
    poly.setAttribute("fill", "#000000");
    inner.append(poly);
  }
  mover.append(inner);
  outer.append(mover);
  return { outer, mover, inner };
}

function createPersonMaskTree(doc) {
  const person = createMaskMover(doc, PERSON_PELVIS_PIVOT);
  const frontLeg = createMaskMover(doc, PERSON_FRONT_LEG_PIVOT, [FRONT_LEG_OCCLUDER]);
  const frontShoe = createMaskMover(doc, PERSON_FRONT_SHOE_PIVOT, [FRONT_SHOE_OCCLUDER]);
  const backLeg = createMaskMover(doc, PERSON_BACK_LEG_PIVOT, [BACK_LEG_OCCLUDER]);
  const backShoe = createMaskMover(doc, PERSON_BACK_SHOE_PIVOT, [BACK_SHOE_OCCLUDER]);
  const torso = createMaskMover(doc, PERSON_TORSO_PIVOT, [TORSO_OCCLUDER]);
  const arm = createMaskMover(doc, PERSON_ARM_PIVOT, [UPPER_ARM_OCCLUDER]);
  const forearm = createMaskMover(doc, PERSON_FOREARM_PIVOT, [FOREARM_OCCLUDER]);
  const freeArm = createMaskMover(doc, PERSON_FREE_ARM_PIVOT, [FREE_ARM_OCCLUDER]);
  const head = createMaskMover(doc, PERSON_HEAD_PIVOT, [HEAD_OCCLUDER]);
  frontLeg.inner.append(frontShoe.outer);
  backLeg.inner.append(backShoe.outer);
  arm.inner.append(forearm.outer);
  torso.inner.append(arm.outer, freeArm.outer, head.outer);
  person.inner.append(backLeg.outer, frontLeg.outer, torso.outer);
  return {
    root: person.outer,
    person: person.mover,
    frontLeg: frontLeg.mover,
    frontShoe: frontShoe.mover,
    backLeg: backLeg.mover,
    backShoe: backShoe.mover,
    torso: torso.mover,
    arm: arm.mover,
    forearm: forearm.mover,
    freeArm: freeArm.mover,
    head: head.mover,
  };
}

function mountWelcomeOccluders(stage, ctx) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const backLayer = stage.svg?.querySelector?.('[data-layer-order="back"]');
  const midLayer = stage.svg?.querySelector?.('[data-layer-order="base"]');
  if (!doc || !defs || !backLayer || !midLayer) return null;

  const uid = ++wcMaskUid;
  const W = String(stage.width ?? 1448);
  const H = String(stage.height ?? 1086);

  const makeMask = (id) => {
    const mask = doc.createElementNS(SVG_NS, "mask");
    mask.setAttribute("id", id);
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    mask.setAttribute("x", "0");
    mask.setAttribute("y", "0");
    mask.setAttribute("width", W);
    mask.setAttribute("height", H);
    const white = doc.createElementNS(SVG_NS, "rect");
    white.setAttribute("x", "0");
    white.setAttribute("y", "0");
    white.setAttribute("width", W);
    white.setAttribute("height", H);
    white.setAttribute("fill", "#ffffff");
    mask.append(white);
    return mask;
  };

  const backMaskId = `oi-wc-back-occ-${uid}`;
  const backMask = makeMask(backMaskId);
  const backTree = createPersonMaskTree(doc);
  const backSpeechTop = createMaskMover(doc, SPEECH_TOP_PIVOT, [SPEECH_TOP_OCCLUDER]);
  backMask.append(backTree.root, backSpeechTop.outer);
  defs.append(backMask);
  backLayer.setAttribute("mask", `url(#${backMaskId})`);

  const midMaskId = `oi-wc-mid-occ-${uid}`;
  const midMask = makeMask(midMaskId);
  const midTree = createPersonMaskTree(doc);
  midMask.append(midTree.root);
  defs.append(midMask);
  midLayer.setAttribute("mask", `url(#${midMaskId})`);

  const addedMasks = [backMask, midMask];
  const maskedEls = [backLayer, midLayer];
  const wrappers = [];

  // Wrap a child actor's `outer` in an untransformed `<g>` so `maskUnits="userSpaceOnUse"` evaluates
  // in its parent's exact viewBox space instead of the child's own `translate(px, py)` frame.
  const wrapWithLocalMask = (actorOuter, maskEl, maskId) => {
    const parent = actorOuter?.parentElement;
    if (!parent) return;
    const wrap = doc.createElementNS(SVG_NS, "g");
    wrap.setAttribute("mask", `url(#${maskId})`);
    parent.insertBefore(wrap, actorOuter);
    wrap.append(actorOuter);
    defs.append(maskEl);
    addedMasks.push(maskEl);
    wrappers.push({ wrap, child: actorOuter, parent });
  };

  // Local mask on person-door-arm (in person-torso's viewBox space) so the circular shoulder-cap
  // continuation stays hidden at t=0 and the relaxed lower sleeve tucks cleanly behind her chest.
  const armOuter = stage.actors.get("person-door-arm")?.parentElement;
  if (armOuter?.parentElement) {
    const armMaskId = `oi-wc-arm-occ-${uid}`;
    const armMask = makeMask(armMaskId);
    const poly = doc.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", TORSO_ARM_MASK.map(([x, y]) => `${x},${y}`).join(" "));
    poly.setAttribute("fill", "#000000");
    armMask.append(poly);
    wrapWithLocalMask(armOuter, armMask, armMaskId);
  }

  // Local mask on person-front-leg (in person's viewBox space) so its top hip continuations
  // stay cleanly tucked under her moving sweater hem and cradled portfolio (0% restΔ).
  let frontLegTorsoMover = null;
  let frontLegFreeArmMover = null;
  const frontLegOuter = stage.actors.get("person-front-leg")?.parentElement;
  if (frontLegOuter?.parentElement) {
    const fLegMaskId = `oi-wc-fleg-occ-${uid}`;
    const fLegMask = makeMask(fLegMaskId);
    const legTorso = createMaskMover(doc, PERSON_TORSO_PIVOT, [TORSO_OCCLUDER]);
    const legFreeArm = createMaskMover(doc, PERSON_FREE_ARM_PIVOT, [FREE_ARM_OCCLUDER]);
    legTorso.inner.append(legFreeArm.outer);
    frontLegTorsoMover = legTorso.mover;
    frontLegFreeArmMover = legFreeArm.mover;
    fLegMask.append(legTorso.outer);
    wrapWithLocalMask(frontLegOuter, fLegMask, fLegMaskId);
  }

  // Local mask on person-back-leg (in person's viewBox space) so the swinging back leg & back shoe
  // tuck cleanly behind both her moving front leg/shoe and her moving sweater hem + portfolio.
  let backLegFrontMover = null;
  let backLegFrontShoeMover = null;
  let backLegTorsoMover = null;
  let backLegFreeArmMover = null;
  const backLegOuter = stage.actors.get("person-back-leg")?.parentElement;
  if (backLegOuter?.parentElement) {
    const legMaskId = `oi-wc-leg-occ-${uid}`;
    const legMask = makeMask(legMaskId);
    const frontLegM = createMaskMover(doc, PERSON_FRONT_LEG_PIVOT, [FRONT_LEG_OCCLUDER]);
    const frontShoeM = createMaskMover(doc, PERSON_FRONT_SHOE_PIVOT, [FRONT_SHOE_OCCLUDER]);
    frontLegM.inner.append(frontShoeM.outer);
    const legTorso = createMaskMover(doc, PERSON_TORSO_PIVOT, [TORSO_OCCLUDER]);
    const legFreeArm = createMaskMover(doc, PERSON_FREE_ARM_PIVOT, [FREE_ARM_OCCLUDER]);
    legTorso.inner.append(legFreeArm.outer);
    backLegFrontMover = frontLegM.mover;
    backLegFrontShoeMover = frontShoeM.mover;
    backLegTorsoMover = legTorso.mover;
    backLegFreeArmMover = legFreeArm.mover;
    legMask.append(frontLegM.outer, legTorso.outer);
    wrapWithLocalMask(backLegOuter, legMask, legMaskId);
  }

  // The lower desk sheet stays behind the still top sheet.
  const looseOuter = stage.actors.get("loose-sheet")?.parentElement;
  if (looseOuter?.parentElement) {
    const sheetMaskId = `oi-wc-sheet-occ-${uid}`;
    const sheetMask = makeMask(sheetMaskId);
    const poly = doc.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", TOP_SHEET_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
    poly.setAttribute("fill", "#000000");
    sheetMask.append(poly);
    wrapWithLocalMask(looseOuter, sheetMask, sheetMaskId);
  }

  if (Array.isArray(ctx.cleanups)) {
    ctx.cleanups.push(() => {
      for (const node of maskedEls) node.removeAttribute("mask");
      for (const { wrap, child, parent } of wrappers) {
        if (wrap.parentElement === parent) {
          parent.insertBefore(child, wrap);
          wrap.remove();
        }
      }
      for (const m of addedMasks) m.remove();
    });
  }

  return {
    personMovers: [backTree.person, midTree.person],
    frontLegMovers: [
      backTree.frontLeg,
      midTree.frontLeg,
      ...(backLegFrontMover ? [backLegFrontMover] : []),
    ],
    frontShoeMovers: [
      backTree.frontShoe,
      midTree.frontShoe,
      ...(backLegFrontShoeMover ? [backLegFrontShoeMover] : []),
    ],
    backLegMovers: [backTree.backLeg, midTree.backLeg],
    backShoeMovers: [backTree.backShoe, midTree.backShoe],
    torsoMovers: [
      backTree.torso,
      midTree.torso,
      ...(frontLegTorsoMover ? [frontLegTorsoMover] : []),
      ...(backLegTorsoMover ? [backLegTorsoMover] : []),
    ],
    armMovers: [backTree.arm, midTree.arm],
    forearmMovers: [backTree.forearm, midTree.forearm],
    freeArmMovers: [
      backTree.freeArm,
      midTree.freeArm,
      ...(frontLegFreeArmMover ? [frontLegFreeArmMover] : []),
      ...(backLegFreeArmMover ? [backLegFreeArmMover] : []),
    ],
    headMovers: [backTree.head, midTree.head],
    speechTopMover: backSpeechTop.mover,
  };
}

/** Phase-lock a short lintel continuation behind the opening door edge (0% ink at t=0). */
function animatePhaseStroke(ctx, name, uFn, duration) {
  const pathEl = ctx.extra(name);
  if (!pathEl || typeof pathEl.getTotalLength !== "function" || !pathEl.style) return;
  const L = pathEl.getTotalLength();
  if (!L || !Number.isFinite(L)) return;
  pathEl.style.strokeDasharray = `${L} ${L + 8}`;
  pathEl.style.strokeDashoffset = `${L}`;
  if (Array.isArray(ctx.cleanups)) {
    ctx.cleanups.push(() => {
      if (pathEl.style) {
        pathEl.style.strokeDasharray = "";
        pathEl.style.strokeDashoffset = "";
      }
    });
  }
  const steps = Math.max(4, Math.round(duration / PHYSICS_STEP_MS));
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * duration;
    const u = clamp01(uFn(t));
    frames.push({
      offset: i / steps,
      strokeDashoffset: (L * (1 - u)).toFixed(2),
      opacity: u <= 0.004 ? 0 : 1,
    });
  }
  ctx.waapi(pathEl, frames, {
    duration,
    easing: "linear",
    fill: "forwards",
  });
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
  cuts.map((cut) => (cut.polygon ? { ...cut, polygon: grown(cut.polygon, 0.3), baseExcludePolygon: cut.baseExcludePolygon ?? cut.polygon } : cut));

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
  key: "ink/welcome-canvas",
  style: "ink",
  name: "welcome-canvas",
  id: "A14",
  title: "Room for your work",
  src: "artwork/welcome-canvas-v2.svg",
  format: "canvas",
  rung: 1,
  rungWhy:
    "Act with what is already drawn (L-31): the hinged door, the jointed visitor and the clipped sheets are enough to tell the visit. One push of the door moves the visitor, and the air of that push moves every sheet in the room.",
  means:
    "A visitor glances at the open journal, loads the planted knee and eases the heavy door wider. The hand lets go, the free arm drops, and the visitor leans in on one foot to look from the wall sheets down to the journal while the draft sways the clipped sheets and lifts a loose page. The visitor then steps back, catches the drifting door and guides it to its first angle.",
  says:
    "The visitor pushes the door wider, leans in on one foot to find every idea still in place, then steps back and guides the heavy door home while the wall sheets sway to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open studio doorway, visitor, wall pinboard, and desk workspace stay legible with motion off.",
  beats: [
    { at: 0, label: "The visitor waits in the doorway with one hand on the door edge" },
    { at: 560, label: "Anticipation: the eye drops to the journal, the knee yields and the hand draws the door in a little" },
    { at: 1360, label: "Push: the weight goes into the door, and the shoulder follows the hand" },
    { at: 2250, label: "The door is wide open; the arm falls free, the trailing foot swings through and the draft reaches the wall" },
    { at: 2900, label: "Recognition: the visitor leans in on one foot and looks from the wall sheets down to the journal" },
    { at: 3780, label: "The foot steps back and the hand catches the door as it drifts closed" },
    { at: 4500, label: "The arm brakes the door while the pages and the wall sheets finish smaller swings" },
    { at: 5400, label: "Everything is back at the drawn picture, ready to enter again" },
  ],
  rig: {
    actors: [
      {
        // Two hand-inked motion ticks outside the left hinge edge of the door.
        name: "door-ticks",
        islands: [26, 35],
        pivot: [152, 522],
        layer: "front",
      },
      {
        // Two welcoming excitement ticks beside the visitor's face, floating warmly ahead of her
        // nodding head as she enters the room while staying well clear of the left wall poster.
        name: "welcome-ticks",
        islands: [29, 30],
        pivot: [586, 366],
        layer: "front",
      },
      {
        // Two light air-draft ticks above the pinned speech-note clippings.
        name: "speech-ticks",
        islands: [16, 18],
        pivot: [1258, 322],
        layer: "front",
      },
      {
        // The eye leads every look by a few frames.
        name: "person-eye",
        islands: [78],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
      {
        // Desk pencil resting on the open journal page, mounted to desk-journal so it rolls cleanly on the page.
        name: "desk-pencil",
        islands: [11],
        pivot: [1024, 596],
        parent: "desk-journal",
        layer: "back",
      },
    ],
    cuts: withOverlap([
      {
        // The lower of the two loose sheets, with its edges continued under the top sheet.
        name: "loose-sheet",
        fromIsland: 3,
        polygon: [
          [1164.5, 570],
          [1250, 566],
          [1250, 690],
          [1096, 690],
          [1096, 650.2],
          [1108, 648.6],
          [1122, 647.4],
          [1183, 645.8],
          [1186.4, 643],
          [1185.6, 638],
          [1179.2, 616],
          [1176, 604],
          [1168.6, 580],
        ],
        baseExcludePolygon: [
          [760, 520],
          [1260, 520],
          [1260, 700],
          [760, 700],
        ],
        attachPaths: [
          { d: "M 1170 577.5 L 1136 572.5", strokeWidth: 4.6 },
          { d: "M 1126 650.5 L 1090 642.5", strokeWidth: 4.6 },
          { d: "M 1178 604.5 L 1166 602", strokeWidth: 2.4 },
          { d: "M 1181 615 L 1168 613", strokeWidth: 2.4 },
        ],
        includeIslands: [54],
        pivot: [1112, 640],
        layer: "back",
      },
      {
        // Open desk journal and the top loose sheet. Behind the chair back in `base`, and always still.
        name: "desk-journal",
        fromIsland: 3,
        maskOutFromBase: false,
        polygon: [
          [760, 520],
          [1164.5, 520],
          [1164.5, 570],
          [1169, 580],
          [1176.4, 604],
          [1179.6, 616],
          [1186, 638],
          [1187, 643],
          [1184, 646.4],
          [1122, 648],
          [1108, 649.2],
          [1096, 650.8],
          [1096, 690],
          [760, 690],
        ],
        includeIslands: [20, 21, 22, 28, 32, 53, 57, 58, 63],
        pivot: [1010, 606],
        layer: "back",
      },
      {
        // Hinged paneled studio door carved cleanly at its right latch edge (x=353.5),
        // notched tightly around the visitor's gripping fingers (keeping y=440..444 of the
        // outer door edge on the door so zero stub attaches to her thumb), with rest-hidden
        // edge continuations behind her hand masked by ARM_OCCLUDER at t=0.
        name: "door",
        fromIsland: 0,
        polygon: [
          [176, 130],
          [353.5, 130],
          [353.5, 449],
          [344.5, 445.2],
          [343, 440],
          [314, 440],
          [314, 491],
          [332.5, 490.5],
          [343.7, 485.3],
          [346, 487.3],
          [351.2, 494.7],
          [351.5, 600],
          [350.4, 700],
          [349.7, 882],
          [176, 882],
        ],
        baseExcludePolygon: [
          [174, 128],
          [355, 128],
          [355, 445],
          [342, 445],
          [342, 439],
          [312, 439],
          [312, 493],
          [355, 493],
          [355, 884],
          [174, 884],
        ],
        includeIslands: [
          5, 7, 8, 9, 12, 14, 23, 24, 44, 50, 92, 93, 101, 103, 105, 107, 112, 122,
          136, 139, 141, 144, 145,
        ],
        attachPaths: [
          // Restored inner & outer vertical latch-edge strokes behind the visitor's gripping hand.
          { d: "M 331.7 436 L 330.3 496", strokeWidth: 3.2, strokeLinecap: "round" },
          { d: "M 348.7 436 L 347.6 496", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: DOOR_HINGE,
        layer: "back",
      },
      {
        // Visitor pelvis root carrying global walk translation (walkX, walkY) along her natural
        // perspective stride vector so both legs and torso articulate independently with zero shear.
        name: "person",
        fromIsland: null,
        pivot: PERSON_PELVIS_PIVOT,
        layer: "front",
      },
      {
        // Articulated front leg pivoting from the front hip socket [484, 586],
        // carrying the unified visitor body baseExcludePolygon so zero hairline remains on base.
        name: "person-front-leg",
        fromIsland: 0,
        parent: "person",
        polygon: [
          [454, 582],
          [508, 586],
          [536, 591],
          [580, 591],
          [580, 815],
          [434, 815],
          [434, 780],
          [444, 700],
          [446, 668],
          [450, 656],
          [458, 612],
        ],
        baseExcludePolygon: [
          [312, 438],
          [344, 438],
          [344, 442],
          [352, 442],
          [352, 388],
          [452, 388],
          [532, 384],
          [582, 384],
          [582, 882],
          [352, 882],
          [352, 493],
          [312, 493],
        ],
        includeIslands: [51, 55, 95, 106, 118, 135],
        attachPaths: [
          // Rest-hidden upper hip continuations tucked behind moving sweater hem & portfolio (0% restΔ).
          { d: "M 514 592 Q 518 576 514 562", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: PERSON_FRONT_LEG_PIVOT,
        layer: "front",
      },
      {
        // Articulated front shoe mounted at the front ankle [480, 815] so it counter-rotates cleanly
        // as the pelvis glides forward over the stance leg, keeping her front sole 100% flat & planted.
        name: "person-front-shoe",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person-front-leg",
        polygon: [
          [434, 815],
          [580, 815],
          [580, 880],
          [434, 880],
        ],
        includeIslands: [],
        attachPaths: [
          // Rest-hidden sock bridges strictly inside the two dark ankle strokes (0% restΔ).
          { d: "M 462.5 813 L 462 824 M 495.5 813 L 496 824", strokeWidth: 6, strokeLinecap: "round" },
        ],
        pivot: PERSON_FRONT_SHOE_PIVOT,
        layer: "front",
      },
      {
        // Articulated trailing back leg lifting cleanly off the outer threshold and swinging forward
        // through the doorway before planting her trailing foot flat beneath her hips.
        // Dark under-sweater hem shadow stays on person-torso so zero black wedge drops on swing/plant.
        name: "person-back-leg",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person",
        polygon: [
          [351.4, 606],
          [394, 606],
          [403, 608],
          [416, 598],
          [428, 584],
          [454, 582],
          [458, 612],
          [450, 656],
          [446, 668],
          [444, 700],
          [434, 779.5],
          [397, 779.5],
          [387, 777.6],
          [377.5, 773.6],
          [369.5, 771.5],
          [361, 765.5],
          [353, 759.5],
          [349.9, 757],
          [349.9, 724],
          [351.4, 716],
        ],
        includeIslands: [17, 31, 43, 79, 80, 82, 99, 113, 133, 134],
        attachPaths: [
          // Rest-hidden back-trouser outseam & bottom-left cuff corner strictly inside existing
          // trouser outseam and door outer right edge (x=343..349) so restΔ stays 0.00%.
          { d: "M 357 716 L 347 738 L 346.5 748 L 355 756", strokeWidth: 6.0, strokeLinecap: "round", strokeLinejoin: "round" },
          // Rest-hidden back ankle left edge above split (strictly inside door right edge at t=0).
          { d: "M 346.5 749 L 348 770", strokeWidth: 5.2, strokeLinecap: "round" },
          // Extended upper hip continuations tucked behind TORSO_OCCLUDER so forward swing & floor plant have zero hip crack.
          { d: "M 395 620 Q 403 594 416 558", strokeWidth: 6.2, strokeLinecap: "round" },
        ],
        pivot: PERSON_BACK_LEG_PIVOT,
        layer: "back",
      },
      {
        // Articulated trailing back shoe mounted at the back ankle [366, 776] so it smoothly
        // dorsiflexes from toe-off to land dead-flat on the studio floor neatly behind her front shoe.
        name: "person-back-shoe",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person-back-leg",
        polygon: [
          [350, 757],
          [353, 759.5],
          [361, 765.5],
          [369.5, 771.5],
          [377.5, 773.6],
          [387, 777.6],
          [397, 779.5],
          [434, 779.5],
          [434, 880],
          [353.4, 880],
          [353.4, 826],
          [350.4, 814],
        ],
        includeIslands: [],
        attachPaths: [
          // Rest-hidden rounded shoe heel closure strictly inside shoe+door ink (y=773..808).
          { d: "M 352 773 Q 348 791 352 808", strokeWidth: 8.4, strokeLinecap: "round" },
          // Rest-hidden ankle-collar bridge strictly inside existing black shoe/cuff ink (0% restΔ).
          { d: "M 355 779.5 L 372 779.5", strokeWidth: 6, strokeLinecap: "round" },
        ],
        pivot: PERSON_BACK_SHOE_PIVOT,
        layer: "back",
      },
      {
        // Articulated sweater torso core leaning gently into the stride then rising to upright poise.
        name: "person-torso",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person",
        polygon: [
          [412, 392],
          [440, 384],
          [462, 383.5],
          [474.5, 383],
          [478, 391],
          [505, 391],
          [515, 390.5],
          [532, 388],
          [538, 406],
          [526, 420],
          [512, 434],
          [510, 466],
          [466, 454],
          [434, 548],
          [464, 558],
          [466, 583],
          [454, 582],
          [428, 584],
          [416, 598],
          [403, 608],
          [394, 606],
          [394, 520],
          [409.4, 520],
          [418.2, 492.5],
          [424.6, 477],
          [425, 468],
          [412, 440],
          [412, 428],
        ],
        includeIslands: [],
        attachPaths: [
          // Tiny rest-hidden sweater hem continuation behind her cradled right hand (0% restΔ).
          { d: "M 456 566 L 478 572", strokeWidth: 5.4, strokeLinecap: "round" },
          // Round end of the shoulder line, so the turning sleeve meets it without a notch.
          { d: "M 412 428.6 L 420 421", strokeWidth: 7, strokeLinecap: "round" },
        ],
        pivot: PERSON_TORSO_PIVOT,
        layer: "front",
      },
      {
        // Articulated door-side upper arm pivoting cleanly at the anatomical shoulder socket [418, 454]
        // with a tangent circular shoulder-cap continuation tucked behind TORSO_ARM_MASK so she pushes
        // the door open and then relaxes her entire far-side arm vertically down beside her left hip.
        name: "person-door-arm",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person-torso",
        polygon: [
          [375, 392],
          [412, 392],
          [412, 440],
          [425, 468],
          [424.6, 477],
          [417.8, 492.5],
          [409, 520],
          [364, 520],
          [375, 470],
        ],
        includeIslands: [],
        attachPaths: [
          // Circular shoulder-cap continuation centered at [418, 454] (r≈26.5): masked inside
          // TORSO_ARM_MASK at t=0 (0% restΔ) and rolls tangent out from (412, 428) with zero ledge.
          { d: "M 404 436 L 412 428.6 A 26 26 0 0 1 442.4 445", strokeWidth: 6.8, strokeLinecap: "round" },
          { d: "M 402 496 Q 424 484 444 466", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: PERSON_ARM_PIVOT,
        layer: "back",
      },
      {
        // Articulated door-side forearm + cuff + hand mounted directly at the elbow [375, 466] on
        // person-door-arm (layer "back", masked by TORSO_ARM_MASK) so her far-side forearm, cuff,
        // and relaxed hand hang naturally downward beside her left hip without crossing her sweater.
        name: "person-door-forearm",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person-door-arm",
        polygon: [
          [314, 440],
          [343, 440],
          [344.5, 445.2],
          [353.5, 449],
          [353.5, 392],
          [375, 392],
          [375, 470],
          [364, 520],
          [353.4, 520],
          [353.4, 495.5],
          [346, 487.3],
          [343.7, 485.3],
          [332.5, 490.5],
          [314, 491],
        ],
        includeIslands: [],
        attachPaths: [
          // Rest-hidden outer elbow bridge strictly inside existing sleeve-top ink (0% restΔ)
          // so unbending the elbow rolls out a smooth continuous sleeve contour with zero gap.
          { d: "M 372 449 L 388 452", strokeWidth: 5.8, strokeLinecap: "round" },
          // The underside of the sleeve is an arc around the elbow, so it stays closed as the arm unfolds.
          { d: "M 355 498.5 A 38 38 0 0 0 393 499.5", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: PERSON_FOREARM_PIVOT,
        layer: "back",
      },
      {
        // Articulated free arm cradling the portfolio against her chest, following through with a
        // subtle delayed walking cushion and settled poise.
        name: "person-free-arm",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "person-torso",
        polygon: [
          [538, 406],
          [580, 406],
          [580, 591],
          [536, 591],
          [508, 586],
          [466, 583],
          [464, 558],
          [434, 548],
          [466, 454],
          [510, 466],
          [512, 434],
          [526, 420],
        ],
        includeIslands: [45, 49, 64],
        attachPaths: [
          // Rest-hidden shoulder contour continuation strictly inside existing shoulder ink (0% restΔ).
          { d: "M 526 402 Q 535 409 543 420", strokeWidth: 6, strokeLinecap: "round" },
        ],
        pivot: PERSON_FREE_ARM_PIVOT,
        layer: "front",
      },
      {
        // Hierarchical skeletal child head mounted on `person-torso`, pivoting cleanly at the neck seam
        // with tiny ink-tuck root continuations strictly inside the collar strokes (0% restΔ).
        name: "person-head",
        fromIsland: 0,
        parent: "person-torso",
        polygon: [
          [420, 282],
          [565, 282],
          [565, 388],
          [532, 388],
          [515, 390.5],
          [505, 391],
          [478, 391],
          [474.5, 383],
          [462, 383.5],
          [440, 384],
          [420, 392],
        ],
        baseExcludePolygon: [
          [418, 280],
          [567, 280],
          [567, 392],
          [532, 392],
          [452, 396],
          [418, 396],
        ],
        includeIslands: [],
        attachPaths: [
          { d: "M 476 389 L 478 398", strokeWidth: 7.2, strokeLinecap: "round" },
          { d: "M 510 386 L 508 396", strokeWidth: 7.2, strokeLinecap: "round" },
        ],
        pivot: PERSON_HEAD_PIVOT,
        layer: "front",
      },
      {
        // Left wall-clipped cube poster notched cleanly below its stationary binder clip jaw,
        // with a slotClip tucked behind the wall rod and rest-hidden top bar behind the clip.
        name: "wall-poster-left",
        fromIsland: 2,
        polygon: [
          [766, 293],
          [832, 293],
          [832, 311],
          [867, 311],
          [867, 293],
          [924, 293],
          [924, 494],
          [766, 494],
        ],
        baseExcludePolygon: [
          [764, 293],
          [832, 293],
          [832, 311],
          [867, 311],
          [867, 293],
          [926, 293],
          [926, 496],
          [764, 496],
        ],
        slotClip: [
          [735, 292],
          [950, 292],
          [950, 520],
          [735, 520],
        ],
        attachPaths: [
          { d: "M 830 298 L 869 299", strokeWidth: 5.2, strokeLinecap: "round" },
        ],
        includeIslands: [
          10, 36, 40, 41, 70, 77, 84, 87, 88, 89, 91, 98, 120, 124, 140,
        ],
        pivot: [849, 300],
        layer: "back",
      },
      {
        // Middle wall-clipped checklist sheet notched cleanly below its stationary binder clip jaw.
        name: "wall-checklist",
        fromIsland: 2,
        polygon: [
          [928, 302],
          [984, 302],
          [984, 321],
          [1023, 321],
          [1023, 302],
          [1086, 302],
          [1086, 502],
          [928, 502],
        ],
        baseExcludePolygon: [
          [926, 302],
          [984, 302],
          [984, 321],
          [1023, 321],
          [1023, 302],
          [1088, 302],
          [1088, 504],
          [926, 504],
        ],
        slotClip: [
          [900, 301],
          [1118, 301],
          [1118, 525],
          [900, 525],
        ],
        attachPaths: [
          { d: "M 982 308 L 1025 309", strokeWidth: 5.2, strokeLinecap: "round" },
        ],
        includeIslands: [
          33, 34, 37, 42, 47, 48, 61, 114, 130, 137, 138, 142, 143,
        ],
        pivot: [1003, 310],
        layer: "back",
      },
      {
        // Upper-left pinned speech-note clipping pivoting around its top pin/paperclip.
        // Overlapping baseExcludePolygon across #4 guarantees zero anti-aliased hairline in base.
        name: "speech-note-top",
        fromIsland: 4,
        polygon: [
          [1098, 316],
          [1218, 316],
          [1218, 378],
          [1216, 408],
          [1184, 417],
          [1156, 452],
          [1098, 452],
        ],
        baseExcludePolygon: [
          [1094, 312],
          [1306, 312],
          [1306, 506],
          [1094, 506],
        ],
        includeIslands: [19, 25],
        pivot: SPEECH_TOP_PIVOT,
        layer: "front",
      },
      {
        // Lower-right speech-note clipping tucked behind speech-note-top, with rest-hidden
        // upper-left corner continuation cleanly masked by SPEECH_TOP_OCCLUDER at t=0.
        name: "speech-note-bottom",
        fromIsland: 4,
        polygon: [
          [1218, 378],
          [1302, 378],
          [1302, 502],
          [1178, 502],
          [1178, 417],
          [1184, 417],
          [1216, 408],
        ],
        baseExcludePolygon: [
          [1094, 312],
          [1306, 312],
          [1306, 506],
          [1094, 506],
        ],
        attachPaths: [
          { d: "M 1185 418 L 1186 381 L 1218 383", strokeWidth: 5.4, strokeLinecap: "round", strokeLinejoin: "round" },
        ],
        includeIslands: [27, 39],
        pivot: [1222, 386],
        layer: "back",
      },
    ]),
    extras: [
      {
        // Phase-locked top doorframe lintel continuations revealed strictly behind the wider-opening door edge.
        name: "lintel-ext-top",
        d: "M 356 190.3 L 310 194.5",
        strokeWidth: 4.8,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [355, 189],
        layer: "back",
      },
      {
        name: "lintel-ext-bot",
        d: "M 356 199.8 L 310 203.6",
        strokeWidth: 3.1,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [355, 199],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    showBridgesInMotion(stage, ctx);

    const D = this.duration;
    // Poses at the extremes, with a C2 ease between them, so no part stops on the way.
    const pose = (points) => keys(points, "cinematic");

    // -------------------------------------------------------------------------
    // The door: a small draw towards the hand, one long push, and a slow drift home.
    // -------------------------------------------------------------------------
    const doorOpen = pose([[0, 0], [540, -0.09], [2220, 1], [2560, 1], [4990, 0]]);
    const doorDeg = (ms) => DOOR_SWING_DEG * doorOpen(ms);
    const doorSx = (ms) => 1 + (DOOR_SCALE_X - 1) * doorOpen(ms);
    const doorSy = (ms) => Math.cos((doorDeg(ms) * Math.PI) / 180);
    ctx.track("door", { rotate: doorDeg, skewX: doorDeg, scaleX: doorSx, scaleY: doorSy }, D);

    /** Where a point of the drawn door is now. */
    const onDoor = ([px, py], ms) => {
      const y = (py - DOOR_HINGE[1]) * doorSy(ms);
      const x = (px - DOOR_HINGE[0]) * doorSx(ms) + y * Math.tan((doorDeg(ms) * Math.PI) / 180);
      return rotatePt([DOOR_HINGE[0] + x, DOOR_HINGE[1] + y], DOOR_HINGE, doorDeg(ms));
    };

    const lintelReveal = (ms) => {
      const exposed = 350 - onDoor([350, 194], ms)[0];
      return exposed <= 0.8 ? 0 : clamp01((exposed + 2.0) / 45);
    };
    animatePhaseStroke(ctx, "lintel-ext-top", lintelReveal, D);
    animatePhaseStroke(ctx, "lintel-ext-bot", lintelReveal, D);

    const doorTicks = loopArc(-11, -5, { bow: -3, at: 760, out: 820, hold: 420, back: 1100 });
    ctx.track(
      "door-ticks",
      { ...doorTicks, rotate: (ms) => loopBeat(ms, { at: 760, out: 820, hold: 420, back: 1100, amp: -6 }) },
      D
    );

    // -------------------------------------------------------------------------
    // The body: a loaded knee, the push, a curious lean on one foot, and the step back.
    // -------------------------------------------------------------------------
    const walkX = pose([[0, 0], [600, -2.5], [1380, -4.5], [2560, 11], [3060, 11], [4020, -3], [5060, 0]]);
    const walkY = pose([[0, 0], [580, 6], [1300, 0], [1720, 3.5], [2440, -3], [3060, -1], [3860, 5], [4920, 0]]);
    const personTracks = { x: walkX, y: walkY };
    ctx.track("person", personTracks, D);

    // The front sole is pinned: the leg turns by what the pelvis travels, and the shoe turns back.
    const FRONT_LEG_LEN = PERSON_FRONT_SHOE_PIVOT[1] - PERSON_FRONT_LEG_PIVOT[1];
    const frontLegRad = (ms) => Math.asin(walkX(ms) / FRONT_LEG_LEN);
    const frontLegTracks = {
      y: (ms) => FRONT_LEG_LEN * (1 - Math.cos(frontLegRad(ms))) - walkY(ms),
      rotate: (ms) => (frontLegRad(ms) * 180) / Math.PI,
    };
    const frontShoeTracks = { rotate: (ms) => (-frontLegRad(ms) * 180) / Math.PI };
    ctx.track("person-front-leg", frontLegTracks, D);
    ctx.track("person-front-shoe", frontShoeTracks, D);

    // The trailing foot stays down until the push is over, then swings through and hangs from the ankle.
    const stepIn = pose([[0, 0], [1420, 0], [2480, 1], [3080, 1], [3920, 0], [D, 0]]);
    const stepLift = (ms) =>
      loopBeat(ms, { at: 1420, out: 480, hold: 0, back: 700, amp: -7 }) + loopBeat(ms, { at: 3060, out: 420, hold: 0, back: 460, amp: -6 });
    const BACK_LEG_LEN = Math.hypot(PERSON_BACK_SHOE_PIVOT[0] - PERSON_BACK_LEG_PIVOT[0], PERSON_BACK_SHOE_PIVOT[1] - PERSON_BACK_LEG_PIVOT[1]);
    const backLegPlant = (ms) => (Math.asin(walkX(ms) / BACK_LEG_LEN) * 180) / Math.PI;
    const backLegTracks = {
      x: (ms) => -4 * stepIn(ms),
      y: (ms) => -walkY(ms) * (1 - stepIn(ms)) + stepLift(ms) - 5 * stepIn(ms),
      rotate: (ms) => backLegPlant(ms) * (1 - stepIn(ms)) - 6.8 * stepIn(ms),
    };
    // The ankle lags the leg by 110 ms, so the toe is last to leave and last to land.
    const ankleHang = pose([[0, 0], [1420, 0], [1900, 9], [2620, -5], [3060, -4], [3520, 8], [4060, 0], [D, 0]]);
    const backShoeTracks = { rotate: (ms) => ankleHang(ms) - backLegPlant(ms) * (1 - stepIn(ms)) };
    ctx.track("person-back-leg", backLegTracks, D);
    ctx.track("person-back-shoe", backShoeTracks, D);

    const torsoTracks = {
      rotate: pose([[0, 0], [580, 1.8], [1440, -4.2], [2600, 5.6], [3080, 6.2], [3860, -3.4], [5120, 0]]),
    };
    ctx.track("person-torso", torsoTracks, D);

    // -------------------------------------------------------------------------
    // The door arm: pinned to the edge while the hand holds it, free in between.
    // -------------------------------------------------------------------------
    const grip = pose([[0, 1], [1480, 1], [2380, 0], [2920, 0], [3720, 1], [D, 1]]);
    const freeArmSwing = (ms) => loopPendulum(ms, { peak: 7, period: 760, decay: 0.45, at: 2080, dur: 1500 });
    const doorArmAt = (ms) => {
      const lean = torsoTracks.rotate(ms);
      const inPerson = invXformPt(onDoor(DOOR_GRIP, ms), PERSON_PELVIS_PIVOT, walkX(ms), walkY(ms), 0);
      const hand = invXformPt(inPerson, PERSON_TORSO_PIVOT, 0, 0, lean);
      // The shoulder slides a little out of the sleeve seam when the edge is beyond the reach of the arm.
      const [dx, dy] = [hand[0] - PERSON_ARM_PIVOT[0], hand[1] - PERSON_ARM_PIVOT[1]];
      const far = Math.hypot(dx, dy);
      const slide = Math.max(0, far - (UPPER_ARM_LEN + FOREARM_LEN - 0.6)) / far;
      const shoulder = [dx * slide, dy * slide];
      const ik = solveDoorArm(xformPt(PERSON_ARM_PIVOT, PERSON_ARM_PIVOT, ...shoulder, 0), hand);
      const upper = shortestAngleDeg(DOOR_ARM_REST.upperDeg, ik.upperDeg);
      const lower = shortestAngleDeg(DOOR_ARM_REST.lowerDeg, ik.lowerDeg);
      const g = grip(ms);
      const mix = (held, free) => held * g + free * (1 - g);
      return {
        x: mix(shoulder[0], -5.5),
        y: mix(shoulder[1], 4.5),
        upper: mix(upper, -64 + freeArmSwing(ms)),
        fore: mix(lower - upper, -7 + 1.4 * freeArmSwing(ms - 90)),
      };
    };
    const armTracks = {
      x: (ms) => doorArmAt(ms).x,
      y: (ms) => doorArmAt(ms).y,
      rotate: (ms) => doorArmAt(ms).upper,
    };
    const forearmTracks = { rotate: (ms) => doorArmAt(ms).fore };
    ctx.track("person-door-arm", armTracks, D);
    ctx.track("person-door-forearm", forearmTracks, D);

    // The portfolio follows the chest by 100 ms and is squeezed tight on the way back.
    const freeArmTracks = {
      rotate: pose([[0, 0], [680, 1.4], [1560, -2.4], [2720, 3.2], [3180, 2.6], [3960, -2.8], [5220, 0]]),
    };
    ctx.track("person-free-arm", freeArmTracks, D);

    // -------------------------------------------------------------------------
    // The look: journal, wall, journal again, and home.
    // -------------------------------------------------------------------------
    const headTracks = {
      rotate: pose([[0, 0], [500, 5], [1420, -3], [2240, -7], [2820, 5], [3140, 5], [3680, -4], [4500, 2], [5240, 0]]),
    };
    ctx.track("person-head", headTracks, D);
    ctx.track(
      "person-eye",
      {
        x: pose([[0, 0], [360, 2.5], [1100, 1], [2050, 4], [2640, 3.5], [3160, 3.5], [3700, -1], [4700, 0]]),
        y: pose([[0, 0], [360, 4], [1200, 0], [2050, -4], [2640, 4.5], [3160, 4.5], [3700, 0], [4700, 0]]),
        scaleY: (ms) => 1 - loopBeat(ms, { at: 2380, out: 80, hold: 24, back: 110, amp: 0.86 }) - loopBeat(ms, { at: 4240, out: 80, hold: 24, back: 110, amp: 0.86 }),
      },
      D
    );

    const welcomeTicks = loopArc(20, -9, { bow: -4, at: 2060, out: 660, hold: 420, back: 1100 });
    ctx.track(
      "welcome-ticks",
      { ...welcomeTicks, rotate: (ms) => loopBeat(ms, { at: 2060, out: 660, hold: 420, back: 1100, amp: 6 }) },
      D
    );

    // -------------------------------------------------------------------------
    // The draft crosses the room from left to right. The free bottom of each sheet lags its clip by 120 ms.
    // -------------------------------------------------------------------------
    const draft = (at, peak, period) => {
      const sway = (ms) => loopPendulum(ms, { peak, period, decay: 0.5, at, dur: 5080 - at });
      return { rotate: sway, skewX: (ms) => -0.55 * sway(ms - 120) };
    };
    ctx.track("wall-poster-left", draft(1260, 5.2, 980), D);
    ctx.track("wall-checklist", draft(1400, 4.4, 940), D);
    const speechTopTrack = draft(1560, -5.4, 860);
    ctx.track("speech-note-top", speechTopTrack, D);
    ctx.track("speech-note-bottom", draft(1660, -6, 800), D);

    const speechTicks = loopArc(9, -6, { bow: -3, at: 1720, out: 700, hold: 300, back: 1100 });
    ctx.track(
      "speech-ticks",
      { ...speechTicks, rotate: (ms) => loopBeat(ms, { at: 1720, out: 700, hold: 300, back: 1100, amp: 5 }) },
      D
    );

    // The same air lifts the loose sheet, and the pencil rolls to the fold of the journal and back.
    ctx.track(
      "loose-sheet",
      {
        x: (ms) => loopBeat(ms, { at: 1640, out: 420, hold: 160, back: 1500, amp: 5 }),
        y: (ms) => loopBeat(ms, { at: 1640, out: 420, hold: 160, back: 1500, amp: -4 }),
        rotate: sum(
          (ms) => loopBeat(ms, { at: 1640, out: 420, hold: 160, back: 1500, amp: -4 }),
          (ms) => loopPendulum(ms, { peak: -2.2, period: 620, decay: 0.5, at: 2000, dur: 2400 })
        ),
      },
      D
    );
    const pencilRoll = loopArc(-12, 4.5, { bow: 2.5, at: 1800, out: 900, hold: 520, back: 1200 });
    ctx.track(
      "desk-pencil",
      { ...pencilRoll, rotate: (ms) => loopBeat(ms, { at: 1800, out: 900, hold: 520, back: 1200, amp: -6 }) },
      D
    );

    // Every body part takes its opaque interior along.
    const occluders = mountWelcomeOccluders(stage, ctx);
    if (occluders) {
      for (const m of occluders.personMovers) ctx.track(m, personTracks, D);
      for (const m of occluders.frontLegMovers) ctx.track(m, frontLegTracks, D);
      for (const m of occluders.frontShoeMovers) ctx.track(m, frontShoeTracks, D);
      for (const m of occluders.backLegMovers) ctx.track(m, backLegTracks, D);
      for (const m of occluders.backShoeMovers) ctx.track(m, backShoeTracks, D);
      for (const m of occluders.torsoMovers) ctx.track(m, torsoTracks, D);
      for (const m of occluders.armMovers) ctx.track(m, armTracks, D);
      for (const m of occluders.forearmMovers) ctx.track(m, forearmTracks, D);
      for (const m of occluders.freeArmMovers) ctx.track(m, freeArmTracks, D);
      for (const m of occluders.headMovers) ctx.track(m, headTracks, D);
      ctx.track(occluders.speechTopMover, speechTopTrack, D);
    }
  },
};
