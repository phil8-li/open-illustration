import { bend, carried, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, smooth } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4800;

// Where thumb and finger hold the page
const PINCH = [886, 316];
const WRIST = [650, 330];

// The page stands behind the rail and in front of the easel
const RAIL_OCCLUDER = [
  [801, 754], [815, 740], [830, 740], [1135, 785], [1152, 792], [1156, 806], [1152, 832], [1100, 826], [880, 795], [805, 782], [799, 768],
];
const PAGE_OCCLUDER = [[862, 262], [900, 262], [1284, 297], [1218, 590], [1190, 720], [1172, 812], [768, 758], [856, 350]];

/** The sleeve leaves the picture on the left, so it follows the hand only in part. */
const reach = (x) => 0.32 + 0.68 * smooth((x - 170) / 460);
/** 1 on the page, 0 on the hand that holds it. */
const isPage = (x, y) => Math.max(smooth((x - 876) / 44), smooth((y - 392) / 34) * smooth((x - 700) / 40));
const isHand = (x, y) => (1 - isPage(x, y)) * smooth((x - 500) / 160);
/** The page hangs from the grip: the further down, the freer. */
const hanging = (x, y) => isPage(x, y) * Math.max(0, (y - 330) / 440) ** 2;

export default {
  key: "ink/share",
  style: "ink",
  name: "share",
  id: "A07",
  title: "Choose what to share",
  src: "artwork/share-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 2 adds only subtle contact strokes under the easel legs as the page lands. The wrist tilts first, the forearm lifts the sunrise sheet smoothly off the easel while the paper lags softly, holds still for a clear view, and returns corner first with no scaling or extra pat.",
  means:
    "A hand tilts at the wrist and smoothly lifts the sunrise page off its easel, holding it still so the viewer can see it clearly while the strapped notebook remains closed beside it, then sets the page back corner first.",
  says:
    "The wrist leads a smooth lift of the sunrise page off its easel while the paper drapes softly behind; after a calm hold to show the picture, it settles back corner first beside the strapped notebook.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the strapped notebook and the sunrise page on its easel remain clear with motion off.",
  beats: [
    { at: 0, label: "A strapped notebook rests closed beside the sunrise page on its easel" },
    { at: 380, label: "Fingers settle softly on the top edge as the wrist tilts first" },
    { at: 720, label: "Forearm lifts smoothly while the sunrise page trails with gentle drape" },
    { at: 1760, label: "A calm, unhurried hold presents the sunrise clearly at true scale" },
    { at: 2680, label: "Wrist guides the page back along one smooth arc toward the rail" },
    { at: 3500, label: "The lower left corner touches the rail first, letting the edge settle flat" },
    { at: 4200, label: "Hand, wrist, cuff, and page rest quietly at the starting pose" },
  ],
  rig: {
    basePivot: [470, 745],
    actors: [],
    cuts: [
      {
        // The rear leg of the easel and the frame behind the page
        name: "easel-back",
        fromIsland: 0,
        polygon: [
          [1219, 625],
          [1240, 600],
          [1315, 600],
          [1315, 895],
          [1235, 895],
          [1200, 712],
        ],
        // One hole for the leg, the page and the hand
        baseExcludePolygon: [
          [100, 120],
          [925, 120],
          [1320, 270],
          [1320, 895],
          [1235, 895],
          [1201, 716],
          [1184, 800],
          [1178, 826],
          [1159, 824],
          [1158, 802],
          [1155, 792],
          [1150, 786],
          [1136, 780],
          [830, 735],
          [812, 734],
          [802, 742],
          [797, 754],
          [797, 771],
          [760, 773],
          [760, 735],
          [832, 430],
          [780, 445],
          [700, 470],
          [100, 520],
        ],
        attachPaths: [
          { d: "M 836 756 L 1016 320", strokeWidth: 15 },
          { d: "M 874 762 L 1052 330", strokeWidth: 15 },
          { d: "M 1094 794 L 1044 325", strokeWidth: 15 },
          { d: "M 1134 800 L 1082 322", strokeWidth: 15 },
          { d: "M 1010 318 L 1088 326", strokeWidth: 16 },
          { d: "M 1216.5 648 L 1101 331", strokeWidth: 15, strokeLinecap: "butt" },
          { d: "M 1211 720 L 1098 396", strokeWidth: 15 },
        ],
        pivot: [975, 945],
        layer: "back",
      },
      {
        // The hand and the page in its fingers are one layer that bends. The rail hides the lower edge of the page.
        name: "hand-and-page",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [100, 120],
          [925, 120],
          [1320, 270],
          [1320, 310],
          [1234, 560],
          [1219, 625],
          [1200, 712],
          [1183, 800],
          [1177, 824],
          [1158, 822],
          [1157, 802],
          [1154, 791],
          [1149, 784],
          [1135, 776],
          [1059, 762],
          [983, 751],
          [906, 740],
          [830, 731],
          [814, 731],
          [803, 740],
          [798, 752],
          [799, 770],
          [760, 772],
          [760, 735],
          [832, 430],
          [780, 445],
          [700, 470],
          [100, 520],
        ],
        attachPaths: [{ d: "M 796 763 L 1162 812", strokeWidth: 12, strokeLinecap: "butt" }],
        includeIslands: [2, 3, 4, 6, 14, 17, 20, 21, 22, 23, 24, 25, 26, 28, 30, 31, 32, 37, 38, 39, 43],
        pivot: [886, 316],
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // Wrist leads -> forearm lifts smoothly -> calm still hold (1760..2680 ms) -> one corner-first landing by ~3500 ms (no zoom, no pat).
    const x = flow([[0, 0], [420, 4], [780, 2], [1740, -24], [2680, -24], [3120, -10], [3500, -2], [3920, -0.4], [4200, 0]]);
    const y = flow([[0, 0], [420, 5], [700, 2], [1680, -64], [2680, -64], [3120, -32], [3500, -4], [3920, -0.6], [4200, 0]]);
    const turn = flow([[0, 0], [460, 1.2], [820, 1], [1780, -7.5], [2680, -7.5], [3140, -5.6], [3500, -2.4], [3920, -0.4], [4200, 0]]);
    // Wrist tilts first before forearm lifts, and leads the smooth corner-first descent monotonically to rest.
    const roll = flow([[0, 0], [380, 4.5], [640, 2.5], [1340, -8.5], [1760, -7.8], [2640, -7.8], [3120, -4.4], [3500, -1.8], [3920, -0.3], [4200, 0]]);

    // Critically damped paper lag (zeta >= 0.74), soft drape without snapping.
    const grip = (ms) => x(ms) + 6 * turn(ms);
    const [, trail, late] = followChain(grip, { lag: 46, freq: 2.2, zeta: 0.74, duration: DURATION, fade: 360 });
    const swing = (ms) => 0.16 * trail(ms);
    const corner = (ms) => 0.1 * late(ms);
    const bow = flow([[0, 0], [420, 6], [1260, -12], [1820, 4], [2200, 0], [2680, 0], [3160, 8], [3520, 2], [3920, 0]]);
    const curl = flow([[0, 0], [380, 4.5], [1340, -3.5], [2680, -3.5], [3500, -1], [3920, 0]]);
    // Cuff trails wrist smoothly with damped inertia (zeta >= 0.76).
    const [cuff] = followChain((ms) => y(ms), { joints: 1, lag: 60, freq: 2.2, zeta: 0.76, duration: DURATION, fade: 360 });

    const modes = [
      { amount: x, shape: (px) => [reach(px), 0] },
      { amount: y, shape: (px) => [0, reach(px)] },
      { amount: cuff, shape: (px) => [0, 0.18 * smooth((620 - px) / 160) * reach(px)] },
      ...carried(PINCH, { x: ZERO, y: ZERO, rotate: turn }, isPage),
      ...carried(WRIST, { x: ZERO, y: ZERO, rotate: roll }, (px, py) => isHand(px, py) * smooth((880 - px) / 90) * 0.8),
      { amount: swing, shape: (px, py) => [hanging(px, py), 0] },
      { amount: bow, shape: (px, py) => [0, hanging(px, py) * Math.sin((Math.PI * (px - 770)) / 400)] },
      { amount: corner, shape: (px, py) => [0.25 * hanging(px, py) * smooth((px - 900) / 270), hanging(px, py) * smooth((px - 940) / 230)] },
      { amount: curl, shape: (px, py) => [0.4 * Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700)), -Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700))] },
    ];

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    mask("rail", RAIL_OCCLUDER, ["hand-and-page", "easel-back"]);
    const sheet = mask("sheet", PAGE_OCCLUDER, ["easel-back"]);
    bend(stage, ctx, "hand-and-page", modes, [sheet]);

    if (!stage.layers) return;
    // One subtle contact shadow under the easel legs as the corner lands softly at ~3500 ms.
    const landed = flow([[3340, 0], [3580, 0.65], [3960, 0.2], [4200, 0]]);
    for (const at of [[826, 892], [1138, 956]]) mountContactShadow(stage, ctx, { at, width: 170, strokes: 2, show: landed });
  },
};
