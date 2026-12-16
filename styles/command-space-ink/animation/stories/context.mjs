import {
  SPRINGS,
  arc,
  go,
  keys,
  paperDrag,
  sum,
  wave,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1760;

// Exact mechanical & anatomical pivots measured from pixel scans of context-v3.svg (1448x1086):
// - Stationary bold binder clip body sits grounded at bottom (`y = 634..880`) in `base`.
// - Hinged U-shaped wire lever enters the clip top rim at left=[795..829, 642] & right=[902..944, 648],
//   pivoting smoothly at `P_LEVER = [860, 650]` with matched-slope double-line rest-hidden stems.
// - Right cuffed hand pinches the wire arch at `P_GRIP = [956, 566]` and squeezes the lever wide open.
// - Left cuffed hand grips `page-diagram` at `P_LEFT_GRIP = [516, 540]` and sweeps all 3 fanned sheets
//   along a generous curved gathering arc() into the clip jaws with staggered airy paperDrag()!
const P_LEVER = [860, 650];
const P_GRIP = [956, 566];
const P_LEFT_GRIP = [516, 540];

const P_DIAG = [682, 640];
const P_NOTES = [620, 636];
const P_CHECK = [758, 642];

// Opaque moving silhouettes (rest coords) for dynamic theme-agnostic SVG masks (light & dark safe):
// 1. Front-center diagram sheet interior — masks back-left notes & back-right checklist sheets cleanly
const DIAG_OCCLUDER = [
  [452, 354],
  [768, 276],
  [874, 646],
  [542, 692],
];

// 2. Back-left notes sheet interior — masks back-right checklist sheet when both fan cleanly inward
const NOTES_OCCLUDER = [
  [380, 282],
  [642, 184],
  [736, 536],
  [544, 658],
];

// 3. Left cuffed hand interior — masks left edge of page-diagram & page-notes behind the thumb/palm
const LEFT_HAND_OCCLUDER = [
  [380, 466],
  [444, 466],
  [514, 504],
  [558, 522],
  [556, 558],
  [486, 594],
  [448, 644],
  [360, 680],
];

// 4. Hollow U-shaped wire lever interior — masks page-diagram & page-checklist right edges behind the wire
const WIRE_OCCLUDER = [
  [796, 644],
  [884, 502],
  [948, 492],
  [976, 532],
  [934, 650],
  [902, 650],
  [932, 546],
  [916, 524],
  [828, 644],
];

let ctxMaskUid = 0;

function ridePoint(pt, pivot, txFn, tyFn, degFn) {
  const lx = pt[0] - pivot[0];
  const ly = pt[1] - pivot[1];
  return {
    x: (ms) => {
      const rad = (degFn(ms) * Math.PI) / 180;
      return txFn(ms) + lx * (Math.cos(rad) - 1) - ly * Math.sin(rad);
    },
    y: (ms) => {
      const rad = (degFn(ms) * Math.PI) / 180;
      return tyFn(ms) + lx * Math.sin(rad) + ly * (Math.cos(rad) - 1);
    },
  };
}

function wrapActorWithMask(stage, actorName, occluders) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const mover = stage.actors.get(actorName);
  const outer = mover?.parentElement;
  if (!doc || !defs || !outer) return [];

  const target = outer.parentElement?.hasAttribute?.("clip-path") ? outer.parentElement : outer;
  const parent = target.parentElement;
  if (!parent) return [];

  const id = `oi-ctx-occ-${actorName}-${++ctxMaskUid}`;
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

  const movers = [];
  for (const occ of occluders) {
    const [px, py] = occ.pivot;
    const oOuter = doc.createElementNS(SVG_NS, "g");
    oOuter.setAttribute("transform", `translate(${px}, ${py})`);
    const oMover = doc.createElementNS(SVG_NS, "g");
    if (oMover?.style) oMover.style.transformOrigin = "0px 0px";
    const oInner = doc.createElementNS(SVG_NS, "g");
    oInner.setAttribute("transform", `translate(${-px}, ${-py})`);
    const poly = doc.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", occ.polygon.map(([x, y]) => `${x},${y}`).join(" "));
    poly.setAttribute("fill", "#000000");
    oInner.append(poly);
    oMover.append(oInner);
    oOuter.append(oMover);
    mask.append(oOuter);
    movers.push(oMover);
  }
  defs.append(mask);

  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${id})`);
  parent.insertBefore(holder, target);
  holder.append(target);
  return movers;
}

export default {
  key: "ink/context",
  style: "ink",
  name: "context",
  id: "A05",
  title: "Bring context together",
  src: "artwork/context-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the bold brush-pen ink plus rest-hidden wire-stem and sheet-edge continuations masked behind opaque paper/hand occluders (L-31): the right cuffed hand squeezes the hinged wire levers wide open around the clip's metal hinge lip (0–32%), the left cuffed hand sweeps the three fanned sheets (diagram, checklist, notes) along a curved gathering arc() as the outer pages fan neatly inward with staggered airy paperDrag() (22–68%), and the wire handles spring softly closed to clamp the stack while three bold ticks burst sequentially (58–92%).",
  means:
    "Two cuffed hands gather three fanned sheets (notes, diagram, and checklist) into one bold binder clip: the right hand squeezes the hinged wire lever wide open, the left hand sweeps the fanned sheets along a curved arc into tidy alignment with airy paper drag, and the wire handle springs shut to clamp the stack as three bold ticks burst.",
  says:
    "Right cuffed hand squeezes the hinged wire levers wide open, left hand sweeps the three fanned sheets inward along a curved arc with staggered airy paper drag, and the wire handle springs closed to clamp the stack as three ticks burst.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three fanned sheets, both cuffed hands, and bold binder clip remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Right cuffed hand squeezes the hinged binder-clip wire levers wide open (+12.5 deg) around the clip rim hinge with rest-hidden wire stems (0–32%) (L-43)",
    },
    {
      at: 380,
      label: "Left cuffed hand sweeps the front diagram sheet along a curved gathering arc() while notes and checklist fan neatly inward with staggered airy paperDrag() (22–68%)",
    },
    {
      at: 1020,
      label: "Wire levers spring softly closed onto the aligned stack as the right hand relaxes its grip and three bold emphasis ticks burst sequentially (58–94%) (L-14, L-61)",
    },
  ],
  rig: {
    basePivot: [724, 760],
    actors: [
      // Three bold emphasis ticks above the wire lever (Beat 3 sequential radial burst)
      { name: "tick-left", islands: [13], pivot: [930, 430], layer: "front" },
      { name: "tick-mid", islands: [7], pivot: [971, 418], layer: "front" },
      { name: "tick-right", islands: [8], pivot: [1006, 448], layer: "front" },
    ],
    cuts: [
      {
        // Back-left fanned lined-notes sheet (+ lines #4/#6 and all 9 left-edge dry-brush flecks).
        // Generous upper sky margin [348, 266] -> [654, 162] -> [686, 294] guarantees ZERO leftover top-corner line in base!
        name: "page-notes",
        fromIsland: 0,
        polygon: [
          [348, 266],
          [654, 162],
          [684, 294],
          [442, 356],
          [498, 490],
          [440, 466],
        ],
        baseExcludePolygon: [
          [348, 266],
          [654, 162],
          [682, 292],
          [444, 354],
          [498, 488],
          [442, 466],
        ],
        slotClip: [
          [240, 60],
          [1040, 60],
          [1040, 650],
          [594, 634],
          [520, 710],
          [240, 710],
        ],
        attachPaths: [
          // Rest-hidden lower left & right borders tucked behind left-hand & page-diagram
          { d: "M 444 466 L 546 664", strokeWidth: 14, strokeLinecap: "round" },
          { d: "M 672 288 L 740 538", strokeWidth: 14, strokeLinecap: "round" },
        ],
        includeIslands: [4, 6, 18, 21, 26, 32, 33, 37, 43, 45, 46],
        pivot: P_NOTES,
        layer: "back",
      },
      {
        // Back-right fanned checklist sheet (+ bullets #16/#17, lines #11/#12/#15, and right-edge flecks).
        // Generous upper/right sky margin [672, 194] -> [954, 254] -> [918, 396] -> [898, 474] -> [868, 588]
        // captures 100% of the checklist border (staying left of tick #13 at x=923, y=409) with ZERO ghost line in base!
        name: "page-checklist",
        fromIsland: 0,
        polygon: [
          [672, 194],
          [954, 254],
          [918, 396],
          [898, 474],
          [872, 556],
          [836, 556],
          [768, 268],
          [670, 298],
        ],
        baseExcludePolygon: [
          [672, 194],
          [954, 254],
          [918, 396],
          [898, 474],
          [872, 556],
          [836, 556],
          [768, 268],
          [672, 298],
        ],
        slotClip: [
          [420, 60],
          [1080, 60],
          [1080, 652],
          [886, 650],
          [602, 634],
          [420, 634],
        ],
        attachPaths: [
          // Rest-hidden lower right & left borders tucked behind wire lever & page-diagram
          { d: "M 862 536 L 836 666", strokeWidth: 14, strokeLinecap: "round" },
          { d: "M 678 286 L 620 554", strokeWidth: 14, strokeLinecap: "round" },
        ],
        includeIslands: [11, 12, 14, 15, 16, 17, 24, 25, 30],
        pivot: P_CHECK,
        layer: "back",
      },
      {
        // Front-center diagram sheet (+ circle #5, triangle #3, lines #1/#2, fleck #41).
        // Captures its entire top-right corner [774, 262] down to [850, 540], plus rest-hidden right-edge
        // continuation behind WIRE_OCCLUDER and left-edge continuation behind LEFT_HAND_OCCLUDER.
        name: "page-diagram",
        fromIsland: 0,
        polygon: [
          [442, 348],
          [774, 262],
          [848, 536],
          [788, 638],
          [598, 632],
          [584, 704],
          [526, 706],
          [488, 578],
          [562, 558],
          [560, 504],
          [498, 488],
        ],
        baseExcludePolygon: [
          [444, 348],
          [774, 262],
          [848, 536],
          [888, 638],
          [788, 636],
          [598, 630],
          [582, 702],
          [526, 706],
          [490, 578],
          [562, 558],
          [560, 504],
          [498, 488],
        ],
        slotClip: [
          [260, 80],
          [1040, 80],
          [1040, 650],
          [892, 650],
          [600, 634],
          [570, 728],
          [260, 728],
        ],
        attachPaths: [
          // Rest-hidden right border segment behind the wire leg (revealed cleanly when wire lever opens)
          { d: "M 838 512 L 882 652", strokeWidth: 13.5, strokeLinecap: "round" },
          // Rest-hidden left border segment behind the left hand's gripping thumb
          { d: "M 484 472 L 516 594", strokeWidth: 14, strokeLinecap: "round" },
        ],
        includeIslands: [1, 2, 3, 5, 41],
        pivot: P_DIAG,
        layer: "back",
      },
      {
        // Left cuffed hand sweeping the front diagram sheet along a curved gathering arc() into the clip jaws.
        name: "left-hand",
        fromIsland: 0,
        polygon: [
          [144, 442],
          [440, 442],
          [444, 466],
          [506, 492],
          [568, 506],
          [568, 560],
          [492, 588],
          [512, 656],
          [440, 678],
          [240, 850],
          [144, 850],
        ],
        baseExcludePolygon: [
          [144, 442],
          [440, 442],
          [442, 466],
          [506, 492],
          [566, 506],
          [566, 560],
          [490, 586],
          [510, 656],
          [440, 678],
          [240, 850],
          [144, 850],
        ],
        includeIslands: [20, 29, 31, 38, 47],
        pivot: P_LEFT_GRIP,
        layer: "front",
      },
      {
        // Hinged U-shaped binder clip wire levers pivoting on the clip's top metal hinge lip at P_LEVER=[860, 650].
        // Exact pixel-scanned boundaries capture BOTH wire legs cleanly (left=[792..834], right=[898..950])
        // with matched-slope double-line rest-hidden stems tucked behind the stationary clip-rim slotClip!
        name: "wire-lever",
        fromIsland: 0,
        polygon: [
          [788, 642],
          [870, 480],
          [988, 480],
          [988, 534],
          [934, 540],
          [928, 608],
          [950, 652],
          [894, 650],
          [904, 594],
          [924, 532],
          [894, 536],
          [834, 644],
        ],
        baseExcludePolygon: [
          [790, 640],
          [870, 480],
          [988, 480],
          [988, 532],
          [934, 538],
          [928, 608],
          [948, 650],
          [894, 648],
          [904, 594],
          [924, 532],
          [894, 536],
          [834, 642],
        ],
        slotClip: [
          [600, 320],
          [1080, 320],
          [1080, 654],
          [952, 652],
          [788, 642],
          [600, 634],
        ],
        attachPaths: [
          // Matched-slope rest-hidden double-line left wire stem (-0.93 dx/dy) tucked below clip top lip
          { d: "M 796 638 L 748 690", strokeWidth: 10, strokeLinecap: "round" },
          { d: "M 822 640 L 774 692", strokeWidth: 10, strokeLinecap: "round" },
          // Matched-slope rest-hidden double-line right wire stem (-0.53 dx/dy) tucked below clip top lip
          { d: "M 908 646 L 878 702", strokeWidth: 10, strokeLinecap: "round" },
          { d: "M 936 648 L 906 704", strokeWidth: 10, strokeLinecap: "round" },
        ],
        pivot: P_LEVER,
        layer: "front",
      },
      {
        // Right cuffed hand pinching the wire lever arch at P_GRIP=[956, 566].
        name: "right-hand",
        fromIsland: 0,
        polygon: [
          [932, 534],
          [990, 514],
          [1308, 514],
          [1308, 916],
          [1120, 916],
          [948, 672],
          [928, 606],
        ],
        baseExcludePolygon: [
          [934, 536],
          [990, 514],
          [1308, 514],
          [1308, 916],
          [1120, 916],
          [950, 672],
          [930, 606],
        ],
        includeIslands: [9, 22, 23],
        pivot: P_GRIP,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    // Beat 1 (0–32%, 0..560ms): Right cuffed hand squeezes the hinged wire levers smoothly wide open (+13 deg),
    // holds them open while the 3 sheets gather, then springs softly closed (58–92%, 1020..1620ms) to clamp!
    const leverOpen = sum(
      go(1, { at: 0, dur: 560, ease: "soft" }),
      go(-0.92, { at: 1020, spring: SPRINGS.tactile, within: 600 })
    );
    const leverDeg = (ms) => 13.0 * leverOpen(ms);
    const leverTrack = { x: () => 0, y: () => 0, rotate: leverDeg };
    ctx.track("wire-lever", leverTrack, DURATION);

    // Right cuffed hand stays locked onto the moving wire arch at P_GRIP with a natural tactile pinch squeeze
    const gripRide = ridePoint(P_GRIP, P_LEVER, () => 0, () => 0, leverDeg);
    ctx.track(
      "right-hand",
      {
        x: gripRide.x,
        y: gripRide.y,
        rotate: (ms) => leverDeg(ms) * 0.82 - 3.2 * leverOpen(ms),
      },
      DURATION
    );

    // Beat 2a (22–68%, 380..1200ms): Front-center diagram sheet sweeps along a curved gathering arc()
    // clockwise (+12.5 deg) & seats cleanly (+24, +34) into the open binder clip jaws with airy paperDrag()!
    const diagArc = arc(24, 34, { bow: -20, at: 380, dur: 780, ease: "soft" });
    const diagRot = paperDrag(12.5, {
      dragDeg: -5.5,
      at: 380,
      dur: 940,
      spring: SPRINGS.gentle,
      flutterAmp: 1.8,
      flutterPeriod: 380,
    });
    const diagTrack = { x: diagArc.x, y: diagArc.y, rotate: diagRot };
    ctx.track("page-diagram", diagTrack, DURATION);

    // Left cuffed hand sweeps along the exact coupled gathering arc of `page-diagram`'s left grip
    // with organic wrist follow-through and gentle release at climax.
    const leftGripRide = ridePoint(P_LEFT_GRIP, P_DIAG, diagArc.x, diagArc.y, diagRot);
    const leftHandTrack = {
      x: leftGripRide.x,
      y: leftGripRide.y,
      rotate: sum(
        (ms) => diagRot(ms) * 0.52,
        wave({ amp: 1.2, period: 600, at: 980, dur: 640, fadeIn: 140, fadeOut: 320 })
      ),
    };
    ctx.track("left-hand", leftHandTrack, DURATION);

    // Beat 2b (25–72%, 430..1260ms): Back-left lined notes sheet fans boldly inward CW (+20.5 deg)
    // and seats smoothly into the jaws with staggered airy paperDrag() settle!
    const notesArc = arc(32, 44, { bow: -18, at: 430, dur: 800, ease: "soft" });
    const notesRot = paperDrag(20.5, {
      dragDeg: -7.5,
      at: 430,
      dur: 1000,
      spring: SPRINGS.gentle,
      flutterAmp: 2.4,
      flutterPeriod: 400,
    });
    const notesTrack = { x: notesArc.x, y: notesArc.y, rotate: notesRot };
    ctx.track("page-notes", notesTrack, DURATION);

    // Beat 2c (28–75%, 480..1310ms): Back-right checklist sheet fans boldly inward CCW (-15 deg)
    // and seats smoothly into the jaws with staggered airy paperDrag() settle!
    const checkArc = arc(-26, 42, { bow: -18, at: 480, dur: 800, ease: "soft" });
    const checkRot = paperDrag(-15.0, {
      dragDeg: 6.5,
      at: 480,
      dur: 1000,
      spring: SPRINGS.gentle,
      flutterAmp: 2.2,
      flutterPeriod: 420,
    });
    ctx.track("page-checklist", { x: checkArc.x, y: checkArc.y, rotate: checkRot }, DURATION);

    // Mount dynamic theme-agnostic opaque masks so front sheets, notes sheet, left hand, and wire loop cleanly occlude layers behind them
    const notesMasks = wrapActorWithMask(stage, "page-notes", [
      { pivot: P_DIAG, polygon: DIAG_OCCLUDER },
      { pivot: P_LEFT_GRIP, polygon: LEFT_HAND_OCCLUDER },
    ]);
    if (notesMasks.length === 2) {
      ctx.track(notesMasks[0], diagTrack, DURATION);
      ctx.track(notesMasks[1], leftHandTrack, DURATION);
    }

    const checkMasks = wrapActorWithMask(stage, "page-checklist", [
      { pivot: P_DIAG, polygon: DIAG_OCCLUDER },
      { pivot: P_NOTES, polygon: NOTES_OCCLUDER },
      { pivot: P_LEVER, polygon: WIRE_OCCLUDER },
    ]);
    if (checkMasks.length === 3) {
      ctx.track(checkMasks[0], diagTrack, DURATION);
      ctx.track(checkMasks[1], notesTrack, DURATION);
      ctx.track(checkMasks[2], leverTrack, DURATION);
    }

    const diagMasks = wrapActorWithMask(stage, "page-diagram", [
      { pivot: P_LEFT_GRIP, polygon: LEFT_HAND_OCCLUDER },
      { pivot: P_LEVER, polygon: WIRE_OCCLUDER },
    ]);
    if (diagMasks.length === 2) {
      ctx.track(diagMasks[0], leftHandTrack, DURATION);
      ctx.track(diagMasks[1], leverTrack, DURATION);
    }

    // Beat 3 (58–94%, 1040..1650ms): Three bold emphasis ticks burst sequentially outward
    // along curved radial arcs as the wire levers clamp softly shut onto the aligned stack!
    const tickSpecs = [
      { name: "tick-left", at: 1040, dx: -16, dy: -46, rot: -14 },
      { name: "tick-mid", at: 1140, dx: 24, dy: -48, rot: 8 },
      { name: "tick-right", at: 1240, dx: 48, dy: -24, rot: 16 },
    ];
    for (const tk of tickSpecs) {
      const burst = arc(tk.dx, tk.dy, { bow: -10, at: tk.at, dur: 460, spring: SPRINGS.brisk, within: 480 });
      ctx.track(
        tk.name,
        {
          x: burst.x,
          y: burst.y,
          rotate: go(tk.rot, { at: tk.at, spring: SPRINGS.brisk, within: 480 }),
          opacity: keys(
            [
              [0, 1],
              [tk.at - 20, 1],
              [tk.at + 30, 0.74],
              [tk.at + 160, 1],
              [DURATION, 1],
            ],
            "out"
          ),
        },
        DURATION
      );
    }
  },
};
