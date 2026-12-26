import {
  go,
  lunge,
  swing,
  arc,
  followThrough,
  sum,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1640;
let ncMaskUid = 0;

// Skeletal joint coordinates (exact SVG viewBox space):
const PERSON_ANKLES = [260, 903];
const PERSON_WAIST = [204, 558];
const PERSON_NECK = [290, 306];
const LEFT_SHOULDER = [242, 372];
const CARD_CUFF = [258, 433];
const RIGHT_SHOULDER = [382, 428];

const BELL_BASE_PIVOT = [1006, 582];
const BELL_PLUNGER_PIVOT = [1009, 537];
const INBOX_PIVOT = [1166, 565];

// Stationary tray front-lip slotClip shared by inbox-sheet and its dynamic base occlusion mask.
const INBOX_SLOT_CLIP = [
  [1060, 380],
  [1290, 380],
  [1290, 546],
  [1220, 585],
  [1076, 573],
  [1060, 573],
];

// Opaque interior silhouette of the rising inbox update sheet (including its rest-hidden lower
// body behind slotClip) so zero base ink is masked at t=0 (0.00% restΔ) while cleanly occluding
// the back sheet behind it as it rises out of the tray in both light and dark themes.
const INBOX_SHEET_OCCLUDER = [
  [1120, 536],
  [1228, 544],
  [1216, 584],
  [1197, 686],
  [1084, 678],
  [1101, 574],
];

// Full opaque interior silhouette strictly inside her pointing right forearm, wrist cuff & hand
// so zero base ink outside her arm is masked at t=0 (0.00% restΔ) while cleanly occluding both
// folio borders in `base` and restored border bridges/notes in `back` as she leans forward.
const POINTING_ARM_OCCLUDER = [
  [376, 434],
  [412, 402],
  [496, 413],
  [508, 417],
  [538, 414],
  [562, 416],
  [585, 422],
  [597, 428],
  [601, 434],
  [596, 441],
  [574, 441],
  [572, 454],
  [562, 465],
  [554, 474],
  [545, 475],
  [534, 466],
  [516, 462],
  [496, 466],
  [424, 469],
  [382, 458],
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

// Critically damped physical springs for calm, grounded editorial weight (zeta 0.89..0.92).
const BELL_PLUNGER_SPRING = { freq: 2.3, zeta: 0.9 };
const BELL_TICK_SPRING = { freq: 2.1, zeta: 0.9 };
const INBOX_SPRING = { freq: 1.65, zeta: 0.92 };
const LOWER_WEIGHT_SPRING = { freq: 1.32, zeta: 0.9 };
const TORSO_LEAN_SPRING = { freq: 1.34, zeta: 0.9 };
const LEFT_ARM_SPRING = { freq: 1.44, zeta: 0.89 };
const CARD_LIFT_SPRING = { freq: 1.54, zeta: 0.9 };
const RIGHT_ARM_SPRING = { freq: 1.42, zeta: 0.9 };
const HEAD_SPRING = { freq: 1.52, zeta: 0.9 };
const SETTLE_SPRING = { freq: 1.25, zeta: 0.92 };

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
  };
}

/**
 * Mount theme-neutral (#000000 holes on #ffffff) dynamic SVG occlusion masks on:
 * - midLayer (`base`): clipped inbox-sheet occluder + nested person-upper -> pointing-arm occluder
 * - backLayer: nested person-upper -> pointing-arm occluder (hides restored folio bridges at t=0
 *   and masks folio left notes whenever her leaning forearm/hand crosses them)
 * - person-upper own torso, pointing-arm, and torso bridges: nested left-arm -> held-card-arm
 *   occluder (masks hidden shoulder & left-torso continuations at t=0 and prevents stroke bleed
 *   behind both her swinging left forearm and sweeping update card)
 * - person-lower: sweater-hem occluder (prevents upper trouser ink bleeding through dipping hem).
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

  // 1. Mid-layer mask: clipped inbox-sheet occluder + nested pointing-arm occluder over `base`.
  const slotId = `oi-nc-inbox-slot-${uid}`;
  const slotClip = doc.createElementNS(SVG_NS, "clipPath");
  slotClip.setAttribute("id", slotId);
  const slotPoly = doc.createElementNS(SVG_NS, "polygon");
  slotPoly.setAttribute("points", INBOX_SLOT_CLIP.map(([x, y]) => `${x},${y}`).join(" "));
  slotClip.append(slotPoly);
  defs.append(slotClip);

  const midMaskId = `oi-nc-mid-occ-${uid}`;
  const midMask = makeMask(midMaskId);

  const slotHolder = doc.createElementNS(SVG_NS, "g");
  slotHolder.setAttribute("clip-path", `url(#${slotId})`);
  const inboxOcc = createMaskMover(doc, INBOX_PIVOT, INBOX_SHEET_OCCLUDER);
  slotHolder.append(inboxOcc.outer);
  midMask.append(slotHolder);

  const midArmOcc = createNestedMaskPair(
    doc,
    PERSON_WAIST,
    RIGHT_SHOULDER,
    POINTING_ARM_OCCLUDER
  );
  midMask.append(midArmOcc.outer);
  defs.append(midMask);
  midLayer.setAttribute("mask", `url(#${midMaskId})`);

  // 2. Back-layer mask: nested pointing-arm occluder over restored folio borders & left-page notes.
  const backMaskId = `oi-nc-back-occ-${uid}`;
  const backMask = makeMask(backMaskId);
  const backArmOcc = createNestedMaskPair(
    doc,
    PERSON_WAIST,
    RIGHT_SHOULDER,
    POINTING_ARM_OCCLUDER
  );
  backMask.append(backArmOcc.outer);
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
        pointingWrap.append(child);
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
      waistMask.remove();
      slotClip.remove();
    });
  }

  return {
    inboxMover: inboxOcc.mover,
    midTorsoMover: midArmOcc.parentMover,
    midRightArmMover: midArmOcc.childMover,
    backTorsoMover: backArmOcc.parentMover,
    backRightArmMover: backArmOcc.childMover,
    leftArmMover: leftCardOcc.parentMover,
    cardMover: leftCardOcc.childMover,
    waistMover: waistOcc.mover,
  };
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
    "Act with what is already drawn (L-31): the grounded desk bell, calmly rising inbox update sheet, full skeletal human rig (natural gaze turn and subtle breath gather, ankle-anchored forward weight shift, smooth torso lean, articulated left arm lifting the update card upright beside the stationary open folio, counter-stabilized pointing arm framing the folio left margin clear of the diagram circle, plus a calm understanding nod and composed postural relaxation into true closure) tell the complete causal story with zero unmotivated prop motion.",
  means:
    "A person standing beside a studio desk with an open two-page folio, a desk bell, an inbox tray, and a stationary wall-pinned checkmark summary: the desk bell gives one short crisp tap and settles calmly as an update glides up from the inbox, cueing the person to look up with a subtle breath gather, shift weight smoothly forward from planted ankles, raise her update card upright beside the open folio while framing the left margin, nod calmly in understanding, and ease back into a composed, settled reading posture.",
  says:
    "The desk bell plunger gives one short crisp tap with a calm restrained dome settle and quiet sound ticks as a fresh update sheet glides smoothly out of the inbox tray; cued by the alert, the standing person turns her gaze up with a subtle breath gather, shifts weight smoothly forward from planted ankles toward the worktable, and lifts her update card upright beside the stationary open folio while her pointing fingertip frames the diagram's lower-left margin clear of the circle, completing a calm nod of understanding and easing torso and arms back ~2-3 deg into a composed, settled reading posture as quiet wall ticks echo closure.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing person, update card, open two-page folio, desk bell, inbox tray, and wall-pinned checkmark summary remain legible with motion off.",
  beats: [
    {
      at: 0,
      label: "Desk bell plunger gives one short crisp tap with a restrained dome settle and quiet ticks while the fresh update sheet glides calmly out of the inbox tray",
    },
    {
      at: 160,
      label: "Cued by the alert, the standing person turns her gaze up with a subtle breath gather as quiet brow ticks breathe outward",
    },
    {
      at: 280,
      label: "Person shifts weight smoothly forward from planted ankles, leans toward the worktable, and raises her update card upright beside the stationary open folio while her pointing fingertip frames the left margin clear of the diagram circle",
    },
    {
      at: 910,
      label: "Person completes a calm nod of understanding and eases torso and arms back into a composed, settled reading posture as quiet wall ticks echo closure",
    },
  ],
  rig: {
    actors: [
      {
        // Upper-right desk bell sound tick.
        name: "bell-tick-1",
        islands: [17],
        pivot: [1048, 486],
        layer: "front",
      },
      {
        // Lower-right desk bell sound tick.
        name: "bell-tick-2",
        islands: [15],
        pivot: [1072, 506],
        layer: "front",
      },
      {
        // Two attentive ticks beside the standing person's brow, mounted to her skeletal head.
        name: "person-ticks",
        islands: [14, 34],
        pivot: [428, 210],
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
    cuts: [
      {
        // Desk bell dome carved cleanly above its stationary heavy base rim (y=582) and strictly
        // inside the tabletop back-edge junctions (x=967..1044) with rest-hidden base roots so
        // pure rotational ring stays 100% seated on the bell rim.
        name: "bell-dome",
        fromIsland: 0,
        polygon: [
          [967, 537],
          [1044, 537],
          [1044, 582],
          [967, 582],
        ],
        baseExcludePolygon: [
          [967, 534],
          [1044, 534],
          [1044, 582],
          [967, 582],
        ],
        attachPaths: [
          { d: "M 967 576 L 962 592", strokeWidth: 9.5, strokeLinecap: "round" },
          { d: "M 1044 578 L 1049 592", strokeWidth: 9.5, strokeLinecap: "round" },
        ],
        includeIslands: [44],
        pivot: BELL_BASE_PIVOT,
        layer: "front",
      },
      {
        // Desk bell top plunger button mounted hierarchically to `bell-dome` so it taps straight
        // down into the crown and then rides the ringing dome with zero shear.
        name: "bell-plunger",
        fromIsland: 0,
        parent: "bell-dome",
        polygon: [
          [990, 514],
          [1028, 514],
          [1028, 538],
          [990, 538],
        ],
        baseExcludePolygon: [
          [988, 512],
          [1030, 512],
          [1030, 540],
          [988, 540],
        ],
        includeIslands: [59],
        pivot: BELL_PLUNGER_PIVOT,
        layer: "front",
      },
      {
        // Front update sheet rising smoothly out of the stationary inbox tray behind slotClip,
        // with rest-hidden lower side-walls and evenly spaced note lines tucked below the tray lip.
        name: "inbox-sheet",
        fromIsland: 0,
        polygon: [
          [1114, 532],
          [1234, 539],
          [1222, 584],
          [1094, 576],
        ],
        baseExcludePolygon: [
          [1112, 530],
          [1236, 537],
          [1224, 585],
          [1092, 577],
        ],
        slotClip: INBOX_SLOT_CLIP,
        attachPaths: [
          { d: "M 1102 574 L 1084 676", strokeWidth: 7.0, strokeLinecap: "round" },
          { d: "M 1215 583 L 1197 685", strokeWidth: 7.0, strokeLinecap: "round" },
          { d: "M 1129 578 L 1192 583", strokeWidth: 4.8, strokeLinecap: "round" },
          { d: "M 1125 597 L 1179 601", strokeWidth: 4.8, strokeLinecap: "round" },
        ],
        includeIslands: [25],
        pivot: INBOX_PIVOT,
        layer: "back",
      },
      {
        // Standing person's lower body / trousers carved cleanly between the waist hem and both
        // planted ankle lines (y=903). Pivoting `skewX` at y=903 shifts her hips cleanly forward
        // toward the worktable while keeping BOTH shoes 100% grounded with zero ankle gap.
        name: "person-lower",
        fromIsland: 0,
        polygon: [
          [124, 566],
          [184, 566],
          [376, 550],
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
          { d: "M 197 560 L 198 568", strokeWidth: 6.6, strokeLinecap: "round" },
          { d: "M 366 547 L 367 556", strokeWidth: 6.6, strokeLinecap: "round" },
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
          [326, 302],
          [346, 310],
          [372, 326],
          [321, 322],
          [292, 378],
          [251, 405],
          [255, 436],
          [268, 463],
          [326, 446],
          [333, 437],
          [368, 434],
          [368, 462],
          [376, 550],
          [184, 566],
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
          [432, 382],
          [556, 408],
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
          [420, 488],
          [368, 462],
        ],
        baseExcludePolygon: [
          [368, 434],
          [405, 439],
          [416, 384],
          [432, 382],
          [556, 408],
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
          [420, 488],
          [368, 462],
        ],
        includeIslands: [38],
        attachPaths: [
          // Dark armpit & hidden shoulder top continuations (shoulder tucked behind held card).
          { d: "M 366 456 Q 374 461 384 466", strokeWidth: 7.4, strokeLinecap: "round" },
          { d: "M 398 372 Q 408 377 420 385", strokeWidth: 7.4, strokeLinecap: "round" },
        ],
        pivot: RIGHT_SHOULDER,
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
          [385, 304],
          [200, 305],
        ],
        baseExcludePolygon: [
          [198, 148],
          [387, 148],
          [387, 305],
          [198, 305],
        ],
        includeIslands: [39],
        attachPaths: [
          { d: "M 264 302 L 268 312", strokeWidth: 8.4, strokeLinecap: "round" },
          { d: "M 314 300 L 312 310", strokeWidth: 8.4, strokeLinecap: "round" },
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
          { d: "M 232 308 Q 245 306 256 307", strokeWidth: 7.6, strokeLinecap: "round" },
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
          { d: "M 232 424 L 246 417 L 258 413", strokeWidth: 7.6, strokeLinecap: "round" },
          { d: "M 246 476 L 258 466 L 268 456", strokeWidth: 7.6, strokeLinecap: "round" },
        ],
        pivot: CARD_CUFF,
        layer: "front",
      },
    ],
    extras: [
      {
        // Outer folio left-border continuation strictly behind her pointing hand & curled fingers
        // at t=0 (masked by POINTING_ARM_OCCLUDER so 0.00% restΔ, revealing cleanly as she leans).
        name: "folio-left-bridge",
        d: "M 573 414 L 554 478",
        strokeWidth: 11.4,
        strokeLinecap: "round",
        pivot: [564, 446],
        layer: "back",
      },
      {
        // Inner folio left page-border continuation strictly behind her pointing index finger at t=0.
        name: "folio-inner-bridge",
        d: "M 588 421 L 580 446",
        strokeWidth: 5.2,
        strokeLinecap: "round",
        pivot: [584, 433],
        layer: "back",
      },
      {
        // Smooth convex right-shoulder & vertical torso-side continuations hidden behind the held
        // update card at t=0 (pivot [0, 0] keeps identity coords matching userSpaceOnUse cardMask).
        name: "card-torso-bridge",
        d: "M 364 329 Q 392 348 412 380 M 366 388 L 369 434",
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
    const D = this.duration;

    // -------------------------------------------------------------------------
    // Phase 1 (0–26%, 0–426ms): Quiet, realistic desk cue.
    // Desk bell plunger gives ONE short crisp tap; dome settles calmly (~6 deg,
    // 1.5 damped cycles finishing before 20%); quiet ~10–11u ticks breathe gently
    // without jitter; fresh update sheet glides smoothly out of the inbox tray.
    // -------------------------------------------------------------------------
    ctx.track(
      "bell-plunger",
      {
        y: lunge(7.5, {
          at: 0,
          out: 58,
          hold: 20,
          ease: "out",
          spring: BELL_PLUNGER_SPRING,
          backWithin: 170,
        }),
      },
      D
    );

    ctx.track(
      "bell-dome",
      {
        rotate: swing({ peak: 6.0, period: 200, decay: 0.34, cycles: 1.5, at: 18 }),
      },
      D
    );

    ctx.track(
      "bell-tick-1",
      {
        x: lunge(5.5, {
          at: 24,
          out: 105,
          hold: 45,
          ease: "out",
          spring: BELL_TICK_SPRING,
          backWithin: 260,
        }),
        y: lunge(-9.5, {
          at: 24,
          out: 105,
          hold: 45,
          ease: "out",
          spring: BELL_TICK_SPRING,
          backWithin: 260,
        }),
        rotate: lunge(-2.4, {
          at: 24,
          out: 105,
          hold: 45,
          ease: "out",
          spring: BELL_TICK_SPRING,
          backWithin: 260,
        }),
      },
      D
    );

    ctx.track(
      "bell-tick-2",
      {
        x: lunge(8.0, {
          at: 40,
          out: 105,
          hold: 40,
          ease: "out",
          spring: BELL_TICK_SPRING,
          backWithin: 260,
        }),
        y: lunge(-5.5, {
          at: 40,
          out: 105,
          hold: 40,
          ease: "out",
          spring: BELL_TICK_SPRING,
          backWithin: 260,
        }),
        rotate: lunge(2.2, {
          at: 40,
          out: 105,
          hold: 40,
          ease: "out",
          spring: BELL_TICK_SPRING,
          backWithin: 260,
        }),
      },
      D
    );

    // Fresh update sheet glides calmly out of the inbox tray behind its stationary front rim,
    // with one subtle non-oscillatory air-drag curve and critically damped settle.
    const inboxArc = arc(11, -62, {
      bow: -7,
      at: 45,
      dur: 520,
      spring: INBOX_SPRING,
      within: 580,
    });
    const inboxTrack = {
      x: inboxArc.x,
      y: inboxArc.y,
      rotate: sum(
        go(-3.6, { at: 45, spring: INBOX_SPRING, within: 600 }),
        lunge(2.0, {
          at: 45,
          out: 190,
          hold: 0,
          ease: "soft",
          spring: INBOX_SPRING,
          backWithin: 340,
        })
      ),
    };
    ctx.track("inbox-sheet", inboxTrack, D);

    // -------------------------------------------------------------------------
    // Phase 2 (10–64%, 160–1050ms): Notice -> Grounded forward weight shift ->
    // Upright comparison beside the stationary open folio.
    // Phase 3 (55–96%, 910–1575ms): Calm nod of understanding + ~2–3 deg torso
    // and arm relaxation into a composed, settled reading posture (TRUE CLOSURE).
    // -------------------------------------------------------------------------
    const lowerSkew = sum(
      // Subtle breath gather as she notices the desk alert.
      lunge(0.65, {
        at: 170,
        out: 95,
        hold: 20,
        ease: "soft",
        spring: LOWER_WEIGHT_SPRING,
        backWithin: 170,
      }),
      // Smooth forward weight shift over planted ankles (both shoes stay flat on floor).
      go(-4.8, { at: 280, spring: LOWER_WEIGHT_SPRING, within: 660 }),
      // Closure exhale: hips ease back ~1.8 deg from peak lean into balanced resting poise (-3.0 deg).
      go(1.8, { at: 1050, spring: SETTLE_SPRING, within: 520 })
    );
    const lowerY = sum(
      go(2.5, { at: 280, spring: LOWER_WEIGHT_SPRING, within: 660 }),
      go(-1.0, { at: 1050, spring: SETTLE_SPRING, within: 520 })
    );

    ctx.track(
      "person-lower",
      {
        y: lowerY,
        skewX: lowerSkew,
      },
      D
    );

    // Exact horizontal waist shift matching `person-lower`'s ankle-anchored skewX at y=PERSON_WAIST[1].
    const waistHeight = PERSON_WAIST[1] - PERSON_ANKLES[1]; // -345px
    const waistDx = (ms) => waistHeight * Math.tan((lowerSkew(ms) * Math.PI) / 180);

    const personUpperTrack = {
      x: waistDx,
      y: lowerY,
      rotate: sum(
        // Subtle breath gather (-1.4 deg) before leaning forward.
        lunge(-1.4, {
          at: 170,
          out: 95,
          hold: 20,
          ease: "soft",
          spring: TORSO_LEAN_SPRING,
          backWithin: 170,
        }),
        // Smooth forward lean toward the worktable (+5.8 deg).
        go(5.8, { at: 295, spring: TORSO_LEAN_SPRING, within: 660 }),
        // Closure relaxation: torso eases back 2.5 deg into a composed reading posture (+3.3 deg).
        go(-2.5, { at: 1060, spring: SETTLE_SPRING, within: 510 })
      ),
    };
    ctx.track("person-upper", personUpperTrack, D);

    // Articulated left arm gathers subtly, then raises the update card smoothly upright beside
    // the open folio before relaxing 3.0 deg into a comfortable, sustainable reading hold.
    const leftArmTrack = {
      rotate: sum(
        lunge(2.8, {
          at: 170,
          out: 95,
          hold: 20,
          ease: "soft",
          spring: LEFT_ARM_SPRING,
          backWithin: 170,
        }),
        go(-13.2, { at: 290, spring: LEFT_ARM_SPRING, within: 640 }),
        go(3.0, { at: 1070, spring: SETTLE_SPRING, within: 500 })
      ),
    };
    ctx.track("left-arm", leftArmTrack, D);

    // Held update card & gripping hand trail the shoulder raise with a single smooth paper-drag
    // dip (zero oscillation), holding upright (~-3.6 deg at peak, ~-2.5 deg at composed closure).
    const heldCardTrack = {
      rotate: sum(
        lunge(-2.2, {
          at: 335,
          out: 170,
          hold: 0,
          ease: "soft",
          spring: CARD_LIFT_SPRING,
          backWithin: 320,
        }),
        go(3.8, { at: 335, spring: CARD_LIFT_SPRING, within: 640 }),
        go(0.6, { at: 1090, spring: SETTLE_SPRING, within: 480 })
      ),
    };
    ctx.track("held-card-arm", heldCardTrack, D);

    // Articulated right pointing arm counter-stabilizes cleanly so her fingertip frames the
    // lower-left margin of the diagram box clear of the circle, then eases back in unison with
    // her torso into a relaxed, poised finish.
    const pointingArmTrack = {
      x: sum(
        go(-9.5, { at: 300, spring: RIGHT_ARM_SPRING, within: 640 }),
        go(3.5, { at: 1075, spring: SETTLE_SPRING, within: 495 })
      ),
      rotate: sum(
        lunge(1.1, {
          at: 170,
          out: 95,
          hold: 20,
          ease: "soft",
          spring: RIGHT_ARM_SPRING,
          backWithin: 170,
        }),
        go(-6.2, { at: 300, spring: RIGHT_ARM_SPRING, within: 640 }),
        go(2.4, { at: 1075, spring: SETTLE_SPRING, within: 495 })
      ),
    };
    ctx.track("pointing-arm", pointingArmTrack, D);

    // -------------------------------------------------------------------------
    // Head choreography: natural gaze turn -> critically damped follow-through
    // into forward comparison -> clear, calm nod of understanding -> serene settle.
    // -------------------------------------------------------------------------
    ctx.track(
      "person-head",
      {
        rotate: sum(
          // Leading gaze lift toward desk bell / inbox alert.
          lunge(-4.4, {
            at: 160,
            out: 145,
            hold: 50,
            ease: "soft",
            spring: HEAD_SPRING,
            backWithin: 260,
          }),
          // Critically damped ~95ms overlapped follow-through into comparison gaze.
          followThrough(3.6, { at: 295, lag: 95, freq: 1.45, zeta: 0.9, within: 640 }),
          // Clear, calm nod of understanding peaking around 72% and rising cleanly by 95%.
          lunge(7.6, {
            at: 910,
            out: 210,
            hold: 90,
            ease: "inOut",
            spring: HEAD_SPRING,
            backWithin: 350,
          }),
          // Gentle gaze ease alongside torso relaxation into composed reading closure (+2.2 deg).
          go(-1.4, { at: 1090, spring: SETTLE_SPRING, within: 470 })
        ),
      },
      D
    );

    // Quiet ~10.4u brow tick breath on notice, settling back peacefully during reading & closure.
    ctx.track(
      "person-ticks",
      {
        x: lunge(8.5, {
          at: 195,
          out: 145,
          hold: 60,
          ease: "soft",
          spring: HEAD_SPRING,
          backWithin: 340,
        }),
        y: lunge(-6.0, {
          at: 195,
          out: 145,
          hold: 60,
          ease: "soft",
          spring: HEAD_SPRING,
          backWithin: 340,
        }),
        rotate: lunge(4.5, {
          at: 195,
          out: 145,
          hold: 60,
          ease: "soft",
          spring: HEAD_SPRING,
          backWithin: 340,
        }),
      },
      D
    );

    // Sync all theme-neutral dynamic SVG occlusion masks in exact skeletal order.
    const occluders = mountNotificationsOccluders(stage, ctx);
    if (occluders) {
      ctx.track(occluders.inboxMover, inboxTrack, D);
      ctx.track(occluders.midTorsoMover, personUpperTrack, D);
      ctx.track(occluders.midRightArmMover, pointingArmTrack, D);
      ctx.track(occluders.backTorsoMover, personUpperTrack, D);
      ctx.track(occluders.backRightArmMover, pointingArmTrack, D);
      ctx.track(occluders.leftArmMover, leftArmTrack, D);
      ctx.track(occluders.cardMover, heldCardTrack, D);
      ctx.track(occluders.waistMover, personUpperTrack, D);
    }

    // -------------------------------------------------------------------------
    // Quiet Graphic Accent (62–89%): Open folio ink and distant wall-pinned
    // checkmark sheet stay 100% still; only the graphic wall ticks give a calm
    // ~8u confirmation breath echoing her understanding nod (steady opacity: 1).
    // -------------------------------------------------------------------------
    const wTickArc = arc(6.8, -4.5, { bow: -2.0, at: 1020, dur: 440, ease: "soft" });
    ctx.track(
      "wall-ticks",
      {
        x: wTickArc.x,
        y: wTickArc.y,
        rotate: go(2.5, { at: 1020, dur: 440, ease: "soft" }),
      },
      D
    );
  },
};
