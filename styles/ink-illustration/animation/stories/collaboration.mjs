import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopWave, smooth } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5400;

// The hips of the paperclip, and the point on which the pencil stands
const CLIP_PIVOT = [300, 730];
const PENCIL_PIVOT = [1040, 866];
const WORK_PIVOT = [741, 633];
const CLIP_UPPER_PIVOT = [433, 453];
const PENCIL_UPPER_PIVOT = [1048, 426];

// Inside the borders of the sheet and of its four hands: what is behind them stays hidden
const SHEET_INTERIOR_MASK = [
  [474, 430],
  [472, 408],
  [482, 384],
  [506, 374],
  [546, 376],
  [560, 400],
  [934, 384],
  [938, 368],
  [958, 356],
  [984, 356],
  [1006, 366],
  [1014, 384],
  [1010, 406],
  [1036, 566],
  [1054, 574],
  [1070, 578],
  [1082, 594],
  [1082, 634],
  [1057, 654],
  [1074, 740],
  [1024, 748],
  [760, 784],
  [416, 746],
  [448, 668],
  [404, 654],
  [408, 616],
  [444, 604],
];

const CLIP_INTERIOR_MASK = [
  [210, 320],
  [380, 320],
  [384, 488],
  [340, 670],
  [210, 670],
];

const PENCIL_INTERIOR_MASK = [
  [1132, 320],
  [1235, 320],
  [1140, 680],
  [1048, 680],
  [1092, 456],
];

const band = (value, from, to, soft) => smooth((value - from) / soft) * smooth((to - value) / soft);
/** The wire body is stiff, its legs give, its shoes stay. */
const clipBody = (_x, y) => 1 - smooth((y - 738) / 84);
const clipKnee = (_x, y) => Math.sin(Math.PI * clamp01((y - 738) / 90)) ** 2;
/** The lower arm of the paperclip, from the wire to the wrist. */
const clipForearm = (x, y) => smooth((x - 352) / 44) * band(y + (x - 345) * 0.31, 648 - (x - 352) * 0.35, 698 + (x - 352) * 0.3, 9);
/** The pencil is stiff down to its cone; its free leg gives from the hip to the shoe. */
const pencilLeg = (x, y) => smooth((x - (y < 714 ? 1150 - (y - 700) * 0.45 : 1143 + (y - 714) * 0.17)) / 14) * smooth((y - 672) / 20);
const pencilBody = (x, y) => {
  const leg = pencilLeg(x, y);
  return (1 - leg) * (1 - smooth((y - 786) / 78)) + leg * (1 - smooth((y - 700) / 92));
};
/** 0 at the left pair of hands, 1 at the right one. */
const across = (x) => clamp01((x - 500) / 490);

export default {
  key: "ink/collaboration",
  style: "ink",
  name: "collaboration",
  id: "A08",
  title: "Different things, useful together",
  src: "artwork/collaboration-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 2 adds only short contact strokes under the shoes, drawn while a body presses down. The acting is the drawn ink: a small quick paperclip and a tall slow pencil bend their own legs and arms, the pencil is pulled off one foot, and the sheet between them tilts, sags and straightens with its picture.",
  means:
    "A paperclip and a pencil carry one sheet. The paperclip yanks too early and pulls the pencil off its foot; they stop and look at each other, then crouch together and lift it high on one beat.",
  says:
    "The paperclip yanks too early and hauls the tall pencil off its foot; they stop, share a look, crouch as one and raise the sheet together.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the paperclip, the pencil and the shared illustrated sheet remain clear with motion off.",
  beats: [
    { at: 0, label: "Two different partners, four hands, one sheet" },
    { at: 140, label: "The paperclip coils. Too eager to wait" },
    { at: 420, label: "It yanks! The sheet tips and the pencil comes off its foot" },
    { at: 1080, label: "The pencil hauls back, and now the paperclip is dragged along" },
    { at: 1640, label: "Both let go of the tension; the sheet slumps, and they share a look" },
    { at: 2440, label: "Down together: the paperclip gets there first, and waits" },
    { at: 2900, label: "One beat, one lift: high, level and taut" },
    { at: 4240, label: "Knees cushion the way down; the eraser and the wire settle last" },
  ],
  rig: {
    basePivot: [724, 900],
    actors: [
      // Paperclip's two bold left celebratory ticks (#10 lower-left, #11 upper-left)
      { name: "clip-tick-low", islands: [10], pivot: [465, 349], layer: "front" },
      { name: "clip-tick-top", islands: [11], pivot: [497, 326], layer: "front" },
      // Pencil's two bold right celebratory ticks (#12 upper-right, #9 outer-right)
      { name: "pencil-tick-top", islands: [12], pivot: [978, 304], layer: "front" },
      { name: "pencil-tick-out", islands: [9], pivot: [1019, 318], layer: "front" },
    ],
    cuts: [
      {
        // Curved bold upper arm bridging paperclip right wire (386, 488) to sheet upper-left hand (480, 418).
        // Masked dynamically behind CLIP_INTERIOR_MASK & SHEET_INTERIOR_MASK so telescopic ends stay hidden at t=0.
        name: "clip-upper-arm",
        fromIsland: 0,
        polygon: [
          [382, 464],
          [484, 396],
          [486, 438],
          [388, 514],
        ],
        baseExcludePolygon: [
          [380, 462],
          [486, 394],
          [488, 440],
          [386, 516],
        ],
        attachPaths: [
          {
            // Telescopic left end hidden inside paperclip barrel at t=0
            d: "M 358 505 L 392 485",
            strokeWidth: 18,
          },
          {
            // Telescopic right end hidden inside upper-left mitten & sheet interior mask
            d: "M 476 422 L 494 404",
            strokeWidth: 18,
          },
        ],
        pivot: CLIP_UPPER_PIVOT,
        layer: "back",
      },
      {
        // Straight bold upper arm bridging pencil left barrel (1092, 456) to sheet upper-right hand (1004, 396).
        // Masked dynamically behind PENCIL_INTERIOR_MASK & SHEET_INTERIOR_MASK.
        name: "pencil-upper-arm",
        fromIsland: 0,
        polygon: [
          [1002, 374],
          [1098, 436],
          [1094, 478],
          [1000, 416],
        ],
        baseExcludePolygon: [
          [1000, 372],
          [1100, 434],
          [1096, 480],
          [998, 418],
        ],
        attachPaths: [
          {
            // Telescopic sheet-end aligned to arm centerline, hidden inside upper-right mitten mask
            d: "M 992 377 L 1006 386",
            strokeWidth: 18,
          },
          {
            // Telescopic barrel-end aligned to arm centerline, hidden inside pencil barrel mask
            d: "M 1084 439 L 1114 459",
            strokeWidth: 18,
          },
        ],
        pivot: PENCIL_UPPER_PIVOT,
        layer: "back",
      },
      {
        // Paperclip character (wire loop, legs, sneakers, lower arm up to exact wrist x=398, plus all 5 dry-brush flecks).
        name: "paperclip",
        fromIsland: 0,
        polygon: [
          [144, 286],
          [414, 286],
          [408, 444],
          [386, 488],
          [396, 520],
          [382, 640],
          [398, 636],
          [398, 682],
          [372, 690],
          [392, 768],
          [480, 820],
          [480, 912],
          [144, 912],
        ],
        baseExcludePolygon: [
          [142, 284],
          [416, 284],
          [410, 444],
          [386, 488],
          [398, 520],
          [386, 636],
          [403, 634],
          [403, 684],
          [372, 692],
          [392, 768],
          [482, 820],
          [482, 914],
          [142, 914],
        ],
        includeIslands: [16, 18, 20, 21, 22],
        pivot: CLIP_PIVOT,
        layer: "front",
      },
      {
        // Pencil character (eraser, barrel, inner lines #2/#3, flecks #13/#14/#15/#17/#23, curved lower arm up to
        // exact wrist x=1084, tip, legs, and sneakers). Left barrel attachPath continues cleanly behind the opaque
        // lower-right hand/sheet dynamic mask so tilting never reveals a bite or gap!
        name: "pencil",
        fromIsland: 0,
        polygon: [
          [1100, 178],
          [1330, 178],
          [1330, 960],
          [944, 960],
          [944, 790],
          [1012, 752],
          [1082, 746],
          [1082, 670],
          [1066, 667],
          [1070, 650],
          [1078, 646],
          [1084, 636],
          [1091, 632],
          [1097, 617],
          [1128, 608],
          [1160, 599],
          [1173, 592],
          [1163, 572],
          [1152, 576],
          [1130, 582],
          [1100, 589],
          [1092, 589],
          [1083, 575],
          [1070, 567],
          [1058, 565],
          [1046, 570],
          [1084, 474],
          [1094, 434],
        ],
        baseExcludePolygon: [
          [1098, 176],
          [1308, 176],
          [1308, 914],
          [942, 914],
          [942, 790],
          [1012, 752],
          [1082, 746],
          [1082, 670],
          [1066, 667],
          [1070, 650],
          [1078, 646],
          [1084, 636],
          [1091, 632],
          [1097, 617],
          [1128, 608],
          [1160, 599],
          [1173, 592],
          [1163, 572],
          [1152, 576],
          [1130, 582],
          [1100, 589],
          [1092, 589],
          [1083, 575],
          [1070, 567],
          [1058, 565],
          [1046, 570],
          [1084, 474],
          [1094, 434],
        ],
        attachPaths: [
          {
            // Left pencil barrel wall continuation tucked behind the opaque lower gripping hand & sheet corner (0.00% rest delta)
            d: "M 1068 556 L 1029 761",
            strokeWidth: 11,
          },
          // The inner line of the barrel goes on behind the lower hand and the corner of the sheet
          { d: "M 1086 603 L 1074 642", strokeWidth: 5 },
          { d: "M 1068 666 L 1046 736", strokeWidth: 5 },
          // The right edge of the barrel goes on behind the lower arm
          { d: "M 1172 572 L 1163 616", strokeWidth: 12 },
        ],
        includeIslands: [2, 3, 13, 14, 15, 17, 23],
        pivot: PENCIL_PIVOT,
        layer: "back",
      },
      {
        // Shared illustrated work sheet + all four complete gripping hands (#1 frame, #4 circle, #5 triangle,
        // #6/#7/#8 text lines, and #19 bottom-edge dry-brush fleck). Cut flush at exact wrist centers
        // CLIP_WRIST [398, 658] and PENCIL_WRIST [1084, 608] with rest-hidden round-cap joint seals.
        name: "shared-work",
        fromIsland: 0,
        polygon: [
          [402, 360],
          [1018, 344],
          [1016, 424],
          [1048, 562],
          [1058, 566],
          [1070, 568],
          [1083, 576],
          [1092, 591],
          [1088, 612],
          [1086, 636],
          [1068, 662],
          [1080, 745],
          [1040, 748],
          [1022, 751],
          [1010, 756],
          [960, 768],
          [880, 786],
          [750, 808],
          [398, 760],
          [416, 682],
          [398, 682],
          [398, 636],
          [416, 594],
          [462, 444],
          [462, 392],
        ],
        baseExcludePolygon: [
          [400, 358],
          [1020, 342],
          [1018, 424],
          [1048, 562],
          [1058, 566],
          [1070, 568],
          [1083, 576],
          [1092, 591],
          [1088, 612],
          [1086, 636],
          [1074, 662],
          [1084, 750],
          [1040, 753],
          [1014, 758],
          [960, 772],
          [880, 790],
          [750, 812],
          [394, 764],
          [420, 690],
          [394, 690],
          [398, 636],
          [416, 594],
          [462, 444],
          [462, 392],
        ],
        attachPaths: [
          {
            // Left lower-wrist round-cap joint seal tucked strictly inside wrist ink at CLIP_WRIST [398, 658]
            d: "M 394 658 L 397 658",
            strokeWidth: 16,
          },
          {
            // Right lower-wrist round-cap joint seal tucked strictly inside wrist ink at PENCIL_WRIST [1084, 603]
            d: "M 1087 603 L 1088 603",
            strokeWidth: 16,
          },
        ],
        includeIslands: [1, 4, 5, 6, 7, 8, 19],
        pivot: WORK_PIVOT,
        layer: "front",
      },
      {
        // The lower arm of the pencil crosses in front of its barrel, so it is a layer of its own.
        name: "pencil-forearm",
        fromIsland: 0,
        polygon: [
          [1080, 588],
          [1100, 589],
          [1130, 582],
          [1152, 576],
          [1163, 572],
          [1173, 592],
          [1160, 599],
          [1128, 608],
          [1097, 617],
          [1091, 632],
          [1084, 636],
          [1080, 634],
        ],
        baseExcludePolygon: [
          [1080, 588],
          [1100, 589],
          [1130, 582],
          [1152, 576],
          [1163, 572],
          [1173, 592],
          [1160, 599],
          [1128, 608],
          [1097, 617],
          [1091, 632],
          [1084, 636],
          [1080, 634],
        ],
        pivot: [1124, 602],
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    // Every part of the big island is in some cut. Without the copy in the base, no hairline stays along the cuts and no mask is painted.
    stage.frames?.get("base").inner.querySelector('[data-island="0"]')?.remove();

    // Compact and quick: the paperclip is always first, stops hard and bounces once.
    const clip = {
      x: flow([[0, 0], [260, 14], [640, -30], [1000, -34], [1340, 24], [1660, 10], [2380, 16], [2660, 6], [3320, -16], [4060, -12], [4560, 8], [5200, 0]]),
      y: flow([[0, 0], [260, 30], [600, -34], [780, -24], [1000, -28], [1360, 14], [1680, 30], [1880, 20], [2300, 22], [2640, 40], [2900, 39], [3280, -36], [3480, -24], [4060, -28], [4540, 28], [4860, -4], [5200, 0]]),
      rotate: flow([[0, 0], [260, 7], [620, -15], [1000, -13], [1340, 4], [1680, 1], [1920, 9], [2360, 8], [2680, 5], [3300, -9], [4060, -7], [4540, 4], [4900, -1], [5200, 0]]),
    };
    // Tall and top-heavy: the pencil answers 150 ms late, in long arcs.
    const pencil = {
      x: flow([[0, 0], [480, 0], [860, -14], [1340, 10], [1780, -2], [2760, -4], [3440, 4], [4100, 4], [4680, -5], [5280, 0]]),
      y: flow([[0, 0], [480, 3], [860, -10], [1340, 10], [1780, 14], [2380, 12], [2880, 26], [3420, -25], [3700, -16], [4100, -19], [4660, 16], [5000, -2], [5280, 0]]),
      rotate: flow([[0, 0], [480, 1.6], [900, -10.5], [1320, 7.5], [1760, -1], [2100, -6], [2440, -5.4], [2860, -4], [3440, 6.4], [3800, 4.6], [4120, 5.4], [4680, -2.6], [5040, 0.8], [5280, 0]]),
    };
    // The free shoe leaves the floor when the pencil is pulled over it, and stamps down as it hauls back.
    const kick = flow([[0, 0], [560, 0], [900, 74], [1240, -3], [1400, 0], [5400, 0]]);
    // What each pair of hands does to its side of the sheet
    const left = {
      x: flow([[0, 0], [260, 12], [640, -36], [1020, -34], [1360, 52], [1700, 18], [2380, 18], [2680, 10], [3320, -12], [4060, -10], [4560, 8], [5240, 0]]),
      y: flow([[0, 0], [260, 26], [620, -122], [800, -108], [1020, -112], [1380, 0], [1700, 34], [2340, 28], [2680, 48], [2900, 47], [3300, -106], [3520, -86], [4060, -92], [4560, 30], [4880, -4], [5240, 0]]),
    };
    const right = {
      x: flow([[0, 0], [480, 0], [860, -60], [1340, 36], [1740, 2], [2160, -14], [2820, -10], [3440, 12], [4100, 10], [4660, -8], [5260, 0]]),
      y: flow([[0, 0], [440, 12], [900, 22], [1340, -64], [1760, 36], [2380, 32], [2880, 50], [3420, -100], [3660, -82], [4100, -88], [4680, 28], [5000, -4], [5260, 0]]),
    };
    // Taut while they pull apart, slack when they stop, and a proud bow at the top.
    const sag = flow([[0, 0], [260, 26], [660, -6], [980, 22], [1340, -16], [1760, 64], [1980, 46], [2380, 50], [2860, 62], [3380, -40], [3640, -12], [4080, -24], [4640, 46], [5000, -8], [5260, 0]]);

    const belly = (x) => Math.sin(Math.PI * across(x));
    // One wave from the first pull, and one from the shared lift.
    const ripple = (ms) =>
      loopWave(ms, { amp: 20, cycles: 0, phase: Math.PI / 2, at: 420, dur: 1500, fadeIn: 240, fadeOut: 800 }) +
      loopWave(ms, { amp: 15, cycles: 0, phase: Math.PI / 2, at: 2900, dur: 1500, fadeIn: 300, fadeOut: 900 });
    const phase = (ms) => (ms - 420) / 150;
    const wave = (x) => (across(x) * 3 * Math.PI) / 2;
    const paper = [
      { amount: left.x, shape: (x) => [1 - across(x), 0] },
      { amount: left.y, shape: (x) => [0, 1 - across(x)] },
      { amount: right.x, shape: (x) => [across(x), 0] },
      { amount: right.y, shape: (x) => [0, across(x)] },
      { amount: sag, shape: (x, y) => [0, belly(x) * (0.72 + 0.28 * smooth((y - 420) / 330))] },
      { amount: (ms) => ripple(ms) * Math.sin(phase(ms)), shape: (x) => [0, belly(x) * Math.cos(wave(x))] },
      { amount: (ms) => -ripple(ms) * Math.cos(phase(ms)), shape: (x) => [0, belly(x) * Math.sin(wave(x))] },
    ];
    const held = (modes, weight) =>
      modes.map(({ amount, shape }) => ({
        amount,
        shape: (x, y) => {
          const w = weight(x, y);
          return w ? shape(x, y).map((reach) => w * reach) : [0, 0];
        },
      }));
    const leftHands = paper.slice(0, 2);
    const rightHands = paper.slice(2, 4);

    const mask = (name, polygon, targets) =>
      mountOccluder(stage, { name, targets: targets.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    const sheetMask = mask("sheet", SHEET_INTERIOR_MASK, ["clip-upper-arm", "pencil-upper-arm", "pencil"]);
    const clipMask = mask("clip", CLIP_INTERIOR_MASK, ["clip-upper-arm"]);
    const pencilMask = mask("pencil", PENCIL_INTERIOR_MASK, ["pencil-upper-arm"]);

    bend(stage, ctx, "shared-work", paper, [sheetMask]);
    // Spring steel: the high end of the wire trails every start and whips past every stop.
    const [, whip] = followChain((ms) => clip.x(ms) + clip.rotate(ms) * 4, { joints: 2, lag: 32, freq: 3.4, zeta: 0.34, duration: DURATION, fade: 300 });
    const high = (y) => Math.max(0, (600 - y) / 290) ** 2;
    // Knees go out while a body is low, and in while it stretches.
    bend(
      stage,
      ctx,
      "paperclip",
      [
        ...carried(CLIP_PIVOT, clip, (x, y) => clipBody(x, y) * (1 - clipForearm(x, y))),
        ...held(leftHands, clipForearm),
        { amount: clip.y, shape: (x, y) => [clipKnee(x, y) * (x > 300 ? 0.75 : -0.55), 0] },
        { amount: whip, shape: (x, y) => [0.32 * high(y) * (1 - clipForearm(x, y)), 0] },
      ],
      [clipMask]
    );
    bend(
      stage,
      ctx,
      "pencil",
      [
        ...carried(PENCIL_PIVOT, pencil, pencilBody),
        { amount: pencil.y, shape: (x, y) => [0.9 * pencilLeg(x, y) * Math.sin(Math.PI * clamp01((y - 700) / 92)) ** 2, 0] },
        {
          amount: kick,
          shape: (x, y) => {
            const w = pencilLeg(x, y) * smooth((x - 1090) / 40) * smooth((y - 716) / 100);
            return [0.5 * w, -w * (0.7 + 0.3 * smooth((x - 1180) / 100))];
          },
        },
      ],
      [pencilMask]
    );
    // An arm belongs to its body at one end and to the sheet at the other.
    const toLeftHand = (x) => smooth((x - 388) / 88);
    const toRightHand = (x) => smooth((1094 - x) / 88);
    bend(stage, ctx, "clip-upper-arm", [...carried(CLIP_PIVOT, clip, (x) => 1 - toLeftHand(x)), ...held(leftHands, toLeftHand)]);
    bend(stage, ctx, "pencil-upper-arm", [...carried(PENCIL_PIVOT, pencil, (x) => 1 - toRightHand(x)), ...held(rightHands, toRightHand)]);

    const toLowerHand = (x) => smooth((1164 - x) / 78);
    bend(stage, ctx, "pencil-forearm", [...carried(PENCIL_PIVOT, pencil, (x) => 1 - toLowerHand(x)), ...held(rightHands, toLowerHand)]);

    // Each pair of accents rides with its hand. The left one shouts first, and at the top both agree.
    const accents = [
      { name: "clip-tick-low", hand: left, first: 1.3, at: 3180, dx: -18, dy: -8 },
      { name: "clip-tick-top", hand: left, first: 1.2, at: 3230, dx: -8, dy: -20 },
      { name: "pencil-tick-top", hand: right, first: -0.3, at: 3300, dx: 1, dy: -21 },
      { name: "pencil-tick-out", hand: right, first: -0.3, at: 3350, dx: 17, dy: -15 },
    ];
    for (const { name, hand, first, at, dx, dy } of accents) {
      const pop = flow([[0, 0], [260, -0.3], [660, first], [1100, 0.4], [1760, -0.4], [2860, -0.5], [at + 200, 1.3], [at + 700, 0.8], [4700, 0]]);
      drive(ctx, name, { x: (ms) => hand.x(ms) + dx * pop(ms), y: (ms) => hand.y(ms) + dy * pop(ms) });
    }

    // A dry run has no layers to draw in.
    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [304, 916], width: 380, strokes: 2, show: (ms) => (clip.y(ms) - 10) / 30 });
    mountContactShadow(stage, ctx, { at: [1010, 914], width: 210, strokes: 2, show: (ms) => Math.max(kick(ms) / 60, (pencil.y(ms) - 6) / 14) });
  },
};
