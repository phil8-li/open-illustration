import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopEnvelope } from "../../../../animation/engine/physics.mjs";
import { mountOccluder, mountSelfArtMask } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5000;

const FOLDER_PIVOT = [755, 625];
const BOOKMARK_PIVOT = [504, 412];
const STACK_PIVOT = [540, 880];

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

const MIDDLE_FOLDER_CONTINUATIONS = [
  { d: "M 712 380 L 782 794 Q 782 808 766 810 L 432 856", width: 19 },
];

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

export default {
  key: "ink/recents",
  style: "ink",
  name: "recents",
  id: "A12",
  title: "Pick up where you left off",
  src: "artwork/recents-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Drives a subtle fingertip settle onto the bookmarked folder, a smooth diagonal draw out of the three-folder stack with a single damped rear-stack shift, gentle silk ribbon follow-through, and a calm return to rest.",
  means:
    "Fingertips settle lightly on the bookmarked folder and draw it diagonally out of the stack as the rear folders shift once and the silk ribbon trails softly; after a quiet pause, the cover slides smoothly home.",
  says:
    "Fingertips settle lightly on the tab and draw the bookmarked folder diagonally from the stack while the rear folders shift once and the ribbon trails softly, then ease it calmly home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three-folder stack, notched ribbon bookmark, and returning hand stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Three-folder stack, notched silk bookmark, tab, and cuffed hand at rest.",
    },
    {
      at: 380,
      label: "Light settle — fingertips register softly onto the folder tab.",
    },
    {
      at: 1180,
      label: "Diagonal draw — front folder glides smoothly out while the rear stack slips once under friction.",
    },
    {
      at: 2350,
      label: "Quiet hold — cover pauses cleanly clear of the stack as the silk ribbon finishes trailing.",
    },
    {
      at: 3100,
      label: "Calm return — folder eases directly back into the stack with no rebound.",
    },
    {
      at: 5000,
      label: "Original stack alignment, ribbon notch, tab grip, and marks restored in stillness.",
    },
  ],
  rig: {
    basePivot: STACK_PIVOT,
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
    restUncut(stage, ctx);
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

    // Rear folder stack (base): stronger friction counter-lean lagged behind extraction, settling cleanly by 4080 ms.
    const baseRot = flow([
      [0, 0],
      [780, 0],
      [2080, -6.5],
      [3040, -5.8],
      [3640, -1.5],
      [4080, 0],
      [DURATION, 0],
    ]);
    const baseX = flow([
      [0, 0],
      [780, 0],
      [2080, -36],
      [3040, -32],
      [3640, -8],
      [4080, 0],
      [DURATION, 0],
    ]);
    move(ctx, "base", { x: baseX, rotate: baseRot });

    // Front folder + hand: crisp F2 grip anticipation -> ONE bold diagonal draw (+152u, -64u, +6.5 deg) -> generous F5-F6 inspection ma -> soft settle by 4080 ms.
    const folderX = flow([
      [0, 0],
      [380, -6],
      [620, -6],
      [1980, 148],
      [2480, 152],
      [3080, 146],
      [3640, 40],
      [4080, 0],
      [DURATION, 0],
    ]);
    const folderY = flow([
      [0, 0],
      [380, 5],
      [620, 5],
      [1980, -62],
      [2480, -64],
      [3080, -60],
      [3640, -16],
      [4080, 0],
      [DURATION, 0],
    ]);
    const folderRot = flow([
      [0, 0],
      [400, -1.0],
      [640, -0.8],
      [2000, 6.2],
      [2480, 6.5],
      [3080, 6.0],
      [3640, 1.6],
      [4080, 0],
      [DURATION, 0],
    ]);

    const folderTracks = {
      x: folderX,
      y: folderY,
      rotate: folderRot,
    };
    move(ctx, "front-folder", folderTracks);
    if (folderOcc?.mover) move(ctx, folderOcc.mover, folderTracks);

    // Richer left-side gravity hang/flex, wrist articulation, and cuff follow-through (well-damped, zeta >= 0.78).
    const [, cardLagX] = followChain(folderX, { joints: 2, lag: 54, freq: 2.5, zeta: 0.78, duration: DURATION, fade: 360 });
    const [, cardLagY] = followChain(folderY, { joints: 2, lag: 60, freq: 2.3, zeta: 0.8, duration: DURATION, fade: 360 });
    const wristFlex = flow([
      [0, 0],
      [400, 0],
      [1480, -8],
      [2480, -3],
      [3140, 6],
      [3720, 1.5],
      [4080, 0],
      [DURATION, 0],
    ]);
    bend(
      stage,
      ctx,
      "front-folder",
      [
        ...carried([1020, 380], { rotate: wristFlex }, (x) => clamp01((x - 940) / 180)),
        {
          amount: (ms) => cardLagX(ms) * 0.42,
          shape: (x, y) => {
            const w = clamp01((760 - x) / 360) * clamp01((y - 460) / 440);
            return w > 0 ? [w * w * 0.85, w * w * 0.3] : [0, 0];
          },
        },
        {
          amount: (ms) => cardLagY(ms) * 0.42,
          shape: (x) => {
            const w = clamp01((x - 1060) / 220);
            return w > 0 ? [0, w * w * 0.75] : [0, 0];
          },
        },
      ],
      folderOcc?.poly ? [folderOcc.poly] : []
    );

    // Living silk bookmark ribbon pendulum trail (zeta: 0.78, non-stretchy silk bend, settles cleanly before 4400 ms).
    const ribbonDriver = (ms) => folderX(ms) * 0.28 - folderY(ms) * 0.2 + folderRot(ms) * 2.0;
    const [ribRoot, ribMid, ribTip] = followChain(ribbonDriver, {
      joints: 3,
      lag: 42,
      freq: 2.5,
      zeta: 0.8,
      duration: DURATION,
      fade: 420,
    });
    const ribbonTracks = {
      rotate: (ms) => Math.max(-24, Math.min(24, -folderRot(ms) * 0.88 - ribRoot(ms) * 0.72)),
    };
    move(ctx, "bookmark-ribbon", ribbonTracks);
    if (ribbonOcc?.mover) move(ctx, ribbonOcc.mover, ribbonTracks);

    bend(
      stage,
      ctx,
      "bookmark-ribbon",
      [
        {
          amount: (ms) => -ribMid(ms) * 0.85,
          shape: (_x, y) => {
            const u = clamp01((y - 420) / 132);
            return u > 0 ? [u * u * 1.0, -u * u * 0.18] : [0, 0];
          },
        },
        {
          amount: (ms) => -ribTip(ms) * 0.95,
          shape: (_x, y) => {
            const u = clamp01((y - 455) / 100);
            return u > 0 ? [u * u * u * 1.15, -u * u * 0.14] : [0, 0];
          },
        },
      ],
      ribbonOcc?.poly ? [ribbonOcc.poly] : []
    );

    // Tab accent marks remain quietly at rest so focus stays on the folder draw and ribbon.

    // Tightened lift-coupled contact shadow strictly while the front folder lifts clear.
    if (stage.svg?.ownerDocument && stage.layers) {
      mountContactShadow(stage, ctx, {
        at: [665, 964],
        width: 300,
        strokes: 2,
        lift: (ms) => clamp01(-folderY(ms) / 64),
        travel: (ms) => folderX(ms) * 0.24,
        show: (ms) => clamp01(-folderY(ms) / 16) * 0.65 * loopEnvelope(ms, 280, 4080, 200, 260),
        duration: DURATION,
      });
    }
  },
};
