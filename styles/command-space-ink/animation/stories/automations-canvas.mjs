import {
  SPRINGS,
  PHYSICS_STEP_MS,
  clamp01,
  go,
  lunge,
  calmTurn,
  sum,
  keys,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1700;
let automationsCanvasUid = 0;

// Exact center of the bold brush-pen v3 tabletop clock dial & V-hub (#2)
const CLOCK_HUB = [323.5, 643];

// Full-body hierarchical skeletal pivots for the standing person (front shoe planted flat on floor):
// person-legs (front ankle) -> person-back-shoe (back ankle tiptoe lift & grounded flat return)
//                           -> person-torso (waist hem, calm spine lean & upright settle)
//                              -> person-head (neck, upward gaze -> quiet confirming nod)
//                              -> reaching-upper-arm (shoulder socket, smooth reach -> full natural lower)
//                                 -> reaching-forearm (elbow joint, gentle reach -> relaxed hang beside hip)
//                              -> clipboard-and-hand (left wrist, gentle counterbalance & calm settle)
// sticky-note: independent front actor pinned via exact 4-joint analytical FK to fingertips through
// the ~80ms tactile press, then stays cleanly stuck inside Row 1 as the arm lowers to her side.
const FRONT_ANKLE_PIVOT = [1034, 928];
const BACK_ANKLE_PIVOT = [1218, 910];
const WAIST_PIVOT = [1045, 602];
const HEAD_PIVOT = [982, 324];
const SHOULDER_PIVOT = [945, 355];
const ELBOW_PIVOT = [824.5, 324.5];
const FINGERTIP_PIVOT = [686, 224];
const WRIST_PIVOT = [1076, 574];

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

// Opaque occluder in reaching-upper-arm local coordinates (3-4px on the shoulder side of the elbow
// cut line) masking reaching-forearm's circular elbow arcs at rest and cleanly tucking the inner
// elbow edge during flexion/extension with 0.00% rest delta and zero stair-step seam.
const UPPER_ARM_ELBOW_OCCLUDER = [
  [858, 276],
  [946, 300],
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
  [1105, 780],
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
  [963, 322],
  [990, 324],
  [1014, 314],
  [1070, 314],
  [1206, 408],
  [1220, 524],
  [1156, 601],
  [1136, 603],
  [1078, 604],
  [1086, 578],
  [1074, 548],
  [1106, 525],
  [1142, 490],
  [1104, 386],
  [952, 420],
  [956, 468],
  [996, 572],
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
  [1014, 314],
  [990, 324],
  [963, 322],
  [934, 314.3],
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
  [680, 191],
  [736, 191],
  [748, 200],
  [772, 224],
  [772, 238],
  [782, 240],
  [856, 275.4],
  [796, 369.1],
  [780, 350],
  [772.5, 340],
  [758, 324],
  [744, 306],
  [726, 282],
  [726, 262],
  [706, 258],
  [700, 250],
  [693, 226],
  [686, 226],
  [674, 216],
  [674, 208],
];

const POLY_NOTE = [
  [576, 188],
  [680, 188],
  [680, 191],
  [674, 208],
  [674, 216],
  [686, 226],
  [693, 226],
  [702, 252],
  [706, 294],
  [594, 304],
  [578, 248],
];

const POLY_CLIPBOARD = [
  [952, 420],
  [1104, 386],
  [1142, 490],
  [1106, 525],
  [1074, 548],
  [1086, 578],
  [1078, 608],
  [1002, 608],
  [996, 572],
  [956, 468],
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
    const noteMask = buildMaskMover(doc, FINGERTIP_PIVOT, NOTE_OCCLUDER);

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
    "Act with what is already drawn (L-31) through calm, grounded editorial choreography with complete physical closure: the tabletop clock hands sweep smoothly clockwise to cue the standing person, whose articulated skeleton (ground-locked front ankle weight shift, natural back-heel lift and flat return, seamless waist lean, two-segment shoulder-and-elbow reaching arm, gentle clipboard counterbalance, tactile sticky-note press into Row 1, full downward arm lower to a relaxed pose beside the hip, quiet confirming nod, and subtle ink confirmation ticks) completes the scheduling action cleanly without moving untouched desk props.",
  means:
    "A standing person scheduling recurring work onto a wall calendar beside a tabletop clock and stationary inbox tray: the clock sweeps smoothly clockwise, the person subtly gathers weight and tilts their gaze up toward Row 1, shifts smoothly onto their planted front foot to place and hold the checked sticky note squarely inside Row 1 with gentle clipboard counterbalance, then lowers their articulated right arm all the way down beside their hip as their back heel plants flat, clipboard settles, two quiet ticks breathe gently, and head finishes with a calm confirming nod.",
  says:
    "Clock hands sweep smoothly clockwise as the person looks up and gathers weight, reaches smoothly to press the checked sticky note squarely inside Row 1 with gentle clipboard counterbalance, then lowers their right arm all the way down beside their hip and settles calmly back onto both planted feet with a quiet confirming nod.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the wall calendar, checked sticky note, tabletop analog clock, standing person holding a spiral checklist clipboard, and desk result tray stay legible with motion off.",
  beats: [
    {
      at: 0,
      label: "Calm clock & gaze: tabletop clock hands sweep smoothly clockwise (+132 deg minute / +22 deg hour) with a crisp, calm settle while the person subtly gathers weight and tilts gaze up toward Row 1 of the wall calendar",
    },
    {
      at: 340,
      label: "Grounded reach & tactile press: weight shifts smoothly onto the planted front foot (seamless waist, flush ankles, gentle back-heel lift) as the articulated right arm places the checked sticky note squarely inside Row 1 below the top double border for a calm ~80ms tactile press while the clipboard gently counterbalances",
    },
    {
      at: 865,
      label: "Quiet confirmation: two hand-inked ticks give a subtle, steady outward breath (~12u, steady opacity 1) right as the sticky note sticks cleanly on Row 1",
    },
    {
      at: 895,
      label: "Complete grounded closure: body weight shifts back upright as the articulated right arm draws inward with a natural elbow bend clear of the inbox tray, lowers smoothly beside the hip with soft elbow flexion, plants the back heel flat, settles the clipboard, and finishes with a quiet confirming nod",
    },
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
    ],
    cuts: [
      {
        // Tabletop clock minute hand (left longer hand of #2) pivoting at exact hub [323.5, 643]
        name: "clock-minute-hand",
        fromIsland: 2,
        polygon: [
          [275, 598],
          [323.5, 598],
          [323.5, 637],
          [327, 643],
          [324, 654],
          [275, 654],
        ],
        baseExcludePolygon: [
          [275, 598],
          [358, 598],
          [358, 655],
          [275, 655],
        ],
        attachPaths: [
          {
            d: "M 318.9,643 A 4.6,4.6 0 1,0 328.1,643 A 4.6,4.6 0 1,0 318.9,643 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: CLOCK_HUB,
        layer: "front",
      },
      {
        // Tabletop clock hour hand (right shorter hand of #2) pivoting at exact hub [323.5, 643]
        name: "clock-hour-hand",
        fromIsland: 2,
        polygon: [
          [323.5, 598],
          [358, 598],
          [358, 654],
          [320, 654],
          [320, 643],
          [323.5, 637],
        ],
        maskOutFromBase: false,
        pivot: CLOCK_HUB,
        layer: "front",
      },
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
        baseExcludePolygon: POLY_TORSO,
        pivot: WAIST_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (hair, face, ear, neck + eye #19) mounted inside person-torso.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_HEAD,
        baseExcludePolygon: POLY_HEAD,
        includeIslands: [19],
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
        // Independent bold checked sticky note + pin dot + checkmark (#3) driven by exact fingertip
        // forward kinematics through anticipation & upward reach, then firmly stuck on Row 1 while
        // the person's hand releases gracefully in Beat 3.
        name: "sticky-note",
        fromIsland: 0,
        polygon: POLY_NOTE,
        baseExcludePolygon: POLY_NOTE,
        includeIslands: [3],
        pivot: FINGERTIP_PIVOT,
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
        attachPaths: [
          {
            d: "M 1066,548 L 1104,532",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.5,
            strokeLinecap: "round",
          },
          {
            d: "M 1070,596 L 1112,590",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.5,
            strokeLinecap: "round",
          },
        ],
        pivot: WRIST_PIVOT,
        layer: "front",
      },
    ],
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
        // Calendar Row 1 top inner border continuation revealed cleanly behind the lifted pin/note.
        name: "calendar-top-inner",
        d: "M 616.0,183.5 L 668.0,183.5",
        strokeWidth: 2.6,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [642, 183.5],
        layer: "back",
      },
      {
        // Rest-hidden top-right corner of sticky-note revealed right as the fingertips release in Beat 3.
        name: "note-corner-complete",
        parent: "sticky-note",
        d: "M 677.5,197.5 L 685.5,196.2 L 689.5,227.5",
        strokeWidth: 3.6,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        initialOpacity: 0,
        pivot: FINGERTIP_PIVOT,
        layer: "front",
      },
    ],
  },
  animate(stage, ctx) {
    // =========================================================================
    // BEAT 1 (0..410ms, 0..24%): Calm Clock Cue, Subtle Gather & Upward Gaze
    // =========================================================================
    ctx.track(
      "clock-minute-hand",
      {
        rotate: calmTurn(132, 430, 0),
      },
      DURATION
    );

    ctx.track(
      "clock-hour-hand",
      {
        rotate: calmTurn(22, 430, 0),
      },
      DURATION
    );

    // Grounded legs: gentle gather -> smooth forward weight shift onto planted front foot
    // (ground-locked skewX + gentle rotation keep front ankle flush) -> calm return to 0.0 deg
    // so both feet rest flat without rocking backward during Beat 3 closure.
    const legsRot = sum(
      go(0.7, { at: 60, dur: 290, ease: "inOut" }),
      go(-2.0, { at: 340, spring: { freq: 1.55, zeta: 0.90 }, within: 470 }),
      go(1.3, { at: 895, spring: { freq: 1.85, zeta: 0.95 }, within: 420 })
    );
    const legsSkew = sum(
      go(-1.1, { at: 60, dur: 290, ease: "inOut" }),
      go(3.6, { at: 340, spring: { freq: 1.55, zeta: 0.90 }, within: 470 }),
      go(-2.5, { at: 895, spring: { freq: 1.85, zeta: 0.95 }, within: 420 })
    );
    const legsTrack = { rotate: legsRot, skewX: legsSkew };
    ctx.track("person-legs", legsTrack, DURATION);

    // Back shoe: gently lifts onto tiptoe (-7.5 deg at peak reach) then comes ALL THE WAY back
    // down flat on the floor (0.0 deg) in lockstep with person-legs during Beat 3 closure.
    ctx.track(
      "person-back-shoe",
      {
        rotate: sum(
          go(0.8, { at: 60, dur: 290, ease: "inOut" }),
          go(-8.3, { at: 345, spring: { freq: 1.55, zeta: 0.90 }, within: 465 }),
          go(7.5, { at: 900, spring: { freq: 1.85, zeta: 0.95 }, within: 420 })
        ),
      },
      DURATION
    );

    // =========================================================================
    // BEAT 2 (14..56%): Grounded Full-Body Reach & Calm ~80ms Tactile Press
    // BEAT 3 (53..96%): Complete Closure — Clear Retraction, Full Arm Lower & Settle
    // =========================================================================
    // Torso: subtle gather (+1.6 deg, y +1.3px) -> calm forward reach (-3.8 deg, y -2.2px with
    // ~80ms tactile press hold) -> critically-damped upright return to exact 0.0 deg.
    const torsoRot = sum(
      go(1.6, { at: 70, dur: 290, ease: "inOut" }),
      go(-5.4, { at: 345, spring: { freq: 1.55, zeta: 0.90 }, within: 465 }),
      lunge(-0.6, { at: 790, out: 55, hold: 80, backWithin: 140, spring: SPRINGS.home }),
      go(3.8, { at: 895, spring: { freq: 1.85, zeta: 0.95 }, within: 420 })
    );
    const torsoY = sum(
      go(1.3, { at: 70, dur: 290, ease: "inOut" }),
      go(-3.5, { at: 345, spring: { freq: 1.55, zeta: 0.90 }, within: 465 }),
      go(2.2, { at: 895, spring: { freq: 1.85, zeta: 0.95 }, within: 420 })
    );
    const torsoTrack = { rotate: torsoRot, y: torsoY };
    ctx.track("person-torso", torsoTrack, DURATION);

    // Head: tilts calmly up toward Row 1 (+9.5 deg -> +14.0 deg relative to leaning torso) ->
    // quiet confirming nod dipping gently (-10.0 deg around 72%) and settling warmly (+2.5 deg)
    // as she admires the placed schedule note.
    ctx.track(
      "person-head",
      {
        rotate: sum(
          go(9.5, { at: 30, dur: 310, ease: "soft" }),
          go(4.5, { at: 350, spring: { freq: 1.50, zeta: 0.90 }, within: 450 }),
          go(-24.0, { at: 955, dur: 290, ease: "inOut" }),
          go(12.5, { at: 1255, spring: { freq: 1.65, zeta: 0.90 }, within: 380 })
        ),
      },
      DURATION
    );

    // Articulated right upper arm: gentle gather dip (-9.0 deg) -> smooth reach into Row 1 (+5.2 deg
    // with ~80ms tactile press) -> monotonic critically-damped lower to -104.0 deg CCW (zero
    // backward overshoot; elbow descends smoothly down in front/beside the torso to [945, 479]).
    const upperArmRot = sum(
      go(-9.0, { at: 80, dur: 280, ease: "inOut" }),
      go(14.2, { at: 345, spring: { freq: 1.60, zeta: 0.90 }, within: 455 }),
      lunge(-0.5, { at: 790, out: 55, hold: 80, backWithin: 130, spring: SPRINGS.home }),
      go(-109.2, { at: 898, spring: { freq: 2.15, zeta: 0.98 }, within: 500 })
    );
    const upperArmTrack = { rotate: upperArmRot };
    ctx.track("reaching-upper-arm", upperArmTrack, DURATION);

    // Articulated right forearm & hand (child of upper arm at ELBOW_PIVOT): subtle organic lag on
    // gather (-4.5 deg) -> clean level alignment on press (+1.5 deg) -> bends naturally CW (+48 deg)
    // as she draws her hand off the calendar above the inbox tray, then unfolds smoothly down to
    // -21.0 deg (soft relaxed hang beside her hip at [942, 650], clear of the desk corner).
    const forearmRot = sum(
      go(-4.5, { at: 95, dur: 270, ease: "inOut" }),
      go(6.0, { at: 360, spring: { freq: 1.60, zeta: 0.90 }, within: 440 }),
      lunge(48, { at: 900, out: 120, hold: 20, backWithin: 185, ease: "inOut", spring: SPRINGS.home }),
      go(-22.5, { at: 1015, spring: { freq: 1.85, zeta: 0.96 }, within: 470 })
    );
    const forearmTrack = { rotate: forearmRot };
    ctx.track("reaching-forearm", forearmTrack, DURATION);

    // Exact 4-joint analytical Forward Kinematics of FINGERTIP_PIVOT (forearm -> upper-arm -> torso ->
    // legs) so the sticky note stays 100% glued to her fingertips through gather, reach, and the ~80ms
    // tactile press hold, then stays squarely stuck inside Row 1 as her arm lowers to her side.
    const PRESS_LOCK_MS = 895;
    function fkFingertipOffset(ms) {
      const t = Math.min(ms, PRESS_LOCK_MS);
      const p0 = applyLocalTransform(FINGERTIP_PIVOT, ELBOW_PIVOT, { rotate: forearmRot(t) });
      const p1 = applyLocalTransform(p0, SHOULDER_PIVOT, { rotate: upperArmRot(t) });
      const p2 = applyLocalTransform(p1, WAIST_PIVOT, { y: torsoY(t), rotate: torsoRot(t) });
      const p3 = applyLocalTransform(p2, FRONT_ANKLE_PIVOT, {
        rotate: legsRot(t),
        skewX: legsSkew(t),
      });
      return [p3[0] - FINGERTIP_PIVOT[0], p3[1] - FINGERTIP_PIVOT[1]];
    }

    const pressX = lunge(-1.8, { at: 805, out: 50, hold: 80, backWithin: 110, spring: SPRINGS.home });
    const pressY = lunge(1.4, { at: 805, out: 50, hold: 80, backWithin: 110, spring: SPRINGS.home });
    const noteTrack = {
      x: (ms) => fkFingertipOffset(ms)[0] + pressX(ms),
      y: (ms) => fkFingertipOffset(ms)[1] + pressY(ms),
      // Smoothly levels squarely (+6.8 deg CW) inside Row 1 with zero paper-jiggle wobble.
      rotate: go(6.8, { at: 340, dur: 460, ease: "soft" }),
    };
    ctx.track("sticky-note", noteTrack, DURATION);

    // Left-arm spiral checklist clipboard: gentle inward tuck (-4.5 deg) -> calm outward counterbalance
    // (+18.0 deg) during reach -> critically damped return to comfortable resting hold (0.0 deg).
    const clipTrack = {
      rotate: sum(
        go(-4.5, { at: 85, dur: 280, ease: "inOut" }),
        go(22.5, { at: 355, spring: { freq: 1.50, zeta: 0.88 }, within: 480 }),
        go(-18.0, { at: 910, spring: { freq: 1.45, zeta: 0.90 }, within: 580 })
      ),
    };
    ctx.track("clipboard-and-hand", clipTrack, DURATION);

    // Mount theme-neutral nested SVG occlusion masks so calendar lines, pant hip continuations,
    // back ankle, torso chest wall, elbow joint, and clipboard stay 100% spotless in light & dark.
    const occ = mountOcclusionMasks(stage);
    if (occ) {
      if (occ.legsBaseMask) ctx.track(occ.legsBaseMask, legsTrack, DURATION);
      if (occ.torsoBaseMask) ctx.track(occ.torsoBaseMask, torsoTrack, DURATION);
      if (occ.upperArmBaseMask) ctx.track(occ.upperArmBaseMask, upperArmTrack, DURATION);
      if (occ.forearmBaseMask) ctx.track(occ.forearmBaseMask, forearmTrack, DURATION);
      if (occ.noteBaseMask) ctx.track(occ.noteBaseMask, noteTrack, DURATION);
      if (occ.waistLocalMask) ctx.track(occ.waistLocalMask, torsoTrack, DURATION);
      if (occ.clipLocalMask) ctx.track(occ.clipLocalMask, clipTrack, DURATION);
    }

    const calRevealOp = keys([[0, 0], [45, 0], [130, 1], [DURATION, 1]], "out");
    animateExtraOpacity(ctx, "calendar-border-right", calRevealOp, DURATION);
    animateExtraOpacity(ctx, "calendar-inner-right", calRevealOp, DURATION);
    animateExtraOpacity(ctx, "calendar-grid-col23", calRevealOp, DURATION);
    animateExtraOpacity(ctx, "calendar-top-inner", calRevealOp, DURATION);

    // Reveal the tiny top-right sticky note corner smoothly right as her fingertips release after press
    const cornerRevealOp = keys([[0, 0], [895, 0], [965, 1], [DURATION, 1]], "out");
    animateExtraOpacity(ctx, "note-corner-complete", cornerRevealOp, DURATION);

    // Two quiet, subtle ink confirmation ticks (~12u gentle breath, steady opacity: 1) on tactile press
    ctx.track(
      "tick-top",
      {
        x: go(10, { at: 865, spring: { freq: 1.80, zeta: 0.90 }, within: 520 }),
        y: go(-7, { at: 865, spring: { freq: 1.80, zeta: 0.90 }, within: 520 }),
        rotate: go(-4, { at: 865, spring: { freq: 1.80, zeta: 0.90 }, within: 520 }),
      },
      DURATION
    );

    ctx.track(
      "tick-bottom",
      {
        x: go(11, { at: 955, spring: { freq: 1.80, zeta: 0.90 }, within: 520 }),
        y: go(4, { at: 955, spring: { freq: 1.80, zeta: 0.90 }, within: 520 }),
        rotate: go(4, { at: 955, spring: { freq: 1.80, zeta: 0.90 }, within: 520 }),
      },
      DURATION
    );
  },
};
