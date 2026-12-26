import {
  PHYSICS_STEP_MS,
  clamp01,
  go,
  keys,
  swing,
  arc,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1760;
let wcMaskUid = 0;

// Exact vertical-hinge 3D perspective swing around the left hinge x = 187:
// `rotate(θ) skewX(θ) scale(sx, cos(θ))` locks every point along (0, dy) to the jamb
// while keeping foreshortening strictly within L-33 (scaleX 0.84..1.0).
const DOOR_HINGE = [187, 502];
const DOOR_SWING_DEG = -5.6;
const DOOR_SCALE_X = 0.85;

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
  [416, 422],
  [458, 396],
  [544, 418],
  [554, 580],
  [403, 602],
  [402, 575],
  [404, 550],
  [408, 525],
  [413, 505],
  [416, 488],
  [417, 468],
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
    "Act with what is already drawn (L-31): the hinged paneled door, fully articulated walking visitor (pelvis, front leg + front ankle/shoe, back leg + back ankle/shoe, torso, door-arm, cradled-portfolio arm, and trailing head), wall-clipped cube poster and checklist, pinned speech-note clippings, and desk journal with gently rolling pencil deliver a calm, grounded walk-in with complete two-foot closure.",
  means:
    "A visitor calmly pushes the paneled studio door wider open as her weight glides forward over her planted front foot with zero ice-skating slide; her trailing back leg lifts cleanly off the threshold, swings forward through the doorway with clear separation, and plants its shoe flat on the studio floor neatly behind her front shoe; her torso straightens upright as her door-arm releases smoothly down beside her hip and her head turns warmly toward the desk, while a gentle breeze settles the wall hangings and rolls the desk pencil a short distance.",
  says:
    "She pushes the studio door open as her weight transfers over her grounded front foot, swings her trailing foot cleanly through the doorway to plant both shoes flat on the studio floor, and settles upright beside her desk while the wall sheets sway softly and the desk pencil rolls.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open studio doorway, visitor, wall pinboard, and desk workspace stay legible with motion off.",
  beats: [
    {
      at: 0,
      label: "Weight Transfer & Calm Door Push: front foot stays planted flat on the studio floor as pelvis glides smoothly forward over it and her hand pushes the heavy wooden door wider open with critical damping",
    },
    {
      at: 380,
      label: "Trailing-Leg Swing-Through & Flat Plant: back leg lifts cleanly off the threshold, swings forward through the doorway with clear leg separation, and plants its dorsiflexed shoe flat on the studio floor behind her front shoe",
    },
    {
      at: 1120,
      label: "Calm Closure & Quiet Room Settle: weight eases evenly onto both planted feet, torso straightens upright, door-arm settles naturally downward beside her hip, head turns toward the desk, wall sheets finish a whisper-subtle air settle, and the desk pencil comes to rest",
    },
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
        // Open desk journal + loose pages resting cleanly inside the tabletop (free depth-2 island #3),
        // placed on `back` behind the foreground chair backrest rim in `base`.
        name: "desk-journal",
        islands: [3, 20, 21, 22, 28, 32, 53, 54, 57, 58, 63],
        pivot: [1010, 606],
        layer: "back",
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
    cuts: [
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
          [353.5, 444],
          [343, 444],
          [343, 440],
          [314, 440],
          [314, 491],
          [353.5, 491],
          [353.5, 882],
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
          { d: "M 332 436 L 332 496", strokeWidth: 4.6, strokeLinecap: "round" },
          { d: "M 350 436 L 350 496", strokeWidth: 7.4, strokeLinecap: "round" },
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
          { d: "M 456 616 L 458 572", strokeWidth: 6.2, strokeLinecap: "round" },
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
          // Rest-hidden black collar bridge strictly inside solid shoe/cuff ink (0% restΔ).
          { d: "M 454 818 L 502 818", strokeWidth: 6.5, strokeLinecap: "round" },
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
          [353.5, 606],
          [394, 606],
          [403, 608],
          [416, 598],
          [428, 584],
          [454, 582],
          [458, 612],
          [450, 656],
          [446, 668],
          [444, 700],
          [434, 775],
          [408, 775],
          [375, 771],
          [353.5, 769],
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
          { d: "M 442 666 L 456 616 L 456 556", strokeWidth: 6.2, strokeLinecap: "round" },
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
          [353.5, 769],
          [375, 771],
          [408, 775],
          [434, 775],
          [434, 880],
          [353.5, 880],
        ],
        includeIslands: [],
        attachPaths: [
          // Rest-hidden rounded shoe heel closure strictly inside shoe+door ink (y=773..808).
          { d: "M 352 773 Q 348 791 352 808", strokeWidth: 8.4, strokeLinecap: "round" },
          // Rest-hidden ankle-collar bridge strictly inside existing black shoe/cuff ink (0% restΔ).
          { d: "M 353 772 L 375 775", strokeWidth: 6.8, strokeLinecap: "round" },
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
          [452, 392],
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
          [394, 514],
          [408, 514],
          [412, 500],
          [412, 428],
        ],
        includeIslands: [],
        attachPaths: [
          // Tiny rest-hidden sweater hem continuation behind her cradled right hand (0% restΔ).
          { d: "M 456 566 L 478 572", strokeWidth: 5.4, strokeLinecap: "round" },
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
          [412, 428],
          [412, 500],
          [408, 514],
          [364, 514],
          [375, 470],
        ],
        includeIslands: [],
        attachPaths: [
          // Circular shoulder-cap continuation centered at [418, 454] (r≈26.5): masked inside
          // TORSO_ARM_MASK at t=0 (0% restΔ) and rolls tangent out from (412, 428) with zero ledge.
          { d: "M 405 434 Q 422 422 439 437 Q 445 449 443 466", strokeWidth: 6.8, strokeLinecap: "round" },
          { d: "M 402 496 L 424 482", strokeWidth: 6.4, strokeLinecap: "round" },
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
          [343, 444],
          [353.5, 444],
          [353.5, 392],
          [375, 392],
          [375, 470],
          [364, 514],
          [353.5, 514],
          [353.5, 491],
          [314, 491],
        ],
        includeIslands: [],
        attachPaths: [
          // Rest-hidden outer elbow bridge strictly inside existing sleeve-top ink (0% restΔ)
          // so unbending the elbow rolls out a smooth continuous sleeve contour with zero gap.
          { d: "M 372 449 L 388 452", strokeWidth: 5.8, strokeLinecap: "round" },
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
          { d: "M 528 400 Q 536 408 543 419", strokeWidth: 6.2, strokeLinecap: "round" },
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
          [452, 392],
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
        includeIslands: [78],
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
    ],
    extras: [
      {
        // Phase-locked top doorframe lintel continuations revealed strictly behind the wider-opening door edge.
        name: "lintel-ext-top",
        d: "M 355 189 L 310 193",
        strokeWidth: 5.6,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [355, 189],
        layer: "back",
      },
      {
        name: "lintel-ext-bot",
        d: "M 355 199 L 310 203",
        strokeWidth: 4.4,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [355, 199],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    const D = this.duration;

    // -------------------------------------------------------------------------
    // Phase 1 (0–36%): Weight Transfer & Calm Heavy-Wood Door Push
    // -------------------------------------------------------------------------
    // Paneled wooden studio door swings smoothly wide open on its grounded left vertical hinge
    // with critically damped heavy-wood inertia (zero bouncy wobble) while her hand stays in
    // solid contact with the latch edge through ~300ms before releasing cleanly.
    const doorSpring = { freq: 0.96, zeta: 0.90 };
    const doorDeg = go(DOOR_SWING_DEG, { at: 0, spring: doorSpring, within: 1380 });
    const doorSx = go(DOOR_SCALE_X, { at: 0, from: 1, spring: doorSpring, within: 1380 });
    const doorSy = (ms) => Math.cos((doorDeg(ms) * Math.PI) / 180);

    ctx.track(
      "door",
      {
        rotate: doorDeg,
        skewX: doorDeg,
        scaleX: doorSx,
        scaleY: doorSy,
      },
      D
    );

    const lintelReveal = (ms) => {
      const rad = (doorDeg(ms) * Math.PI) / 180;
      const edgeX = DOOR_HINGE[0] + (350 - DOOR_HINGE[0]) * doorSx(ms) * Math.cos(rad);
      const exposed = 350 - edgeX;
      if (exposed <= 0.8) return 0;
      return clamp01((exposed + 2.0) / 45);
    };
    animatePhaseStroke(ctx, "lintel-ext-top", lintelReveal, D);
    animatePhaseStroke(ctx, "lintel-ext-bot", lintelReveal, D);

    // Quiet, subtle motion ticks beside the door hinge (~10u calm breath, steady opacity: 1).
    const doorTickArc = arc(-9, -4, { bow: -2.5, at: 30, dur: 680, ease: "soft" });
    ctx.track(
      "door-ticks",
      {
        x: doorTickArc.x,
        y: doorTickArc.y,
        rotate: go(-4.5, { at: 30, dur: 680, ease: "soft" }),
      },
      D
    );

    // -------------------------------------------------------------------------
    // Phase 1–3 (0–96%): Grounded Walk-In With True Two-Foot Closure
    // -------------------------------------------------------------------------
    // Pelvis glides smoothly forward (+8.0px) over her planted front foot so her center of mass
    // settles comfortably inside the studio with clean leg/shoe daylight at two-foot closure,
    // with one calm passing-pose lift (-2.0px) easing softly down (+1.0px) as both feet plant.
    const walkX = keys(
      [
        [0, 0],
        [140, 0.3],
        [440, 3.0],
        [845, 6.6],
        [1240, 8.0],
        [1760, 8.0],
      ],
      "inOut"
    );
    const walkY = keys(
      [
        [0, 0],
        [240, 0.4],
        [780, -2.0],
        [1280, 1.3],
        [1520, 1.0],
        [1760, 1.0],
      ],
      "inOut"
    );

    const personTracks = {
      x: walkX,
      y: walkY,
    };
    ctx.track("person", personTracks, D);

    // Exact planted-foot inverse kinematics for her front stance leg & front shoe:
    // As her pelvis glides forward over the front foot, frontLeg rotates smoothly (+0 -> +1.72 deg)
    // and compensates walkY while frontShoe counter-rotates identically (-1.72 deg), keeping her
    // front shoe 100% flat and locked to the studio floor at every frame (zero ice-skating slide!).
    const FRONT_LEG_LEN = 266;
    const frontLegRot = (ms) => {
      const ratio = Math.max(-0.5, Math.min(0.5, walkX(ms) / FRONT_LEG_LEN));
      return (Math.asin(ratio) * 180) / Math.PI;
    };
    const frontLegTracks = {
      y: (ms) => {
        const rad = (frontLegRot(ms) * Math.PI) / 180;
        return -walkY(ms) + FRONT_LEG_LEN * (1 - Math.cos(rad));
      },
      rotate: frontLegRot,
    };
    const frontShoeTracks = {
      rotate: (ms) => -frontLegRot(ms),
    };
    ctx.track("person-front-leg", frontLegTracks, D);
    ctx.track("person-front-shoe", frontShoeTracks, D);

    // Phase 2 (22–74%): Trailing Back Leg Lift, Forward Hip-Swing & Dead-Flat Floor Plant:
    // Unloads off the outer threshold with a calm hip lift (-6.5px at ~40%), swings cleanly
    // forward beneath her hips (-8.5 deg CCW, x=-11px for crisp daylight separation from the
    // front shoe heel) and lowers smoothly down (y=+26.0px, minimal scaleY=1.02 <= 1.03 so the
    // child back shoe stays undistorted) while her ankle dorsiflexes (-16.5 deg, -25.0 deg
    // combined matching the drawn sole slope) so the entire sole lands dead-horizontal at exact
    // y=855.9 matching the planted front shoe.
    const backLegTracks = {
      x: keys(
        [
          [0, 0],
          [320, 0],
          [640, -3.5],
          [880, -7.2],
          [1160, -10.4],
          [1320, -11.0],
          [1760, -11.0],
        ],
        "inOut"
      ),
      y: keys(
        [
          [0, 0],
          [300, 0],
          [540, -5.5],
          [700, -6.5],
          [980, 9.0],
          [1240, 24.5],
          [1340, 26.0],
          [1760, 26.0],
        ],
        "inOut"
      ),
      scaleY: keys(
        [
          [0, 1],
          [340, 1],
          [720, 1],
          [1060, 1.012],
          [1320, 1.02],
          [1760, 1.02],
        ],
        "inOut"
      ),
      rotate: keys(
        [
          [0, 0],
          [280, -0.4],
          [520, -3.2],
          [820, -6.6],
          [1140, -8.5],
          [1340, -8.5],
          [1760, -8.5],
        ],
        "inOut"
      ),
    };
    const backShoeTracks = {
      rotate: keys(
        [
          [0, 0],
          [340, 0],
          [620, -6.0],
          [880, -11.8],
          [1160, -16.0],
          [1320, -16.5],
          [1760, -16.5],
        ],
        "inOut"
      ),
    };
    ctx.track("person-back-leg", backLegTracks, D);
    ctx.track("person-back-shoe", backShoeTracks, D);

    // Phase 3 (64–96%): Calm Closure — Torso, 2-Segment Door-Arm Release, Portfolio Arm & Head
    // Torso leans subtly into the door push (-1.1 deg), carries gently forward through the step
    // (+1.8 deg), and straightens calmly upright (+0.3 deg) over both planted feet.
    const torsoTracks = {
      rotate: keys(
        [
          [0, 0],
          [180, -1.1],
          [340, -0.6],
          [760, 1.8],
          [1180, 0.7],
          [1480, 0.3],
          [1760, 0.3],
        ],
        "inOut"
      ),
    };
    ctx.track("person-torso", torsoTracks, D);

    // 2-segment door-arm release: upper arm keeps hand in contact with the opening door through
    // ~290ms, falls smoothly past -55 deg at 48% (845ms) without stalling sideways, and settles
    // cleanly into a natural vertical hanging posture (-74.5 deg upper arm, -5.5 deg forearm =
    // -80.0 deg total) with a gentle post-release shoulder shift (x=-7.5, y=+6.2, 0 at rest) so
    // her far-side sleeve, cuff, and relaxed hand hang neatly beside her left hip.
    const armTracks = {
      x: keys(
        [
          [0, 0],
          [180, -4.2],
          [290, -4.2],
          [520, -3.5],
          [845, -5.8],
          [1160, -7.2],
          [1380, -7.5],
          [1760, -7.5],
        ],
        "inOut"
      ),
      y: keys(
        [
          [0, 0],
          [290, 0],
          [520, 1.5],
          [845, 4.2],
          [1160, 5.8],
          [1380, 6.2],
          [1760, 6.2],
        ],
        "inOut"
      ),
      rotate: keys(
        [
          [0, 0],
          [160, 3.2],
          [290, 3.8],
          [500, -24.0],
          [845, -55.0],
          [1160, -71.0],
          [1380, -74.5],
          [1760, -74.5],
        ],
        "inOut"
      ),
    };
    const forearmTracks = {
      rotate: keys(
        [
          [0, 0],
          [290, -0.5],
          [520, -3.0],
          [845, -5.0],
          [1160, -5.5],
          [1380, -5.5],
          [1760, -5.5],
        ],
        "inOut"
      ),
    };
    ctx.track("person-door-arm", armTracks, D);
    ctx.track("person-door-forearm", forearmTracks, D);

    // Free arm cradling her portfolio settles calmly with subtle delayed poise (zero oscillation).
    const freeArmTracks = {
      rotate: keys(
        [
          [0, 0],
          [300, 0.8],
          [780, 1.8],
          [1240, 0.6],
          [1520, 0.3],
          [1760, 0.3],
        ],
        "inOut"
      ),
    };
    ctx.track("person-free-arm", freeArmTracks, D);

    // Head turns calmly toward the desk workspace with critically damped warmth (zero bobble).
    const headTracks = {
      rotate: go(3.8, { at: 360, spring: { freq: 1.12, zeta: 0.90 }, within: 1220 }),
    };
    ctx.track("person-head", headTracks, D);

    // Quiet doorway ticks (~10-12u gentle breath, well left of x=650 jamb, steady opacity: 1).
    const welcomeTickArc = arc(10, -7, { bow: -3, at: 260, dur: 820, ease: "soft" });
    ctx.track(
      "welcome-ticks",
      {
        x: welcomeTickArc.x,
        y: welcomeTickArc.y,
        rotate: go(-3.0, { at: 260, dur: 820, ease: "soft" }),
      },
      D
    );

    // -------------------------------------------------------------------------
    // Calm Room Realism: Whisper-Subtle Wall Air Settle & Short Desk Pencil Roll
    // -------------------------------------------------------------------------
    // Sequential left-to-right gentle air draft across the four wall hangings:
    // soft 3.2..4.6 deg heavily damped settle over 1.25..1.45 calm cycles back to gravity vertical.
    ctx.track(
      "wall-poster-left",
      {
        rotate: swing({ peak: -3.2, period: 820, decay: 0.30, cycles: 1.25, at: 260 }),
      },
      D
    );

    ctx.track(
      "wall-checklist",
      {
        rotate: swing({ peak: -3.8, period: 800, decay: 0.32, cycles: 1.35, at: 330 }),
      },
      D
    );

    const speechTopTrack = {
      rotate: swing({ peak: -4.2, period: 760, decay: 0.32, cycles: 1.40, at: 410 }),
    };
    ctx.track("speech-note-top", speechTopTrack, D);

    ctx.track(
      "speech-note-bottom",
      {
        rotate: swing({ peak: -4.6, period: 740, decay: 0.34, cycles: 1.45, at: 485 }),
      },
      D
    );

    // Quiet air-draft ticks above the speech clippings (~9u calm breath, steady opacity: 1).
    const speechTickArc = arc(8, -5, { bow: -2.5, at: 430, dur: 860, ease: "soft" });
    ctx.track(
      "speech-ticks",
      {
        x: speechTickArc.x,
        y: speechTickArc.y,
        rotate: go(3.5, { at: 430, dur: 860, ease: "soft" }),
      },
      D
    );

    // Sync hierarchical theme-agnostic opaque interior occluder masks for every moving body segment
    // (including both articulated shoes, legs, torso, arms, head) and the overlapping speech clipping.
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

    // Heavy open desk journal stays calmly grounded; only the light cylindrical pencil rolls a
    // short, critically damped distance across the open page as she steps into the room.
    const pencilRoll = arc(-11, 4.5, { bow: 2.5, at: 460, dur: 940, ease: "soft" });
    ctx.track(
      "desk-pencil",
      {
        x: pencilRoll.x,
        y: pencilRoll.y,
        rotate: go(-5.5, { at: 460, spring: { freq: 1.18, zeta: 0.90 }, within: 1020 }),
      },
      D
    );
  },
};
