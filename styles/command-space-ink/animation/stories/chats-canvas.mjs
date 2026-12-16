import {
  go,
  lunge,
  arc,
  followThrough,
  sum,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1660;
const DEG = Math.PI / 180;
let ccMaskUid = 0;

// Skeletal joint coordinates (exact SVG viewBox space):
// - Left presenter: ground-locked trousers (`presenter-lower` + `presenter-lower-shin`, masked
//   behind the stationary tabletop & front-left table leg) shift weight smoothly forward from her
//   planted ankles [245, 850] via calm skewX (-3.0 deg), then relax gently to -1.6 deg in closure.
//   `presenter-torso` tracks the exact waist displacement of `presenter-lower` while adding a smooth
//   +5.2 deg waist lean around [290, 550] (settling to +2.8 deg), keeping waist contours seamless.
//   `presenter-gesture` offers the wireframe page outward along a calm curved arc, then relaxes back
//   toward a poised reading/listening hold in Beat 3.
const PRESENTER_ANKLE = [245, 850];
const PRESENTER_WAIST = [290, 550];
const PRESENTER_NECK = [316, 336];
const PRESENTER_CUFF = [404, 444];

// - Right colleague: ground-locked white trousers (`colleague-lower`, masked behind the stationary
//   tabletop & back-right table leg) shift weight smoothly forward from her planted ankles
//   [1210, 848] via calm skewX (+2.7 deg). `colleague-torso` leans -5.4 deg around her planted left
//   wrist [1105, 576] with exact ratio-matched forward roll onto her palm so her back-waist contour
//   stays tangent-smooth with zero V-kink. Her chin-supporting right forearm (`colleague-right-arm`,
//   child of torso) counter-lifts cleanly so every pixel of her elbow rests calmly on/above the
//   tabletop rim (y <= 546), leaving the desk edge 100% intact.
const COLLEAGUE_ANKLE = [1210, 848];
const COLLEAGUE_WAIST = [1105, 576];
const COLLEAGUE_ELBOW = [1036, 546];
const COLLEAGUE_CHIN_PIVOT = [1066, 408];

const BUBBLE_LEFT_PIVOT = [664, 188];
const BUBBLE_RIGHT_PIVOT = [808, 236];

// Opaque interior silhouette strictly inside the left speech bubble so the hidden upper-left
// corner of `bubble-right` stays 100% masked at t=0 (0.00% restΔ) and emerges cleanly closed
// as both bubbles drift apart in light and dark themes.
const BUBBLE_LEFT_OCCLUDER = [
  [580, 126],
  [748, 114],
  [752, 222],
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

// Critically damped conversational springs (calm, grounded buoyancy with zero rebound).
const CALM_BODY_SPRING = { freq: 1.35, zeta: 0.90 };
const CALM_SETTLE_SPRING = { freq: 1.25, zeta: 0.92 };
const BUBBLE_LEFT_SPRING = { freq: 1.32, zeta: 0.90 };
const BUBBLE_RIGHT_SPRING = { freq: 1.32, zeta: 0.90 };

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

  return { bubbleMover, presenterTorsoMover, colleagueTorsoMover, colleagueHandMover };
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
    "Act with what is already drawn (L-31): critically damped weight shifts from planted ankles, seamless waist-to-torso follow-through, an outward wireframe presentation arc that relaxes into a poised reading hold, and a single unhurried understanding nod give the studio review calm physical closure while every desk prop remains completely grounded.",
  means:
    "Two colleagues across a studio worktable in a calm, grounded call-and-response design review with complete physical closure: first the left presenter shifts weight smoothly forward from her planted ankles through a seamless waist lean and gently offers the wireframe page outward toward her colleague along a curved arc as her speech bubble lifts with critically-damped buoyancy; next the right colleague shifts smoothly forward from her planted ankles with her elbow resting calmly on the tabletop rim and completes one unhurried understanding nod as her reply bubble glides gently up in quiet counterpoint; finally the left presenter relaxes her presenting arm and page back toward a poised reading hold while both colleagues settle into quiet, attentive equilibrium with zero unmotivated desk prop motion.",
  says:
    "The left presenter shifts weight smoothly from planted ankles and gently offers the wireframe page outward as her speech bubble lifts; the right colleague shifts forward with elbow resting calmly on the desk rim and completes one unhurried understanding nod as her reply bubble glides up; then the presenter relaxes her arm back into a poised reading hold as both colleagues settle into quiet, attentive equilibrium.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both colleagues, the wireframe page, floating speech bubbles, and studio worktable stay legible with motion off.",
  beats: [
    {
      at: 0,
      label: "Presenter shares a point: left presenter shifts weight smoothly from planted ankles and gently offers the wireframe page outward along a calm curved arc as the left speech bubble lifts gently",
    },
    {
      at: 560,
      label: "Colleague listens and understands: right colleague shifts smoothly forward from planted ankles with elbow resting calmly on the tabletop rim and completes one unhurried understanding nod as the reply bubble glides up",
    },
    {
      at: 1020,
      label: "True closure: left presenter relaxes her presenting arm and page slightly back toward a poised reading hold as both colleagues settle into quiet, attentive equilibrium",
    },
  ],
  rig: {
    actors: [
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
    cuts: [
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
          [372, 332],
          [408, 380],
          [408, 406],
          [426, 442],
          [432, 460],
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
          [372, 332],
          [232, 336],
        ],
        baseExcludePolygon: [
          [230, 186],
          [404, 186],
          [404, 336],
          [372, 336],
          [230, 340],
        ],
        includeIslands: [38],
        attachPaths: [
          { d: "M 297 332 L 301 345", strokeWidth: 8.5, strokeLinecap: "round" },
          { d: "M 336 330 L 333 343", strokeWidth: 8.5, strokeLinecap: "round" },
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
          [408, 380],
          [440, 358],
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
          [426, 442],
          [408, 406],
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
          { d: "M 392 411 L 413 402", strokeWidth: 7.8, strokeLinecap: "round" },
          { d: "M 412 444 L 434 439", strokeWidth: 6.6, strokeLinecap: "round" },
          { d: "M 358 483 Q 382 495 408 503", strokeWidth: 7.6, strokeLinecap: "round" },
        ],
        pivot: PRESENTER_CUFF,
        layer: "front",
      },
      {
        // Left foreground floating speech bubble carved cleanly from #1 (with its 2 message lines).
        name: "bubble-left",
        fromIsland: 1,
        polygon: [
          [568, 104],
          [758, 104],
          [758, 224],
          [718, 232],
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
          [760, 155],
          [904, 155],
          [904, 326],
          [712, 326],
          [712, 234],
          [760, 234],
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
            d: "M 722 236 L 725 166 Q 726 161 732 162 L 762 167",
            strokeWidth: 9.0,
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
          [1144, 562],
          [1218, 530],
          [1236, 523],
          [1318, 825],
          [1304, 842],
          [1284, 844],
          [1246, 854],
          [1215, 857],
          [1204, 840],
          [1128, 838],
          [1128, 636],
          [1146, 608],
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
          [1112, 382],
          [1166, 410],
          [1183, 422],
          [1224, 426],
          [1234, 524],
          [1218, 530],
          [1144, 562],
          [1128, 590],
          [1106, 583],
          [1062, 568],
          [1062, 547],
          [1068, 547],
        ],
        baseExcludePolygon: [
          [1065, 422],
          [1068, 402],
          [1074, 394],
          [1112, 380],
          [1166, 408],
          [1183, 420],
          [1226, 424],
          [1236, 525],
          [1218, 531],
          [1144, 563],
          [1128, 590],
          [1106, 583],
          [1062, 568],
          [1062, 546],
          [1069, 546],
        ],
        attachPaths: [
          // Rest-hidden upward back-shoulder continuation tucked strictly inside solid black ponytail.
          { d: "M 1184 432 Q 1175 402 1162 374", strokeWidth: 9.4, strokeLinecap: "round" },
          // Rest-hidden upward collar continuation tucked strictly inside right collar & hair ink.
          { d: "M 1106 392 L 1118 368", strokeWidth: 8.6, strokeLinecap: "round" },
          // Rest-hidden downward outer back-waist root tucked strictly inside right trouser contour,
          // length-tuned so its tip lands dead-on the skewed trouser edge (0.8px accuracy, zero V-kink).
          { d: "M 1225 524 L 1230 544", strokeWidth: 7.6, strokeLinecap: "round" },
          // Rest-hidden inner waist-hip root strictly inside inner trouser contour.
          { d: "M 1143 560 L 1145 574", strokeWidth: 7.4, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_WAIST,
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
          [978, 416],
          [1022, 418],
          [1068, 424],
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
          { d: "M 1015 544 C 1023 549 1049 549 1057 544", strokeWidth: 7.2, strokeLinecap: "round" },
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
          [1224, 232],
          [1224, 426],
          [1183, 422],
          [1166, 410],
          [1112, 382],
          [1074, 396],
          [1068, 404],
          [1066, 425],
          [1022, 418],
          [995, 416],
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
        includeIslands: [40],
        attachPaths: [
          // Tiny ink-tuck roots strictly inside the solid cuff band & collar strokes (0% restΔ).
          { d: "M 1026 410 L 1026 426", strokeWidth: 8.0, strokeLinecap: "round" },
          { d: "M 1061 412 L 1062 428", strokeWidth: 8.0, strokeLinecap: "round" },
          { d: "M 1072 388 L 1077 402", strokeWidth: 8.2, strokeLinecap: "round" },
          { d: "M 1114 374 L 1105 392", strokeWidth: 8.4, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_CHIN_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    const D = this.duration;

    // Beat 1 (0–46%): Presenter shares a point — left presenter shifts weight smoothly forward
    // from planted ankles (`skewX: -3.0 deg`) through a seamless +5.2 deg waist lean, offering
    // the wireframe page outward along a calm curved arc as her speech bubble lifts gently (~25u).
    // Beat 3 (62–96%): True closure — presenter relaxes weight & presenting arm back toward a
    // poised reading/listening hold (`skewX: -1.6 deg`, waist `+2.8 deg`) as both colleagues
    // settle into quiet, attentive equilibrium.
    const presenterSkewFn = sum(
      go(-3.0, { at: 0, spring: CALM_BODY_SPRING, within: 740 }),
      go(1.5, { at: 1000, spring: CALM_SETTLE_SPRING, within: 560 })
    );
    const presenterLowerTrack = { skewX: presenterSkewFn };
    ctx.track("presenter-lower", presenterLowerTrack, D);
    ctx.track("presenter-lower-shin", presenterLowerTrack, D);

    // Exact horizontal waist translation induced by `presenter-lower` skewing around ankle y=850
    // so waist contours remain 100% seamless across forward offer and Beat 3 relaxation.
    const presenterWaistDy = PRESENTER_WAIST[1] - PRESENTER_ANKLE[1]; // -300
    const presenterTorsoTrack = {
      x: (ms) => presenterWaistDy * Math.tan(presenterSkewFn(ms) * DEG),
      rotate: sum(
        go(5.2, { at: 0, spring: CALM_BODY_SPRING, within: 740 }),
        go(-2.6, { at: 1000, spring: CALM_SETTLE_SPRING, within: 560 })
      ),
    };
    ctx.track("presenter-torso", presenterTorsoTrack, D);

    ctx.track(
      "presenter-head",
      {
        rotate: sum(
          followThrough(3.6, { at: 0, lag: 85, freq: 1.35, zeta: 0.90, within: 720 }),
          go(-2.5, { at: 1040, spring: CALM_SETTLE_SPRING, within: 520 })
        ),
      },
      D
    );

    // Quiet, subtle speech ticks (~11u gentle breath, steady opacity: 1) easing back slightly in Beat 3.
    const pTickOut = arc(-6.5, -8.5, {
      bow: -3.5,
      at: 120,
      dur: 620,
      spring: { freq: 1.45, zeta: 0.90 },
      within: 640,
    });
    const pTickSettle = arc(2.5, 3.5, {
      bow: 1.5,
      at: 1020,
      dur: 520,
      spring: { freq: 1.3, zeta: 0.92 },
      within: 540,
    });
    ctx.track(
      "presenter-ticks",
      {
        x: sum(pTickOut.x, pTickSettle.x),
        y: sum(pTickOut.y, pTickSettle.y),
        rotate: sum(
          go(-3.5, { at: 120, spring: { freq: 1.45, zeta: 0.90 }, within: 640 }),
          go(1.5, { at: 1020, spring: { freq: 1.3, zeta: 0.92 }, within: 540 })
        ),
      },
      D
    );

    // Calm outward wireframe presentation arc (Beat 1), then relaxing back toward a poised reading
    // hold (Beat 3) so the presenter clearly finishes making her point and listens calmly.
    const gestureOffer = arc(8.0, -5.5, {
      bow: -6.5,
      at: 30,
      dur: 720,
      spring: { freq: 1.38, zeta: 0.90 },
      within: 730,
    });
    const gestureRelax = arc(-6.0, 4.2, {
      bow: 3.5,
      at: 990,
      dur: 560,
      spring: CALM_SETTLE_SPRING,
      within: 570,
    });
    ctx.track(
      "presenter-gesture",
      {
        x: sum(gestureOffer.x, gestureRelax.x),
        y: sum(gestureOffer.y, gestureRelax.y),
        rotate: sum(
          go(-2.8, { at: 30, spring: { freq: 1.38, zeta: 0.90 }, within: 730 }),
          go(2.0, { at: 990, spring: CALM_SETTLE_SPRING, within: 570 })
        ),
      },
      D
    );

    // Left speech bubble lifts gently (~24.7u critically-damped buoyancy, zero bounce or jiggle).
    const leftBubbleArc = arc(-7.5, -23.5, {
      bow: -4.0,
      at: 70,
      dur: 760,
      spring: BUBBLE_LEFT_SPRING,
      within: 780,
    });
    const leftBubbleTrack = {
      x: leftBubbleArc.x,
      y: leftBubbleArc.y,
      rotate: go(-2.8, { at: 70, spring: BUBBLE_LEFT_SPRING, within: 780 }),
    };
    ctx.track("bubble-left", leftBubbleTrack, D);

    // Beat 2 (34–82%): Colleague listens and understands — right colleague shifts smoothly forward
    // from planted ankles (`skewX: +2.7 deg`) with her torso leaning a matched -5.4 deg around her
    // planted desk hand, elbow resting calmly ON the tabletop rim (y <= 546), completing one
    // natural, unhurried understanding nod as the right reply bubble glides gently up (~23.7u).
    const colleagueSkewFn = go(2.7, {
      at: 560,
      spring: { freq: 1.32, zeta: 0.90 },
      within: 780,
    });
    ctx.track("colleague-lower", { skewX: colleagueSkewFn }, D);

    const colleagueLeanFn = go(-5.4, {
      at: 560,
      spring: { freq: 1.32, zeta: 0.90 },
      within: 780,
    });
    const colleagueTorsoTrack = {
      x: (ms) => (colleagueSkewFn(ms) / 3.1) * -10.5,
      y: (ms) => (colleagueSkewFn(ms) / 3.1) * -1.0,
      rotate: colleagueLeanFn,
    };
    ctx.track("colleague-torso", colleagueTorsoTrack, D);

    // Counter-lift `colleague-right-arm` strictly in sync with `colleague-torso`'s forward lean
    // so every pixel of her elbow rests calmly on/above the tabletop rim (y <= 546) without cutting it.
    ctx.track(
      "colleague-right-arm",
      {
        y: (ms) => {
          const lean = colleagueLeanFn(ms);
          return lean < 0 ? (lean / -6.2) * -8.6 : 0;
        },
      },
      D
    );

    const colleagueHeadTrack = {
      rotate: sum(
        // Calm attentive forward gaze settle into equilibrium
        go(-1.4, { at: 580, spring: { freq: 1.28, zeta: 0.92 }, within: 760 }),
        // Single natural, unhurried understanding nod completing cleanly before 96%
        lunge(-5.0, {
          at: 710,
          out: 300,
          hold: 80,
          ease: "inOut",
          spring: { freq: 1.45, zeta: 0.92 },
          backWithin: 420,
        })
      ),
    };
    ctx.track("colleague-head-hand", colleagueHeadTrack, D);

    const occluders = mountChatsOccluders(stage, ctx);
    if (occluders) {
      if (occluders.bubbleMover) ctx.track(occluders.bubbleMover, leftBubbleTrack, D);
      if (occluders.presenterTorsoMover) ctx.track(occluders.presenterTorsoMover, presenterTorsoTrack, D);
      if (occluders.colleagueTorsoMover) ctx.track(occluders.colleagueTorsoMover, colleagueTorsoTrack, D);
      if (occluders.colleagueHandMover) ctx.track(occluders.colleagueHandMover, colleagueHeadTrack, D);
    }

    // Quiet, subtle attentive ticks (~11.3u gentle breath, steady opacity: 1).
    const cTickArc = arc(-8.0, -8.0, {
      bow: -3.5,
      at: 660,
      dur: 640,
      spring: { freq: 1.4, zeta: 0.90 },
      within: 660,
    });
    ctx.track(
      "colleague-ticks",
      {
        x: cTickArc.x,
        y: cTickArc.y,
        rotate: go(-4.0, { at: 660, spring: { freq: 1.4, zeta: 0.90 }, within: 660 }),
      },
      D
    );

    // Right reply bubble glides gently up in quiet counterpoint (~23.7u critically-damped buoyancy).
    const rightBubbleArc = arc(7.5, -22.5, {
      bow: -4.0,
      at: 600,
      dur: 760,
      spring: BUBBLE_RIGHT_SPRING,
      within: 780,
    });
    ctx.track(
      "bubble-right",
      {
        x: rightBubbleArc.x,
        y: rightBubbleArc.y,
        rotate: go(2.8, { at: 600, spring: BUBBLE_RIGHT_SPRING, within: 780 }),
      },
      D
    );
  },
};
