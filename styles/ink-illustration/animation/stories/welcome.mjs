import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { ZERO, clamp01, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5200;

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

// All of the person that hides the frame and the door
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

const PERSON_CUT = [
  [640, 385], [645, 470], [684, 470], [684, 518], [688, 525], [700, 532], [706, 528], [706, 490], [704, 487], [712, 464],
  [728, 459], [745, 468], [750, 490], [743, 530], [733, 557], [724, 563], [703, 590], [688, 599], [670, 609], [640, 612],
  [626, 602], [625, 640], [613, 645], [627, 690], [646, 800], [650, 818], [636, 828], [642, 834], [672, 832], [679, 849],
  [676, 871], [650, 890], [602, 897.5], [582, 892], [583, 850], [568, 846], [560, 830], [556, 746], [520, 852], [502, 886],
  [470, 888], [463, 896], [476, 925], [505, 945], [510, 965], [495, 972], [378, 968], [378, 900], [398, 880], [412, 872],
  [420, 858], [409, 842], [412, 830], [470, 745], [480, 722], [445, 712], [432, 706], [420, 702], [414, 692], [414, 670],
  [420, 650], [433, 637], [430, 622], [435, 608], [443, 598], [452, 580], [470, 555], [470, 385],
];

/** Bend modes for a limb: it turns as a whole from `rootAt(ms)` to `tipAt(ms)`, and only the rest of the reach stretches it. */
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
// The door frame beside the person's cut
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
    "Rung 1 acts with the drawn ink alone: the person bends at every joint over a planted rear toe, the door turns on its hinge under the palm, the pencil tips on its point, and the floor line answers the push. Only the door frame is added where the person covers it.",
  means:
    "A person takes one big step over the threshold with a palm on the door. A big pencil stops it short. They catch themselves, see who comes next, open one arm wide, and make room.",
  says:
    "A person strides in and shoves the door; its pencil doorstop stops it short, they catch themselves, spot you, and throw one arm wide: after you!",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open door, the person stepping in and the pencil doorstop remain clear with motion off.",
  beats: [
    { at: 0, label: "A person in mid-step, a palm on the open door" },
    { at: 140, label: "Deep into the rear knee: here we go" },
    { at: 640, label: "One big step over the sill" },
    { at: 1420, label: "The knee takes the weight, and the door swings" },
    { at: 1860, label: "Bump! The pencil stops it; the head goes on, the ponytail after it" },
    { at: 2360, label: "Oh, you are here! One arm thrown wide: after you" },
    { at: 3420, label: "Back onto the rear foot to make room" },
    { at: 4600, label: "The shoe hangs in the drawn stride again, the door at rest" },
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
        name: "person",
        fromIsland: 0,
        polygon: PERSON_CUT,
        baseExcludePolygon: PERSON_CUT,
        attachPaths: [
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

    // Heavy wood: slow to start, stopped short by the pencil, and it bounces once. `open` is how far its outer edge has come.
    const open = flow([[0, 0], [560, 8], [1240, 6], [1880, 72], [2060, 48], [2260, 58], [3400, 52], [4180, 12], [4620, -3], [5040, 0]]);
    const pencil = { x: ZERO, y: ZERO, rotate: (ms) => (-open(ms) * 180) / Math.PI / 384 };
    const isPencil = (x, y) => past(x, y) * smooth((907 + (x - 895) * 0.17 - y) / 10);
    const doorShare = (x) => clamp01((x - HINGE_X) / 195);
    const onDoor = (x, y) => [-doorShare(x), (doorShare(x) * (y - 540)) / 1100];
    const push = flow([[0, 0], [540, -44], [1100, 56], [1900, 30], [3000, 0], [3900, -34], [4600, 8], [5040, 0]]);
    const house = [
      { amount: open, shape: (x, y) => (x <= HINGE_X ? [0, 0] : onDoor(x, y).map((reach) => reach * (1 - past(x, y)))) },
      { amount: open, shape: (x, y) => [-past(x, y) * (1 - isPencil(x, y)) * clamp01((1085 - x) / 190), 0] },
      ...carried(PENCIL_TIP, pencil, isPencil),
      // The line on the floor behind the rear shoe answers the push of it.
      { amount: push, shape: (x, y) => [y > 880 && x < 376 ? (x - 376) / 124 : 0, 0] },
    ];

    // Sink, one big step in, a jolt when the door stops, a turn, and weight back to the rear foot.
    const body = {
      x: flow([[0, 0], [560, -36], [1300, 4], [1880, 20], [2080, 12], [2700, 18], [3400, 16], [4060, -14], [4560, -5], [5060, 0]]),
      y: flow([[0, 0], [160, -5], [560, 40], [1000, -20], [1420, 30], [1820, -16], [2060, 14], [2460, 0], [2760, -14], [3000, -4], [3400, 2], [3960, 28], [4460, -7], [5060, 0]]),
      rotate: flow([[0, 0], [560, -9], [1280, 5], [1860, 7], [2080, 2], [2420, 2], [2780, -9], [3400, -8], [4060, -5], [4560, 2], [5060, 0]]),
    };
    const inBody = (point) => (ms) => xformPt(point, PELVIS, body.x(ms), body.y(ms), body.rotate(ms));
    const inHips = (point) => (ms) => [point[0] + body.x(ms), point[1] + body.y(ms)];

    // The free shoe: far back, high over the sill, heel down, flat, and off again over its toe.
    const shoe = {
      x: flow([[0, 0], [560, -46], [1040, 16], [1360, 8], [3500, 8], [3940, -14], [4300, -12], [5060, 0]]),
      y: flow([[0, 0], [560, -4], [960, -50], [1360, 9], [3440, 9], [3860, -14], [4260, -16], [4700, -2], [5060, 0]]),
      rotate: flow([[0, 0], [560, 16], [1020, -20], [1360, -4], [1500, 18], [3420, 18], [3760, 32], [4240, 6], [4640, -5], [5060, 0]]),
    };
    const heel = { x: ZERO, y: ZERO, rotate: flow([[0, 0], [560, -3], [1360, 8], [1900, 24], [2700, 16], [3400, 14], [3960, -2], [4500, 1], [5000, 0]]) };
    const ankleOf = (point, pivot, part) => (ms) => xformPt(point, pivot, part.x(ms), part.y(ms), part.rotate(ms));

    // The palm stays on the door, so the arm folds as the shoulder comes closer.
    const onPalm = {
      x: (ms) => open(ms) * onDoor(...PUSHING_ARM.tip)[0],
      y: (ms) => open(ms) * onDoor(...PUSHING_ARM.tip)[1],
    };
    const fold = (ms) => inBody(PUSHING_ARM.root)(ms)[0] - PUSHING_ARM.root[0];
    const arm = (ms) => [PUSHING_ARM.tip[0] + onPalm.x(ms), PUSHING_ARM.tip[1] + onPalm.y(ms)];
    const elbow = (x) => Math.sin(Math.PI * clamp01((x - 612) / 96)) ** 2;

    // The head goes on when the door stops. Then it turns back first, and the body and the arm follow.
    const look = flow([[0, 0], [480, 12], [1300, -6], [1860, -6], [1990, 9], [2240, 4], [2600, -19], [2960, -13], [3180, -20], [3400, -14], [4060, 5], [4560, -2], [5060, 0]]);
    // The ponytail is 120 ms behind the head.
    const tail = flow([[0, 0], [600, -20], [1120, 22], [1480, -8], [1940, 20], [2120, -24], [2400, 8], [2760, 30], [3060, 2], [3300, 20], [3700, 6], [4180, -16], [4640, 7], [5100, 0]]);
    // The sleeve is 80 ms behind the shoulder. It opens wide, waves you in once more, and closes.
    const welcome = flow([[0, 0], [600, -15], [1160, 22], [1560, 2], [1960, 18], [2300, 6], [2860, 66], [3060, 52], [3260, 68], [3560, 56], [4180, -8], [4640, 3], [5060, 0]]);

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
      { amount: body.y, shape: (x, y) => [0.95 * front(x, y) * Math.sin(Math.PI * clamp01(along(FRONT_LEG, x, y))) ** 2, 0] },
    ];

    // The frame stays with the house: its ink in this layer leaves the picture.
    const away = flow([[0, 0], [200, 1], [DURATION - 200, 1], [DURATION, 0]]);
    const modes = person.map(({ shape, weight, ...mode }) => ({
      ...mode,
      ...(shape ? { shape: (x, y) => (isJamb(x, y) ? [0, 0] : shape(x, y)) } : { weight: (x, y) => (isJamb(x, y) ? 0 : weight(x, y)) }),
    }));
    modes.push({ amount: away, shape: (x, y) => [isJamb(x, y) ? -900 : 0, 0] });

    const [first, ...others] = PERSON_OCCLUDERS;
    const hole = mountOccluder(stage, { name: "person", targets: [{ layer: "base" }, { layer: "back" }], pivot: null, polygon: first })?.poly;
    const holes = !hole ? [] : [hole, ...others.map((points) => {
      const next = hole.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "polygon");
      next.setAttribute("fill", "#000000");
      next.setAttribute("points", points.map(([x, y]) => `${x},${y}`).join(" "));
      hole.parentNode.append(next);
      return next;
    })];
    bend(stage, ctx, "base", house);
    const bared = flow([[0, 0], [600, 0], [900, 1], [3560, 1], [3900, 0]]);
    bend(stage, ctx, "frame-behind", [{ amount: bared, shape: (x, y) => [0, x < 500 && y < 730 ? (x < 420 ? -100 : -134) : 0] }]);
    bend(stage, ctx, "person", modes, holes);

    // Beside the pencil when it stops the door, beside the head when it sees you
    const accents = [
      ["pencil-tick-1", 1880, 14, -26],
      ["pencil-tick-2", 1900, 28, -14],
      ["pencil-tick-3", 1920, 28, 5],
      ["tick-left", 2560, -26, -16],
      ["tick-top", 2600, 10, -28],
    ];
    for (const [name, at, dx, dy] of accents) {
      const pop = flow([[0, 0], [560, 0.3], [1300, -0.3], [at - 60, -0.2], [at + 120, 1.2], [at + 560, 0.7], [at + 1500, 0]]);
      drive(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    }
  },
};
