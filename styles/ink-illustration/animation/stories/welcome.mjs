import { ZERO, clamp01, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5520;

const HINGE_X = 700;
const PENCIL_TIP = [1104, 962];
const PELVIS = [552, 640];
const NECK = [570, 492];
const FREE_SHOULDER = [506, 530];
const PUSHING_ARM = { root: [612, 548], tip: [712, 545] };
const FRONT_LEG = { root: [585, 650], tip: [608, 850] };
const REAR_LEG = { root: [525, 650], tip: [437, 875] };
const FRONT_HEEL = [594, 888];
const REAR_TOE = [486, 958];

// The white of face, sweater, hands and ankles, and the trousers and shoes: the frame and the door stay behind them.
const PERSON_OCCLUDERS = [
  [[526, 500], [586, 502], [606, 512], [616, 560], [612, 630], [500, 630], [498, 560], [512, 512]],
  [[548, 404], [604, 408], [608, 424], [622, 444], [614, 464], [602, 478], [584, 488], [584, 504], [550, 504], [556, 480], [542, 456], [540, 420]],
  [[520, 508], [522, 548], [500, 606], [482, 640], [466, 654], [462, 682], [432, 700], [420, 686], [424, 660], [440, 636], [440, 620], [474, 560]],
  [[592, 500], [612, 506], [660, 546], [696, 530], [716, 558], [694, 590], [660, 602], [622, 592], [600, 566]],
  [[704, 528], [708, 490], [716, 474], [730, 468], [742, 476], [746, 490], [738, 530], [726, 556], [714, 552], [700, 534]],
  [[502, 632], [610, 636], [644, 812], [630, 826], [630, 842], [592, 846], [570, 838], [558, 740], [508, 870], [486, 878], [462, 878], [446, 892], [420, 880], [430, 858], [416, 842], [476, 746], [502, 690]],
  [[418, 878], [446, 892], [458, 898], [474, 928], [502, 948], [498, 962], [434, 956], [388, 920], [388, 906]],
  [[596, 840], [622, 832], [626, 850], [600, 862]],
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

const along = ({ root: [rx, ry], tip: [tx, ty] }, x, y) => ((x - rx) * (tx - rx) + (y - ry) * (ty - ry)) / ((tx - rx) ** 2 + (ty - ry) ** 2);

// How the ink of the person is shared out between the parts of the body
const inPush = (x, y) => (y < 616 ? Math.max(smooth((x - 612) / 42) * smooth((y - 497) / 12), Number(x > 660 && y > 455)) : 0);
// The door ends where the pencil and the line on the floor begin.
const past = (x, y) => (y < 556 ? 0 : smooth((x - 897) / 9));
const palm = (x) => smooth((x - 686) / 24);
const isFreeArm = (x, y) => x < 488 && y < 716;
const inLegs = (x, y) => (isFreeArm(x, y) ? 0 : smooth((y - 646) / 34));
const isFront = (x, y) => {
  const soft = smooth((764 - y) / 90);
  return soft > 0 ? smooth((x - 556 + 34 * soft) / (68 * soft)) : Number(x > 556);
};
const frontFoot = (x, y) => Math.max(smooth((along(FRONT_LEG, x, y) - 0.955) / 0.05), smooth((x - 624) / 10) * smooth((y - 829) / 6));
const rearFoot = (x, y) => smooth((along(REAR_LEG, x, y) - 0.96) / 0.08);
const inFreeArm = (x, y) => smooth((523 - (y - 540) * 0.21 - x) / 34) * smooth((y - 512) / 52) * Number(isFreeArm(x, y) || y < 646);
const isHair = (x, y) => y < 503 && x < 536 - 2 * Math.max(0, y - 488);
// The left side of the door frame, which the outline of the person's cut only touches
const JAMB = [[590, 441], [616, 430], [645, 424], [694, 411], [706, 419], [826, 424]];
const isJamb = (x, y) => y > 180 && x < (JAMB.find(([bottom]) => y < bottom)?.[1] ?? 0);

export default {
  key: "ink/welcome",
  style: "ink",
  name: "welcome",
  id: "A04",
  title: "A place to begin",
  src: "artwork/welcome-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: the person bends at every joint over a rear toe that never leaves the floor, the door turns on its hinge under the palm, and the pencil tips on its point with it. Only the door frame is added where the person covers it.",
  means:
    "A person takes one step over the threshold with a palm on the door. A big pencil holds it open. They look back, open the free arm to whoever comes next, and make room.",
  says:
    "A person steps over the threshold, eases the door open against its pencil doorstop, then looks back and opens an arm: after you.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open door, the person stepping in and the pencil doorstop remain clear with motion off.",
  beats: [
    { at: 0, label: "A person in mid-step, a palm on the open door" },
    { at: 200, label: "The rear ankle loads, the free shoe draws back and the palm firms" },
    { at: 1540, label: "The heel lands on the threshold and the knee takes the weight" },
    { at: 2460, label: "The hips pass over the front foot; the door opens further and the pencil leans with it" },
    { at: 3310, label: "The pencil holds. A look back over the shoulder" },
    { at: 3900, label: "The free arm opens: after you" },
    { at: 4310, label: "Weight goes back to the rear foot and the front shoe peels off the floor" },
    { at: 5480, label: "The shoe hangs in the drawn stride again and the door rests on the pencil" },
  ],
  rig: {
    basePivot: [724, 540],
    actors: [
      { name: "tick-left", islands: [5], pivot: [544, 337], layer: "front" },
      { name: "tick-top", islands: [6], pivot: [590, 298], layer: "front" },
      { name: "pencil-tick-1", islands: [7], pivot: [1144, 861], layer: "front" },
      { name: "pencil-tick-2", islands: [8], pivot: [1166, 891], layer: "front" },
      { name: "pencil-tick-3", islands: [9], pivot: [1160, 952], layer: "front" },
    ],
    cuts: [
      {
        // The door frame goes on behind the wrist and behind the free hand
        name: "frame-behind",
        fromIsland: null,
        attachPaths: [
          { d: "M 696 512 L 694.5 612", strokeWidth: 13, strokeLinecap: "butt" },
          { d: "M 430 770 L 431 722", strokeWidth: 8.5, strokeLinecap: "butt" },
          { d: "M 411 740 L 411 725", strokeWidth: 17, strokeLinecap: "butt" },
        ],
        pivot: [696, 556],
        layer: "back",
      },
      {
        // The person is one layer that bends at hips, knees, ankles, shoulders and neck.
        name: "person",
        fromIsland: 0,
        polygon: [
          [640, 385],
          [645, 470],
          [684, 470],
          [684, 518],
          [688, 525],
          [700, 532],
          [706, 528],
          [706, 490],
          [704, 487],
          [712, 464],
          [728, 459],
          [745, 468],
          [750, 490],
          [743, 530],
          [733, 557],
          [724, 563],
          [703, 590],
          [688, 599],
          [670, 609],
          [640, 612],
          [626, 602],
          [625, 640],
          [613, 645],
          [627, 690],
          [646, 800],
          [650, 818],
          [636, 828],
          [642, 834],
          [672, 832],
          [679, 849],
          [676, 871],
          [650, 890],
          [602, 897.5],
          [582, 892],
          [583, 850],
          [568, 846],
          [560, 830],
          [556, 746],
          [520, 852],
          [502, 886],
          [470, 888],
          [463, 896],
          [476, 925],
          [505, 945],
          [510, 965],
          [495, 972],
          [378, 968],
          [378, 900],
          [398, 880],
          [412, 872],
          [420, 858],
          [409, 842],
          [412, 830],
          [470, 745],
          [480, 722],
          [445, 712],
          [432, 706],
          [420, 702],
          [414, 692],
          [414, 670],
          [420, 650],
          [433, 637],
          [430, 622],
          [435, 608],
          [443, 598],
          [452, 580],
          [470, 555],
          [470, 385],
        ],
        baseExcludePolygon: [
          [640, 385],
          [645, 470],
          [684, 470],
          [684, 518],
          [688, 525],
          [700, 532],
          [706, 528],
          [706, 490],
          [704, 487],
          [712, 464],
          [728, 459],
          [745, 468],
          [750, 490],
          [743, 530],
          [733, 557],
          [724, 563],
          [703, 590],
          [688, 599],
          [670, 609],
          [640, 612],
          [626, 602],
          [625, 640],
          [613, 645],
          [627, 690],
          [646, 800],
          [650, 818],
          [636, 828],
          [642, 834],
          [672, 832],
          [679, 849],
          [676, 871],
          [650, 890],
          [602, 897.5],
          [582, 892],
          [583, 850],
          [568, 846],
          [560, 830],
          [556, 746],
          [520, 852],
          [502, 886],
          [470, 888],
          [463, 896],
          [476, 925],
          [505, 945],
          [510, 965],
          [495, 972],
          [378, 968],
          [378, 900],
          [398, 880],
          [412, 872],
          [420, 858],
          [409, 842],
          [412, 830],
          [470, 745],
          [480, 722],
          [445, 712],
          [432, 706],
          [420, 702],
          [414, 692],
          [414, 670],
          [420, 650],
          [433, 637],
          [430, 622],
          [435, 608],
          [443, 598],
          [452, 580],
          [470, 555],
          [470, 385],
        ],
        attachPaths: [
          // The edge of the palm, which the frame covers in the drawing
          { d: "M 705.5 491 L 705 527", strokeWidth: 4 },
        ],
        includeIslands: [30, 33, 50],
        pivot: [552, 640],
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // Heavy wood: slow to start, cushioned at the end. `open` is how far the outer edge of the door has come.
    const open = flow([[0, 0], [620, 5], [1000, 3], [1620, 9], [2520, 38], [3320, 34], [4280, 9], [4860, -1.5], [5420, 0]]);
    const pencil = { x: ZERO, y: ZERO, rotate: (ms) => (-open(ms) * 180) / Math.PI / 384 };
    const isPencil = (x, y) => past(x, y) * smooth((907 + (x - 895) * 0.17 - y) / 10);
    const doorShare = (x) => clamp01((x - HINGE_X) / 195);
    const onDoor = (x, y) => [-doorShare(x), (doorShare(x) * (y - 540)) / 1100];
    const house = [
      { amount: open, shape: (x, y) => (x <= HINGE_X ? [0, 0] : onDoor(x, y).map((reach) => reach * (1 - past(x, y)))) },
      // The line on the floor runs from the door to the point of the pencil.
      { amount: open, shape: (x, y) => [-past(x, y) * (1 - isPencil(x, y)) * clamp01((1085 - x) / 190), 0] },
      ...carried(PENCIL_TIP, pencil, isPencil),
    ];

    // One step in, a pause over the front foot, and weight back to the rear one.
    const body = {
      x: flow([[0, 0], [660, -15], [1560, 5], [2460, 22], [3300, 24], [3900, 12], [4400, -3], [4860, -4], [5460, 0]]),
      y: flow([[0, 0], [640, 13], [1160, -4], [1660, 13], [2440, -7], [3300, 1], [3860, 8], [4400, -3], [4900, 2], [5460, 0]]),
      rotate: flow([[0, 0], [640, -3], [1560, 3.4], [2460, 5], [3320, -3.5], [4080, -6.5], [4840, 1.2], [5460, 0]]),
    };
    const inBody = (point) => (ms) => xformPt(point, PELVIS, body.x(ms), body.y(ms), body.rotate(ms));
    const inHips = (point) => (ms) => [point[0] + body.x(ms), point[1] + body.y(ms)];

    // The free shoe: back, forward over the sill, heel down, flat, and off again over its toe on a lower arc.
    const shoe = {
      x: flow([[0, 0], [660, -26], [1240, 5], [1580, -1], [3560, -1], [4060, -9], [4560, -11], [5000, -4], [5480, 0]]),
      y: flow([[0, 0], [660, -5], [1180, -14], [1580, 9], [3440, 9], [3860, -5], [4360, -9], [4920, -2], [5480, 0]]),
      rotate: flow([[0, 0], [640, 8], [1200, -9], [1580, 1], [1800, 18], [3380, 18], [3780, 26], [4300, 8], [4860, -4], [5480, 0]]),
    };
    const heel = { x: ZERO, y: ZERO, rotate: flow([[0, 0], [660, -1.5], [1600, 5], [2480, 13], [3320, 13], [4140, 4], [4700, -0.6], [5400, 0]]) };
    const ankleOf = (point, pivot, part) => (ms) => xformPt(point, pivot, part.x(ms), part.y(ms), part.rotate(ms));

    // The palm stays where it is on the door, so the arm folds as the shoulder comes closer.
    const onPalm = {
      x: (ms) => open(ms) * onDoor(...PUSHING_ARM.tip)[0],
      y: (ms) => open(ms) * onDoor(...PUSHING_ARM.tip)[1],
    };
    const fold = (ms) => inBody(PUSHING_ARM.root)(ms)[0] - PUSHING_ARM.root[0];
    const arm = (ms) => [PUSHING_ARM.tip[0] + onPalm.x(ms), PUSHING_ARM.tip[1] + onPalm.y(ms)];
    const elbow = (x) => Math.sin(Math.PI * clamp01((x - 612) / 96)) ** 2;

    const look = flow([[0, 0], [520, 5], [1500, 4], [2460, -3], [3300, -15], [3720, -11], [4160, -14], [4860, 3], [5480, 0]]);
    // The ponytail is 120 ms behind the head.
    const tail = flow([[0, 0], [640, -8], [1200, 4], [1760, 12], [2580, 9], [3180, -7], [3520, 15], [3900, 5], [4360, 12], [4960, -7], [5320, 1.5], [5500, 0]]);
    // The sleeve is 80 ms behind the shoulder.
    const welcome = flow([[0, 0], [700, -6], [1620, 8], [2460, 3], [3300, 15], [3960, 36], [4300, 31], [4960, -4], [5480, 0]]);

    // The door post next to the face is not part of the person.
    const trunk = (x, y) => (x > 650 && y < 455 ? 0 : 1) * (1 - inPush(x, y)) * (1 - inLegs(x, y));
    const front = (x, y) => inLegs(x, y) * isFront(x, y);
    const rear = (x, y) => inLegs(x, y) * (1 - isFront(x, y));
    const person = [
      ...carried(PELVIS, body, trunk),
      ...carried(NECK, { x: ZERO, y: ZERO, rotate: look }, (x, y) => (isHair(x, y) ? 1 : x < 650 ? 1 - smooth((y - 482) / 26) : 0)),
      { amount: tail, shape: (x, y) => [-smooth((536 - x) / 30) * smooth((y - 408) / 80) * Number(isHair(x, y)), 0] },
      ...carried(FREE_SHOULDER, { x: ZERO, y: ZERO, rotate: welcome }, inFreeArm),
      ...limb(PUSHING_ARM.root, PUSHING_ARM.tip, inBody(PUSHING_ARM.root), arm, (x, y) => inPush(x, y) * (1 - palm(x))),
      { amount: onPalm.x, shape: (x, y) => [y < 616 && x > 612 ? palm(x) : 0, 0] },
      { amount: onPalm.y, shape: (x, y) => [0, y < 616 && x > 612 ? palm(x) : 0] },
      { amount: fold, shape: (x, y) => [0, 0.55 * inPush(x, y) * elbow(x)] },
      ...limb(FRONT_LEG.root, FRONT_LEG.tip, inHips(FRONT_LEG.root), ankleOf(FRONT_LEG.tip, FRONT_HEEL, shoe), (x, y) => front(x, y) * (1 - frontFoot(x, y))),
      ...carried(FRONT_HEEL, shoe, (x, y) => front(x, y) * frontFoot(x, y)),
      ...limb(REAR_LEG.root, REAR_LEG.tip, inHips(REAR_LEG.root), ankleOf(REAR_LEG.tip, REAR_TOE, heel), (x, y) => rear(x, y) * (1 - rearFoot(x, y))),
      ...carried(REAR_TOE, heel, (x, y) => rear(x, y) * rearFoot(x, y) * smooth((953 - y) / 10)),
      // The front knee gives when it takes the weight.
      { amount: body.y, shape: (x, y) => [0.7 * front(x, y) * Math.sin(Math.PI * clamp01(along(FRONT_LEG, x, y))) ** 2, 0] },
    ];

    // The frame stays with the house, so its ink in this layer leaves before the free arm swings over that place.
    const away = flow([[0, 0], [240, 1], [5300, 1], [DURATION, 0]]);
    const modes = person.map(({ amount, shape }) => ({ amount, shape: (x, y) => (isJamb(x, y) ? [0, 0] : shape(x, y)) }));
    modes.push({ amount: away, shape: (x, y) => [isJamb(x, y) ? -160 : 0, 0] });

    const [first, ...others] = PERSON_OCCLUDERS;
    const hole = mountOccluder(stage, { name: "person", targets: [{ layer: "base" }, { layer: "back" }], pivot: null, polygon: first })?.poly;
    const holes = !hole ? [] : [hole, ...others.map((points) => {
      const next = hole.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "polygon");
      next.setAttribute("fill", "#000000");
      next.setAttribute("points", points.map(([x, y]) => `${x},${y}`).join(" "));
      hole.parentNode.append(next);
      return next;
    })];
    bendArt(stage, ctx, "base", house);
    // Where the free hand hid the frame, the frame closes behind it.
    const bared = flow([[0, 0], [2900, 0], [3900, 1], [4260, 1], [4820, 0]]);
    bendArt(stage, ctx, "frame-behind", [{ amount: bared, shape: (x, y) => [0, x < 500 && y < 730 ? (x < 420 ? -100 : -134) : 0] }]);
    bendArt(stage, ctx, "person", modes, holes);

    const accents = [
      { name: "tick-left", at: 3240, dx: -19, dy: -12 },
      { name: "tick-top", at: 3340, dx: 9, dy: -20 },
      { name: "pencil-tick-1", at: 2380, dx: 9, dy: -17 },
      { name: "pencil-tick-2", at: 2450, dx: 18, dy: -10 },
      { name: "pencil-tick-3", at: 2520, dx: 17, dy: 3 },
    ];
    for (const { name, at, dx, dy } of accents) {
      const pop = flow([[0, 0], [620, 0.3], [1400, -0.15], [at - 200, 0], [at + 260, 1.1], [at + 900, 0.7], [at + 1900, 0]]);
      drive(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    }
  },
};
