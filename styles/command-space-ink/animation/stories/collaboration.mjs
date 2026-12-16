import {
  EASES,
  SPRINGS,
  clamp01,
  paperDrag,
  smooth,
  sum,
  wave,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1860;

let maskUid = 0;

// Exact bold brush-pen wrist-coupled kinematic geometry measured on 10px super-zooms
// of collaboration-v3.svg (1448x1086):
// - Paperclip pivots around CLIP_PIVOT = [315, 620] (+9.2 deg joyful elastic poise) and
//   Pencil pivots around PENCIL_PIVOT = [1135, 580] (-9.2 deg joyful elastic poise).
// - Both characters rise along buoyant curved arcs (paperclip leads 0-42%, pencil answers
//   150ms later 15-58%), share a living weightless apex breath (L-61), and land with staggered
//   foot touchdowns (60-96%)!
// - Exact rotated wrist anchors CLIP_WRIST = [398, 658] and PENCIL_WRIST = [1084, 608] plus
//   airborne-weighted rigid-span horizontal coupling keep dist(L, R) === BASE_SPAN to 0.000px
//   across every millisecond — zero Z-kink!
// - Theme-agnostic dynamic SVG <mask>s keep telescopic upper-arm continuations AND the pencil's
//   left barrel continuation cleanly tucked behind the opaque sheet & character interiors (0.00% rest delta).
const CLIP_PIVOT = [315, 620];
const PENCIL_PIVOT = [1135, 580];
const CLIP_WRIST = [398, 658];
const PENCIL_WRIST = [1084, 608];
const WORK_PIVOT = [
  (CLIP_WRIST[0] + PENCIL_WRIST[0]) / 2,
  (CLIP_WRIST[1] + PENCIL_WRIST[1]) / 2,
]; // [741, 633]

const BASE_DX = PENCIL_WRIST[0] - CLIP_WRIST[0]; // 686
const BASE_DY = PENCIL_WRIST[1] - CLIP_WRIST[1]; // -50
const BASE_SPAN = Math.hypot(BASE_DX, BASE_DY);
const BASE_SPAN_ANGLE = Math.atan2(BASE_DY, BASE_DX);

const CLIP_UPPER_ARM = { A0: [386, 488], B0: [480, 418], w: 0.5 };
const PENCIL_UPPER_ARM = { A0: [1092, 456], B0: [1004, 396], w: 0.5 };

// Interior occluder polygons (strictly along border centerlines => 0.00% rest delta in light & dark)
const SHEET_INTERIOR_MASK = [
  [474, 430],
  [472, 408],
  [482, 384],
  [506, 374],
  [546, 376],
  [560, 400],
  [934, 384],
  [938, 368],
  [958, 356],
  [984, 356],
  [1006, 366],
  [1014, 384],
  [1010, 406],
  [1036, 566],
  [1054, 574],
  [1070, 578],
  [1082, 594],
  [1082, 634],
  [1057, 654],
  [1074, 740],
  [1024, 748],
  [760, 784],
  [416, 746],
  [448, 668],
  [404, 654],
  [408, 616],
  [444, 604],
];

const CLIP_INTERIOR_MASK = [
  [210, 320],
  [380, 320],
  [384, 488],
  [340, 670],
  [210, 670],
];

const PENCIL_INTERIOR_MASK = [
  [1132, 320],
  [1235, 320],
  [1140, 680],
  [1048, 680],
  [1092, 456],
];

function polyStr(pts) {
  return pts.map(([x, y]) => `${x},${y}`).join(" ");
}

function makeMaskMover(doc, pivot, polygon) {
  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${pivot[0]}, ${pivot[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-pivot[0]}, ${-pivot[1]})`);
  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polyStr(polygon));
  poly.setAttribute("fill", "#000000");
  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  return { outer, mover };
}

function wrapInMaskHolder(doc, targetEl, maskId) {
  const parent = targetEl?.parentElement;
  if (!parent) return;
  // Un-transformed wrapper keeps maskUnits="userSpaceOnUse" in exact SVG viewBox coordinates!
  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${maskId})`);
  parent.insertBefore(holder, targetEl);
  holder.append(targetEl);
}

function mountDynamicMasks(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const clipArmOuter = stage.actors?.get?.("clip-upper-arm")?.parentElement;
  const pencilArmOuter = stage.actors?.get?.("pencil-upper-arm")?.parentElement;
  const pencilOuter = stage.actors?.get?.("pencil")?.parentElement;
  if (!doc || !defs || !clipArmOuter || !pencilArmOuter || !pencilOuter) return null;

  const uid = ++maskUid;

  // Mask 1: hides telescopic upper-arm ends behind the sheet + both character barrels
  const armMaskId = `oi-col-armmask-${uid}`;
  const armMask = doc.createElementNS(SVG_NS, "mask");
  armMask.setAttribute("id", armMaskId);
  armMask.setAttribute("maskUnits", "userSpaceOnUse");
  armMask.setAttribute("x", "0");
  armMask.setAttribute("y", "0");
  armMask.setAttribute("width", String(stage.width));
  armMask.setAttribute("height", String(stage.height));

  const armBg = doc.createElementNS(SVG_NS, "rect");
  armBg.setAttribute("x", "0");
  armBg.setAttribute("y", "0");
  armBg.setAttribute("width", String(stage.width));
  armBg.setAttribute("height", String(stage.height));
  armBg.setAttribute("fill", "#ffffff");
  armMask.append(armBg);

  const workOcc1 = makeMaskMover(doc, WORK_PIVOT, SHEET_INTERIOR_MASK);
  const clipOcc = makeMaskMover(doc, CLIP_PIVOT, CLIP_INTERIOR_MASK);
  const pencilOcc = makeMaskMover(doc, PENCIL_PIVOT, PENCIL_INTERIOR_MASK);
  armMask.append(workOcc1.outer, clipOcc.outer, pencilOcc.outer);
  defs.append(armMask);

  wrapInMaskHolder(doc, clipArmOuter, armMaskId);
  wrapInMaskHolder(doc, pencilArmOuter, armMaskId);

  // Mask 2: hides pencil's occluded left barrel continuation strictly behind the sheet & lower gripping hand
  const pencilMaskId = `oi-col-pencilmask-${uid}`;
  const pencilMask = doc.createElementNS(SVG_NS, "mask");
  pencilMask.setAttribute("id", pencilMaskId);
  pencilMask.setAttribute("maskUnits", "userSpaceOnUse");
  pencilMask.setAttribute("x", "0");
  pencilMask.setAttribute("y", "0");
  pencilMask.setAttribute("width", String(stage.width));
  pencilMask.setAttribute("height", String(stage.height));

  const pBg = doc.createElementNS(SVG_NS, "rect");
  pBg.setAttribute("x", "0");
  pBg.setAttribute("y", "0");
  pBg.setAttribute("width", String(stage.width));
  pBg.setAttribute("height", String(stage.height));
  pBg.setAttribute("fill", "#ffffff");
  pencilMask.append(pBg);

  const workOcc2 = makeMaskMover(doc, WORK_PIVOT, SHEET_INTERIOR_MASK);
  pencilMask.append(workOcc2.outer);
  defs.append(pencilMask);

  wrapInMaskHolder(doc, pencilOuter, pencilMaskId);

  return {
    workMaskMovers: [workOcc1.mover, workOcc2.mover],
    clipMaskMover: clipOcc.mover,
    pencilMaskMover: pencilOcc.mover,
  };
}

function lerpPt(A, B, w) {
  return [w * A[0] + (1 - w) * B[0], w * A[1] + (1 - w) * B[1]];
}

function rotatePt([px, py], [cx, cy], deg) {
  const rad = (deg * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

function linkTracks({ A0, B0, w }, evalA, evalB) {
  const M0 = lerpPt(A0, B0, w);
  const a0 = Math.atan2(B0[1] - A0[1], B0[0] - A0[0]);
  const solve = (ms) => {
    const A = evalA(ms);
    const B = evalB(ms);
    const mx = w * A[0] + (1 - w) * B[0];
    const my = w * A[1] + (1 - w) * B[1];
    let da = ((Math.atan2(B[1] - A[1], B[0] - A[0]) - a0) * 180) / Math.PI;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    return [mx - M0[0], my - M0[1], da];
  };
  return {
    x: (ms) => solve(ms)[0],
    y: (ms) => solve(ms)[1],
    rotate: (ms) => solve(ms)[2],
  };
}

/** Smooth enveloped return-to-zero curved bow for organic lateral arc sway during mid-air hoist. */
function curvedSway(amp, { at = 0, dur = 1120, phase = 0 } = {}) {
  return (ms) => {
    const u = clamp01((ms - at) / dur);
    if (u <= 0 || u >= 1) return 0;
    const env = smooth(u / 0.22) * smooth((1 - u) / 0.3);
    return amp * env * Math.sin(Math.PI * 2 * u + phase);
  };
}

/** Buoyant lift-hold-descend track with cushioned ground landing and zero underground overshoot. */
function hoist(to, { at = 0, out = 420, hold = 400, back = 580, easeOut = "soft", easeBack = "inOut" } = {}) {
  const eOut = EASES[easeOut] ?? EASES.soft;
  const eBack = EASES[easeBack] ?? EASES.inOut;
  const tB = at + out;
  const tC = tB + hold;
  const tD = tC + back;
  return (ms) => {
    if (ms <= at || ms >= tD) return 0;
    if (ms < tB) return to * eOut((ms - at) / out);
    if (ms < tC) return to;
    return to * (1 - eBack((ms - tC) / back));
  };
}

const CLIP_UPPER_PIVOT = lerpPt(CLIP_UPPER_ARM.A0, CLIP_UPPER_ARM.B0, CLIP_UPPER_ARM.w);
const PENCIL_UPPER_PIVOT = lerpPt(PENCIL_UPPER_ARM.A0, PENCIL_UPPER_ARM.B0, PENCIL_UPPER_ARM.w);

export default {
  key: "ink/collaboration",
  style: "ink",
  name: "collaboration",
  id: "A08",
  title: "Different things, useful together",
  src: "artwork/collaboration-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Every moving actor exists in the bold brush-pen artwork (L-31): the paperclip character, the pencil character, both jointed upper arms, the shared illustrated work sheet with all four gripping hands, and both pairs of celebratory ticks. Curved elastic arcs, rigid-span wrist-coupled kinematics, airy paperDrag billow, a living apex breath, and staggered landings bring authentic character vitality with zero added visible marks (L-52).",
  means:
    "Paperclip and pencil characters standing together holding one shared illustrated sheet: the paperclip leans and lifts its side along a buoyant curved arc, 150 ms later the pencil answers on its own spring lifting the right side into joyful balanced height as the sheet catches air with paperDrag billow, both share a living apex breath, and settle back with staggered foot landings.",
  says:
    "Paperclip leans and lifts its side of the shared work along a buoyant curved arc, then the pencil answers 150 ms later into joyful balanced height as the sheet billows with paper drag, holds a living apex breath, and both land in staggered sequence.",
  trigger: "hover",
  holds: false,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the paperclip, pencil, and shared illustrated work sheet remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Paperclip leans and lifts its side of the shared work along a buoyant curved arc as its two left celebratory ticks spark outward (0-42%)",
    },
    {
      at: 150,
      label: "Pencil answers 150 ms later on its own spring lifting the right side into joyful balanced height as its two right ticks burst outward (15-58%) (L-52)",
    },
    {
      at: 680,
      label: "Billowing shared sheet catches air with paperDrag wave while both partners share a joyful living apex breath (37-62%) (L-61)",
    },
    {
      at: 1120,
      label: "Both partners settle gracefully back to their ground lines with staggered foot landings (paperclip first, pencil 150 ms after) (60-96%)",
    },
  ],
  rig: {
    basePivot: [724, 900],
    actors: [
      // Paperclip's two bold left celebratory ticks (#10 lower-left, #11 upper-left)
      { name: "clip-tick-low", islands: [10], pivot: [465, 349], layer: "front" },
      { name: "clip-tick-top", islands: [11], pivot: [497, 326], layer: "front" },
      // Pencil's two bold right celebratory ticks (#12 upper-right, #9 outer-right)
      { name: "pencil-tick-top", islands: [12], pivot: [978, 304], layer: "front" },
      { name: "pencil-tick-out", islands: [9], pivot: [1019, 318], layer: "front" },
    ],
    cuts: [
      {
        // Curved bold upper arm bridging paperclip right wire (386, 488) to sheet upper-left hand (480, 418).
        // Masked dynamically behind CLIP_INTERIOR_MASK & SHEET_INTERIOR_MASK so telescopic ends stay hidden at t=0.
        name: "clip-upper-arm",
        fromIsland: 0,
        polygon: [
          [382, 464],
          [484, 396],
          [486, 438],
          [388, 514],
        ],
        baseExcludePolygon: [
          [380, 462],
          [486, 394],
          [488, 440],
          [386, 516],
        ],
        attachPaths: [
          {
            // Telescopic left end hidden inside paperclip barrel at t=0
            d: "M 358 505 L 392 485",
            strokeWidth: 18,
          },
          {
            // Telescopic right end hidden inside upper-left mitten & sheet interior mask
            d: "M 476 422 L 494 404",
            strokeWidth: 18,
          },
        ],
        pivot: CLIP_UPPER_PIVOT,
        layer: "back",
      },
      {
        // Straight bold upper arm bridging pencil left barrel (1092, 456) to sheet upper-right hand (1004, 396).
        // Masked dynamically behind PENCIL_INTERIOR_MASK & SHEET_INTERIOR_MASK.
        name: "pencil-upper-arm",
        fromIsland: 0,
        polygon: [
          [1002, 374],
          [1098, 436],
          [1094, 478],
          [1000, 416],
        ],
        baseExcludePolygon: [
          [1000, 372],
          [1100, 434],
          [1096, 480],
          [998, 418],
        ],
        attachPaths: [
          {
            // Telescopic sheet-end aligned to arm centerline, hidden inside upper-right mitten mask
            d: "M 992 377 L 1006 386",
            strokeWidth: 18,
          },
          {
            // Telescopic barrel-end aligned to arm centerline, hidden inside pencil barrel mask
            d: "M 1084 439 L 1114 459",
            strokeWidth: 18,
          },
        ],
        pivot: PENCIL_UPPER_PIVOT,
        layer: "back",
      },
      {
        // Paperclip character (wire loop, legs, sneakers, lower arm up to exact wrist x=398, plus all 5 dry-brush flecks).
        name: "paperclip",
        fromIsland: 0,
        polygon: [
          [144, 286],
          [414, 286],
          [408, 444],
          [386, 488],
          [388, 520],
          [360, 646],
          [398, 636],
          [398, 682],
          [372, 690],
          [392, 768],
          [480, 820],
          [480, 912],
          [144, 912],
        ],
        baseExcludePolygon: [
          [142, 284],
          [416, 284],
          [410, 444],
          [386, 488],
          [388, 520],
          [360, 646],
          [398, 636],
          [398, 682],
          [372, 690],
          [392, 768],
          [482, 820],
          [482, 914],
          [142, 914],
        ],
        includeIslands: [16, 18, 20, 21, 22],
        pivot: CLIP_PIVOT,
        layer: "front",
      },
      {
        // Pencil character (eraser, barrel, inner lines #2/#3, flecks #13/#14/#15/#17/#23, curved lower arm up to
        // exact wrist x=1084, tip, legs, and sneakers). Left barrel attachPath continues cleanly behind the opaque
        // lower-right hand/sheet dynamic mask so tilting never reveals a bite or gap!
        name: "pencil",
        fromIsland: 0,
        polygon: [
          [1100, 178],
          [1306, 178],
          [1306, 912],
          [944, 912],
          [944, 790],
          [1022, 750],
          [1082, 746],
          [1082, 670],
          [1068, 665],
          [1070, 650],
          [1078, 646],
          [1084, 636],
          [1084, 586],
          [1054, 574],
          [1092, 466],
          [1094, 434],
        ],
        baseExcludePolygon: [
          [1098, 176],
          [1308, 176],
          [1308, 914],
          [942, 914],
          [942, 790],
          [1022, 750],
          [1082, 746],
          [1082, 670],
          [1068, 665],
          [1070, 650],
          [1078, 646],
          [1084, 636],
          [1084, 586],
          [1054, 574],
          [1092, 466],
          [1094, 434],
        ],
        attachPaths: [
          {
            // Left pencil barrel wall continuation tucked behind the opaque lower gripping hand & sheet corner (0.00% rest delta)
            d: "M 1060 580 L 1030 748",
            strokeWidth: 13,
          },
        ],
        includeIslands: [2, 3, 13, 14, 15, 17, 23],
        pivot: PENCIL_PIVOT,
        layer: "back",
      },
      {
        // Shared illustrated work sheet + all four complete gripping hands (#1 frame, #4 circle, #5 triangle,
        // #6/#7/#8 text lines, and #19 bottom-edge dry-brush fleck). Cut flush at exact wrist centers
        // CLIP_WRIST [398, 658] and PENCIL_WRIST [1084, 608] with rest-hidden round-cap joint seals.
        name: "shared-work",
        fromIsland: 0,
        polygon: [
          [402, 360],
          [1018, 344],
          [1016, 424],
          [1048, 568],
          [1084, 586],
          [1084, 636],
          [1068, 662],
          [1080, 748],
          [750, 796],
          [398, 756],
          [416, 682],
          [398, 682],
          [398, 636],
          [416, 594],
          [462, 444],
          [462, 392],
        ],
        baseExcludePolygon: [
          [400, 358],
          [1020, 342],
          [1018, 424],
          [1050, 568],
          [1084, 586],
          [1084, 636],
          [1068, 662],
          [1080, 748],
          [750, 798],
          [396, 758],
          [416, 682],
          [398, 682],
          [398, 636],
          [416, 594],
          [462, 444],
          [462, 392],
        ],
        attachPaths: [
          {
            // Left lower-wrist round-cap joint seal tucked strictly inside wrist ink at CLIP_WRIST [398, 658]
            d: "M 394 658 L 397 658",
            strokeWidth: 16,
          },
          {
            // Right lower-wrist round-cap joint seal tucked strictly inside wrist ink at PENCIL_WRIST [1084, 603]
            d: "M 1087 603 L 1088 603",
            strokeWidth: 16,
          },
        ],
        includeIslands: [1, 4, 5, 6, 7, 8, 19],
        pivot: WORK_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    // -------------------------------------------------------------------------
    // Beat 1 (0-42%, 0..780ms): Paperclip leans & lifts along a buoyant curved arc
    // Beat 2 (15-58%, 280..1080ms, 150ms answer delay): Pencil answers on its own spring
    // Beat 3 (38-64%, 700..1190ms): Joyful living apex breath + airy paperDrag billow
    // Beat 4 (60-96%, 1120..1780ms): Graceful staggered landings back onto ground lines
    // -------------------------------------------------------------------------

    // Paperclip vertical hoist + living apex float breath (touches down gently by ~1400ms / 75% with zero underground sink)
    const clipApexBreath = wave({ amp: -3.8, period: 560, at: 360, dur: 760, fadeIn: 180, fadeOut: 260 });
    const clipY = sum(
      hoist(-56, {
        at: 0,
        out: 420,
        hold: 390,
        back: 590,
        easeOut: "soft",
        easeBack: "inOut",
      }),
      clipApexBreath
    );
    const clipRotate = sum(
      hoist(7.4, {
        at: 0,
        out: 440,
        hold: 380,
        back: 590,
        easeOut: "soft",
        easeBack: "inOut",
      }),
      wave({ amp: 1.1, period: 600, at: 380, dur: 740, fadeIn: 180, fadeOut: 260 })
    );

    // Pencil answers 150ms later on its own buoyant arc + living breath (visibly mid-descent ~-24px at 72%, lands organically by ~1660ms / 89%)
    const pencilApexBreath = wave({
      amp: -3.8,
      period: 560,
      at: 510,
      dur: 820,
      fadeIn: 180,
      fadeOut: 260,
      phase: 0.7,
    });
    const pencilY = sum(
      hoist(-58, {
        at: 150,
        out: 430,
        hold: 410,
        back: 670,
        easeOut: "soft",
        easeBack: "inOut",
      }),
      pencilApexBreath
    );
    const pencilRotate = sum(
      hoist(-7.4, {
        at: 150,
        out: 450,
        hold: 400,
        back: 670,
        easeOut: "soft",
        easeBack: "inOut",
      }),
      wave({ amp: -1.1, period: 600, at: 520, dur: 780, fadeIn: 180, fadeOut: 260 })
    );

    // Shared buoyant lateral arc sway gated strictly by BOTH partners' airborne height so lateral arc sway occurs
    // ONLY while both partners are in mid-air (150..1270ms) with 0.000px sliding once sneakers touch the floor!
    const rawArcX = curvedSway(-10.5, { at: 150, dur: 1120 });
    const bothAirGate = (ms) => smooth(Math.min(Math.max(0, -clipY(ms)), Math.max(0, -pencilY(ms))) / 20);
    const pairArcX = (ms) => rawArcX(ms) * bothAirGate(ms);

    // Exact rigid-span horizontal coupling weighted by airborne height: cancels rotational wrist x-drift
    // and sheet-tilt chord foreshortening so dist(L, R) === BASE_SPAN to 0.000px while grounded sneakers never skate!
    const solvePartnerX = (ms) => {
      const [lx0, ly] = rotatePt(CLIP_WRIST, CLIP_PIVOT, clipRotate(ms));
      const [rx0, ry] = rotatePt(PENCIL_WRIST, PENCIL_PIVOT, pencilRotate(ms));
      const dy = ry + pencilY(ms) - (ly + clipY(ms));
      const dxTarget = Math.sqrt(Math.max(1, BASE_SPAN * BASE_SPAN - dy * dy));
      const rotDxL = CLIP_WRIST[0] - lx0;
      const rotDxR = PENCIL_WRIST[0] - rx0;
      const chordShrink = BASE_DX - dxTarget;
      const wL = Math.max(0, -clipY(ms));
      const wR = Math.max(0, -pencilY(ms));
      const wSum = wL + wR;
      const fL = wSum > 1e-4 ? wL / wSum : 0.5;
      const sway = pairArcX(ms);
      return [sway + rotDxL + chordShrink * fL, sway + rotDxR - chordShrink * (1 - fL)];
    };
    const clipX = (ms) => solvePartnerX(ms)[0];
    const pencilX = (ms) => solvePartnerX(ms)[1];

    ctx.track("paperclip", { x: clipX, y: clipY, rotate: clipRotate }, DURATION);
    ctx.track("pencil", { x: pencilX, y: pencilY, rotate: pencilRotate }, DURATION);

    // Exact rotated wrist anchors for shared-work + airy paperDrag() billow wave between their coupled wrists
    const evalLeftAnchor = (ms) => {
      const [rx, ry] = rotatePt(CLIP_WRIST, CLIP_PIVOT, clipRotate(ms));
      return [rx + clipX(ms), ry + clipY(ms)];
    };
    const evalRightAnchor = (ms) => {
      const [rx, ry] = rotatePt(PENCIL_WRIST, PENCIL_PIVOT, pencilRotate(ms));
      return [rx + pencilX(ms), ry + pencilY(ms)];
    };

    // Airy paperDrag()-driven flutter billow gated by airborne height and bounded <= 1.3px so 20px wrists stay 100% sealed
    const sheetFlutter = paperDrag(0, {
      dragDeg: 1.5,
      at: 180,
      dur: 1460,
      spring: SPRINGS.gentle,
      flutterAmp: 1.6,
      flutterPeriod: 420,
    });
    const anyAirGate = (ms) => smooth(Math.max(0, -clipY(ms), -pencilY(ms)) / 14);
    const billowY = (ms) => -0.5 * sheetFlutter(ms) * anyAirGate(ms);

    const workX = (ms) => {
      const L = evalLeftAnchor(ms);
      const R = evalRightAnchor(ms);
      return (L[0] + R[0]) * 0.5 - WORK_PIVOT[0];
    };
    const workY = (ms) => {
      const L = evalLeftAnchor(ms);
      const R = evalRightAnchor(ms);
      return (L[1] + R[1]) * 0.5 - WORK_PIVOT[1] + billowY(ms);
    };
    const workRotate = (ms) => {
      const L = evalLeftAnchor(ms);
      const R = evalRightAnchor(ms);
      return ((Math.atan2(R[1] - L[1], R[0] - L[0]) - BASE_SPAN_ANGLE) * 180) / Math.PI;
    };

    ctx.track("shared-work", { x: workX, y: workY, rotate: workRotate }, DURATION);

    // Dynamic theme-agnostic SVG <mask>s for telescopic upper arms & pencil barrel behind lower hand
    const masks = mountDynamicMasks(stage);
    if (masks) {
      for (const wm of masks.workMaskMovers) {
        ctx.track(wm, { x: workX, y: workY, rotate: workRotate }, DURATION);
      }
      ctx.track(masks.clipMaskMover, { x: clipX, y: clipY, rotate: clipRotate }, DURATION);
      ctx.track(masks.pencilMaskMover, { x: pencilX, y: pencilY, rotate: pencilRotate }, DURATION);
    }

    // Exact 2-point kinematic tracks for both bold upper arms in wide-open white space (zero Z-kink!)
    const evalWorkPt = (pt) => (ms) => {
      const [rx, ry] = rotatePt(pt, WORK_PIVOT, workRotate(ms));
      return [rx + workX(ms), ry + workY(ms)];
    };

    ctx.track(
      "clip-upper-arm",
      linkTracks(
        CLIP_UPPER_ARM,
        (ms) => {
          const [rx, ry] = rotatePt(CLIP_UPPER_ARM.A0, CLIP_PIVOT, clipRotate(ms));
          return [rx + clipX(ms), ry + clipY(ms)];
        },
        evalWorkPt(CLIP_UPPER_ARM.B0)
      ),
      DURATION
    );

    ctx.track(
      "pencil-upper-arm",
      linkTracks(
        PENCIL_UPPER_ARM,
        (ms) => {
          const [rx, ry] = rotatePt(PENCIL_UPPER_ARM.A0, PENCIL_PIVOT, pencilRotate(ms));
          return [rx + pencilX(ms), ry + pencilY(ms)];
        },
        evalWorkPt(PENCIL_UPPER_ARM.B0)
      ),
      DURATION
    );

    // Beat 1 celebratory ticks on paperclip side (60..1560ms): float cleanly into open sky & settle gently behind paperclip
    ctx.track(
      "clip-tick-low",
      {
        x: hoist(-12, { at: 60, out: 320, hold: 460, back: 660, easeOut: "soft", easeBack: "inOut" }),
        y: hoist(-94, { at: 60, out: 320, hold: 460, back: 660, easeOut: "soft", easeBack: "inOut" }),
        rotate: hoist(-10, { at: 60, out: 320, hold: 460, back: 660, easeOut: "soft", easeBack: "inOut" }),
      },
      DURATION
    );

    ctx.track(
      "clip-tick-top",
      {
        x: hoist(12, { at: 120, out: 320, hold: 460, back: 660, easeOut: "soft", easeBack: "inOut" }),
        y: hoist(-100, { at: 120, out: 320, hold: 460, back: 660, easeOut: "soft", easeBack: "inOut" }),
        rotate: hoist(12, { at: 120, out: 320, hold: 460, back: 660, easeOut: "soft", easeBack: "inOut" }),
      },
      DURATION
    );

    // Beat 2 celebratory ticks on pencil side (210..1780ms): float cleanly into open sky & trail pencil's landing organically
    ctx.track(
      "pencil-tick-top",
      {
        x: hoist(-14, { at: 210, out: 320, hold: 490, back: 700, easeOut: "soft", easeBack: "inOut" }),
        y: hoist(-98, { at: 210, out: 320, hold: 490, back: 700, easeOut: "soft", easeBack: "inOut" }),
        rotate: hoist(-12, { at: 210, out: 320, hold: 490, back: 700, easeOut: "soft", easeBack: "inOut" }),
      },
      DURATION
    );

    ctx.track(
      "pencil-tick-out",
      {
        x: hoist(8, { at: 280, out: 320, hold: 490, back: 690, easeOut: "soft", easeBack: "inOut" }),
        y: hoist(-92, { at: 280, out: 320, hold: 490, back: 690, easeOut: "soft", easeBack: "inOut" }),
        rotate: hoist(10, { at: 280, out: 320, hold: 490, back: 690, easeOut: "soft", easeBack: "inOut" }),
      },
      DURATION
    );
  },
};
