import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, inkStroke, particles, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, invXformPt, loopWave, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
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
    "Rung 2 adds only two short-lived ink accents: strokes of wind while the gust comes in, and dry-brush speed lines behind the hand that dives after the page. The acting is the drawn ink: the sheet swings like a sail from the right grip, the left hand is torn off it and catches it again, and the wire bends through its whole height.",
  means:
    "A gust tears one side of a drafted sheet out of the hand of a small serious paperclip. It hangs on with the other hand, dives after the page, slaps it down and smooths the idea flat.",
  says:
    "A gust rips the page out of one hand; the paperclip hangs on with the other, coils, dives, slaps the sheet down and pats the last corner flat.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the upright wire paperclip, drafted sheet with its diagram and lines, wrist ribbon and ticks stay clear with motion off.",
  beats: [
    { at: 0, label: "The paperclip holds the drafted sheet in both hands" },
    { at: 160, label: "The loose corner twitches. Did you see that?" },
    { at: 560, label: "The gust gets under the page and the wire braces against it" },
    { at: 1000, label: "One hand is torn off! The page swings up like a sail" },
    { at: 1500, label: "The wire coils, dives across and slaps the corner down" },
    { at: 2500, label: "Full weight on both hands: a flattening wave runs to the edge" },
    { at: 3260, label: "One corner pokes up again. Pat" },
    { at: 3900, label: "Straight, composed, as if nothing happened" },
  ],
  rig: {
    basePivot: BODY_PIVOT,
    actors: [
      // Four accents: the left pair goes with the left hand, the right pair with the sheet
      { name: "tick-left-low", islands: [7], pivot: [492, 480], layer: "front" },
      { name: "tick-left-high", islands: [8], pivot: [512, 464], layer: "front" },
      { name: "tick-right-low", islands: [9], pivot: [1096, 684], parent: "sheet-and-hands", layer: "front" },
      { name: "tick-right-high", islands: [10], pivot: [1106, 672], parent: "sheet-and-hands", layer: "front" },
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

    // Notice, brace, get pulled up, coil, dive over the page, press twice, pat, and stand as if nothing had happened.
    const body = {
      x: flow([[0, 0], [300, -6], [820, 12], [1240, -6], [1660, 18], [1980, -34], [2300, -26], [2700, -16], [3200, 4], [3560, -10], [4100, 2], [4800, 0]]),
      y: flow([[0, 0], [820, 8], [1280, -26], [1660, 20], [1880, -22], [2140, 22], [2420, 6], [2660, 20], [3180, -6], [3540, 8], [4100, -3], [4800, 0]]),
      rotate: flow([[0, 0], [300, -2.4], [560, -1.6], [860, 3.5], [1280, -3.5], [1680, 4.5], [2000, -7], [2300, -4], [2680, -5], [3200, 2], [3560, -2.6], [4100, 1], [4800, 0]]),
    };
    // Around the grip of the right hand: up like a sail, a held flap, and down with a slap.
    const sheet = {
      x: flow([[0, 0], [860, 6], [1360, -12], [1960, -6], [2260, -4], [2700, 6], [3300, 0], [4700, 0]]),
      y: flow([[0, 0], [860, 6], [1360, -16], [1960, -10], [2260, 16], [2440, 4], [2700, 14], [3240, -8], [3800, 0], [4700, 0]]),
      rotate: flow([[0, 0], [300, 0.7], [500, 0.2], [900, 3.6], [1400, 15], [1640, 12.4], [1900, 14.6], [2220, -3.6], [2420, 1.2], [2700, -1.6], [3240, 0.8], [3700, 0], [4700, 0]]),
    };
    const on = (point, pivot, pose) => (ms) => xformPt(point, pivot, pose.x(ms), pose.y(ms), pose.rotate(ms));

    // The left hand: held by the page, torn off, thrown up, and back over the corner in one arc.
    const gripped = on(HAND_PIVOT, SHEET_PIVOT, sheet);
    const loose = flow([[0, 0], [960, 0], [1180, 1], [1800, 1], [1990, 0], [5000, 0]]);
    const free = {
      x: flow([[960, 10], [1300, -24], [1480, -38], [1680, 22], [1850, -30], [1990, 26]]),
      y: flow([[960, -40], [1290, -226], [1480, -190], [1680, -168], [1850, -262], [1990, -112]]),
      rotate: flow([[960, 6], [1300, 52], [1480, 34], [1680, 58], [1850, 30], [1990, 10]]),
    };
    const mix = (free, held) => (ms) => {
      const w = loose(ms);
      return w * free(ms) + (1 - w) * held(ms);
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
    // The arms are children of the body, so this mask needs no track of its own.
    mountOccluder(stage, { name: "torso", targets: [{ actor: "left-arm" }, { actor: "right-arm" }], pivot: null, polygon: TORSO_INTERIOR_OCCLUDER });

    // How a point of another part moves as seen from the body
    const seen = (point, pivot, pose) => {
      const world = on(point, pivot, pose);
      return (ms) => invXformPt(world(ms), BODY_PIVOT, body.x(ms), body.y(ms), body.rotate(ms));
    };

    // Spring steel bends through its whole height. It stores the brace, the coil and the dive, and swings past each.
    const spine = flow([[0, 0], [320, -16], [560, -10], [860, 52], [1300, -56], [1700, 84], [2020, -108], [2320, -44], [2680, -84], [3180, 38], [3420, -6], [3620, -26], [4060, 14], [4400, -5], [4860, 0]]);
    const [, whip] = followChain(spine, { joints: 2, lag: 32, freq: 3.6, zeta: 0.32, duration: DURATION, fade: 300 });
    const crown = (ms) => spine(ms) + 0.5 * whip(ms);
    const curve = (x, y) => {
      // The holes of the sheet and of the hands in this layer reach far beyond the wire and stay as they are.
      const h = Math.max(0, (540 - y) / 410) * smooth((x - 690) / 60);
      return [h * h, ((x - 993 + y * 0.22) * 2 * h) / 410];
    };
    // Each arm is anchored in the torso and turns to its wrist, so no joint can open.
    const shoulder = ({ root }) => {
      const [cx, cy] = curve(...root);
      return (ms) => [root[0] + crown(ms) * cx, root[1] + crown(ms) * cy];
    };
    bend(stage, ctx, "left-arm", limb(LEFT_ARM, shoulder(LEFT_ARM), seen(LEFT_ARM.tip, HAND_PIVOT, hand)));
    bend(stage, ctx, "right-arm", limb(RIGHT_ARM, shoulder(RIGHT_ARM), seen(RIGHT_ARM.tip, SHEET_PIVOT, sheet)));
    // The foot of the wire stays level behind the edge of the sheet. Where the sheet rises, the paper covers it.
    const edge = seen(BODY_PIVOT, SHEET_PIVOT, sheet);
    const foot = { x: (ms) => 0.5 * (edge(ms)[0] - BODY_PIVOT[0]), y: (ms) => Math.max(0, edge(ms)[1] - BODY_PIVOT[1]), rotate: (ms) => -body.rotate(ms) };
    bend(stage, ctx, "base", [
      ...carried(BODY_PIVOT, foot, (x, y) => smooth((y - 400) / 165) * smooth((1010 - x) / 40)),
      { amount: crown, shape: curve },
    ]);

    // Air under the page: a twitch, the sail, a slap, and one corner that will not lie down until it is patted.
    const lift = flow([[0, 0], [260, 0.34], [470, 0.04], [900, 0.4], [1420, 1], [1640, 0.8], [1900, 1.04], [2240, -0.2], [2460, 0.24], [2800, -0.05], [3260, 0.3], [3460, 0.26], [3620, -0.05], [3900, 0], [4700, 0]]);
    const belly = flow([[0, 0], [560, 0.1], [1000, 0.8], [1420, 0.5], [1660, 1], [1960, 0.4], [2300, -0.6], [2620, 0.4], [3000, -0.16], [3600, 0], [4700, 0]]);
    const rippleSize = flow([[0, 0], [500, 6], [1100, 24], [1800, 28], [2300, 16], [3100, 8], [4500, 0]]);
    const phase = (ms) => (ms / 1000) * 9;
    bend(
      stage,
      ctx,
      "sheet-and-hands",
      [
        {
          amount: lift,
          shape: (x, y) => {
            const w = slack(x, y) * towardCorner(x, y) ** 2;
            return [96 * w, -150 * w];
          },
        },
        {
          amount: belly,
          shape: (x, y) => {
            const w = slack(x, y) * (1 - towardCorner(x, y) ** 2);
            return [12 * w, -56 * w];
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

    // The ribbon streams in the wind and is the last thing to come to rest.
    const ribbonDeg = flow([[0, 0], [420, -5], [1000, -20], [1500, -34], [1900, -24], [2380, 20], [2860, -10], [3400, 8], [3960, -4], [4400, 2], [4900, 0]]);
    drive(ctx, "ribbon-tail", { rotate: ribbonDeg });
    bend(stage, ctx, "ribbon-tail", [
      {
        amount: (ms) => loopWave(ms, { amp: 22, cycles: 5, at: 200, dur: 4600, fadeIn: 700, fadeOut: 1400 }),
        shape: (x) => [0, smooth((x - 1110) / 190) * Math.sin((x - 1110) / 48)],
      },
    ]);

    // Each pair of accents belongs to its own hand: left at the catch, right when the weight comes down.
    const accents = [
      { name: "tick-left-low", at: 2160, dx: -26, dy: -14, hold: hand },
      { name: "tick-left-high", at: 2190, dx: -16, dy: -26, hold: hand },
      { name: "tick-right-high", at: 2280, dx: 24, dy: 5 },
      { name: "tick-right-low", at: 2310, dx: 17, dy: 20 },
    ];
    for (const { name, at, dx, dy, hold } of accents) {
      const pop = flow([[0, 0], [300, 0.5], [700, 0], [at - 200, -0.4], [at + 90, 1.3], [at + 460, 0.7], [at + 1500, 0]]);
      drive(ctx, name, { x: (ms) => dx * pop(ms) + (hold?.x(ms) ?? 0), y: (ms) => dy * pop(ms) + (hold?.y(ms) ?? 0) });
    }

    // A dry run has no layers to draw in.
    if (!stage.layers) return;
    // The wind is there just before the page answers it.
    particles(stage, ctx, { count: 7, preset: "gust", origin: [120, 560], spread: [140, 420], wind: 900, birth: 520, life: 620, seed: 5 });
    for (const [at, y, size] of [[520, 452, 1], [640, 668, 0.86]]) {
      let [px, py] = [16, y];
      const curl = Array.from({ length: 48 }, (_, i) => {
        const heading = 0.22 * Math.sin(i / 7) - 5.4 * Math.max(0, (i - 31) / 16) ** 1.4;
        return [(px += 9.5 * size * Math.cos(heading)), (py += 9.5 * size * Math.sin(heading))];
      });
      inkStroke(stage, ctx, { points: curl, widths: [2, 9, 11, 8, 3], at, dur: 360, hold: 30, fadeDur: 380 });
    }
    // Behind the hand and not on it
    smear(stage, ctx, { of: (ms) => [HAND_PIVOT[0] + hand.x(ms - 56), HAND_PIVOT[1] + hand.y(ms - 56)], at: 1720, dur: 440, threshold: 0.5 });
  },
};
