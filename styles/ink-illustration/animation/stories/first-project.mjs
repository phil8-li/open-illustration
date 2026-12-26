import { ZERO, clamp01, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5600;

const WAIST = [300, 508];
const NECK = [346, 318];
const UPPER_ARM = { root: [404, 332], tip: [545, 206] };
const LOWER_ARM = { root: [312, 436], tip: [470, 458] };
const PAGE_PIVOT = [870, 440];

// The front cover, which hides what is in the pocket
const POCKET_OCCLUDER = [
  [540, 432], [655, 447], [780, 468], [935, 492], [970, 460], [1155, 482], [1174, 520], [1200, 925], [880, 878], [552, 828], [486, 490],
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

/**
 * Bend modes for an arm from `root` to `tip`, whose ends move to `rootAt(ms)` and `tipAt(ms)`. It turns as a whole, so its
 * outlines keep their weight, and only what is left of the reach runs out along it.
 */
function limb(root, tip, rootAt, tipAt, weight) {
  const [dx, dy] = [tip[0] - root[0], tip[1] - root[1]];
  const along = (x, y) => clamp01(((x - root[0]) * dx + (y - root[1]) * dy) / (dx * dx + dy * dy));
  const turn = (ms) => {
    const [from, to] = [rootAt(ms), tipAt(ms)];
    return ((Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.atan2(dy, dx)) * 180) / Math.PI;
  };
  const left = (axis) => (ms) => tipAt(ms)[axis] - rootAt(ms)[axis] - (rotatePt(tip, root, turn(ms))[axis] - root[axis]);
  return [
    ...carried(root, { x: (ms) => rootAt(ms)[0] - root[0], y: (ms) => rootAt(ms)[1] - root[1], rotate: turn }, weight),
    { amount: left(0), shape: (x, y) => [weight(x, y) * along(x, y), 0] },
    { amount: left(1), shape: (x, y) => [0, weight(x, y) * along(x, y)] },
  ];
}

// The two creases of the folder
const lidCrease = (x) => 440 + (x - 655) * 0.159;
const frontCrease = (x) => 831 + (x - 548) * 0.152;

// Where each sleeve leaves the sweater, and where it becomes a hand that holds a cover
const inUpperArm = (x, y) => (x < 545 ? smooth((x - 402) / 40) * (1 - smooth((y - 390) / 16)) : 0);
const isFrontEdge = (x, y) => y >= 512 && x >= 446;
const underside = (y) => smooth((y - 458) / 18);
const inLowerArm = (x, y) =>
  isFrontEdge(x, y) ? 1 : smooth((x - 335 - 13 * underside(y)) / (42 + 40 * underside(y))) * smooth((y - 404) / 14) * (1 - smooth((y - 511) / 14));
const upperGrip = (x, y) => smooth(((x - 404) * 141 - (y - 332) * 126 - 26500) / 7000);
const lowerGrip = (x) => smooth((x - 426) / 62);

/** How far a point goes with the rear cover: nothing at the crease, all of it at the upper edge, where the hand is. */
const onLid = (x, y) => {
  const rise = Math.sin((Math.PI / 2) * clamp01((lidCrease(x) - y) / 272));
  if (x < 545) return inUpperArm(x, y) * upperGrip(x, y) * rise;
  return x < 665 || x > 1212 ? rise : rise * smooth((lidCrease(x) - y - 100) / 60);
};
/** How far a point goes with the front cover: all of it at the lip and the lower hand, nothing at the lower crease. */
const onFront = (x, y) => {
  const above = lidCrease(x) - y;
  const inside = x >= 545 ? 1 : inLowerArm(x, y) * (isFrontEdge(x, y) ? 1 : lowerGrip(x));
  const under = 1 - smooth((above - (x < 665 ? 2 : 48)) / (x < 665 ? 100 : 60));
  return inside * under * clamp01((frontCrease(x) - y) / 372) * (1 - clamp01((x - 1186) / 76));
};
const onBody = (x, y) => (x >= 545 ? 0 : 1 - Math.max(inUpperArm(x, y), inLowerArm(x, y)));
const standing = (y) => 1 - smooth((y - 516) / 286);
const knees = (y) => Math.sin(Math.PI * clamp01((y - 530) / 275)) ** 2;
const isHead = (_x, y) => 1 - smooth((y - 296) / 36);

export default {
  key: "ink/first-project",
  style: "ink",
  name: "first-project",
  id: "A06",
  title: "Start a small place",
  src: "artwork/first-project-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: the person works from bent knees over planted shoes, the rear cover rises from its crease, the front cover folds down from its own, and the first sheet comes up between them. Only the hidden sides of the sheet are added inside the pocket.",
  means:
    "A person bends the knees and opens a folder that is almost as big as they are. One small first sheet comes up in all that space; they lean in to look, then close it with care.",
  says:
    "A small person puts their knees into opening a huge folder, leans in to see the first sheet appear, and lets the covers down gently.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the person, the open folder, its first sheet and the three rays remain clear with motion off.",
  beats: [
    { at: 0, label: "A small person holds a huge folder" },
    { at: 200, label: "Knees bend and the rear cover rocks in; then both grips take hold and the legs push" },
    { at: 2250, label: "The mouth opens: the rear cover sweeps up and back, the front lip folds down" },
    { at: 2550, label: "The first sheet comes up and three rays rise over it, one after the other" },
    { at: 3150, label: "The person leans in to look at the small beginning" },
    { at: 3700, label: "The covers come back; knees and elbow catch the front one softly" },
    { at: 4600, label: "The sheet sits down in the pocket, bun and cover corner finish late" },
    { at: 5480, label: "Person and folder are back in the drawn pose" },
  ],
  rig: {
    basePivot: [724, 680],
    actors: [
      { name: "reveal-tick-left", islands: [5], pivot: [816, 312], layer: "front" },
      { name: "reveal-tick-mid", islands: [6], pivot: [895, 298], layer: "front" },
      { name: "reveal-tick-right", islands: [4], pivot: [961, 331], layer: "front" },
    ],
    // The person and both covers are one layer that bends, so hands, knees and creases stay whole.
    cuts: [
      {
        // The first sheet stands between the covers and goes on inside the pocket.
        name: "inner-page",
        fromIsland: 0,
        polygon: [
          [656, 430],
          [688, 340],
          [699, 337],
          [890, 362],
          [1099, 396],
          [1085, 449],
          [1081, 463],
          [1072, 459],
          [1020, 453],
          [968, 447],
          [931, 484],
          [812, 464],
          [700, 446],
          [665, 441],
        ],
        baseExcludePolygon: [
          [656, 430],
          [688, 338],
          [699, 335],
          [890, 360],
          [1101, 394],
          [1086, 449],
          [1082, 464],
          [1072, 460],
          [1020, 454],
          [968, 448],
          [931, 485],
          [812, 465],
          [700, 447],
          [665, 442],
        ],
        attachPaths: [
          { d: "M 669 414 L 589 620", strokeWidth: 11 },
          { d: "M 1080 446 L 1044 626", strokeWidth: 11 },
        ],
        pivot: [870, 440],
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // Legs first: down to load, up to lift, forward to look, down again to catch the cover.
    const body = {
      x: flow([[0, 0], [600, -15], [1250, -12], [2200, 7], [3150, 13], [3700, 8], [4260, -3], [4800, 1], [5440, 0]]),
      y: flow([[0, 0], [600, 21], [1250, 25], [2200, -11], [2700, -8], [3200, 0], [3700, 3], [4260, 19], [4800, 2], [5440, 0]]),
      rotate: flow([[0, 0], [600, -3.6], [1250, -2.5], [2200, 4.5], [3150, 7], [3700, 5], [4280, -2], [4820, 0.8], [5440, 0]]),
    };
    // The head looks for the opening before the shoulders turn, and stays with the sheet.
    const nod = flow([[0, 0], [440, 7], [1200, 9], [2300, -5], [3200, 7], [3620, 4], [4300, -5], [4860, 2], [5500, 0]]);

    // The near corner of the rear cover follows the hand. The far corner comes 100 ms later.
    const near = {
      x: flow([[0, 0], [620, -13], [1250, -9], [2280, 14], [3150, 20], [3700, 16], [4320, -5], [4840, 1], [5420, 0]]),
      y: flow([[0, 0], [620, 19], [1250, 15], [2280, -70], [2680, -62], [3160, -68], [3680, -56], [4320, 13], [4820, -4], [5420, 0]]),
    };
    const far = {
      x: flow([[0, 0], [720, -7], [1350, -5], [2400, 24], [3280, 20], [3800, 16], [4440, -5], [4960, 2], [5500, 0]]),
      y: flow([[0, 0], [720, 11], [1350, 9], [2400, -56], [2820, -44], [3280, -50], [3800, -42], [4440, 11], [4960, -4], [5500, 0]]),
    };
    // The front cover is stiff at its fold: it comes back by itself until the lower hand catches it.
    const front = {
      x: flow([[0, 0], [640, -5], [1300, -2], [2280, -13], [3160, -15], [3700, -10], [4300, 3], [5400, 0]]),
      y: flow([[0, 0], [640, 7], [1300, 4], [2260, 58], [2660, 49], [3160, 61], [3640, 52], [4240, -9], [4660, 6], [5020, -1.5], [5420, 0]]),
    };
    const share = (x) => clamp01((x - 560) / 620);
    const inBody = (point) => (ms) => xformPt(point, WAIST, body.x(ms), body.y(ms), body.rotate(ms));
    const arm = ({ root, tip }, cover, grip, weight) => {
      const hold = grip(...tip);
      return limb(root, tip, inBody(root), (ms) => [tip[0] + cover.x(ms) * hold, tip[1] + cover.y(ms) * hold], weight);
    };
    const bun = flow([[0, 0], [560, 6], [1340, -5], [2380, 8], [3320, -9], [3780, 5], [4420, -6], [4960, 3], [5540, 0]]);

    const pocket = mountOccluder(stage, { name: "pocket", targets: [{ actor: "inner-page" }], pivot: null, polygon: POCKET_OCCLUDER })?.poly;
    bendArt(
      stage,
      ctx,
      "base",
      [
        ...carried(WAIST, body, (x, y) => onBody(x, y) * standing(y)),
        ...carried(NECK, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => onBody(x, y) * isHead(x, y)),
        { amount: body.y, shape: (x, y) => [0.6 * onBody(x, y) * knees(y), 0] },
        { amount: bun, shape: (x, y) => [0, x < 335 ? smooth((262 - y) / 40) * smooth((335 - x) / 40) : 0] },
        ...arm(UPPER_ARM, near, (x, y) => onLid(x + 1, y), (x, y) => inUpperArm(x, y) * (1 - upperGrip(x, y))),
        ...arm(LOWER_ARM, front, onFront, (x, y) => (x < 545 && !isFrontEdge(x, y) ? inLowerArm(x, y) * (1 - lowerGrip(x)) : 0)),
        { amount: near.x, shape: (x, y) => [onLid(x, y) * (1 - share(x)), 0] },
        { amount: near.y, shape: (x, y) => [0, onLid(x, y) * (1 - share(x))] },
        { amount: far.x, shape: (x, y) => [onLid(x, y) * share(x), 0] },
        { amount: far.y, shape: (x, y) => [0, onLid(x, y) * share(x)] },
        { amount: front.x, shape: (x, y) => [onFront(x, y), 0] },
        { amount: front.y, shape: (x, y) => [0, onFront(x, y)] },
      ],
      [pocket]
    );

    // The sheet springs up as the covers let go of it, and sits down again under its own weight.
    const page = {
      x: flow([[0, 0], [1300, 0], [2460, 10], [3200, 14], [3760, 11], [4460, -1], [5300, 0]]),
      y: flow([[0, 0], [700, 5], [1400, 3], [2460, -52], [2780, -38], [3240, -48], [3760, -38], [4400, 11], [4780, -2], [5320, 0]]),
      rotate: flow([[0, 0], [1400, 0.5], [2420, -2.6], [2860, 1], [3300, -0.6], [3860, -1.6], [4420, 1], [4860, -0.3], [5320, 0]]),
    };
    // Its free edge answers within 240 ms.
    const flick = flow([[0, 0], [1500, 3], [2560, -19], [2820, 11], [3120, -6], [3460, 2], [4000, -9], [4500, 9], [4880, -3], [5360, 0]]);
    bendArt(stage, ctx, "inner-page", [
      ...carried(PAGE_PIVOT, page, () => 1),
      { amount: flick, shape: (x, y) => [0, smooth((460 - y) / 90) * Math.max(0, (x - 800) / 290) ** 2] },
    ]);

    const rays = [
      { name: "reveal-tick-left", at: 2480, dx: -15, dy: -66 },
      { name: "reveal-tick-mid", at: 2545, dx: 2, dy: -76 },
      { name: "reveal-tick-right", at: 2610, dx: 21, dy: -66 },
    ];
    for (const { name, at, dx, dy } of rays) {
      const rise = flow([[0, 0], [700, -0.14], [1500, 0], [at, 1.08], [at + 330, 0.86], [at + 800, 1], [at + 1300, 0.8], [at + 1900, -0.08], [at + 2500, 0]]);
      drive(ctx, name, { x: (ms) => dx * rise(ms), y: (ms) => dy * rise(ms), rotate: (ms) => dx * 0.2 * rise(ms) });
    }
  },
};
