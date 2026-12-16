import {
  clamp01,
  smooth,
  settle,
  swing,
  go,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1280;

// Poised balance pivot at the base of the upright wire paperclip behind the sheet
const BODY_PIVOT = [865, 595];
// Balanced geometric pivot centered between both gripping hands on the billowing drafted sheet
const SHEET_PIVOT = [850, 620];
// Paperclip shoulder roots where the curved left and right arms branch from the outer wire loops
const LEFT_SHOULDER = [815, 378];
const RIGHT_SHOULDER = [996, 434];
// Wrist anchor points where the arms join the gripping hands on `sheet-and-hands` (cleanly above the right bow loop)
const LEFT_WRIST = [642, 472];
const RIGHT_WRIST = [1074, 512];
// Wrist knot exit pivot for the free-hanging curled ribbon/string tail (child of `sheet-and-hands`)
const RIBBON_PIVOT = [1088, 603];

let maskUid = 0;

// Exact interior silhouette of the billowing drafted sheet (hugging strictly inside its bold brush
// border strokes). Locked 1:1 to `sheet-and-hands` around SHEET_PIVOT so as the sheet hoists upward
// and billows with paperDrag, the upright paperclip torso stays 100% occluded behind the opaque paper.
const SHEET_OCCLUDER = [
  [542, 496],
  [602, 536],
  [682, 548],
  [762, 574],
  [842, 590],
  [922, 606],
  [986, 620],
  [1042, 666],
  [1028, 725],
  [1002, 815],
  [966, 952],
  [880, 944],
  [760, 912],
  [640, 876],
  [520, 858],
  [380, 832],
  [260, 788],
  [175, 780],
  [242, 718],
  [330, 622],
  [445, 558],
];

// Hollow interior of the upright paperclip torso (static parent-local mask in `base` rest coords)
// so rest-hidden shoulder `attachPaths` of the articulated arms stay cleanly masked inside the torso.
const TORSO_INTERIOR_OCCLUDER = [
  [828, 175],
  [995, 175],
  [996, 424],
  [960, 585],
  [788, 572],
  [818, 385],
];

/** Exact rigid-body transform of point `pt` rotated by `deg` around `pivot` and translated by `(tx, ty)`. */
function xformPt(pt, pivot, tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = pt[0] - pivot[0];
  const dy = pt[1] - pivot[1];
  return [pivot[0] + tx + dx * c - dy * s, pivot[1] + ty + dx * s + dy * c];
}

/** Inverse rigid-body transform bringing world point `wPt` into a parent actor's local coordinate frame. */
function invXformPt(wPt, pivot, tx, ty, deg) {
  const rad = (-deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = wPt[0] - pivot[0] - tx;
  const dy = wPt[1] - pivot[1] - ty;
  return [pivot[0] + dx * c - dy * s, pivot[1] + dx * s + dy * c];
}

/**
 * Analytic 2D arm-tracking solver for a curved arm mounted under `parent: "base"` at `shoulder`.
 * Rotates the arm to aim dead-center into `wrist` (riding `sheet-and-hands`) on every millisecond
 * and absorbs tiny length deltas along the arm axis inside the hollow paperclip shoulder under
 * `TORSO_INTERIOR_OCCLUDER` -> 0.000 px wrist drift and 0.00% rest delta.
 */
function buildArmIkTracks(shoulder, wrist, bodyX, bodyY, bodyDeg, sheetX, sheetY, sheetDeg) {
  const v0x = wrist[0] - shoulder[0];
  const v0y = wrist[1] - shoulder[1];
  const L0 = Math.hypot(v0x, v0y) || 1;
  const a0 = Math.atan2(v0y, v0x);

  const solve = (ms) => {
    if (ms <= 0) return { x: 0, y: 0, deg: 0 };
    const wWorld = xformPt(wrist, SHEET_PIVOT, sheetX(ms), sheetY(ms), sheetDeg(ms));
    const wLocal = invXformPt(wWorld, BODY_PIVOT, bodyX(ms), bodyY(ms), bodyDeg(ms));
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

/** Mounts dynamic sheet silhouette occlusion over `base` and static parent-local torso occlusion over articulated shoulders. */
function mountOcclusions(stage) {
  const defs = stage.svg?.querySelector?.("defs");
  const doc = stage.svg?.ownerDocument;
  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  if (!defs || !doc || !baseLayer) return { sheetOccMover: null };

  const buildMovingMask = (prefix, pivot, polygon) => {
    const id = `oi-art-${prefix}-${++maskUid}`;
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

    const outer = doc.createElementNS(SVG_NS, "g");
    outer.setAttribute("transform", `translate(${pivot[0]}, ${pivot[1]})`);
    const mover = doc.createElementNS(SVG_NS, "g");
    if (mover?.style) mover.style.transformOrigin = "0px 0px";
    const inner = doc.createElementNS(SVG_NS, "g");
    inner.setAttribute("transform", `translate(${-pivot[0]}, ${-pivot[1]})`);

    const poly = doc.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", polygon.map(([x, y]) => `${x},${y}`).join(" "));
    poly.setAttribute("fill", "#000000");

    inner.append(poly);
    mover.append(inner);
    outer.append(mover);
    mask.append(outer);
    defs.append(mask);
    return { id, mover };
  };

  const buildStaticMask = (prefix, polygon) => {
    const id = `oi-art-${prefix}-${++maskUid}`;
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
    return { id };
  };

  const sheetMask = buildMovingMask("sheet-occ", SHEET_PIVOT, SHEET_OCCLUDER);
  baseLayer.setAttribute("mask", `url(#${sheetMask.id})`);

  // Static parent-local mask: `left-arm` and `right-arm` already live inside `baseWrap.inner`,
  // so `userSpaceOnUse` automatically moves 1:1 with `base` without double-transforming.
  const torsoMask = buildStaticMask("torso-occ", TORSO_INTERIOR_OCCLUDER);
  for (const name of ["left-arm", "right-arm"]) {
    const outer = stage.actors.get(name)?.parentElement;
    if (outer?.parentElement) {
      const holder = doc.createElementNS(SVG_NS, "g");
      holder.setAttribute("mask", `url(#${torsoMask.id})`);
      outer.parentElement.insertBefore(holder, outer);
      holder.append(outer);
    }
  }

  return { sheetOccMover: sheetMask.mover };
}

export default {
  key: "ink/artifacts",
  style: "ink",
  name: "artifacts",
  id: "A01",
  title: "Give an idea a shape",
  src: "artwork/artifacts-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the illustration's bold brush-pen ink and a clean hierarchical rig: the upright wire paperclip and its IK-locked curved arms lift and present the drafted sheet (with all six printed diagram and line islands locked rigidly to the paper) along one smooth critically-damped curved upward arc, the sheet catches a single whisper-gentle air-settle tilt into a balanced showcase hold, the curled wrist ribbon finishes with one calm trailing pendulum settle, and the four hand ticks breathe softly outward at steady opacity.",
  means:
    "An upright wire paperclip holding a billowing drafted sheet with a framed circle-and-triangle diagram on the left, three drafted lines on the right, four hand ticks, and a curled ribbon tied at its right wrist: it lifts the drafted sheet smoothly into a calm, poised showcase hold as the paper settles softly and the wrist ribbon trails to rest.",
  says:
    "Upright wire paperclip lifts the drafted sheet along one smooth critically-damped curved arc into a poised, balanced showcase hold, with a single whisper-gentle air-settle tilt, one calm trailing pendulum settle on the curled wrist ribbon, and a subtle outward breath on the four hand ticks.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the upright wire paperclip, billowing drafted sheet with geometric diagram and lines, curled wrist ribbon, and motion ticks stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Upright wire paperclip rises cleanly along its wire axis as IK-locked arms lift the drafted sheet along one critically-damped curved upward arc",
    },
    {
      at: 60,
      label: "Curled wrist ribbon trails into one soft, calm damped pendulum follow-through",
    },
    {
      at: 260,
      label: "Four hand-inked ticks breathe softly outward together at steady full opacity",
    },
    {
      at: 980,
      label: "Sheet and paperclip arrive cleanly in a poised, balanced showcase hold as the wrist ribbon settles completely still",
    },
  ],
  rig: {
    basePivot: BODY_PIVOT,
    actors: [
      // Four bold accent motion ticks flanking the gripping hands (riding `sheet-and-hands` + cohesive outward breath)
      { name: "tick-left-low", islands: [7], pivot: [492, 480], parent: "sheet-and-hands", layer: "front" },
      { name: "tick-left-high", islands: [8], pivot: [512, 464], parent: "sheet-and-hands", layer: "front" },
      { name: "tick-right-low", islands: [9], pivot: [1096, 684], parent: "sheet-and-hands", layer: "front" },
      { name: "tick-right-high", islands: [10], pivot: [1106, 672], parent: "sheet-and-hands", layer: "front" },
    ],
    cuts: [
      {
        // Left curved arm mounted under `parent: "base"` at LEFT_SHOULDER, tracking LEFT_WRIST analytically.
        // Rest-hidden shoulder extension hides inside TORSO_INTERIOR_OCCLUDER; tight wrist cap stays strictly
        // inside the solid wrist ink so zero double-ink wedge overlaps the hollow back of the left hand.
        name: "left-arm",
        fromIsland: 0,
        parent: "base",
        polygon: [
          [642, 456],
          [745, 395],
          [812, 355],
          [816, 404],
          [750, 468],
          [642, 484],
        ],
        baseExcludePolygon: [
          [642, 456],
          [745, 395],
          [805, 360],
          [803, 405],
          [750, 468],
          [642, 484],
        ],
        attachPaths: [
          { d: "M 804 382 L 854 352", strokeWidth: 20 },
          { d: "M 656 468 L 637 474", strokeWidth: 18 },
        ],
        pivot: LEFT_SHOULDER,
        layer: "back",
      },
      {
        // Right curved arm mounted under `parent: "base"` at RIGHT_SHOULDER, tracking RIGHT_WRIST cleanly
        // along the non-overlapping diagonal seam above the bow loop so zero ink jams into the bow or slivers the wrist.
        name: "right-arm",
        fromIsland: 0,
        parent: "base",
        polygon: [
          [990, 418],
          [1020, 418],
          [1088, 500],
          [1052, 518],
          [992, 458],
        ],
        baseExcludePolygon: [
          [998, 422],
          [1020, 418],
          [1088, 500],
          [1052, 518],
          [997, 458],
        ],
        attachPaths: [
          { d: "M 1008 446 L 976 404", strokeWidth: 20 },
          { d: "M 1058 492 L 1075 512", strokeWidth: 17 },
        ],
        pivot: RIGHT_SHOULDER,
        layer: "back",
      },
      {
        // Billowing drafted sheet + both gripping hands + tight wrist ribbon loop + all 6 drawn diagram/line
        // islands (#1..#6, locked rigidly to the paper) + all 8 sheet dry-brush flecks (#11,#12,#15,#16,#17,#18,#19,#23).
        // Paperclip dry-brush flecks stay cleanly on `base`.
        name: "sheet-and-hands",
        fromIsland: 0,
        polygon: [
          [140, 445],
          [642, 445],
          [642, 484],
          [652, 484],
          [652, 520],
          [756, 560],
          [860, 584],
          [960, 604],
          [992, 608],
          [1005, 578],
          [1048, 575],
          [1052, 518],
          [1088, 500],
          [1096, 486],
          [1156, 486],
          [1156, 552],
          [1110, 560],
          [1092, 594],
          [1092, 645],
          [1068, 705],
          [1025, 895],
          [985, 975],
          [140, 975],
        ],
        baseExcludePolygon: [
          [140, 445],
          [642, 445],
          [642, 484],
          [652, 484],
          [652, 520],
          [756, 562],
          [860, 586],
          [960, 606],
          [992, 608],
          [1005, 578],
          [1048, 575],
          [1052, 518],
          [1088, 500],
          [1096, 486],
          [1156, 486],
          [1156, 552],
          [1110, 560],
          [1092, 594],
          [1092, 645],
          [1068, 705],
          [1025, 895],
          [985, 975],
          [140, 975],
        ],
        includeIslands: [1, 2, 3, 4, 5, 6, 11, 12, 15, 16, 17, 18, 19, 23],
        pivot: SHEET_PIVOT,
        layer: "front",
      },
      {
        // Playful free-hanging curled ribbon/string tail emerging from the right wrist knot at [1088, 603],
        // mounted hierarchically under `parent: "sheet-and-hands"` for zero-shear pendulum sway.
        name: "ribbon-tail",
        fromIsland: 0,
        parent: "sheet-and-hands",
        polygon: [
          [1092, 594],
          [1110, 560],
          [1315, 556],
          [1315, 642],
          [1092, 642],
        ],
        baseExcludePolygon: [
          [1092, 594],
          [1110, 560],
          [1315, 556],
          [1315, 642],
          [1092, 642],
        ],
        // Rest-hidden knot anchor tucked strictly inside the solid black wrist knot
        attachPaths: [
          { d: "M 1076 603 L 1096 604", strokeWidth: 13 },
        ],
        pivot: RIBBON_PIVOT,
        layer: "front",
      },
    ],
    extras: [
      // Rest-hidden downward continuations of the paperclip's three vertical wires tucked behind SHEET_OCCLUDER,
      // ensuring zero gap even during airy paperDrag dip or tilt while keeping 0.00% rest delta.
      {
        name: "paperclip-wire-ext-l",
        parent: "base",
        layer: "back",
        d: "M 786 570 L 774 638",
        strokeWidth: 22,
        pivot: BODY_PIVOT,
      },
      {
        name: "paperclip-wire-ext-m",
        parent: "base",
        layer: "back",
        d: "M 821 574 L 812 642",
        strokeWidth: 16,
        pivot: BODY_PIVOT,
      },
      {
        name: "paperclip-wire-ext-r",
        parent: "base",
        layer: "back",
        d: "M 950 588 L 938 656",
        strokeWidth: 20,
        pivot: BODY_PIVOT,
      },
    ],
  },
  animate(stage, ctx) {
    const { sheetOccMover } = mountOcclusions(stage);

    // Critically-damped lift spring (zeta = 0.91): calm, grounded presentation with zero bounce or jitter.
    const liftSpring = { freq: 0.9, zeta: 0.91 };
    const tiltSpring = { freq: 0.88, zeta: 0.9 };
    const tickSpring = { freq: 1.35, zeta: 0.92 };

    // One smooth critically-damped curved upward arc (0..980 ms): the drafted sheet rises to (-4, -52)
    // along a prog-parameterized smooth bow so both launch (0 ms) and arrival (980 ms) have zero velocity
    // kinks, catching a single whisper-gentle air-settle tilt into a poised, balanced -2.0° showcase hold.
    const hoistDx = -4;
    const hoistDy = -52;
    const hoistBow = 5;
    const hoistDist = Math.hypot(hoistDx, hoistDy) || 1;
    const hoistNx = -hoistDy / hoistDist;
    const hoistNy = hoistDx / hoistDist;
    const hoistProg = settle(1, {
      from: 0,
      at: 0,
      spring: liftSpring,
      within: 980,
    });
    const sheetX = (ms) => {
      const p = hoistProg(ms);
      return hoistDx * p + hoistNx * Math.sin(Math.PI * clamp01(p)) * hoistBow;
    };
    const sheetY = (ms) => {
      const p = hoistProg(ms);
      return hoistDy * p + hoistNy * Math.sin(Math.PI * clamp01(p)) * hoistBow;
    };
    const sheetDeg = settle(-2.0, {
      from: 0,
      at: 0,
      spring: tiltSpring,
      v0: 0,
      within: 1080,
    });
    const sheetTracks = { x: sheetX, y: sheetY, rotate: sheetDeg };

    // Upright wire paperclip rises calmly along its ~11° wire axis (+4.8, -24) in unison with
    // the sheet hoist so both IK-locked curved arms articulate naturally into complete closure.
    const bodyX = (ms) => 4.8 * hoistProg(ms);
    const bodyY = (ms) => -24 * hoistProg(ms);
    const bodyDeg = (ms) => (ms <= 0 ? 0 : sheetDeg(ms) * 0.05);
    const bodyTracks = { x: bodyX, y: bodyY, rotate: bodyDeg };
    ctx.track("base", bodyTracks, DURATION);

    ctx.track("sheet-and-hands", sheetTracks, DURATION);
    if (sheetOccMover) ctx.track(sheetOccMover, sheetTracks, DURATION);

    // Exact analytic IK arm tracking locked to both shoulders (`parent: "base"`) and gripping wrists
    ctx.track(
      "left-arm",
      buildArmIkTracks(LEFT_SHOULDER, LEFT_WRIST, bodyX, bodyY, bodyDeg, sheetX, sheetY, sheetDeg),
      DURATION
    );
    ctx.track(
      "right-arm",
      buildArmIkTracks(RIGHT_SHOULDER, RIGHT_WRIST, bodyX, bodyY, bodyDeg, sheetX, sheetY, sheetDeg),
      DURATION
    );

    // Curled wrist ribbon builds smoothly from 0 deg/s via a 180 ms smoothstep entry envelope into
    // one soft, calm trailing pendulum settle (~13.4° peak, 1.4 cycles, settling completely still
    // by 1096 ms = 86% of duration).
    const ribbonSwing = swing({ peak: 13.5, period: 740, decay: 0.32, cycles: 1.4, at: 60 });
    ctx.track(
      "ribbon-tail",
      {
        rotate: (ms) => ribbonSwing(ms) * smooth((ms - 60) / 180),
      },
      DURATION
    );

    // Four hand ticks give a whisper-subtle ~11-12u outward breath along their ink rays (steady opacity: 1).
    ctx.track(
      "tick-left-low",
      {
        x: go(-9.5, { at: 260, spring: tickSpring, within: 680 }),
        y: go(-6.0, { at: 260, spring: tickSpring, within: 680 }),
        rotate: go(-2.5, { at: 260, spring: tickSpring, within: 680 }),
      },
      DURATION
    );
    ctx.track(
      "tick-left-high",
      {
        x: go(-6.5, { at: 260, spring: tickSpring, within: 680 }),
        y: go(-9.8, { at: 260, spring: tickSpring, within: 680 }),
        rotate: go(2.5, { at: 260, spring: tickSpring, within: 680 }),
      },
      DURATION
    );
    ctx.track(
      "tick-right-high",
      {
        x: go(11.0, { at: 290, spring: tickSpring, within: 680 }),
        y: go(-3.5, { at: 290, spring: tickSpring, within: 680 }),
        rotate: go(-2.5, { at: 290, spring: tickSpring, within: 680 }),
      },
      DURATION
    );
    ctx.track(
      "tick-right-low",
      {
        x: go(8.0, { at: 290, spring: tickSpring, within: 680 }),
        y: go(8.5, { at: 290, spring: tickSpring, within: 680 }),
        rotate: go(2.5, { at: 290, spring: tickSpring, within: 680 }),
      },
      DURATION
    );
  },
};
