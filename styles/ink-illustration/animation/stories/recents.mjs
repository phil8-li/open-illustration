import {
  SPRINGS,
  poisedArc,
  settle,
  swing,
  followThrough,
  sum,
} from "../../../../animation/engine/physics.mjs";
import { mountOccluder, mountSelfArtMask } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1520;

const FOLDER_PIVOT = [755, 625];
const BOOKMARK_PIVOT = [504, 412];
const TICK_SPRING = { freq: 1.35, zeta: 0.9 };

// Closed midline contour of the front tabbed folder cover in recents-v3.svg so t=0ms changes zero
// pixels while dynamically occluding the stationary middle folder behind the lifted front folder.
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
// continuation stays 100% hidden behind the ribbon at t=0ms and reveals seamlessly as it swings.
const RIBBON_OCCLUDER = [
  [468, 414],
  [542, 410],
  [562, 534],
  [525, 504],
  [486, 540],
];

function appendMiddleFolderContinuations(stage) {
  const doc = stage.svg?.ownerDocument;
  const baseInner = stage.frames?.get?.("base")?.inner ?? stage.actors?.get?.("base")?.firstElementChild;
  if (!doc || !baseInner || baseInner.querySelector("[data-mid-folder-ext]")) return;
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

/** Couple a tab emphasis tick rigidly to the lifting front folder + quiet local outward breath (steady opacity 1). */
function coupledTabTick(pivot, fx, fy, frot, { bloomX, bloomY, tiltDeg, at, within = 760 }) {
  const rx = pivot[0] - FOLDER_PIVOT[0];
  const ry = pivot[1] - FOLDER_PIVOT[1];
  const bx = settle(bloomX, { from: 0, at, spring: TICK_SPRING, within });
  const by = settle(bloomY, { from: 0, at, spring: TICK_SPRING, within });
  const bt = settle(tiltDeg, { from: 0, at, spring: TICK_SPRING, within });
  return {
    x: (ms) => {
      const rad = (frot(ms) * Math.PI) / 180;
      return fx(ms) + rx * (Math.cos(rad) - 1) - ry * Math.sin(rad) + bx(ms);
    },
    y: (ms) => {
      const rad = (frot(ms) * Math.PI) / 180;
      return fy(ms) + rx * Math.sin(rad) + ry * (Math.cos(rad) - 1) + by(ms);
    },
    rotate: (ms) => frot(ms) * 0.4 + bt(ms),
  };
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
    "All moving elements exist in the brush-pen artwork: the front tabbed project folder with cuffed hand, the child notched silk ribbon bookmark mounted hierarchically at the top fold, and two finger emphasis ticks coupled above the tab. Rest-hidden middle-folder and top-rim continuations preserve depth cleanly in both themes.",
  means:
    "Cuffed hand gripping the front bookmarked folder in a three-folder stack: the hand extracts the front folder upward and forward along a smooth progress-coupled curved arc (+7.2° presentation tilt) while the child silk ribbon lags from inertia and settles into gravity-draped stillness.",
  says:
    "Cuffed hand smoothly extracts the front tabbed folder clear of the stationary stack along a progress-coupled curved arc (+7.2° lift) while its child notched silk ribbon trails with realistic cloth drag and settles calmly as the coupled tab ticks breathe outward.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three-folder stack, notched ribbon bookmark, and returning hand stay clear with motion off.",
  beats: [
    { at: 0, label: "Weighted folder extraction (0–60%): cuffed hand lifts the front tabbed folder smoothly upward and forward (~125u along a progress-coupled curved arc, zero sideways hook) revealing the stationary middle folder behind it" },
    { at: 70, label: "Silk ribbon follow-through (5–88%): child notched ribbon bookmark (parent: front-folder) lags backward from inertia (+16.5°), completes one soft counter-swing, and settles smoothly into a -3.8° gravity drape" },
    { at: 180, label: "Presentation turn & coupled ticks (12–78%): wrist finishes a +7.2° reading tilt as both tab ticks ride cleanly with the lifted tab and breathe ~16u outward at steady opacity" },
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
    appendMiddleFolderContinuations(stage);
    const folderOcc = mountOccluder(stage, {
      name: "front-folder-over-stack",
      targets: [{ layer: "base" }],
      pivot: FOLDER_PIVOT,
      polygon: FRONT_FOLDER_OCCLUDER,
    });
    const ribbonOcc = mountSelfArtMask(stage, "front-folder", {
      name: "ribbon-over-rim",
      pivot: BOOKMARK_PIVOT,
      polygon: RIBBON_OCCLUDER,
    });

    // Beat 1 (0..920 ms): Progress-coupled poised arc (zero linear-bow launch hook or sideways catch-up!).
    // Extraction leads immediately; presentation tilt (+7.2°) trails by 110 ms for organic wrist follow-through.
    const folderArc = poisedArc(66, -106, { bow: 18, at: 0, within: 920, spring: SPRINGS.poised });
    const folderRot = settle(7.2, { from: 0, at: 110, spring: { freq: 1.12, zeta: 0.9 }, within: 940 });
    const folderTracks = {
      x: folderArc.x,
      y: folderArc.y,
      rotate: folderRot,
    };

    ctx.track("front-folder", folderTracks, DURATION);
    if (folderOcc?.mover) ctx.track(folderOcc.mover, folderTracks, DURATION);

    // Beat 2 (70..1340 ms): Realistic damped silk cloth drag — one dominant lag deflection (+16.5°),
    // one gentler recovery swing (decay 0.34, 1.75 cycles), and calm gravity-aligned drape (-3.8°).
    const ribbonTracks = {
      rotate: sum(
        swing({ peak: 16.5, period: 460, decay: 0.34, cycles: 1.75, at: 70 }),
        followThrough(-3.8, { at: 120, lag: 110, freq: 1.35, zeta: 0.82, within: 1080 })
      ),
    };

    ctx.track("bookmark-ribbon", ribbonTracks, DURATION);
    if (ribbonOcc?.mover) ctx.track(ribbonOcc.mover, ribbonTracks, DURATION);

    // Beat 3 (180..1080 ms): Two finger emphasis ticks stay anchored to the rising folder tab with a
    // quiet ~15–17u outward radial breath at steady opacity 1 (zero detached fireworks or opacity flicker).
    ctx.track(
      "tab-tick-left",
      coupledTabTick([744, 269], folderArc.x, folderArc.y, folderRot, {
        bloomX: -12,
        bloomY: -12,
        tiltDeg: -3.5,
        at: 180,
      }),
      DURATION
    );
    ctx.track(
      "tab-tick-right",
      coupledTabTick([782, 244], folderArc.x, folderArc.y, folderRot, {
        bloomX: 12,
        bloomY: -14,
        tiltDeg: 3.5,
        at: 230,
      }),
      DURATION
    );
  },
};
