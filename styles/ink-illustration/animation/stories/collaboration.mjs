import { bend, carried, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopEnvelope, loopWave, smooth } from "../../../../animation/engine/physics.mjs";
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
    "Rung 2 adds only quiet contact strokes under the planted shoes as weight shifts. Both the compact paperclip and tall pencil keep their feet grounded throughout, pausing to exchange a glance before lifting the shared sheet together and settling calmly.",
  means:
    "A paperclip and a tall pencil hold one sheet between them. The paperclip leans and pulls slightly early while the pencil shifts its weight with both feet grounded; they pause to look at each other, then raise the sheet together slowly and set it down calmly.",
  says:
    "The paperclip pulls slightly early while the tall pencil shifts weight with both feet planted; they pause to share a glance, then lift the sheet together smoothly and settle calmly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the paperclip, the pencil and the shared illustrated sheet remain clear with motion off.",
  beats: [
    { at: 0, label: "Two grounded partners hold one illustrated sheet between them" },
    { at: 360, label: "The paperclip leans back and lifts its side slightly early" },
    { at: 700, label: "The tall pencil absorbs the pull by shifting weight across both planted feet" },
    { at: 1500, label: "Both ease the tension and pause for a quiet shared glance" },
    { at: 2120, label: "Knees soften together in quiet agreement" },
    { at: 2520, label: "A slow, level synchronized lift brings the sheet up smoothly by 3140 ms" },
    { at: 3460, label: "Both lower the sheet steadily onto soft knees with no rebound" },
    { at: 5060, label: "Partners, sheet, and planted shoes rest cleanly at the starting pose" },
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

    // Grounded paperclip leans/pulls slightly early, eases for the shared glance, then joins a slow level lift by 3140 ms.
    const clip = {
      x: flow([[0, 0], [420, 4], [940, -11], [1600, 5], [2080, 5], [2480, 2], [3120, -6], [3460, -5.5], [4260, -1.8], [4720, -0.25], [5060, 0]]),
      y: flow([[0, 0], [420, 10], [940, 4], [1600, 6], [2080, 6], [2480, 12], [3120, -3], [3460, -2.8], [4260, -0.9], [4720, -0.12], [5060, 0]]),
      rotate: flow([[0, 0], [420, 2.4], [940, -5.8], [1600, 3.6], [2080, 3.6], [2480, 2], [3120, -3.5], [3460, -3.2], [4260, -1], [4720, -0.15], [5060, 0]]),
    };
    // Tall pencil keeps both feet grounded throughout: shifts weight calmly, shares the look, and lifts slowly with the clip.
    const pencil = {
      x: flow([[0, 0], [520, 0], [1040, -6], [1500, 4], [1800, -2], [2100, -2], [2520, -2], [3140, 3], [3460, 2.8], [4260, 0.9], [4720, 0.12], [5060, 0]]),
      y: flow([[0, 0], [520, 1], [1040, 7], [1500, 6], [1800, 6], [2100, 6], [2520, 10], [3140, -2], [3460, -1.8], [4260, -0.6], [4720, -0.08], [5060, 0]]),
      rotate: flow([[0, 0], [520, 0.5], [1040, -4.2], [1500, 2.2], [1800, -2.4], [2100, -2.4], [2520, -1.6], [3140, 3], [3460, 2.8], [4260, 0.9], [4720, 0.12], [5060, 0]]),
    };

    // Sheet motion driven by each pair of hands: modest early left pull, level pause, slow synchronized lift by 3140 ms, quiet return.
    const left = {
      x: flow([[0, 0], [420, 4], [940, -15], [1600, 8], [2080, 8], [2480, 4], [3120, -5], [3460, -4.5], [4260, -1.4], [4720, -0.2], [5060, 0]]),
      y: flow([[0, 0], [420, 8], [940, -40], [1600, 8], [2080, 8], [2480, 16], [3120, -46], [3460, -44], [4260, -14], [4720, -1.8], [5060, 0]]),
    };
    const right = {
      x: flow([[0, 0], [520, 0], [1040, -14], [1500, 10], [1800, -4], [2100, -4], [2520, -4], [3140, 5], [3460, 4.5], [4260, 1.4], [4720, 0.2], [5060, 0]]),
      y: flow([[0, 0], [520, 2], [1040, 8], [1500, -8], [1800, 8], [2100, 8], [2520, 16], [3140, -44], [3460, -42], [4260, -13], [4720, -1.7], [5060, 0]]),
    };
    const sag = flow([[0, 0], [440, 8], [960, -2], [1640, 16], [2100, 16], [2520, 20], [3140, -8], [3460, -7.5], [4260, -2.3], [4720, -0.3], [5060, 0]]);

    const belly = (x) => Math.sin(Math.PI * across(x));
    const ripple = (ms) =>
      loopWave(ms, { amp: 6, cycles: 0, phase: Math.PI / 2, at: 520, dur: 1100, fadeIn: 240, fadeOut: 520 }) +
      loopWave(ms, { amp: 5, cycles: 0, phase: Math.PI / 2, at: 2660, dur: 900, fadeIn: 220, fadeOut: 460 });
    const phase = (ms) => (ms - 520) / 180;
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
    // Critically damped wire follow-through (zeta >= 0.74), quiet amplitude.
    const [, whip] = followChain((ms) => clip.x(ms) + clip.rotate(ms) * 2.5, { joints: 2, lag: 40, freq: 2.4, zeta: 0.74, duration: DURATION, fade: 340 });
    const high = (y) => Math.max(0, (600 - y) / 290) ** 2;
    bend(
      stage,
      ctx,
      "paperclip",
      [
        ...carried(CLIP_PIVOT, clip, (x, y) => clipBody(x, y) * (1 - clipForearm(x, y))),
        ...held(leftHands, clipForearm),
        { amount: clip.y, shape: (x, y) => [clipKnee(x, y) * (x > 300 ? 0.36 : -0.26), 0] },
        { amount: whip, shape: (x, y) => [0.14 * high(y) * (1 - clipForearm(x, y)), 0] },
      ],
      [clipMask]
    );
    // Tall pencil keeps both feet grounded: gentle knee absorption with zero mid-air kick.
    bend(
      stage,
      ctx,
      "pencil",
      [
        ...carried(PENCIL_PIVOT, pencil, pencilBody),
        { amount: pencil.y, shape: (x, y) => [0.3 * pencilLeg(x, y) * Math.sin(Math.PI * clamp01((y - 700) / 92)) ** 2, 0] },
      ],
      [pencilMask]
    );
    const toLeftHand = (x) => smooth((x - 388) / 88);
    const toRightHand = (x) => smooth((1094 - x) / 88);
    bend(stage, ctx, "clip-upper-arm", [...carried(CLIP_PIVOT, clip, (x) => 1 - toLeftHand(x)), ...held(leftHands, toLeftHand)]);
    bend(stage, ctx, "pencil-upper-arm", [...carried(PENCIL_PIVOT, pencil, (x) => 1 - toRightHand(x)), ...held(rightHands, toRightHand)]);

    const toLowerHand = (x) => smooth((1164 - x) / 78);
    bend(stage, ctx, "pencil-forearm", [...carried(PENCIL_PIVOT, pencil, (x) => 1 - toLowerHand(x)), ...held(rightHands, toLowerHand)]);

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [304, 916],
      width: 380,
      strokes: 2,
      show: (ms) => clamp01(clip.y(ms) / 12) * 0.55 * loopEnvelope(ms, 180, 4860, 260, 320),
    });
    mountContactShadow(stage, ctx, {
      at: [1010, 914],
      width: 210,
      strokes: 2,
      show: (ms) => clamp01(pencil.y(ms) / 10) * 0.55 * loopEnvelope(ms, 180, 4860, 260, 320),
    });
  },
};
