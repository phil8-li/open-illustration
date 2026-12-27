import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, inkStroke, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, invXformPt, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5000;

// The foot of the wire paperclip, behind the top edge of the sheet
const BODY_PIVOT = [865, 595];
// The right hand never lets go: the sheet swings around it
const SHEET_PIVOT = [1040, 600];
// The left hand on the top corner of the sheet
const HAND_PIVOT = [598, 502];
const LEFT_ARM = { root: [815, 378], tip: [642, 472] };
const RIGHT_ARM = { root: [996, 434], tip: [1074, 512] };
// Where the curled ribbon leaves the right wrist
const RIBBON_PIVOT = [1088, 603];

// Inside the border strokes of the sheet. It moves and bends with the sheet, so the paperclip stays behind opaque paper.
const SHEET_OCCLUDER = [
  [542, 496],
  [602, 536],
  [682, 548],
  [762, 574],
  [842, 590],
  [922, 606],
  [986, 620],
  [1042, 666],
  [1028, 725],
  [1002, 815],
  [966, 952],
  [880, 944],
  [760, 912],
  [640, 876],
  [520, 858],
  [380, 832],
  [260, 788],
  [175, 780],
  [242, 718],
  [330, 622],
  [445, 558],
];

// Inside the outline of the left hand, which hides the corner of the sheet
const HAND_OCCLUDER = [
  [548, 495], [555, 476], [575, 462], [600, 457], [622, 463], [636, 478], [642, 495], [638, 512], [628, 522], [612, 530], [600, 543], [582, 543], [568, 533], [556, 522], [546, 517],
];

// The hollow of the paperclip, which hides the shoulder ends of both arms
const TORSO_INTERIOR_OCCLUDER = [
  [828, 175],
  [995, 175],
  [996, 424],
  [960, 585],
  [788, 572],
  [818, 385],
];

/** Bend modes for an arm: it turns as a whole from `rootAt(ms)` to `tipAt(ms)`, and only the rest of the reach stretches it. */
function limb({ root, tip }, rootAt, tipAt) {
  const [dx, dy] = [tip[0] - root[0], tip[1] - root[1]];
  const along = (x, y) => clamp01(((x - root[0]) * dx + (y - root[1]) * dy) / (dx * dx + dy * dy));
  const turn = (ms) => {
    const [[ax, ay], [bx, by]] = [rootAt(ms), tipAt(ms)];
    return ((Math.atan2(by - ay, bx - ax) - Math.atan2(dy, dx)) * 180) / Math.PI;
  };
  const left = (axis) => (ms) => tipAt(ms)[axis] - rootAt(ms)[axis] - (rotatePt(tip, root, turn(ms))[axis] - root[axis]);
  return [
    ...carried(root, { x: (ms) => rootAt(ms)[0] - root[0], y: (ms) => rootAt(ms)[1] - root[1], rotate: turn }, () => 1),
    { amount: left(0), shape: (x, y) => [along(x, y), 0] },
    { amount: left(1), shape: (x, y) => [0, along(x, y)] },
  ];
}

/** Distance of a page point below the line through both grips, and its place along that line from left to right. */
const pageCoords = (x, y) => [(x - 595) * -0.273 + (y - 500) * 0.962, (x - 595) * 0.962 + (y - 500) * 0.273];
/** 0 at the grips, 1 at the free lower edge. */
const slack = (x, y) => smooth((pageCoords(x, y)[0] - 48) / 330);
/** 1 at the free left corner, 0 at the lower right one. */
const towardCorner = (x, y) => smooth((330 - pageCoords(x, y)[1]) / 700);
const RIPPLE = (2 * Math.PI) / 560;

export default {
  key: "ink/artifacts",
  style: "ink",
  name: "artifacts",
  id: "A01",
  title: "Give an idea a shape",
  src: "artwork/artifacts-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 2 adds one light wind gust as the page corner lifts. The grounded grip holds the sheet steady while the free hand stays within natural arm length to catch the lifted corner and press it once cleanly flat before ribbon and posture settle calmly.",
  means:
    "A gust lifts one corner of a drafted sheet while the paperclip holds the other side grounded. The free hand reaches within arm length, catches the raised edge, presses it smoothly flat, and lets the wrist ribbon settle.",
  says:
    "One gust lifts the sheet's loose corner while the grounded grip holds firm; the free hand reaches within arm length, catches the edge, presses it once cleanly flat, and eases to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the upright wire paperclip, drafted sheet with its diagram and lines, wrist ribbon and ticks stay clear with motion off.",
  beats: [
    { at: 0, label: "The paperclip holds the drafted sheet grounded in both hands" },
    { at: 480, label: "A single gust slips beneath the loose corner while the grounded hand holds firm" },
    { at: 1020, label: "The corner lifts and the free hand rises slightly within natural arm reach" },
    { at: 1580, label: "The wire leans gently toward the page as the free hand arcs back to catch the edge" },
    { at: 2320, label: "The hand catches the raised corner and presses it once smoothly flat" },
    { at: 3200, label: "The page lies flat again and the wrist ribbon begins to settle" },
    { at: 3400, label: "Posture, arms, and ribbon ease back calmly with no rebound" },
    { at: 4720, label: "Wire, sheet, hands, and ribbon rest quietly at start" },
  ],
  rig: {
    basePivot: BODY_PIVOT,
    actors: [
      // Four static accent marks stay calmly at rest without popping
      { name: "tick-left-low", islands: [7], pivot: [492, 480], layer: "front" },
      { name: "tick-left-high", islands: [8], pivot: [512, 464], layer: "front" },
      { name: "tick-right-low", islands: [9], pivot: [1096, 684], layer: "front" },
      { name: "tick-right-high", islands: [10], pivot: [1106, 672], layer: "front" },
    ],
    cuts: [
      {
        // Left curved arm mounted under `parent: "base"` at LEFT_SHOULDER, tracking LEFT_WRIST analytically.
        // Rest-hidden shoulder extension hides inside TORSO_INTERIOR_OCCLUDER; tight wrist cap stays strictly
        // inside the solid wrist ink so zero double-ink wedge overlaps the hollow back of the left hand.
        name: "left-arm",
        fromIsland: 0,
        parent: "base",
        polygon: [
          [642, 456],
          [745, 395],
          [812, 355],
          [816, 404],
          [750, 468],
          [642, 497],
        ],
        baseExcludePolygon: [
          [642, 456],
          [745, 395],
          [805, 360],
          [803, 405],
          [750, 468],
          [642, 497],
        ],
        attachPaths: [
          { d: "M 804 382 L 854 352", strokeWidth: 20 },
          { d: "M 656 468 L 637 474", strokeWidth: 18 },
        ],
        pivot: [815, 378],
        layer: "back",
      },
      {
        // Right curved arm mounted under `parent: "base"` at RIGHT_SHOULDER, tracking RIGHT_WRIST cleanly
        // along the non-overlapping diagonal seam above the bow loop so zero ink jams into the bow or slivers the wrist.
        name: "right-arm",
        fromIsland: 0,
        parent: "base",
        polygon: [
          [990, 418],
          [1020, 418],
          [1088, 500],
          [1052, 518],
          [992, 458],
        ],
        baseExcludePolygon: [
          [998, 422],
          [1020, 418],
          [1088, 500],
          [1052, 518],
          [997, 458],
        ],
        attachPaths: [
          { d: "M 1008 446 L 976 404", strokeWidth: 20 },
          { d: "M 1058 492 L 1075 512", strokeWidth: 17 },
        ],
        pivot: [996, 434],
        layer: "back",
      },
      {
        // Billowing drafted sheet + right gripping hand + tight wrist ribbon loop + all 6 drawn diagram/line
        // islands (#1..#6, locked rigidly to the paper) + all 8 sheet dry-brush flecks (#11,#12,#15,#16,#17,#18,#19,#23).
        // Paperclip dry-brush flecks stay cleanly on `base`.
        name: "sheet-and-hands",
        fromIsland: 0,
        polygon: [
          [140, 445],
          [500, 445],
          [540, 486],
          [540, 506],
          [545, 526],
          [562, 529],
          [564, 542],
          [578, 551],
          [602, 551],
          [614, 541],
          [634, 546],
          [624, 531],
          [631, 531],
          [643, 521],
          [652, 520],
          [756, 560],
          [860, 584],
          [960, 604],
          [992, 608],
          [1005, 578],
          [1048, 575],
          [1052, 518],
          [1088, 500],
          [1096, 486],
          [1156, 486],
          [1156, 552],
          [1110, 560],
          [1092, 594],
          [1092, 645],
          [1068, 705],
          [1025, 895],
          [985, 975],
          [140, 975],
        ],
        baseExcludePolygon: [
          [140, 445],
          [642, 445],
          [642, 497],
          [652, 497],
          [652, 520],
          [756, 562],
          [860, 586],
          [960, 606],
          [992, 608],
          [1005, 578],
          [1048, 575],
          [1052, 518],
          [1088, 500],
          [1096, 486],
          [1156, 486],
          [1156, 552],
          [1110, 560],
          [1092, 594],
          [1092, 645],
          [1068, 705],
          [1025, 895],
          [985, 975],
          [140, 975],
        ],
        // The corner of the sheet goes on behind the left hand
        attachPaths: [{ d: "M 522 507 L 543 496 Q 566 481 586 495 T 641 525 L 654 531", strokeWidth: 11 }],
        includeIslands: [1, 2, 3, 4, 5, 6, 11, 12, 15, 16, 17, 18, 19, 23],
        pivot: SHEET_PIVOT,
        layer: "front",
      },
      {
        // The left hand, which the gust tears off the sheet. The base has no ink of it: the hole of the sheet covers it.
        name: "left-hand",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [540, 506],
          [540, 486],
          [550, 468],
          [574, 452],
          [600, 448],
          [626, 456],
          [642, 456],
          [642, 497],
          [652, 497],
          [643, 521],
          [631, 531],
          [624, 531],
          [634, 546],
          [614, 541],
          [602, 551],
          [578, 551],
          [564, 542],
          [562, 529],
          [545, 526],
        ],
        pivot: HAND_PIVOT,
        layer: "front",
      },
      {
        // Playful free-hanging curled ribbon/string tail emerging from the right wrist knot at [1088, 603],
        // mounted hierarchically under `parent: "sheet-and-hands"` for zero-shear pendulum sway.
        name: "ribbon-tail",
        fromIsland: 0,
        parent: "sheet-and-hands",
        polygon: [
          [1092, 594],
          [1110, 560],
          [1172, 556],
          [1172, 490],
          [1345, 490],
          [1345, 700],
          [1142, 700],
          [1092, 642],
        ],
        baseExcludePolygon: [
          [1092, 594],
          [1110, 560],
          [1315, 556],
          [1315, 642],
          [1092, 642],
        ],
        // Rest-hidden knot anchor tucked strictly inside the solid black wrist knot
        attachPaths: [
          { d: "M 1076 603 L 1096 604", strokeWidth: 13 },
        ],
        pivot: RIBBON_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // Calm grounded brace -> lean gently toward lifted corner -> one firm press by 3200 ms -> monotonic settle.
    const body = {
      x: flow([[0, 0], [820, 6], [1420, 8], [2280, -12], [3180, -9], [3380, -8], [4020, -2.5], [4380, -0.4], [4720, 0]]),
      y: flow([[0, 0], [820, 4], [1420, -5], [2280, 6], [3180, 9], [3380, 8], [4020, 2.5], [4380, 0.4], [4720, 0]]),
      rotate: flow([[0, 0], [820, 1.8], [1420, 2.4], [2280, -4], [3180, -3.2], [3380, -2.9], [4020, -0.9], [4380, -0.15], [4720, 0]]),
    };
    // The grounded hand holds the right edge steady while the loose corner lifts cleanly and is pressed flat once by 3200 ms.
    const sheet = {
      x: flow([[0, 0], [1360, -4], [2320, -2], [3180, 1.5], [3380, 1.4], [4020, 0.4], [4380, 0], [4720, 0]]),
      y: flow([[0, 0], [1360, -4], [2320, 2], [3180, 4.5], [3380, 4], [4020, 1.2], [4380, 0.2], [4720, 0]]),
      rotate: flow([[0, 0], [600, 0.8], [1360, 7.2], [1780, 6.4], [2320, 2.6], [3160, -0.6], [3380, -0.5], [4020, -0.15], [4380, 0], [4720, 0]]),
    };
    const on = (point, pivot, pose) => (ms) => xformPt(point, pivot, pose.x(ms), pose.y(ms), pose.rotate(ms));

    // The free hand lifts gently within natural arm reach (<= 66 u), arcs smoothly back to catch the edge, and presses once cleanly.
    const gripped = on(HAND_PIVOT, SHEET_PIVOT, sheet);
    const loose = flow([[0, 0], [920, 0], [1260, 1], [1740, 1], [2320, 0], [DURATION, 0]]);
    const free = {
      x: flow([[920, 0], [1340, -10], [1720, -12], [2040, -6], [2320, 0]]),
      y: flow([[920, -18], [1340, -64], [1720, -66], [2040, -42], [2320, -10]]),
      rotate: flow([[920, 4], [1340, 14], [1720, 12], [2040, 6], [2320, 2]]),
    };
    const mix = (freeTrack, heldTrack) => (ms) => {
      const w = loose(ms);
      return w * freeTrack(ms) + (1 - w) * heldTrack(ms);
    };
    const hand = {
      x: mix(free.x, (ms) => gripped(ms)[0] - HAND_PIVOT[0]),
      y: mix(free.y, (ms) => gripped(ms)[1] - HAND_PIVOT[1]),
      rotate: mix(free.rotate, sheet.rotate),
    };
    drive(ctx, "base", body);
    drive(ctx, "sheet-and-hands", sheet);
    drive(ctx, "left-hand", hand);

    const paper = mountOccluder(stage, { name: "sheet", targets: [{ layer: "base" }], pivot: SHEET_PIVOT, polygon: SHEET_OCCLUDER });
    if (paper) drive(ctx, paper.mover, sheet);
    const palm = mountOccluder(stage, { name: "palm", targets: [{ actor: "sheet-and-hands" }], pivot: HAND_PIVOT, polygon: HAND_OCCLUDER });
    if (palm) drive(ctx, palm.mover, hand);
    mountOccluder(stage, { name: "torso", targets: [{ actor: "left-arm" }, { actor: "right-arm" }], pivot: null, polygon: TORSO_INTERIOR_OCCLUDER });

    const seen = (point, pivot, pose) => {
      const world = on(point, pivot, pose);
      return (ms) => invXformPt(world(ms), BODY_PIVOT, body.x(ms), body.y(ms), body.rotate(ms));
    };

    // Restrained wire flex with critically damped follow-through (zeta >= 0.74).
    const spine = flow([[0, 0], [820, 14], [1420, 22], [2280, -26], [3180, -18], [3380, -16], [4020, -5], [4380, -0.8], [4720, 0]]);
    const [, whip] = followChain(spine, { joints: 2, lag: 42, freq: 2.4, zeta: 0.74, duration: DURATION, fade: 340 });
    const crown = (ms) => spine(ms) + 0.22 * whip(ms);
    const curve = (x, y) => {
      const h = Math.max(0, (540 - y) / 410) * smooth((x - 690) / 60);
      return [h * h, ((x - 993 + y * 0.22) * 2 * h) / 410];
    };
    const shoulder = ({ root }) => {
      const [cx, cy] = curve(...root);
      return (ms) => [root[0] + crown(ms) * cx, root[1] + crown(ms) * cy];
    };
    bend(stage, ctx, "left-arm", limb(LEFT_ARM, shoulder(LEFT_ARM), seen(LEFT_ARM.tip, HAND_PIVOT, hand)));
    bend(stage, ctx, "right-arm", limb(RIGHT_ARM, shoulder(RIGHT_ARM), seen(RIGHT_ARM.tip, SHEET_PIVOT, sheet)));
    const edge = seen(BODY_PIVOT, SHEET_PIVOT, sheet);
    const foot = { x: (ms) => 0.35 * (edge(ms)[0] - BODY_PIVOT[0]), y: (ms) => Math.max(0, edge(ms)[1] - BODY_PIVOT[1]), rotate: (ms) => -body.rotate(ms) };
    bend(stage, ctx, "base", [
      ...carried(BODY_PIVOT, foot, (x, y) => smooth((y - 400) / 165) * smooth((1010 - x) / 40)),
      { amount: crown, shape: curve },
    ]);

    // Single gust lifts the loose corner, then one smooth press flattens it cleanly by 3200 ms with no late pop.
    const lift = flow([[0, 0], [520, 0.08], [1360, 0.56], [1780, 0.48], [2320, 0.22], [3160, 0], [DURATION, 0]]);
    const belly = flow([[0, 0], [540, 0.08], [1360, 0.42], [1860, 0.34], [2420, 0.14], [3180, 0], [DURATION, 0]]);
    const rippleSize = flow([[0, 0], [540, 4], [1360, 11], [2200, 6], [3160, 0], [DURATION, 0]]);
    const phase = (ms) => (ms / 1000) * 6;
    bend(
      stage,
      ctx,
      "sheet-and-hands",
      [
        {
          amount: lift,
          shape: (x, y) => {
            const w = slack(x, y) * towardCorner(x, y) ** 2;
            return [90 * w, -138 * w];
          },
        },
        {
          amount: belly,
          shape: (x, y) => {
            const w = slack(x, y) * (1 - towardCorner(x, y) ** 2);
            return [10 * w, -44 * w];
          },
        },
        {
          amount: (ms) => rippleSize(ms) * Math.cos(phase(ms)),
          shape: (x, y) => [0, slack(x, y) * Math.sin(RIPPLE * pageCoords(x, y)[1])],
        },
        {
          amount: (ms) => -rippleSize(ms) * Math.sin(phase(ms)),
          shape: (x, y) => [0, slack(x, y) * Math.cos(RIPPLE * pageCoords(x, y)[1])],
        },
      ],
      [paper?.poly]
    );

    // The wrist ribbon lifts once in the gust and settles naturally to rest — no continuous wave.
    const ribbonDeg = flow([[0, 0], [560, -3], [1320, -16], [1920, -10], [2680, 4], [3380, 2.8], [4040, 0.8], [4380, 0.1], [4720, 0]]);
    const ribbonTrail = flow([[0, 0], [600, 4], [1380, 12], [2280, 4], [3200, 0], [DURATION, 0]]);
    drive(ctx, "ribbon-tail", { rotate: ribbonDeg });
    bend(stage, ctx, "ribbon-tail", [
      {
        amount: ribbonTrail,
        shape: (x) => [0, smooth((x - 1110) / 190) * Math.sin((x - 1110) / 56)],
      },
    ]);

    if (!stage.layers) return;
    // One clean gust right before the corner lifts; no speed-line smear.
    particles(stage, ctx, { count: 4, preset: "gust", origin: [140, 560], spread: [120, 320], wind: 720, birth: 480, life: 540, seed: 5 });
    let [px, py] = [36, 486];
    const curl = Array.from({ length: 40 }, (_, i) => {
      const heading = 0.16 * Math.sin(i / 7) - 3.6 * Math.max(0, (i - 27) / 14) ** 1.4;
      return [(px += 9 * Math.cos(heading)), (py += 9 * Math.sin(heading))];
    });
    inkStroke(stage, ctx, { points: curl, widths: [2, 7, 8, 5, 2], at: 480, dur: 320, hold: 20, fadeDur: 280 });
  },
};
