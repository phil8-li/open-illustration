import {
  keys,
  loopArc,
  loopBeat,
  loopPendulum,
  sum,
} from "../../../../animation/engine/physics.mjs";
import { mountOccluder, mountSelfArtMask } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5000;

const FOLDER_PIVOT = [755, 625];
const BOOKMARK_PIVOT = [504, 412];

// Closed midline contour of the front tabbed folder cover in recents-v3.svg so t=0 & t=DURATION
// change zero pixels while dynamically occluding the stationary middle folder behind the lifted cover.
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
// FRONT_FOLDER_OCCLUDER at rest (0.00% rest delta, zero severed lines as the front folder lifts).
const MIDDLE_FOLDER_CONTINUATIONS = [
  { d: "M 712 380 L 784 806 Q 786 822 768 825 L 420 872", width: 19 },
];

// Midline interior silhouette of the hanging notched silk ribbon so the front folder's top-rim
// continuation stays 100% hidden behind the ribbon at rest and reveals seamlessly as it swings.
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

/** Couple a tab emphasis tick rigidly to the moving front folder + staggered outward breath. */
function coupledTabTick(pivot, fx, fy, frot, { bloomX, bloomY, tiltDeg, at, regripAt }) {
  const rx = pivot[0] - FOLDER_PIVOT[0];
  const ry = pivot[1] - FOLDER_PIVOT[1];
  const bx = sum(
    (ms) => loopBeat(ms, { at: regripAt, out: 240, hold: 100, back: 340, amp: bloomX * 0.45, easeOut: "soft", easeBack: "cinematic" }),
    (ms) => loopBeat(ms, { at, out: 520, hold: 780, back: 1180, amp: bloomX, easeOut: "soft", easeBack: "cinematic" })
  );
  const by = sum(
    (ms) => loopBeat(ms, { at: regripAt, out: 240, hold: 100, back: 340, amp: bloomY * 0.45, easeOut: "soft", easeBack: "cinematic" }),
    (ms) => loopBeat(ms, { at, out: 520, hold: 780, back: 1180, amp: bloomY, easeOut: "soft", easeBack: "cinematic" })
  );
  const bt = (ms) =>
    loopBeat(ms, { at, out: 520, hold: 780, back: 1180, amp: tiltDeg, easeOut: "soft", easeBack: "cinematic" });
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
    "All moving elements exist in the brush-pen artwork: the front tabbed project folder with cuffed hand, the child notched silk ribbon bookmark mounted hierarchically at the top fold, and two tab emphasis ticks coupled above the grip. Rest-hidden middle-folder and top-rim continuations with theme-neutral occluder masks keep the 3-act extraction, presentation, and bottom-first seating seam-free.",
  means:
    "A hand recognizes its bookmarked project, gives a brief regrip beat, draws the front folder diagonally upward and rightward out of the stack while the child silk ribbon swings with inertia, then rocks the cover down bottom-edge first back into place as the ribbon finishes one soft residual sway.",
  says:
    "Hand pauses in recognition, draws the bookmarked front folder diagonally out of the stack as its silk ribbon trails with cloth inertia, then rocks the cover back into place bottom-edge first while the ribbon finishes one soft sway.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three-folder stack, notched ribbon bookmark, and returning hand stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Three-folder stack, split-tail bookmark, tab, and cuffed hand registered exactly to the source illustration.",
    },
    {
      at: 610,
      label: "Recognition — the hand softens slightly back from the tab while the silk ribbon gives a faint sympathetic flex.",
    },
    {
      at: 1200,
      label: "Firm regrip — thumb and fingers settle onto the tab and both accent strokes perk ahead of breakout.",
    },
    {
      at: 2050,
      label: "Found it — the bookmarked cover breaks free diagonally upward and rightward, exposing the middle folder behind.",
    },
    {
      at: 2820,
      label: "Full presentation — the label stands clear at +7.0 deg turn while the ribbon tips swing past equilibrium.",
    },
    {
      at: 3820,
      label: "Bottom-first seating — the cover glides home along a shallower lower arc, rolling into place as the ribbon finishes one last sway.",
    },
    {
      at: 5000,
      label: "Original folder spacing, label, ribbon notch, tab grip, and all brush marks restored in complete stillness.",
    },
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

    // -------------------------------------------------------------------------
    // Front folder + hand (0..4740 ms):
    // - Act I (0..1180 ms): brief recognition hesitation/softening (-14u, +14u, -2.2 deg)
    //   so motion is clearly alive by 8% (400ms), then crisp regrip preload.
    // - Act II (1150..3080 ms): generous rising hook-shaped extraction (+76u, -104u, bow +24)
    //   into a proud +7.0 deg presentation turn (lagged 125 ms behind lift).
    // - Act III (3080..4740 ms): returns along a shallower lower arc (returnBow -26),
    //   seating the lower edge first with a -2.2 deg cardstock seating roll into exact rest.
    // -------------------------------------------------------------------------
    const antX = (ms) => loopBeat(ms, { at: 0, out: 620, hold: 200, back: 380, amp: -14, easeOut: "cinematic", easeBack: "cinematic" });
    const antY = (ms) => loopBeat(ms, { at: 0, out: 620, hold: 200, back: 380, amp: 14, easeOut: "cinematic", easeBack: "cinematic" });
    const extractArc = loopArc(76, -104, {
      bow: 24,
      returnBow: -26,
      at: 1140,
      out: 1320,
      hold: 540,
      back: 1480,
      easeOut: "soft",
      easeBack: "cinematic",
    });

    const folderX = sum(antX, extractArc.x);
    const folderY = sum(antY, extractArc.y);
    const folderRot = keys(
      [
        [0, 0],
        [620, -2.2],
        [1200, -0.8],
        [2580, 7.0],
        [3120, 6.4],
        [4060, -2.2],
        [4460, 0.5],
        [4740, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    const folderTracks = { x: folderX, y: folderY, rotate: folderRot };
    ctx.track("front-folder", folderTracks, DURATION);
    if (folderOcc?.mover) ctx.track(folderOcc.mover, folderTracks, DURATION);

    // -------------------------------------------------------------------------
    // Silk bookmark ribbon (parent: "front-folder"):
    // Continuous cloth inertia across all three acts — sympathetic flex in Act I,
    // dramatic lag swing (+19 deg -> -10 deg) during Act II extraction, and a
    // soft residual seating sway (-9.5 deg -> +3.5 deg -> 0) in Act III.
    // -------------------------------------------------------------------------
    const ribbonTracks = {
      rotate: sum(
        (ms) => loopPendulum(ms, { peak: -5.5, period: 620, decay: 0.4, at: 120, dur: 1150 }),
        (ms) => loopPendulum(ms, { peak: 19.5, period: 980, decay: 0.44, at: 1260, dur: 2450 }),
        (ms) => loopPendulum(ms, { peak: -9.8, period: 780, decay: 0.36, at: 3280, dur: 1500 })
      ),
    };
    ctx.track("bookmark-ribbon", ribbonTracks, DURATION);
    if (ribbonOcc?.mover) ctx.track(ribbonOcc.mover, ribbonTracks, DURATION);

    // Tab emphasis ticks: perk briefly at regrip and breathe outward during presentation.
    ctx.track(
      "tab-tick-left",
      coupledTabTick([744, 269], folderX, folderY, folderRot, {
        bloomX: -14,
        bloomY: -14,
        tiltDeg: -4.2,
        regripAt: 980,
        at: 1620,
      }),
      DURATION
    );
    ctx.track(
      "tab-tick-right",
      coupledTabTick([782, 244], folderX, folderY, folderRot, {
        bloomX: 15,
        bloomY: -16,
        tiltDeg: 4.2,
        regripAt: 1050,
        at: 1700,
      }),
      DURATION
    );
  },
};
