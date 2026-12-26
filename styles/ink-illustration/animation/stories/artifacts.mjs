import { ZERO, invXformPt, loopWave, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4760;

// The foot of the wire paperclip, behind the top edge of the sheet
const BODY_PIVOT = [865, 595];
// Between the two gripping hands
const SHEET_PIVOT = [850, 620];
const LEFT_WRIST = [642, 472];
const RIGHT_WRIST = [1074, 512];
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

// The hollow of the paperclip, which hides the shoulder ends of both arms
const TORSO_INTERIOR_OCCLUDER = [
  [828, 175],
  [995, 175],
  [996, 424],
  [960, 585],
  [788, 572],
  [818, 385],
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
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: the sheet bends between two fixed grips, the wire paperclip leans into the load on two arms that follow their wrists, and the ribbon and the four ticks answer late. Only hidden wire and shoulder ends are added behind the opaque paper and torso.",
  means:
    "A breath of air lifts the free corner of a drafted sheet. The paperclip leans in, takes the load with one hand and then the other, and presses the picture and its three lines flat again.",
  says:
    "A breath of air billows the loose corner of the page; the paperclip leans in, catches it hand after hand and smooths the idea flat again.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the upright wire paperclip, drafted sheet with its diagram and lines, wrist ribbon and ticks stay clear with motion off.",
  beats: [
    { at: 0, label: "The paperclip holds the drafted sheet in both hands" },
    { at: 280, label: "The free left corner peels up and its edge follows with a small ripple" },
    { at: 1360, label: "The page banks into a sail; the paperclip notices and leans toward the load" },
    { at: 2130, label: "Widest billow: the left grip takes the load and the wire bows over it" },
    { at: 2860, label: "The right hand braces and a flattening wave runs under picture and writing" },
    { at: 3680, label: "A small answering flutter; the wire crown and the ribbon finish late" },
    { at: 4640, label: "Page, wire and hands are back in the drawn pose" },
  ],
  rig: {
    basePivot: BODY_PIVOT,
    actors: [
      // Four bold accent motion ticks flanking the gripping hands (riding `sheet-and-hands` + cohesive outward breath)
      { name: "tick-left-low", islands: [7], pivot: [492, 480], parent: "sheet-and-hands", layer: "front" },
      { name: "tick-left-high", islands: [8], pivot: [512, 464], parent: "sheet-and-hands", layer: "front" },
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
        // Billowing drafted sheet + both gripping hands + tight wrist ribbon loop + all 6 drawn diagram/line
        // islands (#1..#6, locked rigidly to the paper) + all 8 sheet dry-brush flecks (#11,#12,#15,#16,#17,#18,#19,#23).
        // Paperclip dry-brush flecks stay cleanly on `base`.
        name: "sheet-and-hands",
        fromIsland: 0,
        polygon: [
          [140, 445],
          [642, 445],
          [642, 497],
          [652, 497],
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
        includeIslands: [1, 2, 3, 4, 5, 6, 11, 12, 15, 16, 17, 18, 19, 23],
        pivot: SHEET_PIVOT,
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

    // The body notices the wind after the corner does, leans over the left grip, then straightens against the load.
    const bodyDeg = flow([[0, 0], [420, 0.7], [900, -0.8], [2080, -5.2], [2960, 2.6], [3560, -0.9], [4100, 0.35], [4600, 0]]);
    const bodyX = flow([[0, 0], [1000, -3], [2100, -13], [3000, 5], [3700, -1], [4600, 0]]);
    const bodyY = flow([[0, 0], [500, 3], [1500, 2], [2150, 9], [3060, -15], [3800, -5], [4600, 0]]);

    // The sheet hangs from two hands: the left one gives first, the right one takes over 90 ms later.
    const sheetX = flow([[0, 0], [700, -3], [2180, -11], [3060, 7], [3780, -1], [4600, 0]]);
    const sheetY = flow([[0, 0], [600, 4], [1500, -5], [2240, 9], [3140, -24], [3860, -7], [4620, 0]]);
    const sheetDeg = flow([[0, 0], [560, 0.6], [1500, 1.5], [2220, 3], [3080, -1.9], [3720, 0.6], [4560, 0]]);

    const bodyTracks = { x: bodyX, y: bodyY, rotate: bodyDeg };
    const sheetTracks = { x: sheetX, y: sheetY, rotate: sheetDeg };
    drive(ctx, "base", bodyTracks);
    drive(ctx, "sheet-and-hands", sheetTracks);

    const paper = mountOccluder(stage, {
      name: "sheet",
      targets: [{ layer: "base" }],
      pivot: SHEET_PIVOT,
      polygon: SHEET_OCCLUDER,
    });
    if (paper) drive(ctx, paper.mover, sheetTracks);
    // The arms are children of the body, so this mask needs no track of its own.
    mountOccluder(stage, {
      name: "torso",
      targets: [{ actor: "left-arm" }, { actor: "right-arm" }],
      pivot: null,
      polygon: TORSO_INTERIOR_OCCLUDER,
    });

    // How the sheet moves as seen from the body, for a point that both touch.
    const onSheet = (point) => {
      const inBody = (ms) =>
        invXformPt(xformPt(point, SHEET_PIVOT, sheetX(ms), sheetY(ms), sheetDeg(ms)), BODY_PIVOT, bodyX(ms), bodyY(ms), bodyDeg(ms));
      return {
        x: (ms) => inBody(ms)[0] - point[0],
        y: (ms) => inBody(ms)[1] - point[1],
        rotate: (ms) => sheetDeg(ms) - bodyDeg(ms),
      };
    };
    // Each arm is anchored in the torso and bends all the way to its wrist on the sheet, so no joint can open.
    bendArt(stage, ctx, "left-arm", carried(LEFT_WRIST, onSheet(LEFT_WRIST), (x) => smooth((816 - x) / 160)));
    bendArt(stage, ctx, "right-arm", carried(RIGHT_WRIST, onSheet(RIGHT_WRIST), (x, y) => smooth((x - 992 + (y - 430)) / 135)));

    // Air under the page. The corner lifts first, the ripple runs from it to the right-hand grip, and the wave that
    // flattens the page runs back from the grips to the free lower edge.
    const lift = flow([[0, 0], [430, 0.3], [820, 0.24], [2080, 1], [2960, -0.16], [3420, 0.1], [3900, -0.04], [4560, 0]]);
    const belly = flow([[0, 0], [900, 0.25], [2200, 1], [3100, -0.35], [3640, 0.18], [4600, 0]]);
    const rippleSize = flow([[0, 0], [600, 8], [1700, 17], [2500, 15], [3200, 9], [4500, 0]]);
    const phase = (ms) => (ms / 1000) * 5.2;
    bendArt(
      stage,
      ctx,
      "sheet-and-hands",
      [
        {
          amount: lift,
          shape: (x, y) => {
            const w = slack(x, y) * towardCorner(x, y) ** 2;
            return [52 * w, -112 * w];
          },
        },
        {
          amount: belly,
          shape: (x, y) => {
            const w = slack(x, y) * (1 - towardCorner(x, y) ** 2);
            return [10 * w, -34 * w];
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

    // Spring steel: the foot of the wire stays at the edge of the paper, and the high loop bends on after the body has
    // stopped, 100 ms behind the loaded hand.
    const crown = flow([[0, 0], [560, 4], [1100, 2], [2200, -26], [3080, 17], [3540, -8], [4000, 3.5], [4600, 0]]);
    const height = (y) => Math.max(0, (430 - y) / 300) ** 2;
    bendArt(stage, ctx, "base", [
      ...carried(BODY_PIVOT, onSheet(BODY_PIVOT), (x, y) => smooth((y - 440) / 125) * smooth((1010 - x) / 40)),
      { amount: crown, shape: (x, y) => [height(y), (height(y) * (x - 930)) / 620] },
    ]);

    // The ribbon tightens with the right arm and unrolls 130 ms after it.
    const ribbonDeg = flow([[0, 0], [620, -4], [1500, 5], [2320, -11], [3200, 15], [3760, -7], [4220, 3], [4660, 0]]);
    drive(ctx, "ribbon-tail", { rotate: ribbonDeg });
    bendArt(stage, ctx, "ribbon-tail", [
      {
        amount: (ms) => loopWave(ms, { amp: 15, cycles: 4, at: 200, dur: 4400, fadeIn: 700, fadeOut: 900 }),
        shape: (x) => [0, smooth((x - 1110) / 190) * Math.sin((x - 1110) / 48)],
      },
    ]);

    // Each pair of accents answers its own grip: left at the catch, right at the brace.
    const accents = [
      { name: "tick-left-low", at: 1500, dx: -17, dy: -10 },
      { name: "tick-left-high", at: 1580, dx: -11, dy: -18 },
      { name: "tick-right-high", at: 2380, dx: 19, dy: 4 },
      { name: "tick-right-low", at: 2460, dx: 13, dy: 16 },
    ];
    for (const { name, at, dx, dy } of accents) {
      const pop = flow([[at - 700, 0], [at - 250, -0.3], [at + 560, 1], [at + 1100, 0.75], [at + 2000, 0]]);
      drive(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    }
  },
};
