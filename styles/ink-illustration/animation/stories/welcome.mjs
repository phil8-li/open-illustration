import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, clamp01, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5200;

const HINGE_X = 700;
const PENCIL_TIP = [1104, 962];
const PELVIS = [552, 640];
const CHEST = [558, 560];
const NECK = [570, 492];
const FREE_SHOULDER = [506, 530];
const FREE_ELBOW = [462, 616];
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
const inFreeForearm = (x, y) => inFreeArm(x, y) * smooth((y - 596) / 36);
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
    "Rung 1 acts with the drawn ink alone: the person plants one grounded step, pushes the door steadily into the pencil doorstop, turns their head and opens their chest into one elbow-led inviting sweep, and returns calmly to rest.",
  means:
    "A person steps across the threshold and pushes the door steadily until the pencil doorstop brings it to a quiet stop. They look toward you, open their chest, and offer one calm, inviting sweep of the hand.",
  says:
    "A person takes one grounded step and pushes the door cleanly against the pencil doorstop, looks up, opens their posture with one natural welcoming sweep, and eases calmly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open door, the person stepping in and the pencil doorstop remain clear with motion off.",
  beats: [
    { at: 0, label: "A person poised at the threshold, palm resting on the door" },
    { at: 480, label: "Grounded weight settles over the rear knee as the front foot steps down" },
    { at: 1020, label: "Front foot plants firmly and stays put while the arm pushes the door" },
    { at: 1540, label: "The door meets the pencil doorstop and stops cleanly with no bounce" },
    { at: 1760, label: "Head turns calmly toward the viewer, followed by a subtle chest opening" },
    { at: 2120, label: "One elbow-led inviting sweep of the free arm, forearm and hand trailing" },
    { at: 3380, label: "Hand leads the quiet return as door, posture, and step ease smoothly back" },
    { at: 4980, label: "All weight, limbs, and door rest calmly at the starting pose" },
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

    // Wide decisive door push (112 u) tilting pencil cleanly (-16.7 deg) around planted PENCIL_TIP -> warm ma across F4-F6 -> monotonic home.
    const open = flow([[0, 0], [420, 8], [960, 54], [1440, 112], [1640, 110], [3360, 108], [4040, 32], [4480, 2], [4780, 0]]);
    const pencil = { x: ZERO, y: ZERO, rotate: (ms) => (-open(ms) * 180) / Math.PI / 384 };
    const isPencil = (x, y) => past(x, y) * smooth((907 + (x - 895) * 0.17 - y) / 10);
    const doorShare = (x) => clamp01((x - HINGE_X) / 195);
    const onDoor = (x, y) => [-doorShare(x), (doorShare(x) * (y - 540)) / 1100];
    const house = [
      { amount: open, shape: (x, y) => (x <= HINGE_X ? [0, 0] : onDoor(x, y).map((reach) => reach * (1 - past(x, y)))) },
      { amount: open, shape: (x, y) => [-past(x, y) * (1 - isPencil(x, y)) * clamp01((1085 - x) / 190), 0] },
      ...carried(PENCIL_TIP, pencil, isPencil),
    ];

    // Bold grounded step: anticipation gather -> committed door push (+34 u) -> open chest welcoming ma across F4-F6 -> monotonic return.
    const body = {
      x: flow([[0, 0], [440, -14], [1000, 18], [1440, 34], [2240, 31], [3360, 29], [4040, 9], [4480, 0.8], [4780, 0]]),
      y: flow([[0, 0], [440, 20], [1000, 10], [1440, 12], [2240, 4], [3360, 4], [4040, 1.2], [4480, 0.1], [4780, 0]]),
      rotate: flow([[0, 0], [440, -6], [1000, 5], [1440, 8.5], [1780, 7], [2240, -7], [3360, -6.5], [4040, -2], [4480, -0.18], [4780, 0]]),
    };
    // Upper chest opens cleanly after head turns, spreading the welcoming posture along the spine.
    const chestOpen = flow([[0, 0], [1000, 2.8], [1440, 4], [1820, 2.2], [2280, -8], [3360, -7.2], [4040, -2.2], [4480, -0.2], [4780, 0]]);
    const inBody = (point) => (ms) => xformPt(point, PELVIS, body.x(ms), body.y(ms), body.rotate(ms));
    const inUpper = (point) => (ms) => {
      const b = inBody(point)(ms);
      const c = inBody(CHEST)(ms);
      return rotatePt(b, c, chestOpen(ms));
    };

    // Front shoe steps boldly forward and down (+28 / +22 u) by 1000 ms and stays planted through the welcoming ma.
    const shoe = {
      x: flow([[0, 0], [420, 8], [1000, 28], [3380, 28], [4040, 8.5], [4480, 0.7], [4780, 0]]),
      y: flow([[0, 0], [420, 10], [1000, 22], [3380, 22], [4040, 6.8], [4480, 0.6], [4780, 0]]),
      rotate: flow([[0, 0], [420, 8], [1000, 18], [3380, 18], [4040, 5.5], [4480, 0.5], [4780, 0]]),
    };
    // Rear toe remains planted with zero travel; heel yields naturally as weight transfers forward.
    const heel = { x: ZERO, y: ZERO, rotate: flow([[0, 0], [440, 3], [1000, 14], [1440, 22], [2240, 18], [3360, 16], [4040, 5], [4480, 0.4], [4780, 0]]) };
    const ankleOf = (point, pivot, part) => (ms) => xformPt(point, pivot, part.x(ms), part.y(ms), part.rotate(ms));

    // Palm stays planted on the door while the pushing elbow folds naturally as the shoulder approaches.
    const onPalm = {
      x: (ms) => open(ms) * onDoor(...PUSHING_ARM.tip)[0],
      y: (ms) => open(ms) * onDoor(...PUSHING_ARM.tip)[1],
    };
    const fold = (ms) => inUpper(PUSHING_ARM.root)(ms)[0] - PUSHING_ARM.root[0];
    const arm = (ms) => [PUSHING_ARM.tip[0] + onPalm.x(ms), PUSHING_ARM.tip[1] + onPalm.y(ms)];
    const elbow = (x) => Math.sin(Math.PI * clamp01((x - 612) / 96)) ** 2;

    // Sequential peek (-18 deg) -> chest open (-8 deg) -> wide welcoming arm sweep (54 / 36 deg) holding ma across F4-F6.
    const look = flow([[0, 0], [440, 5], [1020, -4], [1440, -6], [1920, -18], [3360, -17], [4040, -5], [4480, -0.45], [4780, 0]]);
    // Expressive damped ponytail inertia trailing head and torso turns (zeta >= 0.72).
    const [, tail] = followChain((ms) => -look(ms) * 1.35 - body.rotate(ms) * 0.95, { joints: 2, lag: 64, freq: 2.0, zeta: 0.72, duration: DURATION, fade: 360 });
    // Elbow-led wide inviting gesture: upper arm opens to 54 deg, forearm unfolds to 36 deg; hand leads return.
    const welcomeUpper = flow([[0, 0], [460, -7], [1400, 10], [1740, 12], [2340, 54], [3360, 52], [4020, 15], [4460, 1.4], [4760, 0]]);
    const welcomeForearm = flow([[0, 0], [1400, 5], [1840, 6], [2440, 36], [3300, 35], [3960, 10], [4420, 0.9], [4720, 0]]);

    const trunk = (x, y) => (x > 650 && y < 455 ? 0 : 1) * (1 - inPush(x, y)) * (1 - inLegs(x, y));
    const upperTrunk = (x, y) => trunk(x, y) * smooth((600 - y) / 60);
    const front = (x, y) => inLegs(x, y) * isFront(x, y);
    const rear = (x, y) => inLegs(x, y) * (1 - isFront(x, y));
    const person = [
      ...carried(PELVIS, body, trunk),
      ...carried(CHEST, { x: ZERO, y: ZERO, rotate: chestOpen }, upperTrunk),
      ...carried(NECK, { x: ZERO, y: ZERO, rotate: look }, (x, y) => (isHair(x, y) ? 1 : x < 650 ? 1 - smooth((y - 482) / 26) : 0)),
      { amount: tail, shape: (x, y) => [-smooth((536 - x) / 30) * smooth((y - 408) / 80) * Number(isHair(x, y)), 0] },
      ...carried(FREE_SHOULDER, { x: ZERO, y: ZERO, rotate: welcomeUpper }, inFreeArm),
      ...carried(FREE_ELBOW, { x: ZERO, y: ZERO, rotate: welcomeForearm }, inFreeForearm),
      ...limb(PUSHING_ARM.root, PUSHING_ARM.tip, inUpper(PUSHING_ARM.root), arm, (x, y) => inPush(x, y) * (1 - palm(x))),
      { amount: onPalm.x, shape: (x, y) => [y < 616 && x > 612 ? palm(x) : 0, 0] },
      { amount: onPalm.y, shape: (x, y) => [0, y < 616 && x > 612 ? palm(x) : 0] },
      { amount: fold, shape: (x, y) => [0, 0.24 * inPush(x, y) * elbow(x)] },
      ...limb(FRONT_LEG.root, FRONT_LEG.tip, inBody(FRONT_LEG.root), ankleOf(FRONT_LEG.tip, FRONT_HEEL, shoe), (x, y) => front(x, y) * (1 - frontFoot(x, y))),
      ...carried(FRONT_HEEL, shoe, (x, y) => front(x, y) * frontFoot(x, y)),
      ...limb(REAR_LEG.root, REAR_LEG.tip, inBody(REAR_LEG.root), ankleOf(REAR_LEG.tip, REAR_TOE, heel), (x, y) => rear(x, y) * (1 - rearFoot(x, y))),
      ...carried(REAR_TOE, heel, (x, y) => rear(x, y) * rearFoot(x, y) * smooth((953 - y) / 10)),
      { amount: body.y, shape: (x, y) => [0.72 * front(x, y) * Math.sin(Math.PI * clamp01(along(FRONT_LEG, x, y))) ** 2, 0] },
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
    const bared = flow([[0, 0], [600, 0], [900, 1], [3460, 1], [3860, 0]]);
    bend(stage, ctx, "frame-behind", [{ amount: bared, shape: (x, y) => [0, x < 500 && y < 730 ? (x < 420 ? -100 : -134) : 0] }]);
    bend(stage, ctx, "person", modes, holes);

    // Single quiet contact pulse (<= 4 u) beside the pencil right on door contact (1360..1980 ms); head ticks remain at rest.
    const pencilPulse = flow([[0, 0], [1320, 0], [1440, 1], [1980, 0], [DURATION, 0]]);
    for (const [name, dx, dy] of [["pencil-tick-1", 2, -3.5], ["pencil-tick-2", 3.5, -2], ["pencil-tick-3", 3.5, 1]]) {
      drive(ctx, name, { x: (ms) => dx * pencilPulse(ms), y: (ms) => dy * pencilPulse(ms) });
    }
  },
};
