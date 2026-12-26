import { ZERO, clamp01, loopWave, smooth } from "../../../../animation/engine/physics.mjs";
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

/** Moves a whole actor, or the mover of an occluder. It is drawn in one layer with the rest, so at rest it is the drawing to the pixel. */
function drive(ctx, target, { x = ZERO, y = ZERO, rotate = ZERO }) {
  ctx.tween({
    onUpdate: (_u, ms) => {
      const node = typeof target === "string" ? ctx.actor(target) : target;
      const move = [x(ms), y(ms), rotate(ms)];
      if (move.every((value) => Math.abs(value) < 1e-6)) node?.removeAttribute("transform");
      else node?.setAttribute("transform", `translate(${move[0].toFixed(2)} ${move[1].toFixed(2)}) rotate(${move[2].toFixed(3)})`);
    },
  });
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

const band = (value, from, to, soft) => smooth((value - from) / soft) * smooth((to - value) / soft);
/** The wire body is stiff, its legs give, its shoes stay. */
const clipBody = (_x, y) => 1 - smooth((y - 738) / 84);
const clipKnee = (_x, y) => Math.sin(Math.PI * clamp01((y - 738) / 90)) ** 2;
/** The lower arm of the paperclip, from the wire to the wrist. */
const clipForearm = (x, y) => smooth((x - 352) / 44) * band(y + (x - 345) * 0.31, 648 - (x - 352) * 0.35, 698 + (x - 352) * 0.3, 9);
/** The pencil is stiff down to its cone; its free leg gives from the hip to the shoe. */
const pencilLeg = (x, y) => smooth((x - (1150 - (y - 700) * 0.45)) / 14) * smooth((y - 672) / 20);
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
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: a small quick paperclip and a tall slow pencil bend their own legs and arms over planted shoes, and the sheet between them tilts, sags and straightens with its picture. Only hidden arm and barrel ends are added behind the sheet and the bodies.",
  means:
    "A paperclip and a pencil carry one sheet. First they pull at different times and it tips and sags; then they crouch together, lift it on one beat and hold it up, level and taut.",
  says:
    "The paperclip pulls too early and the tall pencil answers late; they crouch, find one rhythm and raise the shared sheet together.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the paperclip, the pencil and the shared illustrated sheet remain clear with motion off.",
  beats: [
    { at: 0, label: "Two different partners, four hands, one sheet" },
    { at: 200, label: "The paperclip starts early: the sheet tips and the eraser of the pencil drifts behind" },
    { at: 1200, label: "Both crouch and take up the slack" },
    { at: 1600, label: "Up together: the lift passes from left to right as a wave in the paper" },
    { at: 3050, label: "The work stands high and nearly level; the four accents answer each other" },
    { at: 3600, label: "The pencil checks its weight while the paperclip takes the load down" },
    { at: 4250, label: "Knees cushion the landing and the sheet finds its soft sag again" },
    { at: 5280, label: "Shoes, grips and paper are back in the drawn pose" },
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
          [1306, 178],
          [1306, 912],
          [944, 912],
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

    // Compact and quick: the paperclip is always first.
    const clip = {
      x: flow([[0, 0], [560, -9], [1200, 9], [2100, -3], [3050, -9], [4180, 7], [4700, 1], [5200, 0]]),
      y: flow([[0, 0], [540, -8], [1200, 27], [2080, -17], [2700, -14], [3060, -23], [3480, -13], [4160, 15], [4640, 2], [5200, 0]]),
      rotate: flow([[0, 0], [540, -6.5], [1180, 4], [2100, -4], [3040, -6.5], [4140, 3], [4640, -0.7], [5200, 0]]),
    };
    // Tall and top-heavy: the pencil answers 130 ms late, and its eraser goes on after the rest has stopped.
    const pencil = {
      x: flow([[0, 0], [700, 2], [1320, -8], [2260, 3], [3100, 5], [4300, -6], [5280, 0]]),
      y: flow([[0, 0], [760, 2], [1320, 13], [2260, -8], [3090, -12], [3640, -7], [4300, 8], [4840, 1], [5280, 0]]),
      rotate: flow([[0, 0], [420, -1.6], [960, 4.6], [1420, -3.4], [2360, 3.2], [3200, 5.8], [3640, 5], [4340, -3], [4840, 1.1], [5280, 0]]),
    };
    // What each pair of hands does to its side of the sheet
    const left = {
      x: flow([[0, 0], [560, -14], [1220, 13], [2100, -3], [3050, -8], [4180, 9], [5240, 0]]),
      y: flow([[0, 0], [540, -40], [1220, 25], [2080, -64], [2700, -60], [3060, -72], [3480, -54], [4180, 17], [4700, 3], [5240, 0]]),
    };
    const right = {
      x: flow([[0, 0], [620, -9], [1320, -11], [2300, 2], [3080, 7], [4280, -8], [5260, 0]]),
      y: flow([[0, 0], [460, 7], [900, -12], [1340, 25], [2340, -60], [2720, -58], [3080, -80], [3620, -62], [4320, 19], [4820, 3], [5260, 0]]),
    };
    const sag = flow([[0, 0], [640, 20], [1280, 34], [2260, -8], [3120, -24], [3660, -8], [4340, 28], [4820, -6], [5260, 0]]);

    const belly = (x) => Math.sin(Math.PI * across(x));
    const ripple = (ms) => loopWave(ms, { amp: 15, cycles: 0, phase: Math.PI / 2, at: 1250, dur: 2500, fadeIn: 700, fadeOut: 1100 });
    const phase = (ms) => (ms - 1250) / 250;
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

    bendArt(stage, ctx, "shared-work", paper, [sheetMask]);
    // Knees go out while a body is low, and in while it stretches.
    bendArt(
      stage,
      ctx,
      "paperclip",
      [
        ...carried(CLIP_PIVOT, clip, (x, y) => clipBody(x, y) * (1 - clipForearm(x, y))),
        ...held(leftHands, clipForearm),
        { amount: clip.y, shape: (x, y) => [clipKnee(x, y) * (x > 300 ? 0.75 : -0.55), 0] },
      ],
      [clipMask]
    );
    bendArt(
      stage,
      ctx,
      "pencil",
      [
        ...carried(PENCIL_PIVOT, pencil, pencilBody),
        { amount: pencil.y, shape: (x, y) => [0.6 * pencilLeg(x, y) * Math.sin(Math.PI * clamp01((y - 700) / 92)) ** 2, 0] },
      ],
      [pencilMask]
    );
    // An arm belongs to its body at one end and to the sheet at the other.
    const toLeftHand = (x) => smooth((x - 388) / 88);
    const toRightHand = (x) => smooth((1094 - x) / 88);
    bendArt(stage, ctx, "clip-upper-arm", [
      ...carried(CLIP_PIVOT, clip, (x) => 1 - toLeftHand(x)),
      ...held(leftHands, toLeftHand),
    ]);
    bendArt(stage, ctx, "pencil-upper-arm", [
      ...carried(PENCIL_PIVOT, pencil, (x) => 1 - toRightHand(x)),
      ...held(rightHands, toRightHand),
    ]);

    const toLowerHand = (x) => smooth((1164 - x) / 78);
    bendArt(stage, ctx, "pencil-forearm", [
      ...carried(PENCIL_PIVOT, pencil, (x) => 1 - toLowerHand(x)),
      ...held(rightHands, toLowerHand),
    ]);

    // Each pair of accents rides with its hand. The left one speaks first, and at the top both agree.
    const accents = [
      { name: "clip-tick-low", hand: left, first: 1, at: 2820, dx: -16, dy: -7 },
      { name: "clip-tick-top", hand: left, first: 0.9, at: 2880, dx: -7, dy: -18 },
      { name: "pencil-tick-top", hand: right, first: 0.35, at: 2950, dx: 1, dy: -19 },
      { name: "pencil-tick-out", hand: right, first: 0.3, at: 3010, dx: 15, dy: -14 },
    ];
    for (const { name, hand, first, at, dx, dy } of accents) {
      const pop = flow([[0, 0], [600, first * 0.8], [1240, -0.4], [2000, 0], [at + 200, 1.15], [at + 700, 0.8], [4500, 0]]);
      drive(ctx, name, { x: (ms) => hand.x(ms) + dx * pop(ms), y: (ms) => hand.y(ms) + dy * pop(ms) });
    }
  },
};
