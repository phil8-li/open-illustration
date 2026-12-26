import { ZERO, loopWave, smooth } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5200;

// The sockets of the wire, and the place where each sheet is held
const SOCKET = [780, 835];
const DIAGRAM_GRIP = [545, 600];
const NOTES_GRIP = [520, 575];
const CHECK_GRIP = [720, 640];

// What hides the sheets: the clip, both rails of its wire and the right hand
const CLIP_OCCLUDER = [[620, 628], [800, 634], [897, 640], [913, 675], [957, 850], [650, 874], [545, 820], [584, 742], [602, 690]];
const WIRE_OCCLUDER = [
  [800, 634], [852, 555], [875, 512], [906, 487], [938, 483], [965, 492], [977, 516], [978, 536], [950, 530], [950, 515],
  [935, 506], [907, 517], [887, 541], [869, 577], [833, 634],
];
const HAND_OCCLUDER = [
  [905, 585], [917, 556], [932, 541], [950, 534], [980, 536], [1040, 520], [1100, 560], [1164, 682], [1108, 752], [1000, 662],
  [962, 667], [942, 640], [900, 640], [918, 606],
];
// The front sheet, and the thumb that lies on it
const DIAGRAM_OCCLUDER = [[463, 364], [770, 282], [856, 546], [886, 655], [600, 740], [588, 735], [535, 560], [570, 535], [568, 506], [550, 497], [512, 500]];
const THUMB_OCCLUDER = [[460, 520], [488, 512], [515, 500], [550, 497], [566, 508], [569, 520], [560, 536], [535, 558], [509, 574], [484, 600], [470, 570]];
const NOTES_OCCLUDER = [[384, 290], [640, 186], [745, 540], [600, 640], [513, 586]];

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

/** The sleeve of the left hand gives way to the sheet: the wrist bends, the arm hardly moves. */
const leftReach = (x) => 0.3 + 0.7 * smooth((x - 220) / 260);
const leftRail = (y) => 774 - (y - 700) * 0.59;
const rightRail = (y) => 884 - (y - 700) * 0.5;
const isRightHand = (x, y) => smooth((x - 930 - Math.max(0, y - 675) * 0.25) / 25);
const rightReach = (x) => 1 - 0.7 * smooth((x - 1000) / 280);
/** The wire turns in its sockets, the shell of the clip beside it gives a little, and the right hand goes along. */
const sprung = (x, y) => {
  const wire = smooth((x - leftRail(y) + 95) / 75) * smooth((rightRail(y) + 70 - x) / 45) * smooth((838 - y) / 70);
  const hand = isRightHand(x, y);
  return wire * (1 - hand) + rightReach(x) * hand;
};
const upper = (y) => Math.max(0, (560 - y) / 340);

export default {
  key: "ink/context",
  style: "ink",
  name: "context",
  id: "A05",
  title: "Bring context together",
  src: "artwork/context-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: the wire of the clip flexes in its sockets under the right hand, the left hand sweeps three separate sheets into its mouth, and the sheets flex as they gather and fan. Only hidden sheet edges are added behind the clip, the hands and the sheets in front.",
  means:
    "Three different pages slip apart until two hands gather them, slide them into one binder clip and let it bite. A small tug proves that they hold, then the thumb fans them out to be read.",
  says:
    "One hand squeezes the clip open, the other sweeps three loose pages into it; it snaps shut, passes a small tug, and the pages fan out again as one packet.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three fanned sheets, both hands and the binder clip remain clear with motion off.",
  beats: [
    { at: 0, label: "Three pages, two hands, one clip" },
    { at: 200, label: "The pages breathe apart while the right thumb finds the wire" },
    { at: 1150, label: "The grip commits and the wire yields" },
    { at: 1500, label: "The left hand sweeps the pages together; the written one catches, then slips home" },
    { at: 2780, label: "The clip snaps shut and a ripple climbs all three pages" },
    { at: 3300, label: "A small tug: the whole packet comes along" },
    { at: 4100, label: "The thumb fans the pages out again to be read" },
    { at: 5100, label: "Fan, wire and hands are back in the drawn pose" },
  ],
  rig: {
    basePivot: [780, 835],
    actors: [
      { name: "tick-left", parent: "base", islands: [13], pivot: [930, 430], layer: "front" },
      { name: "tick-mid", parent: "base", islands: [7], pivot: [971, 418], layer: "front" },
      { name: "tick-right", parent: "base", islands: [8], pivot: [1006, 448], layer: "front" },
    ],
    // The clip, its wire and the right hand stay in the base. The sheets are children of it, so a lift takes them along.
    // Each one is put behind the ones before it.
    cuts: [
      {
        // The illustrated sheet, its two text lines and the left hand, whose thumb holds it
        name: "page-diagram",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [452, 360],
          [682, 300],
          [768, 277],
          [773, 279],
          [780, 300],
          [793, 340],
          [805, 379],
          [811, 398],
          [814, 409],
          [824, 440],
          [842, 500],
          [856, 541],
          [849, 552],
          [797, 626],
          [740, 622],
          [619, 619],
          [609, 640],
          [601, 668],
          [594, 698],
          [589, 720],
          [583, 742],
          [577, 702],
          [572, 682],
          [546, 604],
          [529, 562],
          [510, 573],
          [501, 582],
          [509, 608],
          [514, 626],
          [470, 655],
          [440, 692],
          [240, 850],
          [144, 850],
          [144, 430],
          [430, 430],
          [446, 440],
          [452, 454],
          [477, 511],
          [488, 506],
          [503, 498],
        ],
        // One hole for all three sheets, so no hair of ink stays between them
        baseExcludePolygon: [
          [144, 430],
          [430, 430],
          [362, 275],
          [645, 160],
          [668, 245],
          [680, 190],
          [958, 245],
          [955, 290],
          [905, 408],
          [890, 456],
          [878, 498],
          [871, 518],
          [856, 542],
          [849, 553],
          [797, 627],
          [740, 623],
          [619, 620],
          [609, 641],
          [601, 669],
          [594, 699],
          [589, 721],
          [583, 743],
          [565, 712],
          [536, 712],
          [512, 630],
          [470, 660],
          [240, 860],
          [144, 860],
        ],
        attachPaths: [
          { d: "M 849 534 L 866 594", strokeWidth: 11 },
          { d: "M 879 634 L 896 700", strokeWidth: 11 },
          { d: "M 586 738 L 598 790", strokeWidth: 11 },
        ],
        includeIslands: [1, 2, 3, 5, 20, 29, 31, 38, 41, 47],
        pivot: [545, 600],
        layer: "back",
      },
      {
        // The right edge of the same sheet, seen between the two legs of the wire
        name: "page-diagram-edge",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [858, 590],
          [868, 578],
          [878, 612],
          [887, 638],
          [874, 638],
        ],
        pivot: [545, 600],
        layer: "back",
      },
      {
        // The written sheet: above the thumb and, through a slit of no width, its corner below the hand
        name: "page-notes",
        parent: "base",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [370, 275],
          [645, 165],
          [655, 195],
          [669, 266],
          [674, 283],
          [682, 300],
          [452, 360],
          [503, 498],
          [488, 506],
          [510, 573],
          [529, 562],
          [545, 605],
          [570, 680],
          [576, 702],
          [540, 706],
          [514, 626],
          [509, 608],
          [501, 582],
          [510, 573],
          [488, 506],
          [477, 511],
          [452, 454],
          [446, 440],
        ],
        attachPaths: [
          { d: "M 482 506 L 513 586", strokeWidth: 11 },
          { d: "M 679 300 L 745 535", strokeWidth: 11 },
          { d: "M 566 687 L 640 668", strokeWidth: 10 },
        ],
        includeIslands: [4, 6, 18, 21, 26, 32, 33, 37, 43, 45, 46],
        pivot: [520, 575],
        layer: "back",
      },
      {
        name: "page-checklist",
        parent: "base",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [674, 283],
          [669, 266],
          [680, 198],
          [945, 250],
          [945, 285],
          [905, 400],
          [890, 452],
          [878, 495],
          [871, 517],
          [856, 541],
          [844, 500],
          [826, 440],
          [816, 409],
          [813, 398],
          [807, 379],
          [795, 340],
          [782, 300],
          [775, 279],
          [768, 277],
          [682, 300],
        ],
        attachPaths: [
          { d: "M 861 536 L 836 666", strokeWidth: 11 },
          { d: "M 672 276 L 610 500", strokeWidth: 11 },
        ],
        includeIslands: [11, 12, 14, 15, 16, 17, 24, 25, 30],
        pivot: [720, 640],
        layer: "back",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // The tug lifts everything. A little of the bite goes through the clip first.
    drive(ctx, "base", {
      x: flow([[0, 0], [2780, 0], [3800, 5], [4900, 0]]),
      y: flow([[0, 0], [2740, 0], [2880, 9], [3180, 3], [3780, -42], [4320, -6], [4620, 2], [4980, 0]]),
      rotate: flow([[0, 0], [2760, 0], [2900, 0.6], [3780, -2.8], [4420, 0.7], [4980, 0]]),
    });

    // Slow against the spring, held while the pages go in, and gone in 100 ms.
    const squeeze = {
      x: flow([[0, 0], [460, 7], [1000, 3], [5000, 0]]),
      y: flow([[0, 0], [460, 5], [1000, 2], [5000, 0]]),
      rotate: flow([[0, 0], [440, -1.6], [1220, 8.5], [2000, 9.6], [2700, 9.2], [2810, -2.6], [2950, 1.9], [3110, -0.8], [3300, 0], [3780, -2], [4400, 0.6], [5000, 0]]),
    };
    // The cuff arrives 80 ms after the wrist.
    const cuff = flow([[0, 0], [560, -5], [1300, 12], [2700, 9], [2900, -13], [3140, 5], [3860, 9], [4500, -3], [5080, 0]]);
    const clip = [
      ...carried(SOCKET, squeeze, sprung),
      { amount: cuff, shape: (x, y) => [0, smooth((x - 1040) / 140) * isRightHand(x, y)] },
    ];

    const diagram = {
      x: flow([[0, 0], [540, -9], [1150, -6], [2060, 24], [2440, 20], [2800, 29], [3720, 26], [4460, 2], [5100, 0]]),
      y: flow([[0, 0], [540, -17], [1180, -13], [2060, 20], [2440, 15], [2800, 34], [3720, 32], [4500, 2], [5100, 0]]),
      rotate: flow([[0, 0], [540, -4.5], [1180, -2.6], [2060, 12], [2440, 9.6], [2800, 14], [3720, 12.4], [4420, 0.6], [4740, -1.4], [5100, 0]]),
    };
    // 130 ms behind the front sheet. It catches once, and a small roll of the wrist frees it.
    const notes = {
      x: flow([[0, 0], [640, -13], [1280, -8], [2180, 21], [2460, 12], [2790, 33], [3800, 29], [4540, 0], [5100, 0]]),
      y: flow([[0, 0], [640, -19], [1280, -14], [2180, 14], [2460, 3], [2790, 36], [3800, 34], [4560, 1], [5100, 0]]),
      rotate: flow([[0, 0], [620, -8], [1280, -5], [2180, 15], [2460, 9.5], [2790, 21], [3260, 19.5], [3800, 17.5], [4460, -3.4], [4820, 1.2], [5100, 0]]),
    };
    // 90 ms behind it, from the other side
    const checklist = {
      x: flow([[0, 0], [590, 13], [1240, 8], [2140, -18], [2790, -27], [3780, -24], [4480, 3], [5100, 0]]),
      y: flow([[0, 0], [590, -14], [1240, -10], [2140, 22], [2790, 40], [3780, 37], [4520, 1], [5100, 0]]),
      rotate: flow([[0, 0], [590, 8], [1240, 5], [2140, -10], [2790, -14], [3780, -12.4], [4420, 3.4], [4780, -1.2], [5100, 0]]),
    };

    // Thin paper: the free tops trail each sweep, and the bite sends one ripple up through all three.
    const paper = (late) => [
      {
        amount: flow([[0, 0], [380 + late, 13], [900 + late, -7], [1650 + late, -21], [2300 + late, 9], [2700 + late, -4], [3340 + late, 0], [4140 + late, 21], [4620 + late, -7], [5110, 0]]),
        shape: (_x, y) => [upper(y) ** 2, 0],
      },
      {
        amount: (ms) => loopWave(ms, { amp: 7, cycles: 3, at: 2790 + late / 2, dur: 1050, fadeIn: 90, fadeOut: 800 }),
        shape: (_x, y) => [upper(y) * Math.cos(y / 42), 0],
      },
      {
        amount: (ms) => loopWave(ms, { amp: 7, cycles: 3, phase: Math.PI / 2, at: 2790 + late / 2, dur: 1050, fadeIn: 90, fadeOut: 800 }),
        shape: (_x, y) => [upper(y) * Math.sin(y / 42), 0],
      },
    ];
    // The back of the hand ends at the edge of the written sheet and stays with it.
    const atSheet = (x, y) => smooth((x - 388) / 60) * smooth((470 - x) / 14) * smooth((492 - y) / 30) * smooth((y - 422) / 14);
    const front = [
      ...carried(DIAGRAM_GRIP, diagram, (x, y) => leftReach(x) * (1 - atSheet(x, y))),
      ...carried(NOTES_GRIP, notes, atSheet),
      ...paper(0),
    ];
    const written = [...carried(NOTES_GRIP, notes, () => 1), ...paper(130)];
    const listed = [...carried(CHECK_GRIP, checklist, () => 1), ...paper(90)];

    /** One mask with several holes. Each hole bends with the part that it stands for. */
    const hide = (name, sheets, shapes) => {
      const [first, ...others] = shapes;
      const poly = mountOccluder(stage, { name, targets: sheets.map((actor) => ({ actor })), pivot: null, polygon: first })?.poly;
      if (!poly) return [];
      const more = others.map((points) => {
        const hole = poly.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "polygon");
        hole.setAttribute("fill", "#000000");
        hole.setAttribute("points", points.map(([x, y]) => `${x},${y}`).join(" "));
        poly.parentNode.append(hole);
        return hole;
      });
      return [poly, ...more];
    };
    const [overNotes, thumb] = hide("over-notes", ["page-notes"], [DIAGRAM_OCCLUDER, THUMB_OCCLUDER]);
    const [overList, overListToo] = hide("over-list", ["page-checklist"], [DIAGRAM_OCCLUDER, NOTES_OCCLUDER]);
    const clipHoles = hide("clip", ["page-diagram", "page-diagram-edge", "page-notes", "page-checklist"], [CLIP_OCCLUDER, WIRE_OCCLUDER, HAND_OCCLUDER]);

    bendArt(stage, ctx, "base", clip, clipHoles);
    bendArt(stage, ctx, "page-diagram", front, [overNotes, thumb, overList]);
    bendArt(stage, ctx, "page-diagram-edge", front);
    bendArt(stage, ctx, "page-notes", written, [overListToo]);
    bendArt(stage, ctx, "page-checklist", listed);

    // The accents draw in toward the coming contact and jump out with the snap.
    const accents = [
      { name: "tick-left", at: 2800, dx: -9, dy: -22 },
      { name: "tick-mid", at: 2850, dx: 8, dy: -25 },
      { name: "tick-right", at: 2900, dx: 23, dy: -14 },
    ];
    for (const { name, at, dx, dy } of accents) {
      const burst = flow([[0, 0], [480, 0.25], [1300, -0.35], [at - 60, -0.45], [at + 170, 1.1], [at + 700, 0.7], [at + 1500, 0]]);
      drive(ctx, name, { x: (ms) => dx * burst(ms), y: (ms) => dy * burst(ms) });
    }
  },
};
