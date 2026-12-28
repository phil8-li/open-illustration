import { clamp01, hingeAffine, smooth } from "../../../../animation/engine/physics.mjs";
import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 4200;

// Exact bottom-right & bottom-left spine hinge vertices measured from FRONT_COVER_OCCLUDER so both
// ends of the inclined folder spine stay pinned within <0.5u throughout cover opening and closure.
const SPINE_PIVOT = [942, 912];
const SPINE_LEFT = [372, 838];
const COVER_LIP_REST = [628, 540];

let maskUid = 0;

// Closed interior silhouette of the bold brush-pen folder front cover from its tabbed top lip
// down to the bottom spine (strictly hugging along the front cover perimeter).
// Locked 1:1 to `folder-front`'s opening transform around SPINE_PIVOT so:
// - At t=0: 100% of the page bottom `attachPaths` and hidden back-left pocket wall are masked out (0.00% rest delta).
// - As the cover hinges open (~16 deg) and the page arcs deep inside: the descending sheet clips
//   cleanly behind the moving front-cover lip with zero white crack and zero bleed over label #1/#2.
const FRONT_COVER_OCCLUDER = [
  [298, 480],
  [365, 480],
  [485, 486],
  [605, 496],
  [628, 540],
  [685, 552],
  [785, 560],
  [875, 568],
  [918, 576],
  [926, 650],
  [936, 745],
  [946, 845],
  [944, 914],
  [840, 902],
  [680, 880],
  [520, 858],
  [372, 838],
  [345, 720],
  [320, 600],
];

// Rest-hidden continuation of the stationary back folder wall (left side behind the front cover),
// masked at t=0 behind FRONT_COVER_OCCLUDER so hinging the front cover wide open reveals a complete folder pocket.
const BACK_LEFT_CONTINUATION = "M 366 468 L 378 835";

function mountFrontCoverMask(stage) {
  const defs = stage.svg?.querySelector?.("defs");
  const doc = stage.svg?.ownerDocument;
  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const pageMover = stage.actors.get("page-and-hand");
  // Untransformed slotClip holder wrapping page-and-hand so userSpaceOnUse mask matches viewBox 1:1.
  const pageSlotHolder = pageMover?.parentElement?.parentElement;
  if (!defs || !doc || !baseLayer || !pageSlotHolder) return null;

  const maskId = `oi-fpm-front-occ-${++maskUid}`;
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

  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${SPINE_PIVOT[0]}, ${SPINE_PIVOT[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-SPINE_PIVOT[0]}, ${-SPINE_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", FRONT_COVER_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");

  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);

  pageSlotHolder.setAttribute("mask", `url(#${maskId})`);

  if (!baseLayer.querySelector("[data-back-cover-ext]")) {
    const ext = doc.createElementNS(SVG_NS, "path");
    ext.setAttribute("data-back-cover-ext", "true");
    ext.setAttribute("d", BACK_LEFT_CONTINUATION);
    ext.setAttribute("fill", "none");
    ext.setAttribute("stroke", "currentColor");
    ext.setAttribute("stroke-width", "21");
    ext.setAttribute("stroke-linecap", "round");
    ext.setAttribute("stroke-linejoin", "round");
    ext.setAttribute("mask", `url(#${maskId})`);
    baseLayer.append(ext);
  }

  return mover;
}

// Anticipation press, crisp lift up-right (clearing left ticks), peek beat, deep pocket tuck (+78u) with seated ma, monotonic return.
const slide = flow([
  [0, 0],
  [200, 0],
  [440, 14],
  [1120, -98],
  [1460, -94],
  [2240, 78],
  [2720, 74],
  [2856, 60],
  [3620, 0],
  [DURATION, 0],
]);
const shift = flow([
  [0, 0],
  [200, 0],
  [440, -3],
  [1120, 20],
  [1460, 18],
  [2240, -10],
  [2720, -9],
  [2856, -7.2],
  [3620, 0],
  [DURATION, 0],
]);
const pageTilt = flow([
  [0, 0],
  [200, 0],
  [440, -1.2],
  [1120, 7.5],
  [1460, 7.0],
  [2240, -3.5],
  [2720, -3.2],
  [2856, -2.5],
  [3620, 0],
  [DURATION, 0],
]);

export default {
  key: "ink/first-project-micro",
  style: "ink",
  name: "first-project-micro",
  id: "A19",
  title: "A home for the first page",
  src: "artwork/first-project-micro-v2.svg",
  format: "micro-spot",
  rung: 2,
  rungWhy: "Rung 2 opens the folder front widely as an articulated wrist presses lightly, lifts the flexing page cleanly up-right, tucks it deep into the pocket for a seated ma hold, and lets the cover close cleanly to rest.",
  means: "With a gentle anticipation press and natural wrist cock, a hand lifts the first page as the folder front hinges wide open, bows the paper lightly against the air as it slides deep into the pocket, holds seated in ma, and lets the cover close cleanly to rest.",
  says: "After a light anticipation press, the hand cocks its wrist to lift the flexing page as the folder hinges wide open, tucks the sheet deep into the pocket for a calm seated pause, and closes cleanly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn hand, page, labeled folder and three marks stay still and clear.",
  beats: [
    { at: 0, label: "Hand, first page, and folder resting on the table" },
    { at: 200, label: "Light anticipation press before lifting" },
    { at: 440, label: "Folder hinges wide open as the wrist cocks to lift the flexing page" },
    { at: 1120, label: "Brief peek apex before filing" },
    { at: 1460, label: "Confident tuck slides the flexing sheet deep into the pocket" },
    { at: 2240, label: "Seated ma hold with the first page home inside" },
    { at: 2720, label: "Cover closes and hand settles monotonically back to rest" },
  ],
  rig: {
    basePivot: [686, 588],
    actors: [
      // Island #4: upper-left bold motion tick; inner(482,318) -> tip(442,248), outward (-0.50, -0.87)
      { name: "tick-upper", islands: [4], pivot: [480, 318], layer: "front" },
      // Island #3: middle-left bold motion tick; inner(444,348) -> tip(374,276), outward (-0.70, -0.71)
      { name: "tick-mid", islands: [3], pivot: [444, 348], layer: "front" },
      // Island #5: lower-left bold motion tick; inner(414,384) -> tip(342,346), outward (-0.88, -0.47)
      { name: "tick-lower", islands: [5], pivot: [414, 384], layer: "front" },
    ],
    cuts: [
      {
        // Coupled cuffed hand and crisp first page carved cleanly out of island #0,
        // mounted BEFORE folder-front so the opening front cover renders cleanly on top.
        name: "page-and-hand",
        fromIsland: 0,
        polygon: [
          [520, 130],
          [1175, 130],
          [1175, 430],
          [945, 430],
          [894, 492],
          [893, 512],
          [882, 560],
          [855, 566],
          [845, 535],
          [645, 515],
          [615, 475],
          [512, 470],
          [483, 488],
          [492, 450],
          [497, 432],
          [512, 300],
        ],
        // Preserves both back-cover tabs cleanly inside base (left tab x<=498 at y=432..450,
        // right tab x>=891 at y=489..512) and the entire front-cover lip below.
        baseExcludePolygon: [
          [520, 130],
          [1175, 130],
          [1175, 430],
          [945, 430],
          [891, 489],
          [890, 512],
          [881, 560],
          [855, 568],
          [635, 540],
          [606, 495],
          [484, 488],
          [494, 450],
          [499, 432],
          [512, 300],
        ],
        // Stationary outer pocket-floor slotClip guarantees the descending page never pokes below the folder spine.
        slotClip: [
          [0, 0],
          [1448, 0],
          [1448, 912],
          [942, 912],
          [375, 838],
          [0, 838],
        ],
        includeIslands: [],
        // Rest-hidden bold brush continuations of both parallel page edges (left slope -0.306, right slope -0.255),
        // masked 100% at rest behind FRONT_COVER_OCCLUDER so big opening + deep slide never reveals a white gap.
        attachPaths: [
          { d: "M 493 486 L 402 785", strokeWidth: 21 },
          { d: "M 866 565 L 792 855", strokeWidth: 21 },
        ],
        pivot: [720, 395],
        layer: "front",
      },
      {
        // Folder front cover + label frame (#1) + label ink bar (#2) + all 8 enclosed dry-brush flecks (#6..#13),
        // hinging smoothly open around bottom-right spine vertex SPINE_PIVOT while keeping constant brush weight.
        name: "folder-front",
        fromIsland: 0,
        polygon: [
          [280, 467],
          [484, 467],
          [486, 484],
          [612, 490],
          [635, 534],
          [855, 560],
          [934, 568],
          [946, 735],
          [949, 762],
          [950, 845],
          [954, 926],
          [355, 854],
          [280, 505],
        ],
        // Leaves the entire back-left tab (y<=467) and the full back-right folder wall (x>=949) intact in base
        // with zero orphan hairline along the front-cover lip.
        baseExcludePolygon: [
          [280, 467],
          [358, 467],
          [388, 467],
          [484, 468],
          [486, 484],
          [612, 490],
          [635, 534],
          [855, 560],
          [934, 568],
          [946, 735],
          [948, 762],
          [946, 845],
          [938, 910],
          [920, 926],
          [355, 854],
          [280, 505],
        ],
        includeIslands: [1, 2, 6, 7, 8, 9, 10, 11, 12, 13],
        pivot: SPINE_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    const coverOccMover = mountFrontCoverMask(stage);

    // Wide calm hinged open and close (strictly within 0.84..1.03 foreshortening, zero reversals).
    const opening = flow([
      [0, 0],
      [260, 0],
      [1140, 0.72],
      [2240, 0.7],
      [2720, 0.56],
      [2856, 0.42],
      [3620, 0],
      [DURATION, 0],
    ]);
    const coverPose = (ms) => {
      const p = opening(ms);
      return hingeAffine({ hingeL: SPINE_PIVOT, hingeR: SPINE_LEFT, gripRest: COVER_LIP_REST }, [COVER_LIP_REST[0] - 88 * p, COVER_LIP_REST[1] + 24 * p]);
    };
    const cover = {
      rotate: (ms) => coverPose(ms).rotate,
      skewX: (ms) => coverPose(ms).skewX,
      scaleX: (ms) => coverPose(ms).scaleX,
      scaleY: (ms) => coverPose(ms).scaleY,
    };
    move(ctx, "folder-front", cover);
    if (coverOccMover) move(ctx, coverOccMover, cover);

    move(ctx, "page-and-hand", {
      x: shift,
      y: slide,
      rotate: pageTilt,
    });

    // Combine visible free-sheet paper flex (followChain lag + bow) and forearm/wrist articulation into ONE bend() call.
    const [paperLag] = followChain(slide, { joints: 1, lag: 52, freq: 2.3, zeta: 0.74, duration: DURATION });
    const sheetFlex = flow([
      [0, 0],
      [440, 6],
      [960, -18],
      [1460, -10],
      [2040, 34],
      [2640, 14],
      [3520, 0],
      [DURATION, 0],
    ]);
    const wristFlex = flow([
      [0, 0],
      [200, 0],
      [440, 3.5],
      [980, -10],
      [1460, -8],
      [2160, 9],
      [2720, 8],
      [3560, 0],
      [DURATION, 0],
    ]);
    bend(stage, ctx, "page-and-hand", [
      {
        amount: (ms) => sheetFlex(ms) - paperLag(ms) * 0.42,
        shape: (x, y) => {
          const paperX = clamp01((875 - x) / 180);
          const paperY = clamp01((565 - y) / 160) * 0.5 + 0.5;
          const w = paperX * paperY;
          return w > 0 ? [w * 0.9, -w * 0.35] : [0, 0];
        },
      },
      ...carried([910, 290], { rotate: wristFlex }, (x) => smooth((x - 860) / 140)),
    ]);

    // Accent ticks remain quietly at rest; zero popping shadow under the table-grounded folder.
  },
};
