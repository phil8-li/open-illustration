import { bend, carried, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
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
    "Rung 2 adds only two short-lived ink accents: a few dry-brush lines behind the low corner of the page while it sweeps up, and contact strokes under the easel when the page lands. The acting is the drawn ink: one hand hesitates, peels one page off its easel and turns it to the viewer, and the page bows and swings from the grip.",
  means:
    "A hand picks one page, the sunrise, nearly changes its mind, then sweeps it off the easel and holds it out to the viewer. It goes back corner first. The notebook beside it stays shut: only what was chosen is shown.",
  says:
    "A hand hesitates over one page, then sweeps the sunrise off its easel and holds it out proudly, and sets it back corner first beside the strapped notebook.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the strapped notebook and the sunrise page on its easel remain clear with motion off.",
  beats: [
    { at: 0, label: "A strapped notebook, and one page on an easel" },
    { at: 140, label: "The fingers press down. This one?" },
    { at: 560, label: "It lifts a little... no... yes!" },
    { at: 1000, label: "Off the rail in one sweep, the low corner trailing" },
    { at: 1640, label: "Ta-da: the sunrise swings round to face you, and stays" },
    { at: 2860, label: "Home on a wider arc" },
    { at: 3480, label: "Left corner first, then the whole edge lands" },
    { at: 3860, label: "One last pat, and it is straight" },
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

    // Press, a false start, then up and to the left in one go. Home on a wider arc further right.
    const x = flow([[0, 0], [420, 10], [700, 2], [900, 12], [1300, 8], [1700, -58], [1920, -44], [2360, -48], [2780, -42], [3240, 30], [3560, 14], [3760, 2], [4500, 0]]);
    const y = flow([[0, 0], [420, 22], [680, -22], [900, 12], [1560, -120], [1760, -100], [2100, -112], [2440, -106], [2800, -114], [3240, -64], [3600, 8], [3760, 15], [3920, 4], [4080, 11], [4320, -2], [4560, 0]]);
    const turn = flow([[0, 0], [420, 2.6], [680, -1.2], [900, 2], [1240, 5], [1720, -14.5], [1960, -7.6], [2240, -10], [2780, -8.4], [3220, -2.4], [3580, -5], [3780, 1.6], [4100, -0.5], [4500, 0]]);
    // The page comes toward the viewer as it turns.
    const near = flow([[0, 0], [1000, 0], [1760, 0.15], [2040, 0.12], [2780, 0.125], [3480, 0.01], [3760, 0], [4500, 0]]);
    // The wrist starts every move before the page does.
    const roll = flow([[0, 0], [360, 8], [640, -7], [840, 5], [1300, -14], [1760, -5], [2080, -11], [2700, -9], [3120, 6], [3700, 7], [3920, -3], [4080, 4], [4360, -1], [4600, 0]]);
    // Thin paper hangs from two fingers: its free edge trails the grip, passes it and swings twice.
    const grip = (ms) => x(ms) + 9 * turn(ms);
    const [, trail, late] = followChain(grip, { lag: 40, freq: 2.5, zeta: 0.36, duration: DURATION, fade: 420 });
    const swing = (ms) => 0.36 * trail(ms);
    const corner = (ms) => 0.3 * late(ms);
    const bow = flow([[0, 0], [420, 26], [680, -14], [900, 20], [1400, -40], [1780, 30], [2060, -12], [2400, 4], [2800, 4], [3280, 24], [3600, 6], [3780, -20], [4040, 10], [4320, -3], [4580, 0]]);
    const curl = flow([[0, 0], [380, 13], [680, -4], [900, 11], [1400, 6], [1800, -7], [2700, -4], [3780, 10], [4060, 13], [4400, 0]]);
    // The cuff follows the wrist 90 ms late.
    const [cuff] = followChain((ms) => y(ms), { joints: 1, lag: 60, freq: 2.6, zeta: 0.5, duration: DURATION, fade: 420 });

    const modes = [
      { amount: x, shape: (px) => [reach(px), 0] },
      { amount: y, shape: (px) => [0, reach(px)] },
      { amount: cuff, shape: (px) => [0, 0.34 * smooth((620 - px) / 160) * reach(px)] },
      ...carried(PINCH, { x: ZERO, y: ZERO, rotate: turn }, isPage),
      { amount: near, shape: (px, py) => [(px - PINCH[0]) * isPage(px, py), (py - PINCH[1]) * isPage(px, py)] },
      ...carried(WRIST, { x: ZERO, y: ZERO, rotate: roll }, (px, py) => isHand(px, py) * smooth((880 - px) / 90) * 0.8),
      { amount: swing, shape: (px, py) => [hanging(px, py), 0] },
      { amount: bow, shape: (px, py) => [0, hanging(px, py) * Math.sin((Math.PI * (px - 770)) / 400)] },
      // The right corner is last, up and down.
      { amount: corner, shape: (px, py) => [0.3 * hanging(px, py) * smooth((px - 900) / 270), hanging(px, py) * smooth((px - 940) / 230)] },
      { amount: curl, shape: (px, py) => [0.4 * Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700)), -Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700))] },
    ];

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    mask("rail", RAIL_OCCLUDER, ["hand-and-page", "easel-back"]);
    const sheet = mask("sheet", PAGE_OCCLUDER, ["easel-back"]);
    bend(stage, ctx, "hand-and-page", modes, [sheet]);

    // A dry run has no layers to draw in.
    if (!stage.layers) return;
    // The low left corner sweeps to the right, so its lines are beside the page and not on it.
    const low = (ms) => {
      const [px, py] = xformPt([768, 758], PINCH, x(ms), y(ms), turn(ms));
      return [px - 118 * near(ms) + 0.95 * swing(ms) - 16, py + 442 * near(ms)];
    };
    smear(stage, ctx, { of: low, at: 1160, dur: 480, bristles: 4, threshold: 0.24 });
    const landed = flow([[3540, 0], [3740, 1], [3960, 0.7], [4080, 0.9], [4420, 0]]);
    for (const at of [[826, 892], [1138, 956]]) mountContactShadow(stage, ctx, { at, width: 170, strokes: 2, show: landed });
  },
};
