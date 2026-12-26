import { hingeAffine } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 3360;

/** A smooth curve through `[ms, value]` keys: no jump in speed, no overshoot, at rest at both ends. */
function flow(points) {
  const slope = points.map(([t, v], i) => {
    if (i === 0 || i === points.length - 1) return 0;
    const before = (v - points[i - 1][1]) / (t - points[i - 1][0]);
    const after = (points[i + 1][1] - v) / (points[i + 1][0] - t);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return (ms) => {
    const i = points.findIndex(([t]) => t >= ms);
    if (i <= 0) return i === 0 ? points[0][1] : points[points.length - 1][1];
    const [t0, v0] = points[i - 1];
    const [t1, v1] = points[i];
    const h = t1 - t0;
    const u = (ms - t0) / h;
    return (
      v0 * (1 + 2 * u) * (1 - u) ** 2 +
      slope[i - 1] * h * u * (1 - u) ** 2 +
      v1 * u * u * (3 - 2 * u) +
      slope[i] * h * u * u * (u - 1)
    );
  };
}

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

/**
 * Poses groups by attribute on the run clock and takes the attribute off at rest. A transform effect, even one that
 * moves nothing, is painted on its own layer with other edges than the picture has.
 */
function poser(stage, ctx) {
  const poses = [];
  ctx.tween({ duration: DURATION, onUpdate: (u, ms) => poses.forEach((pose) => pose(ms)) });
  return (target, { x, y, rotate, skewX, scaleX, scaleY, opacity }) => {
    const node = typeof target === "string" ? stage.actors.get(target) : target;
    poses.push((ms) => {
      if (opacity) node.style.opacity = String(opacity(ms));
      if (ms <= 0 || ms >= DURATION) return node.removeAttribute("transform");
      node.setAttribute(
        "transform",
        `translate(${x?.(ms) ?? 0} ${y?.(ms) ?? 0}) rotate(${rotate?.(ms) ?? 0}) skewX(${skewX?.(ms) ?? 0}) scale(${scaleX?.(ms) ?? 1} ${scaleY?.(ms) ?? 1})`
      );
    });
  };
}

/** At rest the stage draws plain islands: cut and masked parts have softer edges than the picture. */
function restSheet(stage, ctx) {
  const rig = stage.svg?.querySelector?.(":scope > g");
  if (!rig) return;
  const sheet = rig.cloneNode(false);
  const islands = new Map([...rig.querySelectorAll("path[data-island]")].map((node) => [node.getAttribute("data-island"), node]));
  for (const node of islands.values()) {
    const plain = node.cloneNode(false);
    plain.removeAttribute("mask");
    sheet.append(plain);
  }
  stage.svg.append(sheet);
  ctx.tween({
    duration: DURATION,
    onUpdate: (u, ms) => {
      const still = ms <= 0 || ms >= DURATION;
      sheet.style.display = still ? "" : "none";
      rig.style.display = still ? "none" : "";
    },
  });
}

export default {
  key: "ink/first-project-micro",
  style: "ink",
  name: "first-project-micro",
  id: "A19",
  title: "A home for the first page",
  src: "artwork/first-project-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Rung 1 lifts and reseats the drawn page in the drawn hand, hinges the folder front on its bottom edge and keeps rest-hidden page edges behind it.",
  means: "A cuffed hand frees a page that caught at the folder mouth, guides it in again and gives it one seating press.",
  says: "The hand lifts the page, lines it up, slides it into the opening pocket and presses it home as three marks fan out.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn hand, page, labeled folder and three marks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: hand, page and labeled folder" },
    { at: 400, label: "The fingers tighten and the wrist unweights" },
    { at: 960, label: "The sheet rises and tilts out, still in the hand" },
    { at: 1460, label: "The leading corner finds the pocket and the pocket opens" },
    { at: 2070, label: "The page glides down behind the front panel" },
    { at: 2630, label: "A seating press: the folder breathes and three marks answer" },
    { at: 3360, label: "Exactly the drawn pose again" },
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
    const pose = poser(stage, ctx);
    restSheet(stage, ctx);
    const coverOccMover = mountFrontCoverMask(stage);

    // Positive opens the pocket. Both ends of the inclined bottom edge stay pinned.
    const opening = flow([[0, 0], [400, -0.08], [960, 0.06], [1460, 0.62], [2070, 0.78], [2380, 0.3], [2630, -0.2], [2880, 0.12], [3100, -0.03], [DURATION, 0]]);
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
    pose("folder-front", cover);
    if (coverOccMover) pose(coverOccMover, cover);

    // The page moves along the line of its own side edges, so they keep meeting the folder while it tilts a little.
    const slide = flow([[0, 0], [160, 5], [400, -16], [960, -78], [1200, -84], [1460, -50], [1760, -46], [2070, -6], [2250, 22], [2420, 2], [2630, 18], [2900, -7], [3150, 2], [DURATION, 0]]);
    const shift = flow([[0, 0], [960, 3], [1460, -8], [1760, -6], [2070, -3], [2630, 0], [DURATION, 0]]);
    pose(
      "page-and-hand",
      {
        x: (ms) => shift(ms) - slide(ms) * 0.28,
        y: slide,
        rotate: flow([[0, 0], [400, 0.8], [960, 2.4], [1200, 2.8], [1460, -2.4], [1760, -1.4], [2070, -1.8], [2360, 0.8], [2630, -1], [2950, 0.4], [DURATION, 0]]),
      }
    );

    [["tick-upper", -20, -34, 2630], ["tick-mid", -32, -32, 2695], ["tick-lower", -34, -18, 2760]].forEach(([name, dx, dy, at]) => {
      const fan = flow([[0, 0], [400, -0.25], [960, -0.45], [at - 260, -0.3], [at + 90, 1], [at + 300, 0.35], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * fan(ms), y: (ms) => dy * fan(ms) });
    });
  },
};
