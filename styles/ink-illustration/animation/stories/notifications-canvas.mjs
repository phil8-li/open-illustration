import {
  keys,
  loopArc,
  loopBeat,
  shortestAngleDeg,
  xformPt,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5000;
let ncMaskUid = 0;

// Skeletal joint coordinates (exact SVG viewBox space):
const PERSON_ANKLES = [260, 903];
const PERSON_WAIST = [204, 558];
const PERSON_NECK = [290, 306];
const LEFT_SHOULDER = [242, 372];
const CARD_CUFF = [258, 433];
const RIGHT_SHOULDER = [382, 428];

const POINTING_WRIST = [507, 436];
const POINTING_TIP = [599, 432];
const EYE_PIVOT = [347, 244];

// The pointing sleeve and the pointing hand, each inside its outline. They hide the folio behind them.
const POINTING_ARM_OCCLUDER = [
  [376, 434],
  [412, 402],
  [440, 401],
  [496, 408],
  [508, 412],
  [506, 455],
  [498, 470],
  [424, 471],
  [382, 458],
];
const POINTING_HAND_OCCLUDER = [
  [508, 416],
  [538, 413],
  [562, 416],
  [585, 422],
  [597, 428],
  [601, 434],
  [596, 438],
  [574, 438],
  [571, 454],
  [562, 463],
  [554, 471],
  [545, 471],
  [534, 463],
  [508, 455],
];

// The chest, up to the middle of its right side line. The root of the pointing sleeve is hidden in it.
const CHEST_OCCLUDER = [
  [300, 330],
  [364, 418],
  [365, 450],
  [367, 480],
  [370, 530],
  [250, 545],
];

// Opaque interior silhouette strictly inside her bent left elbow & forearm (in person-upper local
// space, driven by left-arm) so `left-torso-bridge` stays 100% hidden at t=0 (0.00% restΔ) and
// torso lines never bleed through her swinging forearm sleeve.
const LEFT_ARM_OCCLUDER = [
  [156, 445],
  [164, 492],
  [186, 509],
  [214, 504],
  [244, 486],
  [264, 466],
  [250, 412],
  [220, 422],
  [180, 436],
];

// Opaque interior silhouette strictly inside the gripping hand + held update card (in left-arm ->
// held-card-arm nested local space) so hidden shoulder/torso/arm lines stay masked at t=0
// (0.00% restΔ) and reveal cleanly behind the sweeping card with zero bleed-through.
const CARD_AND_HAND_OCCLUDER = [
  [260, 414],
  [286, 386],
  [322, 384],
  [327, 329],
  [429, 334],
  [403, 434],
  [325, 429],
  [322, 439],
  [284, 456],
  [262, 446],
];

// Opaque interior silhouette strictly inside the lower sweater hem (above the waist cut line at
// t=0 so 0.00% restΔ), masking any upper trouser ink behind her dipping sweater hem during lean.
const SWEATER_HEM_OCCLUDER = [
  [200, 480],
  [360, 480],
  [364, 544],
  [326, 541],
  [274, 551],
  [202, 559],
];

function createMaskPivot(doc, pivot) {
  const [px, py] = pivot;
  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${px}, ${py})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-px}, ${-py})`);
  mover.append(inner);
  outer.append(mover);
  return { outer, mover, inner };
}

function makeMaskPoly(doc, polygon) {
  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  return poly;
}

function createMaskMover(doc, pivot, polygon) {
  const node = createMaskPivot(doc, pivot);
  node.inner.append(makeMaskPoly(doc, polygon));
  return node;
}

function createNestedMaskPair(doc, parentPivot, childPivot, childPolygon, parentPolygon = null) {
  const parent = createMaskPivot(doc, parentPivot);
  if (parentPolygon) parent.inner.append(makeMaskPoly(doc, parentPolygon));
  const child = createMaskMover(doc, childPivot, childPolygon);
  parent.inner.append(child.outer);
  return {
    outer: parent.outer,
    parentMover: parent.mover,
    childMover: child.mover,
    childInner: child.inner,
  };
}

/** Torso, pointing sleeve and pointing hand as one chain, as in the rig. */
function createPointingChain(doc) {
  const chain = createNestedMaskPair(doc, PERSON_WAIST, RIGHT_SHOULDER, POINTING_ARM_OCCLUDER);
  const hand = createMaskMover(doc, POINTING_WRIST, POINTING_HAND_OCCLUDER);
  chain.childInner.append(hand.outer);
  return { ...chain, handMover: hand.mover };
}

/**
 * Mount theme-neutral (#000000 holes on #ffffff) SVG masks:
 * - `base` and `back`: the folio and the desk behind the pointing sleeve and hand
 * - the torso, the pointing sleeve and the torso bridges: behind the bent left arm and the update card
 * - the root of the pointing sleeve: inside the chest
 * - `person-lower`: behind the hem of the sweater
 * Guarded for Node dry-runs.
 */
function mountNotificationsOccluders(stage, ctx) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const backLayer = stage.svg?.querySelector?.('[data-layer-order="back"]');
  const midLayer = stage.svg?.querySelector?.('[data-layer-order="base"]');
  if (!doc || !defs || !backLayer || !midLayer) return null;

  const uid = ++ncMaskUid;
  const W = String(stage.width ?? 1448);
  const H = String(stage.height ?? 1086);

  function makeMask(id) {
    const mask = doc.createElementNS(SVG_NS, "mask");
    mask.setAttribute("id", id);
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    mask.setAttribute("x", "0");
    mask.setAttribute("y", "0");
    mask.setAttribute("width", W);
    mask.setAttribute("height", H);
    const bg = doc.createElementNS(SVG_NS, "rect");
    bg.setAttribute("x", "0");
    bg.setAttribute("y", "0");
    bg.setAttribute("width", W);
    bg.setAttribute("height", H);
    bg.setAttribute("fill", "#ffffff");
    mask.append(bg);
    return mask;
  }

  // 1. The folio, the desk and the folio bridges behind the pointing sleeve and hand.
  const midMaskId = `oi-nc-mid-occ-${uid}`;
  const midMask = makeMask(midMaskId);
  const midChain = createPointingChain(doc);
  midMask.append(midChain.outer);
  defs.append(midMask);
  midLayer.setAttribute("mask", `url(#${midMaskId})`);

  // 2. The same for the back layer.
  const backMaskId = `oi-nc-back-occ-${uid}`;
  const backMask = makeMask(backMaskId);
  const backChain = createPointingChain(doc);
  backMask.append(backChain.outer);
  defs.append(backMask);
  backLayer.setAttribute("mask", `url(#${backMaskId})`);

  // 3. Left-arm + held-card mask inside `person-upper` local space: masks person-upper's own torso,
  //    pointing-arm, and hidden torso/shoulder bridges without touching person-head or left-arm.
  const cardMaskId = `oi-nc-card-occ-${uid}`;
  const cardMask = makeMask(cardMaskId);
  const leftCardOcc = createNestedMaskPair(
    doc,
    LEFT_SHOULDER,
    CARD_CUFF,
    CARD_AND_HAND_OCCLUDER,
    LEFT_ARM_OCCLUDER
  );
  cardMask.append(leftCardOcc.outer);
  defs.append(cardMask);

  const chestMaskId = `oi-nc-chest-occ-${uid}`;
  const chestMask = makeMask(chestMaskId);
  chestMask.append(makeMaskPoly(doc, CHEST_OCCLUDER));
  defs.append(chestMask);

  const cardMaskedNodes = [];
  let pointingWrap = null;
  let pointingOuter = null;
  const personUpperMover =
    stage.actors?.get?.("person-upper") ??
    stage.svg?.querySelector?.('[data-mover="person-upper"]');
  const personUpperInner = personUpperMover?.firstElementChild;
  if (personUpperInner?.children) {
    for (const child of [...personUpperInner.children]) {
      const actorName = child.getAttribute?.("data-actor");
      if (actorName === "person-head" || actorName === "left-arm" || actorName === "held-card-arm") {
        continue;
      }
      if (actorName === "pointing-arm") {
        // Wrap pointing-arm outer (which has translate(RIGHT_SHOULDER)) in an unshifted group so
        // cardMask applies in exact person-upper viewBox coordinates.
        pointingOuter = child;
        pointingWrap = doc.createElementNS(SVG_NS, "g");
        pointingWrap.setAttribute("mask", `url(#${cardMaskId})`);
        personUpperInner.insertBefore(pointingWrap, child);
        const chestWrap = doc.createElementNS(SVG_NS, "g");
        chestWrap.setAttribute("mask", `url(#${chestMaskId})`);
        pointingWrap.append(chestWrap);
        chestWrap.append(child);
        continue;
      }
      child.setAttribute("mask", `url(#${cardMaskId})`);
      cardMaskedNodes.push(child);
    }
  }

  // 4. Waist mask over `person-lower`: hides upper trouser ink behind the dipping sweater hem.
  const waistMaskId = `oi-nc-waist-occ-${uid}`;
  const waistMask = makeMask(waistMaskId);
  const waistOcc = createMaskMover(doc, PERSON_WAIST, SWEATER_HEM_OCCLUDER);
  waistMask.append(waistOcc.outer);
  defs.append(waistMask);

  let lowerWrap = null;
  const lowerOuter = stage.svg?.querySelector?.('[data-actor="person-lower"]');
  if (lowerOuter?.parentNode) {
    lowerWrap = doc.createElementNS(SVG_NS, "g");
    lowerWrap.setAttribute("mask", `url(#${waistMaskId})`);
    lowerOuter.parentNode.insertBefore(lowerWrap, lowerOuter);
    lowerWrap.append(lowerOuter);
  }

  if (Array.isArray(ctx.cleanups)) {
    ctx.cleanups.push(() => {
      midLayer.removeAttribute("mask");
      backLayer.removeAttribute("mask");
      for (const n of cardMaskedNodes) n.removeAttribute("mask");
      if (pointingWrap?.parentNode && pointingOuter) {
        pointingWrap.parentNode.insertBefore(pointingOuter, pointingWrap);
        pointingWrap.remove();
      }
      if (lowerWrap?.parentNode && lowerOuter) {
        lowerWrap.parentNode.insertBefore(lowerOuter, lowerWrap);
        lowerWrap.remove();
      }
      midMask.remove();
      backMask.remove();
      cardMask.remove();
      chestMask.remove();
      waistMask.remove();
    });
  }

  return {
    torsoMovers: [midChain.parentMover, backChain.parentMover, waistOcc.mover],
    pointingMovers: [midChain.childMover, backChain.childMover],
    handMovers: [midChain.handMover, backChain.handMover],
    leftArmMover: leftCardOcc.parentMover,
    cardMover: leftCardOcc.childMover,
  };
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
  key: "ink/notifications-canvas",
  style: "ink",
  name: "notifications-canvas",
  id: "A16",
  title: "From update to understanding",
  src: "artwork/notifications-canvas-v2.svg",
  format: "canvas",
  rung: 1,
  rungWhy:
    "Act with what is already drawn (L-31): one jointed reader, the update card and the open folio are enough. The finger finds the detail, the look crosses to the notes and back to the card, and the pinned check on the wall answers. The bell and the inbox stay still, because nobody touches them.",
  means:
    "A reader glances up at the pinned check, lifts the update card to read it, then leans over the open folio and points under the circle and along to the triangle. The look crosses to the clipped notes and back to the card, and a satisfied nod follows. The card returns to the chest and the hand comes home on a low, relaxed arc.",
  says:
    "The reader lifts the update card, leans in to trace the circle and the triangle in the folio, checks the card once more and nods: now the message makes sense.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing person, update card, open two-page folio, desk bell, inbox tray, and wall-pinned checkmark summary remain legible with motion off.",
  beats: [
    { at: 0, label: "The reader holds the update card and points at the open folio" },
    { at: 480, label: "Anticipation: a glance up at the pinned check while the finger draws back and the card rises" },
    { at: 1240, label: "The card turns to the face, and the weight moves forward over the planted feet" },
    { at: 1760, label: "The finger lands under the circle and glides along to the triangle" },
    { at: 2480, label: "The finger rests at the detail while the look crosses the folio to the clipped notes" },
    { at: 2840, label: "Double take: back to the card, up to the check, and a clear nod" },
    { at: 3860, label: "The card settles against the chest and the hand comes home on a low arc" },
    { at: 5000, label: "Card, finger and eye are back at the drawn pose" },
  ],
  rig: {
    actors: [
      {
        // Two attentive ticks beside the standing person's brow, mounted to her skeletal head.
        name: "person-ticks",
        islands: [14, 34],
        pivot: [428, 210],
        parent: "person-head",
        layer: "front",
      },
      {
        // The eye leads every turn of the head.
        name: "person-eye",
        islands: [39],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
      {
        // Subtle graphic confirmation ticks beside the stationary wall-pinned checkmark sheet.
        name: "wall-ticks",
        islands: [16, 22],
        pivot: [945, 186],
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Standing person's lower body / trousers carved cleanly between the waist hem and both
        // planted ankle lines (y=903). Pivoting `skewX` at y=903 shifts her hips cleanly forward
        // toward the worktable while keeping BOTH shoes 100% grounded with zero ankle gap.
        name: "person-lower",
        fromIsland: 0,
        polygon: [
          [124, 566],
          [192, 568.2],
          [201, 570.2],
          [232, 568.7],
          [250, 565.2],
          [300, 554.2],
          [318, 551.8000000000001],
          [345, 551.2],
          [354, 552.4000000000001],
          [365, 558.7],
          [374, 553.2],
          [396, 550],
          [396, 903],
          [124, 903],
        ],
        baseExcludePolygon: [
          // Overlap upper torso exclude by 10px at waist (zero AA hairline seam in `base`),
          // while staying razor-exact at y=903 against the stationary planted shoes.
          [120, 544],
          [398, 540],
          [398, 903],
          [120, 903],
        ],
        attachPaths: [
          // Rest-hidden ankle & waist overlaps tucked strictly inside existing dark ink strokes.
          { d: "M 151 899 L 148 906", strokeWidth: 6.2, strokeLinecap: "round" },
          { d: "M 200 899 L 201 906", strokeWidth: 6.2, strokeLinecap: "round" },
          { d: "M 311 899 L 311 907", strokeWidth: 6.2, strokeLinecap: "round" },
          { d: "M 360 898 L 361 906", strokeWidth: 6.2, strokeLinecap: "round" },
          { d: "M 204 582 L 209 552", strokeWidth: 9, strokeLinecap: "round" },
          { d: "M 361 582 L 358 546", strokeWidth: 8.6, strokeLinecap: "round" },
        ],
        includeIslands: [4, 10, 12, 20, 21, 35, 41, 42, 46, 49, 52, 55, 57, 64, 66],
        pivot: PERSON_ANKLES,
        layer: "front",
      },
      {
        // Standing person's upper torso (collar, chest, lower sweater, right shoulder) riding the
        // exact waist weight-shift of `person-lower` and leaning warmly forward toward the desk.
        name: "person-upper",
        fromIsland: 0,
        polygon: [
          [236, 302],
          [250, 298.5],
          [262, 296],
          [269.5, 292.5],
          [274, 300],
          [280, 304],
          [312, 303],
          [323, 301.8],
          [345, 300],
          [374, 325.6],
          [321, 322],
          [292, 378],
          [251, 405],
          [255, 436],
          [268, 463],
          [326, 446],
          [333, 437],
          [368, 434],
          [368, 462],
          [377, 544],
          [374, 552],
          [365, 557.5],
          [354, 551.2],
          [345, 550],
          [318, 550.6],
          [300, 553],
          [250, 564],
          [232, 567.5],
          [201, 569],
          [192, 567],
          [184, 562],
          [193, 514],
          [232, 498],
          [273, 468],
          [268, 463],
          [255, 436],
          [251, 405],
          [235, 408],
          [236, 374],
        ],
        baseExcludePolygon: [
          // Generous overlap with adjacent moving person cuts (head, left-arm, held-card-arm,
          // pointing-arm, person-lower) eliminates every 1px anti-aliased ghost seam in `base`.
          [125, 294],
          [395, 294],
          [448, 324],
          [432, 488],
          [395, 572],
          [125, 572],
        ],
        pivot: PERSON_WAIST,
        layer: "front",
      },
      {
        // Articulated pointing right arm + hand (mounted to `person-upper`, pivoting at right
        // shoulder [382, 428]) so her pointing finger stays leveled on the folio diagram during
        // her forward lean instead of plunging rigidly downward with the torso.
        name: "pointing-arm",
        fromIsland: 0,
        parent: "person-upper",
        polygon: [
          [368, 434],
          [405, 439],
          [416, 384],
          [420, 378],
          [432, 382],
          [506, 400],
          [512, 409.4],
          [508, 425],
          [507.4, 450],
          [512.4, 459],
          [511, 466],
          [503, 468.4],
          [503, 480],
          [420, 488],
          [368, 462],
        ],
        baseExcludePolygon: [
          [368, 434],
          [405, 439],
          [416, 384],
          [432, 382],
          [556, 404],
          [570, 404],
          [594, 410],
          [598, 420],
          [606, 424],
          [606, 444],
          [585, 444],
          [576, 444],
          [576, 456],
          [562, 472],
          [554, 476],
          [544, 479],
          [420, 488],
          [368, 462],
        ],
        includeIslands: [38],
        attachPaths: [
          // Dark armpit & hidden shoulder top continuations (shoulder tucked behind held card).
          { d: "M 344 430 Q 362 446 384 457.5", strokeWidth: 8.6, strokeLinecap: "round" },
          { d: "M 378 338 Q 400 356 421 387", strokeWidth: 8.4, strokeLinecap: "round" },
        ],
        pivot: RIGHT_SHOULDER,
        layer: "front",
      },
      {
        // The pointing hand turns in its cuff, so the finger can trace while the sleeve stays calm.
        name: "pointing-hand",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "pointing-arm",
        polygon: [
          [511.4, 409],
          [516, 405],
          [556, 405],
          [564, 408],
          [568, 415],
          [574, 416],
          [587, 418],
          [594, 420],
          [606, 424],
          [606, 444],
          [585, 444],
          [576, 444],
          [576, 456],
          [562, 472],
          [554, 476],
          [544, 479],
          [514, 468],
          [511.8, 459.4],
          [506.6, 450],
          [507.2, 425],
        ],
        pivot: POINTING_WRIST,
        layer: "front",
      },
      {
        // Skeletal child head mounted on `person-upper`, pivoting cleanly at her neck [290, 306].
        name: "person-head",
        fromIsland: 0,
        parent: "person-upper",
        polygon: [
          [200, 150],
          [385, 150],
          [385, 306],
          [345, 300],
          [323, 301.8],
          [312, 303],
          [280, 304],
          [274, 300],
          [269.5, 291.2],
          [262, 294.4],
          [240, 298.4],
          [200, 300],
        ],
        baseExcludePolygon: [
          [198, 148],
          [387, 148],
          [387, 305],
          [198, 305],
        ],
        attachPaths: [
          { d: "M 264 302 L 268 312", strokeWidth: 8.4, strokeLinecap: "round" },
          { d: "M 319 298 L 316.5 311", strokeWidth: 7.6, strokeLinecap: "round" },
        ],
        pivot: PERSON_NECK,
        layer: "front",
      },
      {
        // Articulated left upper arm + bent elbow + forearm mounted on `person-upper`, pivoting
        // at the exact center of curvature of her left shoulder [242, 372] so her elbow & wrist
        // sweep boldly forward along a graceful circular arc with zero shoulder kink.
        name: "left-arm",
        fromIsland: 0,
        parent: "person-upper",
        polygon: [
          [140, 305],
          [236, 302],
          [236, 374],
          [235, 408],
          [251, 405],
          [255, 436],
          [268, 463],
          [273, 468],
          [232, 498],
          [193, 514],
          [140, 520],
        ],
        baseExcludePolygon: [
          [138, 301],
          [236, 301],
          [236, 374],
          [235, 408],
          [251, 405],
          [255, 436],
          [268, 463],
          [273, 468],
          [232, 498],
          [193, 514],
          [138, 520],
        ],
        attachPaths: [
          // Rest-hidden outer shoulder overlap tucked strictly inside the dark shoulder stroke.
          { d: "M 229 311 Q 239 307.4 249 305.4", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: LEFT_SHOULDER,
        layer: "front",
      },
      {
        // Skeletal child gripping hand + fresh update card mounted on `left-arm`, rotating
        // smoothly around her rolled wrist cuff [258, 433] with overlapping paper-drag follow-
        // through so the card traces a bold curved arc forward toward the open folio.
        name: "held-card-arm",
        fromIsland: 0,
        parent: "left-arm",
        polygon: [
          [251, 405],
          [292, 378],
          [321, 322],
          [372, 326],
          [446, 326],
          [420, 384],
          [405, 439],
          [362, 435],
          [333, 437],
          [326, 446],
          [268, 463],
          [255, 436],
        ],
        baseExcludePolygon: [
          [249, 404],
          [290, 376],
          [319, 321],
          [372, 326],
          [448, 324],
          [422, 384],
          [405, 439],
          [362, 435],
          [333, 437],
          [326, 446],
          [266, 464],
          [253, 436],
        ],
        includeIslands: [26, 28],
        attachPaths: [
          // Rest-hidden top & bottom sleeve overlaps tucked strictly inside dark cuff/sleeve ink.
          { d: "M 230 421 L 244 414.6 L 256 411", strokeWidth: 8, strokeLinecap: "round" },
          { d: "M 250 485 L 262 475 L 272 464", strokeWidth: 9, strokeLinecap: "round" },
        ],
        pivot: CARD_CUFF,
        layer: "front",
      },
    ]),
    extras: [
      {
        // Outer folio left-border continuation strictly behind her pointing hand & curled fingers
        // at t=0 (masked by POINTING_ARM_OCCLUDER so 0.00% restΔ, revealing cleanly as she leans).
        name: "folio-left-bridge",
        d: "M 577.4 406 L 556.6 484",
        strokeWidth: 8,
        strokeLinecap: "round",
        pivot: [564, 446],
        layer: "back",
      },
      {
        // Inner folio left page-border continuation strictly behind her pointing index finger at t=0.
        name: "folio-inner-bridge",
        d: "M 590.4 410 L 580.6 447",
        strokeWidth: 3.2,
        strokeLinecap: "round",
        pivot: [584, 433],
        layer: "back",
      },
      {
        // Smooth convex right-shoulder & vertical torso-side continuations hidden behind the held
        // update card at t=0 (pivot [0, 0] keeps identity coords matching userSpaceOnUse cardMask).
        name: "card-torso-bridge",
        d: "M 362 326 Q 388 341 402 362 M 361.5 388 L 364.6 436",
        strokeWidth: 7.6,
        strokeLinecap: "round",
        parent: "person-upper",
        pivot: [0, 0],
        layer: "back",
      },
      {
        // Left torso side continuation strictly hidden behind her bent forearm at t=0 (masked by
        // LEFT_ARM_OCCLUDER for 0.00% restΔ, revealing cleanly as her left elbow swings forward).
        name: "left-torso-bridge",
        d: "M 194 508 Q 199 480 208 448",
        strokeWidth: 8.0,
        strokeLinecap: "round",
        parent: "person-upper",
        pivot: [0, 0],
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
    // Weight: back a little, then forward over both planted soles, and home with a small settle.
    // -------------------------------------------------------------------------
    const reach = pose([[0, 0], [500, -0.26], [1960, 1], [2500, 1.04], [3080, 0.72], [3920, -0.16], [4780, 0]]);
    const hipSkew = (ms) => -5.2 * reach(ms);
    const hipDrop = (ms) => 3 * Math.max(0, reach(ms));
    ctx.track("person-lower", { y: hipDrop, skewX: hipSkew }, D);
    const waistHeight = PERSON_WAIST[1] - PERSON_ANKLES[1];
    const personUpperTrack = {
      x: (ms) => waistHeight * Math.tan((hipSkew(ms) * Math.PI) / 180),
      y: hipDrop,
      rotate: pose([[0, 0], [560, -2], [2020, 7.4], [2540, 7.8], [3140, 4.6], [3980, -1.5], [4840, 0]]),
    };
    ctx.track("person-upper", personUpperTrack, D);

    // -------------------------------------------------------------------------
    // The card: up to be read, aside for the folio, up again for the double take, then hugged to the chest.
    // -------------------------------------------------------------------------
    const leftArmTrack = {
      rotate: pose([[0, 0], [520, -4], [1240, -12], [2080, -5], [2860, -12.5], [3160, -12.5], [3900, 3], [4560, 0]]),
    };
    ctx.track("left-arm", leftArmTrack, D);
    // The wrist is 90 ms behind the elbow.
    const heldCardTrack = {
      rotate: pose([[0, 0], [610, -3], [1330, 5.5], [2180, -1.5], [2950, 6], [3250, 5], [3990, -3], [4640, 0]]),
    };
    ctx.track("held-card-arm", heldCardTrack, D);

    // -------------------------------------------------------------------------
    // The pointing finger follows a path on the folio, and the arm is solved from the shoulder to it.
    // -------------------------------------------------------------------------
    const fingertip = {
      x: pose([[0, 0], [500, -13], [1640, 48], [1840, 50], [2280, 71], [2900, 71], [3900, -7], [4720, 0]]),
      y: pose([[0, 0], [560, -5], [1200, 9], [1660, 18], [2000, 21], [2300, 14], [2900, 15], [3560, 40], [4160, 11], [4720, 0]]),
    };
    const armAt = (ms) => {
      const lean = [personUpperTrack.x(ms), personUpperTrack.y(ms), personUpperTrack.rotate(ms)];
      const shoulder = xformPt(RIGHT_SHOULDER, PERSON_WAIST, ...lean);
      const target = [POINTING_TIP[0] + fingertip.x(ms), POINTING_TIP[1] + fingertip.y(ms)];
      const at = ([ax, ay], [bx, by]) => ({
        far: Math.hypot(bx - ax, by - ay),
        deg: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI,
      });
      const rest = at(RIGHT_SHOULDER, POINTING_TIP);
      const now = at(shoulder, target);
      // What the lean does not reach, the shoulder gives: it slides out from behind the card.
      const slide = Math.max(-16, Math.min(15, now.far - rest.far));
      const along = ((now.deg - lean[2]) * Math.PI) / 180;
      return { x: slide * Math.cos(along), y: slide * Math.sin(along), rotate: shortestAngleDeg(rest.deg, now.deg) - lean[2] };
    };
    const pointingArmTrack = {
      x: (ms) => armAt(ms).x,
      y: (ms) => armAt(ms).y,
      rotate: (ms) => armAt(ms).rotate,
    };
    ctx.track("pointing-arm", pointingArmTrack, D);
    // The wrist cocks before the reach, drops on the detail with two small taps, and trails on the way home.
    const pointingHandTrack = {
      rotate: pose([[0, 0], [520, -7], [1500, 5], [1960, -3], [2320, 2.5], [2480, -4], [2640, 3], [2860, 0], [3480, 11], [4120, -4], [4800, 0]]),
    };
    ctx.track("pointing-hand", pointingHandTrack, D);

    // -------------------------------------------------------------------------
    // The look: check, card, folio, notes, card, check, nod.
    // -------------------------------------------------------------------------
    ctx.track(
      "person-head",
      {
        rotate: pose([[0, 0], [440, -7], [1200, 7], [1880, 1.5], [2420, -3.5], [2820, 6], [3160, -8.5], [3520, 7.5], [3960, -2], [4840, 0]]),
      },
      D
    );
    ctx.track(
      "person-eye",
      {
        x: pose([[0, 0], [340, 3.5], [1060, -1], [1740, 4], [2280, 5], [2700, -1.5], [3040, 4.5], [3600, 2], [4500, 0]]),
        y: pose([[0, 0], [340, -4], [1060, 5.5], [1740, 4], [2280, 2], [2700, 6], [3040, -4.5], [3600, 1], [4500, 0]]),
        scaleY: (ms) => 1 - loopBeat(ms, { at: 800, out: 80, hold: 24, back: 110, amp: 0.86 }) - loopBeat(ms, { at: 3360, out: 90, hold: 120, back: 140, amp: 0.86 }),
      },
      D
    );
    const notice = { at: 2560, out: 520, hold: 420, back: 1100 };
    ctx.track(
      "person-ticks",
      {
        ...loopArc(9, -8, { bow: -4, ...notice }),
        rotate: (ms) => loopBeat(ms, { at: 60, out: 420, hold: 0, back: 600, amp: -5, easeOut: "cinematic" }) + loopBeat(ms, { ...notice, amp: 6 }),
      },
      D
    );
    // The pinned check answers the nod.
    const answer = { at: 3020, out: 480, hold: 220, back: 1040 };
    ctx.track(
      "wall-ticks",
      { ...loopArc(11, -6, { bow: -3, ...answer }), rotate: (ms) => loopBeat(ms, { ...answer, amp: 7 }) },
      D
    );

    const occluders = mountNotificationsOccluders(stage, ctx);
    if (occluders) {
      for (const m of occluders.torsoMovers) ctx.track(m, personUpperTrack, D);
      for (const m of occluders.pointingMovers) ctx.track(m, pointingArmTrack, D);
      for (const m of occluders.handMovers) ctx.track(m, pointingHandTrack, D);
      ctx.track(occluders.leftArmMover, leftArmTrack, D);
      ctx.track(occluders.cardMover, heldCardTrack, D);
    }
  },
};
