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

/** Poses joined by quintic curves: a pose that the motion only passes keeps its speed, and speed and acceleration never jump. */
function flow(poses) {
  const last = poses.length - 1;
  const slope = (i) => (poses[i + 1][1] - poses[i][1]) / (poses[i + 1][0] - poses[i][0]);
  const speeds = poses.map((_, i) => {
    if (i === 0 || i === last) return 0;
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (ms) => {
    if (ms <= poses[0][0]) return poses[0][1];
    if (ms >= poses[last][0]) return poses[last][1];
    const i = poses.findIndex(([at]) => at > ms) - 1;
    const span = poses[i + 1][0] - poses[i][0];
    const u = (ms - poses[i][0]) / span;
    const s = u * u * u * (u * (u * 6 - 15) + 10);
    const leave = u - u ** 3 * (6 - 8 * u + 3 * u * u);
    const arrive = -(u ** 3) * (4 - 7 * u + 3 * u * u);
    return poses[i][1] + (poses[i + 1][1] - poses[i][1]) * s + span * (speeds[i] * leave + speeds[i + 1] * arrive);
  };
}

/** At both ends of the loop the stage shows the drawing uncut: no edge of a cut or a mask is left in the picture at rest. */
function restUncut(stage, ctx) {
  const rigged = stage.layers?.base?.parentNode;
  if (!rigged) return;
  const islands = new Map();
  for (const path of rigged.querySelectorAll("path[data-island]")) islands.set(path.getAttribute("data-island"), path.getAttribute("d"));
  const drawing = stage.svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  drawing.setAttribute("fill", "currentColor");
  drawing.setAttribute("fill-rule", "evenodd");
  drawing.setAttribute("d", [...islands.values()].join(" "));
  stage.svg.append(drawing);
  ctx.tween({
    onUpdate: (_u, ms) => {
      const atRest = ms <= 0 || ms >= DURATION;
      drawing.style.display = atRest ? "" : "none";
      rigged.style.display = atRest ? "none" : "";
    },
  });
}

const POINT = /(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g;

/**
 * Bends the drawn material itself. Each point of the actor's own ink, of its cut and of `polygons` moves by the sum of
 * `amount(ms) * shape(x, y)`, so printed marks stay on their surface and lines keep their weight.
 */
function bendArt(stage, ctx, name, modes, polygons = []) {
  const inner = stage.frames?.get?.(name)?.inner;
  const own = [...(inner?.children ?? [])].filter((node) => !node.hasAttribute("data-actor") && !node.querySelector("[data-actor]"));
  // The clip of a cut, or for the base the holes that the cuts left in it.
  const outlines = !inner ? [] : stage.svg.querySelectorAll(`[id="${stage.uid}-cut-${name}"] polygon${name === "base" ? `, [id^="${stage.uid}-m-isl-"] polygon` : ""}`);
  const bent = [];
  const bind = (node, attr) => {
    const text = node.getAttribute(attr);
    const out = [];
    const points = [];
    let from = 0;
    for (const match of text.matchAll(POINT)) {
      const [x, y] = [Number(match[1]), Number(match[2])];
      const reach = modes.map(({ shape }) => shape(x, y));
      if (reach.every(([rx, ry]) => Math.abs(rx) + Math.abs(ry) < 0.002)) continue;
      out.push(text.slice(from, match.index), match[0]);
      points.push([out.length - 1, x, y, reach]);
      from = match.index + match[0].length;
    }
    out.push(text.slice(from));
    if (points.length) bent.push({ node, attr, text, out, points });
  };
  for (const node of own) {
    for (const path of node.tagName === "path" ? [node] : node.querySelectorAll("path")) bind(path, "d");
  }
  for (const polygon of inner ? [...outlines, ...polygons] : []) if (polygon) bind(polygon, "points");
  ctx.tween({
    onUpdate: (_u, ms) => {
      const amounts = modes.map(({ amount }) => amount(ms));
      const still = amounts.every((value) => Math.abs(value) < 1e-6);
      for (const { node, attr, text, out, points } of bent) {
        if (!still) {
          for (const [i, x, y, reach] of points) {
            let [px, py] = [x, y];
            for (let m = 0; m < reach.length; m++) {
              px += amounts[m] * reach[m][0];
              py += amounts[m] * reach[m][1];
            }
            out[i] = `${px.toFixed(1)},${py.toFixed(1)}`;
          }
        }
        node.setAttribute(attr, still ? text : out.join(""));
      }
    },
  });
}

/** Bend modes that carry ink along with a part that moves by `x`, `y` and turns by `rotate` around `pivot`, `weight(x, y)` of the way. */
function carried([px, py], { x, y, rotate }, weight) {
  const rad = (ms) => (rotate(ms) * Math.PI) / 180;
  const by = (shape) => (qx, qy) => {
    const w = weight(qx, qy);
    const [sx, sy] = shape(qx - px, qy - py);
    return [w * sx, w * sy];
  };
  return [
    { amount: x, shape: by(() => [1, 0]) },
    { amount: y, shape: by(() => [0, 1]) },
    { amount: (ms) => Math.cos(rad(ms)) - 1, shape: by((dx, dy) => [dx, dy]) },
    { amount: (ms) => Math.sin(rad(ms)), shape: by((dx, dy) => [-dy, dx]) },
  ];
}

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
    "Rung 1 acts with the drawn ink alone: one hand lifts one page off its easel, and the page bows and swings from the grip, while the strapped notebook does not move at all. Only the frame of the easel and the lower edge of the page are added, hidden at rest behind the page and the rail.",
  means:
    "A hand picks one page, the sunrise, lifts it off the easel and turns it to the viewer, then puts it back corner first. The notebook beside it stays shut and still: only what was chosen is shown.",
  says:
    "A hand lifts one chosen page off the easel, holds the sunrise up to be seen and sets it back corner first, while the notebook stays strapped shut.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the strapped notebook and the sunrise page on its easel remain clear with motion off.",
  beats: [
    { at: 0, label: "A strapped notebook, and one page on an easel" },
    { at: 160, label: "The fingers firm their grip and press the page to the rail; it gathers a small bow" },
    { at: 700, label: "The page comes clear of the rail and its lower edge trails" },
    { at: 1950, label: "The wrist turns the sunrise to the viewer; the free corner swings into line" },
    { at: 2650, label: "A calm presentation: only the chosen page has moved" },
    { at: 3200, label: "Back in a wider arc, to the right of the way up" },
    { at: 3600, label: "The left corner finds the rail first, the right one 90 ms later" },
    { at: 4000, label: "A last touch smooths the page and its edge lies still" },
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
          [1156, 823],
          [1155, 802],
          [1150, 790],
          [1135, 781],
          [830, 736],
          [815, 736],
          [805, 744],
          [800, 755],
          [799, 771],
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
          { d: "M 1221 640 L 1112 330", strokeWidth: 15 },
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
          [1156, 822],
          [1155, 802],
          [1151, 785],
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
        attachPaths: [{ d: "M 788 763 L 1162 812", strokeWidth: 12 }],
        includeIslands: [2, 3, 4, 6, 14, 17, 20, 21, 22, 23, 24, 25, 26, 28, 30, 31, 32, 37, 38, 39, 43],
        pivot: [886, 316],
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // Up and to the left, and home on a wider arc further right.
    const x = flow([[0, 0], [460, 6], [1080, -9], [1960, -36], [2680, -31], [3180, 8], [3560, 9], [3900, 1], [4600, 0]]);
    const y = flow([[0, 0], [460, 12], [1060, -62], [1900, -118], [2680, -110], [3200, -58], [3640, 5], [3820, 8], [4200, -2], [4640, 0]]);
    const turn = flow([[0, 0], [480, 1.2], [1060, 0.2], [2000, -8.6], [2700, -7.4], [3200, -4], [3600, -2.4], [3840, 0.6], [4240, -0.2], [4600, 0]]);
    // The wrist starts the lift before the page does, and gives a little when the page has landed.
    const roll = flow([[0, 0], [420, 4], [980, -5], [1960, -8], [2700, -6], [3300, 2], [3820, 3.4], [4240, -1], [4680, 0]]);
    // The free edge trails by 110 ms and swings twice under the grip.
    const swing = flow([
      [0, 0], [540, 5], [1160, 21], [2040, -21], [2420, 13], [2800, -5], [3320, -16], [3720, 7], [4020, -5], [4340, 2], [4680, 0],
    ]);
    const bow = flow([[0, 0], [480, 13], [1140, -14], [2060, 15], [2700, 5], [3300, 9], [3780, -9], [4120, 4], [4640, 0]]);
    const curl = flow([[0, 0], [400, 6], [1100, 3], [2000, -4], [2700, -2], [3780, 6], [4300, 0]]);
    // The cuff follows the wrist 80 ms late.
    const cuff = flow([[0, 0], [540, 6], [1140, 15], [2040, 5], [2760, -9], [3280, -13], [3880, 7], [4300, -2], [4700, 0]]);

    const modes = [
      { amount: x, shape: (px) => [reach(px), 0] },
      { amount: y, shape: (px) => [0, reach(px)] },
      { amount: cuff, shape: (px) => [0, smooth((620 - px) / 160) * reach(px)] },
      ...carried(PINCH, { x: ZERO, y: ZERO, rotate: turn }, isPage),
      ...carried(WRIST, { x: ZERO, y: ZERO, rotate: roll }, (px, py) => isHand(px, py) * smooth((880 - px) / 90) * 0.8),
      { amount: swing, shape: (px, py) => [hanging(px, py), 0] },
      { amount: bow, shape: (px, py) => [0, hanging(px, py) * Math.sin((Math.PI * (px - 770)) / 400)] },
      // The right corner is last, up and down.
      { amount: swing, shape: (px, py) => [0, hanging(px, py) * 0.5 * smooth((px - 960) / 210)] },
      { amount: curl, shape: (px, py) => [0.4 * Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700)), -Math.exp(-(((px - 812) ** 2 + (py - 368) ** 2) / 1700))] },
    ];

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    mask("rail", RAIL_OCCLUDER, ["hand-and-page", "easel-back"]);
    const sheet = mask("sheet", PAGE_OCCLUDER, ["easel-back"]);
    bendArt(stage, ctx, "hand-and-page", modes, [sheet]);
  },
};
