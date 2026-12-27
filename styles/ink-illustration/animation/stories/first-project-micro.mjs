import { clamp01, hingeAffine } from "../../../../animation/engine/physics.mjs";
import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";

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

// Calm filing path: hand lifts page cleanly, guides it smoothly into the open pocket, and eases back to rest.
const slide = flow([
  [0, 0],
  [240, 0],
  [1120, -86],
  [1440, -82],
  [2460, 18],
  [2760, 16],
  [3360, 3],
  [3620, 0],
  [DURATION, 0],
]);
const shift = flow([
  [0, 0],
  [240, 0],
  [1120, 14],
  [1440, 12],
  [2460, -2],
  [2800, -1],
  [3560, 0],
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
  rungWhy: "Rung 2 hinges the folder front open once smoothly while the rigid hand guides the lightly flexing paper into the pocket and the cover closes calmly to rest.",
  means: "A steady hand lifts the first page as the folder front hinges open once, slips the sheet cleanly into the pocket while only the paper flexes lightly, and lets the cover close to rest.",
  says: "The folder hinges open smoothly as a steady hand slides the lightly flexing page cleanly into the pocket and the cover closes once to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn hand, page, labeled folder and three marks stay still and clear.",
  beats: [
    { at: 0, label: "Hand, first page, and folder at rest" },
    { at: 300, label: "Folder front hinges open smoothly while hand lifts the page" },
    { at: 1440, label: "Steady hand slides the lightly flexing sheet cleanly into the pocket" },
    { at: 2480, label: "Page seats inside and the folder cover closes once without bounce" },
    { at: 3620, label: "Everything settled quietly at rest" },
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

    // Single calm hinged open and close (strictly within 0.84..1.03 foreshortening, zero reversals).
    const opening = flow([
      [0, 0],
      [280, 0],
      [1180, 0.48],
      [2160, 0.44],
      [2960, 0.14],
      [3580, 0],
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
      rotate: flow([
        [0, 0],
        [240, 0],
        [1140, 3.6],
        [1460, 3.2],
        [2460, -0.8],
        [2820, -0.5],
        [3560, 0],
        [DURATION, 0],
      ]),
    });
    // Hand stays 100% rigid; ONLY the lower free paper sheet (y > 450, x < 900) flexes gently on entry.
    const sheetFlex = flow([
      [0, 0],
      [700, -6],
      [1480, -4],
      [2160, 12],
      [2720, 6],
      [3460, 0],
      [DURATION, 0],
    ]);
    bend(stage, ctx, "page-and-hand", [
      {
        amount: sheetFlex,
        shape: (x, y) => {
          const paperY = clamp01((y - 450) / 160);
          const paperX = clamp01((905 - x) / 90);
          const w = paperY * paperX;
          return w > 0 ? [w * 0.9, 0] : [0, 0];
        },
      },
    ]);

    // Accent ticks remain quietly at rest (zero cheering marks, smears, snag strokes, or sparks).

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [660, 950], width: 410, strokes: 2 });
  },
};
