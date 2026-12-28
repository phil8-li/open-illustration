import { bend, carried, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";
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
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone while the wooden easel stays planted motionless on the table. The wrist tilts first, the forearm lifts the sunrise print unmistakably clear of the stationary A-frame while paper drapes softly behind, holds a calm gallery presentation ma, and settles back corner first.",
  means:
    "A hand tilts at the wrist and lifts the sunrise print cleanly off its stationary wooden easel, exposing the A-frame behind while holding the artwork calmly for a clear view beside the closed strapped notebook, then returns it corner first.",
  says:
    "The wrist leads a clear lift of the sunrise print off its stationary easel with soft paper drape; after an unhurried gallery pause exposing the A-frame behind, it returns corner first beside the closed notebook.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the strapped notebook and the sunrise page on its easel remain clear with motion off.",
  beats: [
    { at: 0, label: "A strapped notebook rests closed beside the sunrise print on its stationary easel" },
    { at: 380, label: "Fingers settle into the top edge as the wrist rolls into anticipation" },
    { at: 700, label: "Forearm lifts the print unmistakably clear of the A-frame while the paper drapes behind" },
    { at: 1620, label: "A calm gallery presentation ma holds the print aloft with the wooden easel exposed behind it" },
    { at: 2860, label: "Wrist guides the print down along one monotonic arc toward the rail" },
    { at: 3480, label: "The lower left corner kisses the rail first before the edge settles flat" },
    { at: 4180, label: "Hand, wrist, cuff, and print rest quietly at the starting pose" },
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

    // Immediate anticipation (220 ms) -> high clear print lift (-138/-68/-15.5 deg, keeping knuckles cleanly inside top edge) -> gallery ma (F4-F5) -> corner-first return.
    const x = flow([[0, 0], [220, 7], [460, -12], [1480, -68], [2580, -65], [3080, -36], [3480, -8], [3900, -0.9], [4160, 0]]);
    const y = flow([[0, 0], [220, 9], [440, -24], [1480, -138], [2580, -133], [3060, -72], [3460, -16], [3900, -1.6], [4160, 0]]);
    const turn = flow([[0, 0], [240, 2.2], [480, -3.2], [1520, -15.5], [2580, -14.8], [3080, -11], [3480, -6.6], [3900, -0.8], [4160, 0]]);
    // Pronounced wrist roll leads anticipation (+11 deg), high gallery lift (-18 deg), hold (-14 deg), and corner-first return.
    const roll = flow([[0, 0], [220, 11], [460, -5], [1160, -18], [1540, -14.5], [2580, -14], [3080, -8.5], [3480, -4.5], [3900, -0.5], [4160, 0]]);

    // Critically damped paper drape and trailing lower corner (zeta >= 0.72).
    const grip = (ms) => x(ms) + 6 * turn(ms);
    const [, trail, late] = followChain(grip, { lag: 46, freq: 2.2, zeta: 0.72, duration: DURATION, fade: 360 });
    const swing = (ms) => 0.56 * trail(ms);
    const corner = (ms) => 0.44 * late(ms);
    const bow = flow([[0, 0], [240, 12], [1120, -40], [1680, 10], [2140, 0], [2600, 0], [3180, 18], [3560, 5], [4000, 0]]);
    const curl = flow([[0, 0], [220, 15], [1180, -13], [2580, -12], [3460, -3.5], [3900, -0.4], [4160, 0]]);
    // Cuff trails wrist smoothly with damped inertia (zeta >= 0.72).
    const [cuff] = followChain((ms) => y(ms), { joints: 1, lag: 60, freq: 2.2, zeta: 0.72, duration: DURATION, fade: 360 });

    const modes = [
      { amount: x, shape: (px) => [reach(px), 0] },
      { amount: y, shape: (px) => [0, reach(px)] },
      { amount: cuff, shape: (px) => [0, 0.56 * smooth((620 - px) / 160) * reach(px)] },
      ...carried(PINCH, { x: ZERO, y: ZERO, rotate: turn }, isPage),
      ...carried(WRIST, { x: ZERO, y: ZERO, rotate: roll }, (px, py) => isHand(px, py) * smooth((880 - px) / 90) * 0.85),
      { amount: swing, shape: (px, py) => [hanging(px, py), 0] },
      { amount: bow, shape: (px, py) => [0, hanging(px, py) * Math.sin((Math.PI * (px - 770)) / 400)] },
      { amount: corner, shape: (px, py) => [0.28 * hanging(px, py) * smooth((px - 900) / 270), hanging(px, py) * smooth((px - 940) / 230)] },
      { amount: curl, shape: (px, py) => [0.45 * Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700)), -Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700))] },
    ];

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    mask("rail", RAIL_OCCLUDER, ["hand-and-page", "easel-back"]);
    const sheet = mask("sheet", PAGE_OCCLUDER, ["easel-back"]);
    bend(stage, ctx, "hand-and-page", modes, [sheet]);
  },
};
