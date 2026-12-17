import {
  clamp01,
  followThrough,
  go,
  hingeAffine,
  sum,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1080;

// Critically damped illustration spring (zeta >= 0.92) for calm, weighted, zero-bounce motion
const TICK_BREATH_SPRING = { freq: 1.85, zeta: 0.92 };

/**
 * C1-smooth curved arc whose perpendicular bow follows eased/spring progress `prog(ms)`
 * rather than raw linear `u`, eliminating instantaneous launch and landing velocity kinks.
 */
function smoothArc(dx, dy, { bow = 0, prog }) {
  const dist = Math.hypot(dx, dy) || 1;
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  return {
    x: (ms) => {
      const p = prog(ms);
      return dx * p + nx * Math.sin(Math.PI * clamp01(p)) * bow;
    },
    y: (ms) => {
      const p = prog(ms);
      return dy * p + ny * Math.sin(Math.PI * clamp01(p)) * bow;
    },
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

export default {
  key: "ink/first-project-micro",
  style: "ink",
  name: "first-project-micro",
  id: "A19",
  title: "A home for the first page",
  src: "artwork/first-project-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the illustration's bold brush-pen ink plus rest-hidden seam continuations: the folder front cover (with its label plate and enclosed dry-brush flecks) eases smoothly open (~14.6 deg) on its bottom spine with a calm ease-in-out launch while the cuffed hand slides the crisp first page along a curved downward arc deep into the pocket behind FRONT_COVER_OCCLUDER and a stationary slotClip, followed by a quiet radial breath of the three left ink ticks (13-15u, <=3.2 deg) and calm physical closure as the cover cushions back in (-11.4 deg to ~3.2 deg) to hug and close around the seated page while the wrist relaxes.",
  means:
    "A cuffed hand placing the first page into a labeled project folder: the front cover eases smoothly open, the hand slides the page along a curved downward arc deep into the pocket, three left ink ticks breathe quietly outward, and the cover cushions back in to hug and secure the seated page as the wrist relaxes.",
  says:
    "Cover eases open as the hand slides the first page inside, left ticks breathe quietly, and the cover hugs back around the page.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the cuffed hand, first page, labeled project folder, and three bold motion ticks stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Folder front cover eases smoothly open (~14.6 deg) on its grounded bottom spine with a soft ease-in-out launch (0..430 ms)",
    },
    {
      at: 100,
      label: "Cuffed hand overlaps organically, sliding the first page along a curved downward arc deep into the pocket behind the moving cover lip (100..620 ms)",
    },
    {
      at: 460,
      label: "Three left ink ticks breathe gently outward (13-15u, <=3.2 deg tilt, steady opacity) along their radial vectors as the page seats",
    },
    {
      at: 510,
      label: "Folder front cover cushions smoothly back in (-11.4 deg to ~3.2 deg) to hug and close around the seated page while the wrist relaxes through 1050 ms",
    },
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
    const coverOccMover = mountFrontCoverMask(stage);

    // Beat 1 (0..430 ms soft ease-in-out launch) + Beat 4 (510..1050 ms complete physical closure):
    // True two-point spine-pinned hinge (`hingeAffine`): BOTH ends of the inclined bottom spine
    // (`SPINE_LEFT` and `SPINE_PIVOT`) stay strictly locked while the top lip swings smoothly open
    // and then cushions gently back around the seated page.
    const opening = sum(
      go(1, { at: 0, dur: 430, ease: "inOut" }),
      followThrough(-0.78, { at: 480, lag: 30, freq: 1.5, zeta: 0.92, within: 540 })
    );
    const coverPose = (ms) => {
      const p = opening(ms);
      // Opening pulls the top lip slightly outward-left & forward-down in perspective while keeping spine pinned
      return hingeAffine(
        { hingeL: SPINE_PIVOT, hingeR: SPINE_LEFT, gripRest: COVER_LIP_REST },
        [COVER_LIP_REST[0] - 88 * p, COVER_LIP_REST[1] + 24 * p]
      );
    };

    const coverTracks = {
      rotate: (ms) => coverPose(ms).rotate,
      skewX: (ms) => coverPose(ms).skewX,
      scaleX: (ms) => coverPose(ms).scaleX,
      scaleY: (ms) => coverPose(ms).scaleY,
    };
    ctx.track("folder-front", coverTracks, DURATION);
    if (coverOccMover) ctx.track(coverOccMover, coverTracks, DURATION);

    // Beat 2 (100..620 ms smooth curved slide) + Beat 4 (580..1040 ms calm seat & wrist relaxation):
    // Cuffed hand overlaps organically once the pocket opens, guiding the crisp first page along a
    // leftward-bowing C1-smooth arc deep behind FRONT_COVER_OCCLUDER and slotClip, then settles
    // gently into the spine while the wrist relaxes back to its natural resting angle.
    const insertArc = smoothArc(-24, 92, {
      bow: 13,
      prog: go(1, { at: 100, dur: 520, ease: "inOut" }),
    });
    const seatCushionY = followThrough(3.0, {
      at: 550,
      lag: 45,
      freq: 1.75,
      zeta: 0.92,
      within: 420,
    });
    const wristSettleRot = sum(
      go(-4.4, { at: 100, dur: 520, ease: "inOut" }),
      followThrough(4.6, { at: 540, lag: 40, freq: 1.6, zeta: 0.92, within: 460 })
    );
    ctx.track(
      "page-and-hand",
      {
        x: insertArc.x,
        y: sum(insertArc.y, seatCushionY),
        rotate: wristSettleRot,
      },
      DURATION
    );

    // Beat 3 (460 / 520 / 580 ms, critically damped zeta 0.92): Three left ink ticks breathe
    // quietly outward (~13-15u along their natural radial directions, <=3.2 deg tilt, steady
    // opacity: 1) as the first page seats cleanly in the folder.
    const tickUpperArc = smoothArc(-6.5, -11.3, {
      bow: -2.4,
      prog: go(1, { at: 460, spring: TICK_BREATH_SPRING, within: 420 }),
    });
    ctx.track(
      "tick-upper",
      {
        x: tickUpperArc.x,
        y: tickUpperArc.y,
        rotate: go(3.0, { at: 460, spring: TICK_BREATH_SPRING, within: 420 }),
      },
      DURATION
    );

    const tickMidArc = smoothArc(-10.5, -10.7, {
      bow: -2.8,
      prog: go(1, { at: 520, spring: TICK_BREATH_SPRING, within: 420 }),
    });
    ctx.track(
      "tick-mid",
      {
        x: tickMidArc.x,
        y: tickMidArc.y,
        rotate: go(-2.4, { at: 520, spring: TICK_BREATH_SPRING, within: 420 }),
      },
      DURATION
    );

    const tickLowerArc = smoothArc(-11.4, -6.1, {
      bow: -2.2,
      prog: go(1, { at: 580, spring: TICK_BREATH_SPRING, within: 420 }),
    });
    ctx.track(
      "tick-lower",
      {
        x: tickLowerArc.x,
        y: tickLowerArc.y,
        rotate: go(-3.2, { at: 580, spring: TICK_BREATH_SPRING, within: 420 }),
      },
      DURATION
    );
  },
};
