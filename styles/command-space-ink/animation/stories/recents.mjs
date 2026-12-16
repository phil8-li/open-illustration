import { SPRINGS, arc, go, swing, followThrough, keys, sum } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1660;

const FOLDER_PIVOT = [755, 625];
const BOOKMARK_PIVOT = [504, 412];

let recentsRigUid = 0;

// Closed midline contour of the front tabbed folder cover in recents-v3.svg so t=0ms changes zero
// pixels while dynamically occluding the stationary middle folder behind the lifted front folder
// in both light and dark modes.
const FRONT_FOLDER_OCCLUDER = [
  [365, 456],
  [460, 441],
  [485, 405],
  [538, 405],
  [556, 426],
  [746, 384],
  [768, 336],
  [875, 316],
  [930, 440],
  [1036, 868],
  [1022, 882],
  [452, 956],
  [434, 944],
  [365, 476],
];

// Brush-matched continuation of the middle folder's right edge & bottom corner hidden strictly inside
// FRONT_FOLDER_OCCLUDER at t=0ms (0.00% rest delta, zero severed lines as the front folder lifts).
const MIDDLE_FOLDER_CONTINUATIONS = [
  { d: "M 712 380 L 784 806 Q 786 822 768 825 L 420 872", width: 19 },
];

// Midline interior silhouette of the hanging notched silk ribbon so the front folder's top-rim
// continuation stays 100% hidden behind the ribbon at t=0ms and reveals seamlessly on whichever side
// the ribbon swings clear during its 3-cycle damped pendulum.
const RIBBON_OCCLUDER = [
  [468, 414],
  [542, 410],
  [562, 534],
  [525, 504],
  [486, 540],
];

/** Append hidden middle-folder continuations into base and attach a moving occlusion mask to baseLayer. */
function mountFolderOcclusion(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector("defs");
  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const baseInner = baseMover?.firstElementChild;
  if (!doc || !defs || !baseLayer || !baseInner) return null;

  if (!baseInner.querySelector("[data-mid-folder-ext]")) {
    for (const seg of MIDDLE_FOLDER_CONTINUATIONS) {
      const p = doc.createElementNS(SVG_NS, "path");
      p.setAttribute("data-mid-folder-ext", "true");
      p.setAttribute("d", seg.d);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", String(seg.width));
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      baseInner.append(p);
    }
  }

  const id = `oi-recents-occ-${++recentsRigUid}`;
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
  outer.setAttribute("transform", `translate(${FOLDER_PIVOT[0]}, ${FOLDER_PIVOT[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-FOLDER_PIVOT[0]}, ${-FOLDER_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", FRONT_FOLDER_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");

  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);
  baseLayer.setAttribute("mask", `url(#${id})`);
  return mover;
}

/**
 * Mask the front folder's top-rim continuation in front-folder's local space using a moving
 * ribbon-interior silhouette pivoted at BOOKMARK_PIVOT so the folder rim stays unbroken beneath
 * the swinging silk ribbon without poking through the ribbon in light or dark mode.
 */
function mountRibbonOcclusion(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector("defs");
  const folderMover = stage.actors.get("front-folder");
  const folderInner = folderMover?.firstElementChild;
  if (!doc || !defs || !folderInner) return null;

  const ribbonOuter = folderInner.querySelector('[data-actor="bookmark-ribbon"]');
  const folderContent = [...folderInner.children].filter((node) => node !== ribbonOuter);
  if (!folderContent.length) return null;

  const id = `oi-recents-rib-${++recentsRigUid}`;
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
  outer.setAttribute("transform", `translate(${BOOKMARK_PIVOT[0]}, ${BOOKMARK_PIVOT[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-BOOKMARK_PIVOT[0]}, ${-BOOKMARK_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", RIBBON_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");

  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);

  const maskedGroup = doc.createElementNS(SVG_NS, "g");
  maskedGroup.setAttribute("mask", `url(#${id})`);
  for (const node of folderContent) maskedGroup.append(node);
  if (ribbonOuter) folderInner.insertBefore(maskedGroup, ribbonOuter);
  else folderInner.append(maskedGroup);
  return mover;
}

export default {
  key: "ink/recents",
  style: "ink",
  name: "recents",
  id: "A12",
  title: "Pick up where you left off",
  src: "artwork/recents-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "All moving elements exist in the brush-pen artwork: the front tabbed project folder with cuffed hand, the child notched silk ribbon bookmark mounted hierarchically at the top fold, and two finger emphasis ticks above the tab. No added marks are needed.",
  means:
    "Cuffed hand gripping the front bookmarked folder in a three-folder stack: the hand slides the front folder upward and forward along a graceful lifted arc while the child silk ribbon lags and swings freely on a 3-cycle pendulum.",
  says:
    "Cuffed hand grasps the front tabbed folder and slides it decisively upward and forward along a graceful lifted arc clear of the two stationary back folders while its child notched silk ribbon bookmark lags backward from inertia and swings freely across a silky 3-cycle damped pendulum as finger ticks bloom.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three-folder stack, notched ribbon bookmark, and returning hand stay clear with motion off.",
  beats: [
    { at: 0, label: "Cuffed hand grasps the front tabbed folder and lifts it decisively upward and forward (~128 units + 9° lift) along a graceful curved arc clear of the stationary back folders" },
    { at: 55, label: "Child notched silk ribbon bookmark (parent: front-folder) lags backward from launch inertia and swings freely across a silky 3-cycle damped pendulum (peak 22°, decaying through 92% of the clock, L-52)" },
    { at: 240, label: "Two bold finger emphasis ticks above the folder tab bloom radially outward and hold cleanly while hovered" },
  ],
  rig: {
    actors: [
      { name: "tab-tick-left", islands: [6], pivot: [744, 269], layer: "front" },
      { name: "tab-tick-right", islands: [7], pivot: [782, 244], layer: "front" },
    ],
    cuts: [
      {
        name: "front-folder",
        fromIsland: 0,
        // Carves the entire front tabbed folder + cuffed hand cleanly from island #0, separating
        // strictly along the middle-folder junction (712, 378) and bottom-left junction (420, 872),
        // with a keyhole cutout below y=416 handing the hanging silk ribbon tail to bookmark-ribbon.
        polygon: [
          [840, 0],
          [1448, 0],
          [1448, 1086],
          [410, 1086],
          [424, 965],
          [420, 882],
          [420, 864],
          [352, 480],
          [354, 448],
          [432, 434],
          [452, 386],
          [536, 378],
          [562, 404],
          [712, 378],
          [736, 374],
          [754, 330],
          [770, 314],
          [840, 295],
          [840, 0],
          // Keyhole cutout excluding hanging notched ribbon tail below y=416 (x=456..576)
          [558, 416],
          [458, 416],
          [466, 560],
          [576, 560],
          [558, 416],
        ],
        baseExcludePolygon: [
          [840, 0],
          [1448, 0],
          [1448, 1086],
          [410, 1086],
          [424, 965],
          [420, 882],
          [420, 864],
          [352, 480],
          [354, 448],
          [432, 434],
          [452, 386],
          [536, 378],
          [562, 404],
          [712, 378],
          [736, 374],
          [754, 330],
          [770, 314],
          [840, 295],
        ],
        includeIslands: [
          1, 2, 3, 4, 5, 9, 11, 12, 13, 14, 18, 19, 20, 22, 25, 27, 28, 29, 30, 32, 33, 34, 35, 37, 38,
        ],
        // Rest-hidden top-rim continuation behind RIBBON_OCCLUDER so the folder rim stays unbroken
        // as the silk ribbon swings ±22° across the top edge.
        attachPaths: [
          { d: "M 464 441 L 556 425", strokeWidth: 16 },
        ],
        pivot: FOLDER_PIVOT,
        layer: "front",
      },
      {
        name: "bookmark-ribbon",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "front-folder",
        polygon: [
          [458, 416],
          [558, 416],
          [576, 560],
          [466, 560],
        ],
        // Brush-matched shoulder caps tucked strictly inside the ribbon top fold so ±22° swing
        // stays completely seam-free at the hinge.
        attachPaths: [
          { d: "M 472 426 L 468 402", strokeWidth: 14 },
          { d: "M 541 422 L 537 398", strokeWidth: 14 },
        ],
        pivot: BOOKMARK_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    const folderOccMover = mountFolderOcclusion(stage);
    const ribbonOccMover = mountRibbonOcclusion(stage);

    // Beat 1 (0ms..960ms = 0..58%): Cuffed hand slides the front tabbed folder decisively upward &
    // forward along a graceful lifted arc() (~126u travel, +7° lift, bow +32 upward) with natural human weight.
    const folderPullSpring = { freq: 1.25, zeta: 0.84 };
    const folderArc = arc(66, -106, { bow: 32, at: 0, dur: 880, spring: folderPullSpring, within: 980 });
    const folderTracks = {
      x: folderArc.x,
      y: folderArc.y,
      rotate: go(7.2, { at: 0, spring: folderPullSpring, within: 980 }),
    };

    ctx.track("front-folder", folderTracks, DURATION);
    if (folderOccMover) ctx.track(folderOccMover, folderTracks, DURATION);

    // Beat 2 (55ms..1535ms = ~92% of clock, L-52): Child notched silk ribbon bookmark (mounted via
    // `parent: "front-folder"` at BOOKMARK_PIVOT) lags backward from launch inertia (+22° clockwise
    // swing toward the left edge!) and decays gracefully across a silky 3-cycle damped pendulum,
    // settling into an organic gravity-draped rest angle (-4° relative to the +9° tilted folder).
    const ribbonTracks = {
      rotate: sum(
        swing({ peak: 22, period: 490, decay: 0.56, cycles: 3.0, at: 55 }),
        followThrough(-4, { at: 90, lag: 110, freq: 1.35, zeta: 0.72, within: 1320 })
      ),
    };

    ctx.track("bookmark-ribbon", ribbonTracks, DURATION);
    if (ribbonOccMover) ctx.track(ribbonOccMover, ribbonTracks, DURATION);

    // Beat 3 (240ms..1180ms): Two finger emphasis ticks bloom crisply outward along curved arcs above
    // the lifted folder tab and hold cleanly while hovered.
    const leftTickArc = arc(-34, -84, { bow: -14, at: 240, dur: 640, spring: SPRINGS.tactile, within: 840 });
    ctx.track(
      "tab-tick-left",
      {
        x: leftTickArc.x,
        y: leftTickArc.y,
        rotate: go(-16, { at: 240, spring: SPRINGS.tactile, within: 840 }),
        opacity: keys([[0, 1], [220, 1], [260, 0.78], [390, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    const rightTickArc = arc(44, -92, { bow: 16, at: 310, dur: 640, spring: SPRINGS.tactile, within: 840 });
    ctx.track(
      "tab-tick-right",
      {
        x: rightTickArc.x,
        y: rightTickArc.y,
        rotate: go(14, { at: 310, spring: SPRINGS.tactile, within: 840 }),
        opacity: keys([[0, 1], [290, 1], [330, 0.76], [460, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );
  },
};
