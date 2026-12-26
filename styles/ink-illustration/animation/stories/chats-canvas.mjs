import {
  keys,
  loopArc,
  loopBeat,
  rotatePt,
  sum,
  xformPt,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5200;
const DEG = Math.PI / 180;
let ccMaskUid = 0;

// Skeletal joint coordinates (exact SVG viewBox space):
// - Presenter: `presenter-lower` and its shin skew over the planted ankles behind the still table, the torso
//   rides on the waist, and the pointing hand slides out of its cuff over the page that the other arm holds.
// - Colleague: `colleague-lower` skews the same way. The elbow stays on the table rim, the chin hand turns with
//   the head, and the free hand turns at the wrist to tap the notebook.
const PRESENTER_ANKLE = [245, 850];
const PRESENTER_WAIST = [290, 550];
const PRESENTER_NECK = [316, 336];
const PRESENTER_CUFF = [404, 444];
const POINTING_CUFF = [414, 424];
const POINTING_TIP = [497, 376];
const PRESENTER_EYE = [363, 271];

const COLLEAGUE_ANKLE = [1210, 848];
const COLLEAGUE_WAIST = [1105, 576];
const COLLEAGUE_ELBOW = [1036, 546];
const COLLEAGUE_CHIN_PIVOT = [1066, 408];
const COLLEAGUE_WRIST = [1102, 590];
const COLLEAGUE_BUN = [1151, 284];
const COLLEAGUE_TAIL = [1163, 350];
const COLLEAGUE_EYE = [1053, 309];

const BUBBLE_LEFT_PIVOT = [664, 188];
const BUBBLE_RIGHT_PIVOT = [808, 236];

// Opaque interior silhouette strictly inside the left speech bubble so the hidden upper-left
// corner of `bubble-right` stays 100% masked at t=0 (0.00% restΔ) and emerges cleanly closed
// as both bubbles drift apart in light and dark themes.
const BUBBLE_LEFT_OCCLUDER = [
  [580, 126],
  [748, 114],
  [754, 178],
  [756, 222],
  [688, 229],
  [650, 262],
  [648, 233],
  [588, 236],
];

// Stationary tabletop & front-left table leg occluders for `presenter-lower` + `presenter-lower-shin`
// so dark trousers glide seamlessly behind the hollow white tabletop and front-left table leg with
// zero bleed-through and 0.00% restΔ.
const TABLE_LEFT_OCCLUDER = [
  [268, 687],
  [482, 556],
  [590, 556],
  [590, 720],
  [268, 715],
];
const TABLE_LEFT_LEG_OCCLUDER = [
  [293, 712],
  [314, 712],
  [314, 948],
  [293, 948],
];

// Theme-neutral opaque interior silhouette strictly inside the left presenter's hollow white
// sweater (masked on `presenter-lower`) so her solid-ink trousers never bleed inside her sweater
// hem as she leans forward over the worktable.
const PRESENTER_TORSO_OCCLUDER = [
  [208, 544],
  [367, 544],
  [371, 490],
  [298, 498],
  [220, 468],
];

// Stationary tabletop right edge & back-right table leg occluder for `colleague-lower` so her
// hollow white trousers glide seamlessly behind the hollow tabletop and back-right table leg.
const TABLE_RIGHT_OCCLUDER = [
  [1040, 558],
  [1144, 598],
  [1128, 636],
  [1128, 864],
  [1040, 864],
];

// Theme-neutral opaque interior silhouette strictly inside the right colleague's hollow white
// sweater waist (masked on `colleague-lower`) so her trousers never bleed upward into her sweater.
const COLLEAGUE_TORSO_OCCLUDER = [
  [1156, 556],
  [1222, 526],
  [1214, 490],
  [1162, 502],
];

// Theme-neutral opaque interior silhouette strictly inside the right colleague's chin-resting hand
// (masked on `colleague-right-arm` in `colleague-torso`'s local viewBox space) so her forearm cuff
// counter-lifting to keep her elbow on the desk rim never bleeds inside her hollow white hand.
const COLLEAGUE_CHIN_HAND_OCCLUDER = [
  [1018, 376],
  [1066, 376],
  [1066, 415],
  [1018, 415],
];

// The pointing hand, inside its outline and up to the middle of the page edge. It hides the page behind it.
const POINTING_HAND_OCCLUDER = [
  [410, 407],
  [446, 379],
  [484, 369],
  [495, 370],
  [498, 376],
  [492, 384],
  [484, 389],
  [478.6, 410],
  [472, 434],
  [452, 446],
  [434, 451],
  [424, 440],
];

// The rolled sleeve of the presenter. The wrist of the pointing hand is hidden in it.
const PRESENTER_SLEEVE_OCCLUDER = [
  [300, 440],
  [396, 408],
  [405, 407],
  [423, 445],
  [426, 454],
  [392, 484],
  [300, 500],
];

// The free hand of the colleague, inside its outline. It hides the notebook corner behind it.
const NOTEBOOK_HAND_OCCLUDER = [
  [1024, 600],
  [1032, 585],
  [1052, 575],
  [1080, 571],
  [1108, 583],
  [1114, 596],
  [1100, 609],
  [1076, 607],
  [1060, 614],
  [1036, 611],
];

// The sleeve on the table side of the colleague, from the middle of its left line. It hides the rim behind it.
const COLLEAGUE_SLEEVE_OCCLUDER = [
  [1074, 557],
  [1080, 543],
  [1092, 518],
  [1104, 488],
  [1160, 488],
  [1150, 545],
  [1128, 590],
  [1090, 572],
];

function makePoly(doc, polygon) {
  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  return poly;
}

function createOccluderMover(doc, pivot, polygon) {
  const [px, py] = pivot;
  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${px}, ${py})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-px}, ${-py})`);
  inner.append(makePoly(doc, polygon));
  mover.append(inner);
  outer.append(mover);
  return { outer, mover };
}

function wrapWithMask(doc, targetEl, maskId) {
  if (!targetEl?.parentNode) return null;
  const wrapper = doc.createElementNS(SVG_NS, "g");
  wrapper.setAttribute("mask", `url(#${maskId})`);
  targetEl.parentNode.insertBefore(wrapper, targetEl);
  wrapper.append(targetEl);
  return wrapper;
}

function mountChatsOccluders(stage, ctx) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const uid = ++ccMaskUid;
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

  const addedMasks = [];
  const wrappedPairs = []; // { wrapper, actorEl }

  // 1. Bubble occlusion: mask `bubble-right` behind `bubble-left`'s opaque interior.
  let bubbleMover = null;
  const bubbleRightEl = stage.svg.querySelector('[data-actor="bubble-right"]');
  if (bubbleRightEl) {
    const id = `oi-cc-bubble-occ-${uid}`;
    const mask = makeMask(id);
    const occ = createOccluderMover(doc, BUBBLE_LEFT_PIVOT, BUBBLE_LEFT_OCCLUDER);
    mask.append(occ.outer);
    defs.append(mask);
    addedMasks.push(mask);
    const w = wrapWithMask(doc, bubbleRightEl, id);
    if (w) wrappedPairs.push({ wrapper: w, actorEl: bubbleRightEl });
    bubbleMover = occ.mover;
  }

  // 2. Left presenter trousers occlusion: stationary tabletop + front-left table leg + moving sweater interior.
  let presenterTorsoMover = null;
  const pLowerEl = stage.svg.querySelector('[data-actor="presenter-lower"]');
  const pShinEl = stage.svg.querySelector('[data-actor="presenter-lower-shin"]');
  if (pLowerEl || pShinEl) {
    const id = `oi-cc-plower-occ-${uid}`;
    const mask = makeMask(id);
    mask.append(makePoly(doc, TABLE_LEFT_OCCLUDER), makePoly(doc, TABLE_LEFT_LEG_OCCLUDER));
    const occ = createOccluderMover(doc, PRESENTER_WAIST, PRESENTER_TORSO_OCCLUDER);
    mask.append(occ.outer);
    defs.append(mask);
    addedMasks.push(mask);
    if (pLowerEl) {
      const w = wrapWithMask(doc, pLowerEl, id);
      if (w) wrappedPairs.push({ wrapper: w, actorEl: pLowerEl });
    }
    if (pShinEl) {
      const w = wrapWithMask(doc, pShinEl, id);
      if (w) wrappedPairs.push({ wrapper: w, actorEl: pShinEl });
    }
    presenterTorsoMover = occ.mover;
  }

  // 3. Right colleague trousers occlusion: stationary right tabletop + back-right table leg + moving sweater waist.
  let colleagueTorsoMover = null;
  const cLowerEl = stage.svg.querySelector('[data-actor="colleague-lower"]');
  if (cLowerEl) {
    const id = `oi-cc-clower-occ-${uid}`;
    const mask = makeMask(id);
    mask.append(makePoly(doc, TABLE_RIGHT_OCCLUDER));
    const occ = createOccluderMover(doc, COLLEAGUE_WAIST, COLLEAGUE_TORSO_OCCLUDER);
    mask.append(occ.outer);
    defs.append(mask);
    addedMasks.push(mask);
    const w = wrapWithMask(doc, cLowerEl, id);
    if (w) wrappedPairs.push({ wrapper: w, actorEl: cLowerEl });
    colleagueTorsoMover = occ.mover;
  }

  // 4. Right colleague forearm cuff occlusion inside her hollow white chin-resting hand.
  let colleagueHandMover = null;
  const cArmEl = stage.svg.querySelector('[data-actor="colleague-right-arm"]');
  if (cArmEl) {
    const id = `oi-cc-charm-occ-${uid}`;
    const mask = makeMask(id);
    const occ = createOccluderMover(doc, COLLEAGUE_CHIN_PIVOT, COLLEAGUE_CHIN_HAND_OCCLUDER);
    mask.append(occ.outer);
    defs.append(mask);
    addedMasks.push(mask);
    const w = wrapWithMask(doc, cArmEl, id);
    if (w) wrappedPairs.push({ wrapper: w, actorEl: cArmEl });
    colleagueHandMover = occ.mover;
  }

  // 5. The page behind the pointing hand, and the wrist of that hand inside the rolled sleeve.
  let pointingMover = null;
  const pageEl = stage.svg.querySelector('[data-actor="presenter-gesture"]');
  if (pageEl) {
    const id = `oi-cc-page-occ-${uid}`;
    const mask = makeMask(id);
    const occ = createOccluderMover(doc, POINTING_CUFF, POINTING_HAND_OCCLUDER);
    mask.append(occ.outer);
    defs.append(mask);
    addedMasks.push(mask);
    const w = wrapWithMask(doc, pageEl, id);
    if (w) wrappedPairs.push({ wrapper: w, actorEl: pageEl });
    pointingMover = occ.mover;
  }
  const pointingEl = stage.svg.querySelector('[data-actor="presenter-hand"]');
  if (pointingEl) {
    const id = `oi-cc-sleeve-occ-${uid}`;
    const mask = makeMask(id);
    mask.append(makePoly(doc, PRESENTER_SLEEVE_OCCLUDER));
    defs.append(mask);
    addedMasks.push(mask);
    const w = wrapWithMask(doc, pointingEl, id);
    if (w) wrappedPairs.push({ wrapper: w, actorEl: pointingEl });
  }

  // 6. The notebook and the table behind the free hand of the colleague, which rides on her torso.
  const notebookTorsoMovers = [];
  const notebookHandMovers = [];
  for (const layer of ["back", "base"]) {
    const layerEl = stage.svg.querySelector(`[data-layer-order="${layer}"]`);
    if (!layerEl) continue;
    const id = `oi-cc-nbhand-${layer}-${uid}`;
    const mask = makeMask(id);
    const torso = createOccluderMover(doc, COLLEAGUE_WAIST, COLLEAGUE_SLEEVE_OCCLUDER);
    const hand = createOccluderMover(doc, COLLEAGUE_WRIST, NOTEBOOK_HAND_OCCLUDER);
    torso.mover.firstElementChild.append(hand.outer);
    mask.append(torso.outer);
    defs.append(mask);
    addedMasks.push(mask);
    const w = wrapWithMask(doc, layerEl, id);
    if (w) wrappedPairs.push({ wrapper: w, actorEl: layerEl });
    notebookTorsoMovers.push(torso.mover);
    notebookHandMovers.push(hand.mover);
  }

  if (Array.isArray(ctx.cleanups)) {
    ctx.cleanups.push(() => {
      for (const { wrapper, actorEl } of wrappedPairs) {
        if (wrapper.parentNode) {
          wrapper.parentNode.insertBefore(actorEl, wrapper);
          wrapper.remove();
        }
      }
      for (const m of addedMasks) m.remove();
    });
  }

  return { bubbleMover, presenterTorsoMover, colleagueTorsoMover, colleagueHandMover, pointingMover, notebookTorsoMovers, notebookHandMovers };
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
  key: "ink/chats-canvas",
  style: "ink",
  name: "chats-canvas",
  id: "A15",
  title: "Talk through the work",
  src: "artwork/chats-canvas-v2.svg",
  format: "canvas",
  rung: 1,
  rungWhy:
    "Act with what is already drawn (L-31): two jointed people, one page and one notebook carry the whole exchange. The finger, the look and the tap hand the conversation over, and the two bubbles only show whose turn it is.",
  means:
    "A presenter draws the finger back, turns the page towards the colleague and points along one line and then the next. The colleague follows with chin in hand, lights up, straightens and taps the matching place in the notebook while the presenter holds still to listen. One warm nod answers, the presenter relaxes, and both return to the first line.",
  says:
    "The presenter points out two lines on the page, the colleague finds the matching place in the notebook and taps it, and one warm nod brings both back to the first line.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both colleagues, the wireframe page, floating speech bubbles, and studio worktable stay legible with motion off.",
  beats: [
    { at: 0, label: "The presenter points at the page; the colleague listens with chin in hand" },
    { at: 520, label: "Anticipation: the finger draws back, the presenter breathes in and the colleague sinks into her palm" },
    { at: 1320, label: "The presenter leans in, turns the page to the colleague and touches the first line" },
    { at: 2160, label: "The finger drops to the next line while the eyes and the head of the colleague follow" },
    { at: 2880, label: "Recognition: the colleague straightens and taps the notebook; the presenter holds still to listen" },
    { at: 3900, label: "One nod runs from the head through the bun and the ponytail; the presenter eases back" },
    { at: 4640, label: "The page returns to its first angle and both bubbles sink home" },
    { at: 5200, label: "The finger is on the first line again, as drawn" },
  ],
  rig: {
    actors: [
      {
        name: "presenter-eye",
        islands: [38],
        pivot: PRESENTER_EYE,
        parent: "presenter-head",
        layer: "front",
      },
      {
        name: "colleague-eye",
        islands: [40],
        pivot: COLLEAGUE_EYE,
        parent: "colleague-head-hand",
        layer: "front",
      },
      {
        // Two quiet speech ticks beside the left presenter's face, mounted to her skeletal head.
        name: "presenter-ticks",
        islands: [14, 23],
        pivot: [443, 266],
        parent: "presenter-head",
        layer: "front",
      },
      {
        // Two quiet attentive ticks beside the right colleague's brow, mounted to her head.
        name: "colleague-ticks",
        islands: [15, 16],
        pivot: [980, 278],
        parent: "colleague-head-hand",
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Left presenter's dark trousers (left leg + both upper thighs above the slanted tabletop rim),
        // anchored at planted ankles [245, 850] in `back` and masked behind the stationary tabletop.
        name: "presenter-lower",
        fromIsland: 0,
        polygon: [
          [174, 551],
          [378, 551],
          [378, 613],
          [263, 685],
          [263, 718],
          [238, 847],
          [130, 847],
          [130, 740],
        ],
        baseExcludePolygon: [
          [172, 550],
          [379, 550],
          [379, 613],
          [263, 685],
          [263, 718],
          [238, 847],
          [128, 847],
          [128, 740],
        ],
        includeIslands: [39, 43],
        attachPaths: [
          // Rest-hidden solid dark trouser fill tucked strictly behind the masked tabletop edge
          // so slight anticipation recoil never exposes a white gap along the table rim (0.00% restΔ).
          {
            d: "M 263 684 L 378 612 L 382 642 L 263 712 Z",
            fill: "currentColor",
            stroke: "none",
          },
          // Rest-hidden dark cuff tuck strictly inside her left ankle ink so skewX stays sealed.
          {
            d: "M 150 842 L 214 845 L 208 853 L 152 851 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: PRESENTER_ANKLE,
        layer: "back",
      },
      {
        // Left presenter's lower right dark trouser shin below the tabletop and right of the
        // front-left table leg, moving in 100% lockstep with `presenter-lower` around [245, 850].
        name: "presenter-lower-shin",
        fromIsland: 0,
        polygon: [
          [315, 716],
          [384, 716],
          [384, 845],
          [315, 845],
        ],
        baseExcludePolygon: [
          [315, 716],
          [386, 716],
          [386, 845],
          [315, 845],
        ],
        includeIslands: [41],
        attachPaths: [
          // Rest-hidden solid dark trouser continuation strictly inside the masked table-leg &
          // tabletop-bottom zones so shifting right away from the table leg reveals solid pant ink.
          {
            d: "M 297 704 L 378 704 L 378 720 L 318 720 L 318 844 L 297 844 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: PRESENTER_ANKLE,
        layer: "back",
      },
      {
        // Left presenter's torso and intact foreground rolled sleeve + cuff carved along her waist
        // hem (y=552), neck collar seam (y=334), and rolled cuff rim. Tracks exact waist shift of
        // `presenter-lower` with a smooth +6.4 deg waist lean and rest-hidden dark trouser tuck.
        name: "presenter-torso",
        fromIsland: 0,
        polygon: [
          [174, 336],
          [232, 330],
          [262, 326],
          [280, 322.5],
          [291.5, 322.5],
          [296, 331],
          [300, 334],
          [336, 332],
          [347.5, 329],
          [372, 328],
          [410, 380],
          [413, 398.5],
          [409.5, 411],
          [422.5, 436],
          [427, 446],
          [429, 456],
          [412, 482],
          [390, 492],
          [383, 498],
          [383, 524],
          [372, 552],
          [174, 552],
        ],
        baseExcludePolygon: [
          [172, 330],
          [376, 328],
          [412, 378],
          [412, 406],
          [430, 442],
          [436, 460],
          [416, 484],
          [394, 494],
          [386, 500],
          [386, 526],
          [374, 553],
          [172, 553],
        ],
        attachPaths: [
          // Rest-hidden solid-ink trouser skirt strictly inside her dark trousers (0.00% restΔ)
          // sealing the back-waist seam during both anticipation recoil and forward lean.
          {
            d: "M 196 551 L 362 551 L 359 568 L 192 568 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: PRESENTER_WAIST,
        layer: "front",
      },
      {
        // Skeletal child head of the left presenter mounted on `presenter-torso` with ink-tuck
        // neck roots strictly inside the collar strokes (0.00% restΔ).
        name: "presenter-head",
        fromIsland: 0,
        parent: "presenter-torso",
        polygon: [
          [232, 188],
          [402, 188],
          [402, 332],
          [372, 328],
          [347.5, 329],
          [336, 332],
          [300, 334],
          [296, 331],
          [291.5, 322.5],
          [280, 322.5],
          [262, 326],
          [232, 330],
        ],
        baseExcludePolygon: [
          [230, 186],
          [404, 186],
          [404, 336],
          [372, 336],
          [230, 340],
        ],
        attachPaths: [
          { d: "M 293.5 328 L 297 341", strokeWidth: 8, strokeLinecap: "round" },
          { d: "M 342 328 L 339.5 342", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: PRESENTER_NECK,
        layer: "front",
      },
      {
        // Skeletal gesturing hand + holding lower forearm + wireframe reference page mounted
        // on `presenter-torso`, carved cleanly outside her intact rolled sleeve cuff and strictly
        // clear of the stationary file box rim, extending outward along her forearm axis.
        name: "presenter-gesture",
        fromIsland: 0,
        parent: "presenter-torso",
        polygon: [
          [480, 357],
          [478, 282],
          [634, 282],
          [634, 360],
          [594, 492],
          [516, 492],
          [495, 524],
          [383, 524],
          [383, 498],
          [390, 492],
          [412, 482],
          [432, 460],
          [440, 459],
          [456, 452],
          [463, 441],
          [471, 436],
          [478.6, 410],
          [484, 390],
          [486, 385.5],
          [494, 388],
          [502, 383],
          [502, 370],
          [495, 365],
          [487, 363],
        ],
        baseExcludePolygon: [
          [404, 378],
          [438, 356],
          [476, 280],
          [636, 280],
          [636, 360],
          [596, 494],
          [516, 494],
          [495, 526],
          [380, 526],
          [380, 498],
          [386, 490],
          [408, 480],
          [428, 460],
          [422, 442],
          [404, 406],
        ],
        includeIslands: [8, 9, 10, 18, 20, 27],
        attachPaths: [
          // Rest-hidden ink tucks strictly inside existing solid cuff & forearm strokes so her
          // outward along-sleeve presentation reach (+10px, -4.5px) stays 100% sealed (0.00% restΔ).
          { d: "M 492.5 358 L 468.5 448", strokeWidth: 6.6, strokeLinecap: "round" },
          { d: "M 385 491 Q 398 497.5 412 502", strokeWidth: 9, strokeLinecap: "round" },
        ],
        pivot: PRESENTER_CUFF,
        layer: "front",
      },
      {
        // The pointing hand, in front of the page. Its wrist runs on inside the rolled sleeve.
        name: "presenter-hand",
        fromIsland: 0,
        parent: "presenter-torso",
        maskOutFromBase: false,
        polygon: [
          [414, 398.4],
          [425, 380],
          [446, 362],
          [480, 357],
          [487, 363],
          [495, 365],
          [502, 370],
          [502, 383],
          [494, 388],
          [486, 385.5],
          [484, 390],
          [478.6, 410],
          [471, 436],
          [463, 441],
          [456, 452],
          [440, 459],
          [431, 459],
          [428.2, 446],
          [423.8, 436],
          [410.8, 411],
        ],
        attachPaths: [
          { d: "M 416 401 L 366 440", strokeWidth: 7.4, strokeLinecap: "round" },
          { d: "M 432 438.5 L 380 458", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: POINTING_CUFF,
        layer: "front",
      },
      {
        // Left foreground floating speech bubble carved cleanly from #1 (with its 2 message lines).
        name: "bubble-left",
        fromIsland: 1,
        polygon: [
          [568, 104],
          [750, 104],
          [753, 150],
          [754.2, 163.5],
          [754.9, 170],
          [757, 190],
          [759.2, 212],
          [759, 221],
          [752, 227.6],
          [728, 230.6],
          [721, 232],
          [685, 280],
          [568, 280],
        ],
        baseExcludePolygon: [
          [564, 100],
          [908, 100],
          [908, 330],
          [564, 330],
        ],
        includeIslands: [6, 7],
        pivot: BUBBLE_LEFT_PIVOT,
        layer: "front",
      },
      {
        // Right background reply speech bubble carved cleanly from #1, with its rest-hidden
        // upper-left corner masked behind `bubble-left` at t=0.
        name: "bubble-right",
        fromIsland: 1,
        polygon: [
          [755.6, 155],
          [904, 155],
          [904, 326],
          [712, 326],
          [712, 234.5],
          [721, 233.4],
          [728, 231.8],
          [752.4, 229],
          [760.3, 221.6],
          [760.4, 212],
          [758.2, 190],
          [756.1, 170],
          [755.4, 163.5],
        ],
        baseExcludePolygon: [
          [564, 100],
          [908, 100],
          [908, 330],
          [564, 330],
        ],
        includeIslands: [11, 12],
        attachPaths: [
          {
            d: "M 723.4 246 L 727 176 Q 727.5 164 738 165 L 762 167.4",
            strokeWidth: 6.2,
            strokeLinecap: "round",
            strokeLinejoin: "round",
          },
        ],
        pivot: BUBBLE_RIGHT_PIVOT,
        layer: "back",
      },
      {
        // Right colleague's white trousers + all 15 vertical pant-crease hatch marks, anchored at
        // planted ankles [1210, 848] in `back` and masked behind the stationary tabletop & table leg.
        name: "colleague-lower",
        fromIsland: 0,
        polygon: [
          [1146, 573.4],
          [1152, 569.8],
          [1158, 569.4],
          [1180, 563.8],
          [1200, 555.8],
          [1219, 545.8],
          [1229, 539.4],
          [1236, 531.4],
          [1318, 825],
          [1304, 842],
          [1284, 844],
          [1246, 854],
          [1215, 857],
          [1204, 840],
          [1128, 838],
          [1128, 636],
          [1146, 608],
          [1143, 582],
        ],
        baseExcludePolygon: [
          [1143, 561],
          [1218, 529],
          [1238, 522],
          [1320, 825],
          [1304, 842],
          [1284, 844],
          [1246, 854],
          [1215, 857],
          [1204, 840],
          [1128, 838],
          [1128, 636],
          [1146, 608],
        ],
        includeIslands: [31, 33, 44, 45, 46, 51, 53, 55, 58, 59, 61, 62, 66, 68, 69],
        // Both trouser lines run on inside the ink of the sweater, which hides them.
        attachPaths: [
          { d: "M 1232 556 L 1222 520", strokeWidth: 9, strokeLinecap: "round" },
          { d: "M 1149 586 L 1153 556", strokeWidth: 7, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_ANKLE,
        layer: "back",
      },
      {
        // Right colleague's sweater torso + supporting downward left sleeve down to her planted
        // wrist cuff (excluding her separately articulated chin-supporting right forearm so her
        // elbow stays strictly on/above the tabletop rim at every frame).
        name: "colleague-torso",
        fromIsland: 0,
        polygon: [
          [1066, 424],
          [1068, 404],
          [1074, 396],
          [1084, 390],
          [1104, 378],
          [1112.8, 371.4],
          [1125.1, 373.4],
          [1139.6, 377.4],
          [1151.6, 383.4],
          [1162.6, 396.4],
          [1172, 410],
          [1183, 422],
          [1224, 426],
          [1236, 500],
          [1236, 530.4],
          [1229, 538.4],
          [1219, 544.8],
          [1200, 554.8],
          [1180, 562.8],
          [1158, 568.4],
          [1152, 568.8],
          [1146, 572.4],
          [1142, 580],
          [1140, 587],
          [1128, 600.5],
          [1117, 603],
          [1112.4, 599],
          [1112, 591],
          [1108, 584.6],
          [1094, 577],
          [1080, 572.6],
          [1064, 571.6],
          [1062, 568],
          [1062, 547],
          [1068, 547],
        ],
        baseExcludePolygon: [
          [1065, 422],
          [1068, 402],
          [1074, 394],
          [1112, 368],
          [1166, 396],
          [1183, 420],
          [1226, 424],
          [1238, 500],
          [1238, 532],
          [1218, 548],
          [1144, 574],
          [1142, 581],
          [1140, 588],
          [1128, 601.5],
          [1122, 605],
          [1114, 613],
          [1106, 606],
          [1106, 592],
          [1062, 570],
          [1062, 546],
          [1069, 546],
        ],
        attachPaths: [
          // Rest-hidden end of the cuff under the free hand.
          { d: "M 1082 571 L 1122 594", strokeWidth: 7, strokeLinecap: "round" },
          // Rest-hidden upward back-shoulder continuation tucked strictly inside solid black ponytail.
          { d: "M 1184 432 Q 1175 402 1162 374", strokeWidth: 9.4, strokeLinecap: "round" },
          // Rest-hidden upward collar continuation tucked strictly inside right collar & hair ink.
          { d: "M 1108 386 L 1123 361", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_WAIST,
        layer: "front",
      },
      {
        // The free hand on the notebook, which turns at the wrist to tap the page.
        name: "colleague-hand",
        fromIsland: 0,
        parent: "colleague-torso",
        polygon: [
          [1012, 588],
          [1026, 583.5],
          [1036, 576],
          [1050, 570],
          [1064, 570.6],
          [1080, 571.6],
          [1094, 576],
          [1108, 583.6],
          [1113, 591],
          [1113.4, 599],
          [1110, 612],
          [1100, 620],
          [1064, 619],
          [1054, 618.5],
          [1046, 616.5],
          [1024, 613],
          [1012, 604],
        ],
        pivot: COLLEAGUE_WRIST,
        layer: "front",
      },
      {
        // Right colleague's chin-supporting right forearm + elbow mounted as a child of
        // `colleague-torso` (in `back` order behind `colleague-head-hand`) so it counter-lifts
        // vertically as her torso leans in, keeping every pixel of her elbow strictly on/above the
        // tabletop rim (y <= 546) with zero desk-edge erasure.
        name: "colleague-right-arm",
        fromIsland: 0,
        parent: "colleague-torso",
        polygon: [
          [978, 410],
          [1015, 410],
          [1023, 411],
          [1032.5, 414.5],
          [1054, 419.5],
          [1066, 418],
          [1069, 424],
          [1069, 547],
          [978, 547],
        ],
        baseExcludePolygon: [
          [976, 414],
          [1022, 416],
          [1069, 422],
          [1070, 546],
          [976, 546],
        ],
        attachPaths: [
          // Rest-hidden rounded elbow bottom curve strictly inside existing elbow ink (y <= 546 at climax).
          { d: "M 1013 545 C 1024 554 1048 554 1064 543", strokeWidth: 5.6, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_ELBOW,
        layer: "back",
      },
      {
        // Skeletal child head + hair bun + full ponytail + thoughtful chin-resting hand mounted on
        // `colleague-torso`, pivoting cleanly at her chin-neck midpoint [1066, 408].
        name: "colleague-head-hand",
        fromIsland: 0,
        parent: "colleague-torso",
        polygon: [
          [995, 232],
          [1141, 232],
          [1141, 262],
          [1158, 286],
          [1161, 301],
          [1164, 326],
          [1172, 333],
          [1177, 356],
          [1163, 395],
          [1152, 382],
          [1140, 376],
          [1125.5, 372],
          [1112.5, 370.5],
          [1104, 378],
          [1084, 390],
          [1074, 396],
          [1068, 404],
          [1066, 416.8],
          [1054, 418.3],
          [1032.5, 413.3],
          [1023, 409.8],
          [1015, 408.8],
          [995, 409.8],
        ],
        baseExcludePolygon: [
          [993, 230],
          [1226, 230],
          [1226, 428],
          [1183, 424],
          [1166, 412],
          [1112, 384],
          [1074, 398],
          [1068, 406],
          [1066, 427],
          [1022, 420],
          [993, 418],
        ],
        attachPaths: [
          // Tiny ink-tuck roots strictly inside the solid cuff band & collar strokes (0% restΔ).
          { d: "M 1028 404 L 1028 416", strokeWidth: 7.4, strokeLinecap: "round" },
          { d: "M 1061 409 L 1063 422", strokeWidth: 7, strokeLinecap: "round" },
          { d: "M 1077.5 384 L 1082 395", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_CHIN_PIVOT,
        layer: "front",
      },
      {
        // The bun is pinned to the head at one edge and settles after every nod.
        name: "colleague-bun",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "colleague-head-hand",
        polygon: [
          [1136, 236],
          [1204, 236],
          [1204, 308],
          [1161.5, 306],
          [1161, 300.5],
          [1146, 300],
          [1132, 276],
          [1141, 261.5],
          [1141, 250],
        ],
        pivot: COLLEAGUE_BUN,
        layer: "front",
      },
      {
        // The ponytail hangs from the nape and drags behind the head.
        name: "colleague-tail",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "colleague-head-hand",
        polygon: [
          [1150, 334],
          [1163, 326],
          [1224, 318],
          [1224, 428],
          [1186, 420],
          [1183, 422],
          [1166, 410],
          [1150, 390],
          [1144, 372],
        ],
        pivot: COLLEAGUE_TAIL,
        layer: "front",
      },
    ]),
    extras: [
      {
        // The table rim behind the sleeve of the colleague.
        name: "table-rim",
        d: "M 1062 552.4 L 1078 552.4",
        strokeWidth: 5.4,
        strokeLinecap: "butt",
        pivot: [1070, 552],
        layer: "back",
      },
      {
        // The top edge and the corner of the notebook, hidden under the free hand at rest.
        name: "notebook-corner",
        d: "M 1026 581.5 Q 1046 586 1066 588 L 1057 620",
        strokeWidth: 6.4,
        strokeLinecap: "round",
        pivot: [1060, 600],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    showBridgesInMotion(stage, ctx);

    const D = this.duration;
    // Poses at the extremes, with a C2 ease between them, so no part stops on the way.
    const pose = (points) => keys(points, "cinematic");
    /** What a loose part does when `driver` turns: it stays behind by `lag` ms, then catches up. */
    const drag = (driver, lag, gain) => (ms) => gain * (driver(ms - lag) - driver(ms));

    // -------------------------------------------------------------------------
    // Presenter: breathe in, lean and explain, hold still to listen, ease back.
    // -------------------------------------------------------------------------
    const offer = pose([[0, 0], [540, -0.42], [1500, 1], [2300, 1.08], [2980, 1.08], [4060, -0.24], [4980, 0]]);
    const presenterSkew = (ms) => -3.3 * offer(ms);
    const presenterLowerTrack = { skewX: presenterSkew };
    ctx.track("presenter-lower", presenterLowerTrack, D);
    ctx.track("presenter-lower-shin", presenterLowerTrack, D);
    const presenterTorsoTrack = {
      x: (ms) => (PRESENTER_WAIST[1] - PRESENTER_ANKLE[1]) * Math.tan(presenterSkew(ms) * DEG),
      rotate: (ms) => 5.4 * offer(ms - 40),
    };
    ctx.track("presenter-torso", presenterTorsoTrack, D);

    // Page, colleague, page, and then a long look while the colleague answers.
    ctx.track(
      "presenter-head",
      { rotate: pose([[0, 0], [600, -3.5], [1420, 4], [2240, 5], [2860, -5.5], [3420, -5.5], [3900, 2.5], [4380, -1.5], [5060, 0]]) },
      D
    );
    ctx.track(
      "presenter-eye",
      {
        x: pose([[0, 0], [420, 2.5], [1300, 1.5], [2200, 0.5], [2700, 3.5], [3420, 3.5], [4500, 0]]),
        y: pose([[0, 0], [420, -1.5], [1300, 4], [2200, 5], [2700, -1.5], [3420, -1.5], [4500, 0]]),
        scaleY: (ms) => 1 - loopBeat(ms, { at: 2540, out: 80, hold: 24, back: 110, amp: 0.86 }) - loopBeat(ms, { at: 4180, out: 80, hold: 24, back: 110, amp: 0.86 }),
      },
      D
    );
    const presenterTicks = loopArc(-7, -10, { bow: -4, at: 760, out: 700, hold: 1000, back: 1000 });
    ctx.track(
      "presenter-ticks",
      { ...presenterTicks, rotate: (ms) => loopBeat(ms, { at: 760, out: 700, hold: 1000, back: 1000, amp: -7 }) },
      D
    );

    // The page: a counter-turn, then towards the colleague, and home on a lower arc.
    const page = {
      x: pose([[0, 0], [560, -3.5], [1560, 5], [2900, 5], [4100, -2.5], [4760, 0]]),
      y: pose([[0, 0], [620, 4.5], [1500, -8], [2160, -5], [3000, -6.5], [4060, 3], [4760, 0]]),
      rotate: pose([[0, 0], [600, 3.4], [1520, -4.6], [2180, -3], [2960, -3.8], [4160, 1.8], [4760, 0]]),
    };
    ctx.track("presenter-gesture", page, D);

    // The fingertip in the page: back, along the first line, down to the next, and home. The hand turns at the cuff.
    const tipOnPage = {
      x: pose([[0, 0], [520, -10], [1240, 13], [1800, 22], [2140, 11], [2620, 18], [3080, 16], [4020, -6], [4860, 0]]),
      y: pose([[0, 0], [600, 3], [1240, -2], [1760, 0], [2180, 22], [2660, 24], [3080, 23], [4000, 7], [4860, 0]]),
    };
    const pointingAt = (ms) => {
      const onPage = [POINTING_TIP[0] + tipOnPage.x(ms), POINTING_TIP[1] + tipOnPage.y(ms)];
      const tip = xformPt(onPage, PRESENTER_CUFF, page.x(ms), page.y(ms), page.rotate(ms));
      const angle = ([x, y]) => Math.atan2(y - POINTING_CUFF[1], x - POINTING_CUFF[0]) / DEG;
      const rotate = angle(tip) - angle(POINTING_TIP);
      const turned = rotatePt(POINTING_TIP, POINTING_CUFF, rotate);
      return { x: tip[0] - turned[0], y: tip[1] - turned[1], rotate };
    };
    const pointingTrack = {
      x: (ms) => pointingAt(ms).x,
      y: (ms) => pointingAt(ms).y,
      rotate: (ms) => pointingAt(ms).rotate,
    };
    ctx.track("presenter-hand", pointingTrack, D);

    // -------------------------------------------------------------------------
    // Colleague: sink into the palm, follow, straighten and tap, nod.
    // -------------------------------------------------------------------------
    const listen = pose([[0, 0], [600, 0.42], [1240, 0.2], [2220, 1.05], [2860, -0.5], [3260, -0.5], [3860, 0.85], [5000, 0]]);
    ctx.track("colleague-lower", { skewX: (ms) => 2.7 * listen(ms) }, D);
    const colleagueLean = (ms) => -5.4 * listen(ms);
    const colleagueTorsoTrack = {
      x: (ms) => -9.1 * listen(ms),
      y: (ms) => -0.9 * Math.max(0, listen(ms)),
      rotate: colleagueLean,
    };
    ctx.track("colleague-torso", colleagueTorsoTrack, D);
    // The elbow keeps its height on the table rim.
    ctx.track(
      "colleague-right-arm",
      {
        y: (ms) => {
          const lean = colleagueLean(ms);
          return lean < 0 ? 1.39 * lean : (COLLEAGUE_WAIST[0] - COLLEAGUE_ELBOW[0]) * Math.sin(lean * DEG);
        },
      },
      D
    );

    // The head follows the finger, lifts at the discovery, and gives one full nod.
    const headTurn = pose([[0, 0], [640, -2.5], [1360, 1.5], [2280, -4], [2820, 6], [3300, 6], [3860, -6.5], [4360, 2.2], [4980, 0]]);
    const colleagueHeadTrack = { rotate: headTurn };
    ctx.track("colleague-head-hand", colleagueHeadTrack, D);
    const headInRoom = (ms) => headTurn(ms) + colleagueLean(ms);
    ctx.track("colleague-bun", { rotate: drag(headInRoom, 110, 1.7) }, D);
    ctx.track("colleague-tail", { rotate: sum(drag(headInRoom, 130, 1.5), (ms) => -0.35 * headInRoom(ms - 60)) }, D);
    ctx.track(
      "colleague-eye",
      {
        x: pose([[0, 0], [420, -3], [1200, -3.5], [2060, -3], [2560, 1], [3300, -3], [3760, -2], [4500, 0]]),
        y: pose([[0, 0], [420, -1.5], [1200, 1], [2060, 2.5], [2440, 6], [2860, 6], [3300, -2], [3900, 1.5], [4500, 0]]),
        scaleY: (ms) => 1 - loopBeat(ms, { at: 1500, out: 80, hold: 24, back: 110, amp: 0.86 }) - loopBeat(ms, { at: 3600, out: 90, hold: 130, back: 140, amp: 0.86 }),
      },
      D
    );
    const colleagueTicks = loopArc(-9, -10, { bow: -4, at: 2420, out: 420, hold: 460, back: 1100 });
    ctx.track(
      "colleague-ticks",
      { ...colleagueTicks, rotate: (ms) => loopBeat(ms, { at: 2420, out: 420, hold: 460, back: 1100, amp: -8 }) },
      D
    );

    // The free hand stays level while she leans, lifts, and taps the notebook twice.
    const tap = pose([[0, 0], [2060, 0], [2460, 13], [2680, -1], [2900, 9], [3100, -1.5], [3520, -1.5], [4100, 4], [4760, 0]]);
    const notebookHandTrack = {
      x: pose([[0, 0], [2060, 0], [2620, -7], [3440, -8], [4300, 2], [4880, 0]]),
      rotate: (ms) => tap(ms) - colleagueLean(ms),
    };
    ctx.track("colleague-hand", notebookHandTrack, D);

    // -------------------------------------------------------------------------
    // The bubbles show whose turn it is: the left one rises first, then hands over.
    // -------------------------------------------------------------------------
    const leftRise = { at: 640, out: 860, hold: 760, back: 1300 };
    const leftBubbleTrack = {
      ...loopArc(-8, -24, { bow: -5, ...leftRise }),
      rotate: (ms) => loopBeat(ms, { ...leftRise, at: 720, amp: -3.4 }),
    };
    ctx.track("bubble-left", leftBubbleTrack, D);
    const rightRise = { at: 2280, out: 760, hold: 620, back: 1320 };
    ctx.track(
      "bubble-right",
      {
        ...loopArc(9, -24, { bow: 5, ...rightRise }),
        rotate: (ms) => loopBeat(ms, { ...rightRise, at: 2360, amp: 3.6 }),
      },
      D
    );

    const occluders = mountChatsOccluders(stage, ctx);
    if (occluders) {
      if (occluders.bubbleMover) ctx.track(occluders.bubbleMover, leftBubbleTrack, D);
      if (occluders.presenterTorsoMover) ctx.track(occluders.presenterTorsoMover, presenterTorsoTrack, D);
      if (occluders.colleagueTorsoMover) ctx.track(occluders.colleagueTorsoMover, colleagueTorsoTrack, D);
      if (occluders.colleagueHandMover) ctx.track(occluders.colleagueHandMover, colleagueHeadTrack, D);
      if (occluders.pointingMover) ctx.track(occluders.pointingMover, pointingTrack, D);
      for (const m of occluders.notebookTorsoMovers) ctx.track(m, colleagueTorsoTrack, D);
      for (const m of occluders.notebookHandMovers) ctx.track(m, notebookHandTrack, D);
    }
  },
};
