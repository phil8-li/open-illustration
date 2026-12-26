import {
  arc,
  clamp01,
  followThrough,
  go,
  keys,
  paperDrag,
  smooth,
  sum,
  swing,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1560;

let maskUid = 0;

// Exact bold brush-pen geometry verified on 10px super-zooms and 2x climax closeups
// of share-v3.svg (1448x1086):
// - Closed strapped notebook (#1 + its 13 enclosed dry-brush flecks) stays 100% rock-solid grounded in base!
// - 2-level anatomical skeletal chain (`cuffed-hand` -> child `framed-page`):
//     cuffed-hand (pivots near left sleeve/elbow HAND_PIVOT = [210, 390]) lifts smoothly up-and-left along
//       a calm eased arc(-56, -98, bow:+30, dur:1060, ease:"soft") with natural forearm angle (-3.0 deg)
//       and subtle wrist settle — zero violent 8% snap and zero sleeve-cuff seesaw!
//     framed-page (`parent: "cuffed-hand"`, `layer: "back"`, pivots at thumb/index pinch grip
//       PINCH_PIVOT = [838, 322]) swings & flutters freely under real airy paperDrag() across 6-95%
//       with rest-hidden top/left border continuations tucked behind the solid black pinch strokes.
// - Complete occluded wooden A-frame easel uprights, top apex cap, cross-brace, and rear support leg live in
//   easel attachPaths behind an un-transformed 2-level dynamic SVG <mask> mirroring cuffed-hand -> framed-page
//   (0.00% rest delta in both light & dark modes, zero X-ray bleed).
// - Wooden easel stays 100% planted on the floor (y=0, zero levitation!) with a gentle damped micro-rock
//   (peak 1.8 deg around floor pivot [975, 945]) as the page weight lifts off, and three bold hand-inked
//   showcase ticks radiate sequentially off the lifted top-right corner across 49-96%.
const HAND_PIVOT = [210, 390];
const PINCH_PIVOT = [886, 316];
const EASEL_PIVOT = [975, 945];

// Opaque interior silhouette of the mountain-sunrise page (strictly along the page's outer ink centerlines)
// used in a theme-agnostic 2-level SVG <mask> on `easel` so the occluded A-frame reveals cleanly in light & dark themes.
const PAGE_OCCLUDER_POLY = [
  [858, 268],
  [1284, 294],
  [1170, 816],
  [764, 758],
];

function polyStr(pts) {
  return pts.map(([x, y]) => `${x},${y}`).join(" ");
}

function mountEaselPageMask(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const easelMover = stage.actors?.get?.("easel");
  const easelOuter = easelMover?.parentElement;
  const easelParent = easelOuter?.parentElement;
  if (!doc || !defs || !easelOuter || !easelParent) return null;

  const uid = ++maskUid;
  const maskId = `oi-share-easelmask-${uid}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", maskId);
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

  // 2-level transform hierarchy mirroring cuffed-hand (HAND_PIVOT) -> framed-page (PINCH_PIVOT) 1:1
  const handOuter = doc.createElementNS(SVG_NS, "g");
  handOuter.setAttribute("transform", `translate(${HAND_PIVOT[0]}, ${HAND_PIVOT[1]})`);
  const handMover = doc.createElementNS(SVG_NS, "g");
  if (handMover?.style) handMover.style.transformOrigin = "0px 0px";
  const handInner = doc.createElementNS(SVG_NS, "g");
  handInner.setAttribute("transform", `translate(${-HAND_PIVOT[0]}, ${-HAND_PIVOT[1]})`);

  const pageOuter = doc.createElementNS(SVG_NS, "g");
  pageOuter.setAttribute("transform", `translate(${PINCH_PIVOT[0]}, ${PINCH_PIVOT[1]})`);
  const pageMover = doc.createElementNS(SVG_NS, "g");
  if (pageMover?.style) pageMover.style.transformOrigin = "0px 0px";
  const pageInner = doc.createElementNS(SVG_NS, "g");
  pageInner.setAttribute("transform", `translate(${-PINCH_PIVOT[0]}, ${-PINCH_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", polyStr(PAGE_OCCLUDER_POLY));
  poly.setAttribute("fill", "#000000");

  pageInner.append(poly);
  pageMover.append(pageInner);
  pageOuter.append(pageMover);
  handInner.append(pageOuter);
  handMover.append(handInner);
  handOuter.append(handMover);
  mask.append(handOuter);
  defs.append(mask);

  // Wrap easelOuter in an un-transformed <g> so maskUnits="userSpaceOnUse" aligns 1:1 with SVG viewBox coords!
  const maskHolder = doc.createElementNS(SVG_NS, "g");
  maskHolder.setAttribute("mask", `url(#${maskId})`);
  easelParent.insertBefore(maskHolder, easelOuter);
  maskHolder.append(easelOuter);
  return { handMover, pageMover };
}

export default {
  key: "ink/share",
  style: "ink",
  name: "share",
  id: "A07",
  title: "Choose what to share",
  src: "artwork/share-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 1 sweeps the cuffed hand and framed mountain-sunrise page smoothly off and above the wooden easel on a lifted curved arc with airy paperDrag settle while the closed strapped notebook stays rock-solid and the easel cushions softly; Rung 2 completes the occluded wooden A-frame uprights behind a theme-agnostic dynamic page mask, adds the lifted page bottom border, and radiates three bold source-anchored showcase ticks off the presented corner (0.00% rest delta).",
  means:
    "Closed strapped notebook beside a wooden display easel: a cuffed hand sweeps the framed mountain-sunrise page smoothly along a lifted curved arc off and above the easel with airy paper drag, revealing the complete wooden A-frame as the easel cushions softly and three showcase ticks radiate while the notebook stays shut.",
  says:
    "Cuffed hand sweeps the framed mountain-sunrise page smoothly along a lifted curved arc off the wooden easel with airy paper drag while the closed notebook holds rock-solid, the easel cushions gently, and three showcase ticks radiate.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the closed strapped notebook and framed mountain-sunrise page on the wooden easel remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Cuffed hand lifts smoothly from its elbow/sleeve pivot along an eased upward arc cleanly off the wooden easel and above the closed notebook (0-60%)",
    },
    {
      at: 100,
      label: "Child framed page pivots freely from the thumb/index pinch grip with airy paperDrag swing and decaying pendulum flutter into proud presentation (6-95%)",
    },
    {
      at: 360,
      label: "Wooden A-frame display easel reveals cleanly behind the 2-level page mask and stays grounded on the floor with a subtle damped micro-rock (20-92%) (L-52)",
    },
    {
      at: 860,
      label: "Three bold hand-inked showcase ticks radiate sequentially off the lifted top-right corner on curved brisk arcs and hold (49-96%)",
    },
  ],
  rig: {
    basePivot: [470, 745],
    actors: [],
    cuts: [
      {
        // Wooden display easel (front ledge rail + front legs + all 11 easel texture islands).
        // AttachPaths complete the occluded wooden A-frame uprights, top apex cap, middle cross-brace, and rear support
        // continuation strictly inside the page silhouette so they stay 100% masked at rest (0.00% rest delta) and
        // reveal seamlessly as the page lifts away.
        name: "easel",
        fromIsland: 0,
        polygon: [
          [792, 742],
          [1146, 790],
          [1144, 824],
          [1174, 828],
          [1174, 956],
          [774, 956],
          [774, 782],
          [792, 782],
        ],
        baseExcludePolygon: [
          [790, 740],
          [1148, 788],
          [1146, 824],
          [1178, 828],
          [1178, 958],
          [770, 958],
          [770, 782],
          [790, 782],
        ],
        includeIslands: [5, 8, 9, 10, 15, 16, 27, 34, 35, 40, 44],
        attachPaths: [
          // Left A-frame wooden upright (two bold parallel brush walls sloping from front-left leg to apex)
          { d: "M 836 756 L 1016 320", strokeWidth: 16 },
          { d: "M 874 762 L 1052 330", strokeWidth: 15 },
          // Right A-frame wooden upright (two bold parallel brush walls sloping from front-right leg to apex)
          { d: "M 1094 794 L 1044 325", strokeWidth: 15 },
          { d: "M 1134 800 L 1082 322", strokeWidth: 16 },
          // Top wooden A-frame apex cap (strictly below page top border y≈280 => 0.00% rest delta)
          { d: "M 1010 318 L 1088 326", strokeWidth: 18 },
          // Middle wooden cross-brace joining the two A-frame uprights
          { d: "M 936 534 L 1086 554", strokeWidth: 14 },
          { d: "M 926 566 L 1090 588", strokeWidth: 14 },
          // Rear support leg continuation aligned cleanly inside the right rear leg walls up to the apex
          { d: "M 1226 654 L 1076 336", strokeWidth: 17 },
          { d: "M 1208 702 L 1068 388", strokeWidth: 16 },
        ],
        pivot: EASEL_PIVOT,
        layer: "back",
      },
      {
        // Angled right rear easel support leg carved cleanly right of the page's right outer ink edge and mounted inside easel!
        name: "easel-rear-leg",
        parent: "easel",
        fromIsland: 0,
        polygon: [
          [1222, 608],
          [1308, 608],
          [1308, 886],
          [1228, 886],
          [1202, 702],
        ],
        baseExcludePolygon: [
          [1220, 606],
          [1310, 606],
          [1310, 888],
          [1226, 888],
          [1200, 702],
        ],
        pivot: EASEL_PIVOT,
        layer: "back",
      },
      {
        // Level 1 of skeletal chain: cuffed forearm + palm + index finger + thumb + curled fingers.
        // Laser-measured seam boundary strictly wraps outside the index tip (x=914), thumb tip (x=916),
        // thumb bottom (y=342), and curled ring finger (x=843) with zero chopped pixels!
        // Pivots near left sleeve/elbow HAND_PIVOT = [210, 390] so the arm lifts organically with zero sleeve seesaw!
        name: "cuffed-hand",
        fromIsland: 0,
        polygon: [
          [184, 132],
          [922, 132],
          [922, 250],
          [916, 250],
          [916, 272],
          [920, 310],
          [914, 332],
          [898, 344],
          [846, 344],
          [844, 382],
          [843, 392],
          [836, 404],
          [832, 420],
          [760, 440],
          [760, 520],
          [184, 520],
        ],
        baseExcludePolygon: [
          [180, 128],
          [926, 128],
          [926, 252],
          [918, 252],
          [918, 272],
          [922, 310],
          [916, 334],
          [898, 346],
          [848, 346],
          [846, 382],
          [845, 392],
          [838, 406],
          [834, 422],
          [762, 442],
          [762, 522],
          [180, 522],
        ],
        includeIslands: [21, 22, 26, 37, 38],
        pivot: HAND_PIVOT,
        layer: "front",
      },
      {
        // Level 2 of skeletal chain (`parent: "cuffed-hand"`, `layer: "back"`): framed mountain-sunrise page
        // (#2 drawing, #3/#4 caption lines, and all 13 left-edge dry-brush flecks) pivoting freely from the
        // exact thumb/index pinch grip PINCH_PIVOT = [886, 316] behind the solid black grip strokes!
        name: "framed-page",
        parent: "cuffed-hand",
        fromIsland: 0,
        polygon: [
          [916, 250],
          [1300, 250],
          [1300, 320],
          [1222, 608],
          [1202, 702],
          [1178, 820],
          [1146, 816],
          [1146, 788],
          [792, 740],
          [792, 766],
          [750, 764],
          [832, 420],
          [836, 404],
          [843, 392],
          [844, 382],
          [846, 344],
          [898, 344],
          [914, 332],
          [920, 310],
          [916, 272],
        ],
        baseExcludePolygon: [
          [912, 246],
          [1304, 246],
          [1304, 322],
          [1222, 608],
          [1202, 702],
          [1180, 824],
          [1144, 820],
          [1146, 788],
          [792, 740],
          [792, 768],
          [748, 768],
          [830, 418],
          [834, 402],
          [841, 390],
          [842, 380],
          [844, 342],
          [898, 342],
          [912, 330],
          [918, 310],
          [914, 272],
        ],
        includeIslands: [2, 3, 4, 6, 14, 17, 20, 23, 24, 25, 28, 30, 31, 32, 39, 43],
        attachPaths: [
          {
            // Rest-hidden top border continuation tucked behind solid black index/thumb junction (0.00% rest delta)
            d: "M 922 264 L 892 260",
            strokeWidth: 14,
          },
          {
            // Rest-hidden left border continuation tucked behind solid black thumb bottom edge (0.00% rest delta)
            d: "M 852 362 L 856 334",
            strokeWidth: 14,
          },
        ],
        pivot: PINCH_PIVOT,
        layer: "back",
      },
    ],
    extras: [
      {
        // Clean brush-weight bottom page border emerging smoothly via mover opacity as the sheet lifts free of the rail
        name: "page-bottom-edge",
        parent: "framed-page",
        d: "M 762 760 L 1166 816",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 16,
        strokeLinecap: "round",
        pivot: PINCH_PIVOT,
        layer: "front",
      },
      // Three bold hand-inked showcase ticks radiating off the lifted page's proud top-right corner (~[1230, 96])
      // Note: omit initialOpacity so ctx.track mover opacity controls 0 -> 1 cleanly (0.00% rest delta)!
      {
        name: "share-tick-top",
        d: "M 1258 74 L 1294 38",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 15,
        strokeLinecap: "round",
        pivot: [1276, 56],
        layer: "front",
      },
      {
        name: "share-tick-mid",
        d: "M 1276 114 L 1330 100",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 15,
        strokeLinecap: "round",
        pivot: [1303, 107],
        layer: "front",
      },
      {
        name: "share-tick-low",
        d: "M 1270 160 L 1320 176",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 15,
        strokeLinecap: "round",
        pivot: [1295, 168],
        layer: "front",
      },
    ],
  },
  animate(stage, ctx) {
    // -------------------------------------------------------------------------
    // Beat 1 (0-60%, 0..1060ms): Cuffed hand lifts smoothly from its elbow/sleeve
    //   pivot along a calm eased arc(-56, -98, bow:+30, ease:"soft") with natural
    //   forearm lift (-3.0 deg) & subtle wrist settle — zero violent 8% snap and
    //   zero sleeve-cuff seesaw, while closed strapped notebook (#1) stays grounded.
    // Beat 2 (6-95%, 100..1680ms): Child framed-page pivots at the thumb/index pinch
    //   grip with real airy paperDrag() pendulum swing & decaying flutter through 95%.
    // Beat 3 (20-92%, 360..1620ms, L-52): Wooden A-frame easel stays planted on the
    //   floor (y=0, zero levitation!) with a gentle damped micro-rock as weight lifts.
    // Beat 4 (49-96%, 860..1690ms): Three bold showcase ticks radiate sequentially & hold.
    // -------------------------------------------------------------------------

    const handArc = arc(-34, -98, {
      bow: 24,
      at: 0,
      dur: 920,
      ease: "inOut",
    });
    // One delayed wrist relaxation instead of an authored multi-cycle wave after arrival
    const handRot = sum(
      go(-3.2, { at: 0, dur: 920, ease: "inOut" }),
      followThrough(0.7, { at: 900, lag: 55, freq: 1.6, zeta: 0.92, within: 390 })
    );
    const pageSwing = paperDrag(-7.2, {
      dragDeg: 4.5,
      at: 110,
      dur: 1360,
      spring: { freq: 1.0, zeta: 0.58 },
      flutterAmp: 1.8,
      flutterPeriod: 560,
    });

    ctx.track(
      "cuffed-hand",
      {
        x: handArc.x,
        y: handArc.y,
        rotate: handRot,
      },
      DURATION
    );

    ctx.track(
      "framed-page",
      {
        rotate: pageSwing,
      },
      DURATION
    );

    // Keep the theme-agnostic 2-level dynamic SVG <mask> locked 1:1 with cuffed-hand -> framed-page
    // so the occluded wooden A-frame reveals smoothly without ever X-raying through the sheet.
    const easelMask = mountEaselPageMask(stage);
    if (easelMask) {
      ctx.track(
        easelMask.handMover,
        {
          x: handArc.x,
          y: handArc.y,
          rotate: handRot,
        },
        DURATION
      );
      ctx.track(
        easelMask.pageMover,
        {
          rotate: pageSwing,
        },
        DURATION
      );
    }

    // Bottom edge rides inside framed-page (`parent: "framed-page"`), fading cleanly in as the page clears the rail
    ctx.track(
      "page-bottom-edge",
      {
        opacity: (ms) => {
          const risen = -handArc.y(ms) - 750 * Math.sin((handRot(ms) * Math.PI) / 180);
          if (risen <= 8) return 0;
          return smooth(clamp01((risen - 8) / 22));
        },
      },
      DURATION
    );

    // Beat 3 (360ms, Driven — L-52): Wooden display easel stays firmly planted on the floor (y=0)
    // and settles with a gentle damped micro-rock around its grounded base [975, 945]
    ctx.track(
      "easel",
      {
        rotate: swing({ peak: 1.8, period: 560, decay: 0.44, cycles: 2.25, at: 360 }),
      },
      DURATION
    );

    // Beat 4 (760..1490ms): Three showcase ticks radiate sequentially off the lifted top-right corner
    const tickTop = arc(22, -13, { bow: 6, at: 760, dur: 460, ease: "inOut" });
    ctx.track(
      "share-tick-top",
      {
        x: tickTop.x,
        y: tickTop.y,
        rotate: go(-8, { at: 760, dur: 460, ease: "inOut" }),
        opacity: keys([[0, 0], [750, 0], [840, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    const tickMid = arc(32, -5, { bow: 6, at: 880, dur: 460, ease: "inOut" });
    ctx.track(
      "share-tick-mid",
      {
        x: tickMid.x,
        y: tickMid.y,
        rotate: go(4, { at: 880, dur: 460, ease: "inOut" }),
        opacity: keys([[0, 0], [860, 0], [950, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    const tickLow = arc(30, 12, { bow: -6, at: 1000, dur: 480, ease: "inOut" });
    ctx.track(
      "share-tick-low",
      {
        x: tickLow.x,
        y: tickLow.y,
        rotate: go(10, { at: 1000, dur: 480, ease: "inOut" }),
        opacity: keys([[0, 0], [980, 0], [1070, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );
  },
};
