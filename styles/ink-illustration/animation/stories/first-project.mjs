import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, clamp01, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5400;

const WAIST = [300, 508];
const NECK = [346, 318];
const UPPER_ARM = { root: [404, 332], tip: [545, 206] };
const LOWER_ARM = { root: [312, 436], tip: [470, 458] };
const PAGE_PIVOT = [870, 440];

// The front cover, which hides what is in the pocket
const POCKET_OCCLUDER = [
  [540, 432], [655, 447], [780, 468], [935, 492], [970, 460], [1155, 482], [1174, 520], [1200, 925], [880, 878], [552, 828], [486, 490],
];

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
  rung: 2,
  rungWhy:
    "Rung 2 adds only short contact strokes under the shoes, drawn while the legs press down. The acting is the drawn ink: the person squats and strains against a cover that will not move, is thrown up with it when it gives, and the first sheet rises between the two covers. Only the hidden sides of the sheet are added inside the pocket.",
  means:
    "A small person puts everything into opening a folder that is almost as big as they are. It refuses, then gives all at once. One first sheet stands up in all that space, and the effort is forgotten.",
  says:
    "A small person squats and strains at a huge folder until it flies open, forgets the struggle as the first sheet rises, and lowers the cover with care.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the person, the open folder, its first sheet and the three rays remain clear with motion off.",
  beats: [
    { at: 0, label: "A small person holds a huge folder" },
    { at: 120, label: "Deep into the knees: this one is heavy" },
    { at: 720, label: "Pull... the legs shake and the cover only bows" },
    { at: 1440, label: "It gives! The cover flies up and takes the person along" },
    { at: 1960, label: "Caught it. And inside, the very first sheet rises" },
    { at: 2900, label: "Leaning in for a long look at a small beginning" },
    { at: 3660, label: "Careful now: the cover comes down on bent knees" },
    { at: 4500, label: "The sheet sits back in its pocket; bun and corner settle last" },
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
          { d: "M 669 414 L 558 700", strokeWidth: 11 },
          { d: "M 1080 446 L 1029 700", strokeWidth: 11 },
        ],
        pivot: [870, 440],
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // The legs shake while the cover will not move. The shake is in the person first and in the paper much less.
    const strain = flow([[620, 0], [900, 0.6], [1300, 1], [1480, 0]]);
    const shake = (ms) => strain(ms) * Math.sin(ms / 17);
    // Down to load, a pull that gets nowhere, thrown up with the cover, back on the heels, in to look, down to catch it.
    const pull = {
      x: flow([[0, 0], [560, -34], [900, -30], [1400, -44], [1720, 22], [2060, -12], [2380, 2], [3060, 7], [3560, 6], [4260, -14], [4800, 3], [5240, 0]]),
      y: flow([[0, 0], [160, -5], [600, 66], [900, 58], [1400, 48], [1720, -40], [2080, 16], [2380, -10], [3060, 26], [3560, 22], [4260, 52], [4760, -5], [5240, 0]]),
      rotate: flow([[0, 0], [560, -5], [900, -9], [1400, -15], [1720, 10], [2060, -7], [2400, -2], [3060, 9.5], [3560, 8.5], [4260, -5], [4820, 1.4], [5240, 0]]),
    };
    const body = { x: (ms) => pull.x(ms) + 2.6 * shake(ms), y: pull.y, rotate: (ms) => pull.rotate(ms) + 0.5 * shake(ms) };
    // Chin down to push, thrown back by the release, then the head finds the sheet before the shoulders do.
    const nod = flow([[0, 0], [240, -9], [620, 13], [1380, 17], [1740, -17], [2100, 9], [2440, -9], [2760, -4], [3100, 10], [3380, 7], [3500, 15], [3660, 7], [4300, -7], [4880, 3], [5300, 0]]);

    // The near corner of the rear cover follows the hand. The far corner is heavy: it comes 110 ms later and swings on.
    const near = {
      x: flow([[0, 0], [600, -14], [1400, -22], [1740, 20], [2060, 6], [2420, 14], [3100, 24], [3560, 20], [4320, -6], [4840, 1], [5260, 0]]),
      y: flow([[0, 0], [600, 24], [900, 14], [1400, -4], [1740, -116], [2060, -82], [2400, -98], [3100, -90], [3560, -88], [4320, 18], [4620, -8], [4900, 3], [5260, 0]]),
    };
    const far = {
      x: flow([[0, 0], [700, -7], [1440, -4], [1860, 36], [2200, 14], [2560, 24], [3560, 20], [4420, -7], [4940, 2], [5320, 0]]),
      y: flow([[0, 0], [700, 12], [1440, 6], [1860, -98], [2200, -56], [2560, -78], [3240, -66], [3620, -68], [4430, 17], [4720, -8], [5000, 3], [5320, 0]]),
    };
    // While the hand pulls, the middle of the cover hangs back, and bellies out the moment it is free.
    const bow = flow([[0, 0], [640, 8], [1420, 30], [1760, -26], [2040, 13], [2360, -6], [2700, 0], [3700, 0], [4240, -14], [4480, 10], [4800, 0]]);
    // The front cover is stiff at its fold: it comes back by itself until the lower hand catches it.
    const front = {
      x: flow([[0, 0], [600, -6], [1400, -4], [1760, -18], [3100, -16], [3600, -12], [4280, 4], [5240, 0]]),
      y: flow([[0, 0], [600, 12], [1400, 8], [1760, 78], [2040, 56], [2400, 66], [3100, 72], [3600, 62], [4260, -10], [4600, 7], [4900, -2], [5260, 0]]),
    };
    const share = (x) => clamp01((x - 560) / 620);
    const inBody = (point) => (ms) => xformPt(point, WAIST, body.x(ms), body.y(ms), body.rotate(ms));
    const arm = ({ root, tip }, cover, grip, weight) => {
      const hold = grip(...tip);
      return limb(root, tip, inBody(root), (ms) => [tip[0] + cover.x(ms) * hold, tip[1] + cover.y(ms) * hold], weight);
    };
    // The bun is thrown the other way at every start and flies on at every stop.
    const [, bunUp] = followChain((ms) => pull.y(ms) + 1.4 * nod(ms), { joints: 2, lag: 48, freq: 2.7, zeta: 0.36, duration: DURATION, fade: 360 });
    const [, bunBack] = followChain((ms) => pull.x(ms) + 3 * pull.rotate(ms), { joints: 2, lag: 48, freq: 2.5, zeta: 0.4, duration: DURATION, fade: 360 });
    const inBun = (x, y) => (x < 335 ? smooth((262 - y) / 40) * smooth((335 - x) / 40) : 0);

    const pocket = mountOccluder(stage, { name: "pocket", targets: [{ actor: "inner-page" }], pivot: null, polygon: POCKET_OCCLUDER })?.poly;
    bend(
      stage,
      ctx,
      "base",
      [
        ...carried(WAIST, body, (x, y) => onBody(x, y) * standing(y)),
        ...carried(NECK, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => onBody(x, y) * isHead(x, y)),
        { amount: body.y, shape: (x, y) => [0.66 * onBody(x, y) * knees(y), 0] },
        { amount: bunUp, shape: (x, y) => [0, 0.34 * inBun(x, y)] },
        { amount: bunBack, shape: (x, y) => [0.2 * inBun(x, y), 0] },
        ...arm(UPPER_ARM, near, (x, y) => onLid(x + 1, y), (x, y) => inUpperArm(x, y) * (1 - upperGrip(x, y))),
        ...arm(LOWER_ARM, front, onFront, (x, y) => (x < 545 && !isFrontEdge(x, y) ? inLowerArm(x, y) * (1 - lowerGrip(x)) : 0)),
        { amount: near.x, shape: (x, y) => [onLid(x, y) * (1 - share(x)), 0] },
        { amount: near.y, shape: (x, y) => [0, onLid(x, y) * (1 - share(x))] },
        { amount: far.x, shape: (x, y) => [onLid(x, y) * share(x), 0] },
        { amount: far.y, shape: (x, y) => [0, onLid(x, y) * share(x)] },
        { amount: bow, shape: (x, y) => [0, x < 545 ? 0 : onLid(x, y) * Math.sin(Math.PI * share(x)) ** 2] },
        { amount: front.x, shape: (x, y) => [onFront(x, y), 0] },
        { amount: front.y, shape: (x, y) => [0, onFront(x, y)] },
      ],
      [pocket]
    );

    // The sheet is late: the covers are open before it stands up, all the way, and sways once.
    const page = {
      x: flow([[0, 0], [1500, 0], [2460, 16], [3240, 18], [3760, 12], [4480, -1], [5260, 0]]),
      y: flow([[0, 0], [700, 7], [1420, 4], [1700, 10], [2420, -138], [2720, -116], [3240, -126], [3640, -116], [4440, 14], [4760, -4], [5280, 0]]),
      rotate: flow([[0, 0], [1500, 0.6], [2300, -5], [2680, 2.4], [3040, -1], [3700, -1.6], [4420, 1.4], [4860, -0.4], [5280, 0]]),
    };
    // Its free edge answers 180 ms after the sheet.
    const flick = flow([[0, 0], [1600, 4], [2000, 24], [2540, -30], [2840, 16], [3160, -8], [3480, 3], [4060, -14], [4540, 12], [4900, -4], [5300, 0]]);
    bend(stage, ctx, "inner-page", [
      ...carried(PAGE_PIVOT, page, () => 1),
      { amount: flick, shape: (x, y) => [0, smooth((460 - y) / 90) * Math.max(0, (x - 800) / 290) ** 2] },
    ]);

    const rays = [
      { name: "reveal-tick-left", at: 2440, dx: -26, dy: -126 },
      { name: "reveal-tick-mid", at: 2510, dx: 4, dy: -120 },
      { name: "reveal-tick-right", at: 2580, dx: 36, dy: -122 },
    ];
    for (const { name, at, dx, dy } of rays) {
      const rise = flow([[0, 0], [700, -0.09], [1500, -0.05], [1720, -0.02], [at, 1.1], [at + 300, 0.86], [at + 760, 1], [at + 1140, 0.9], [at + 1900, -0.08], [at + 2300, 0]]);
      drive(ctx, name, { x: (ms) => dx * rise(ms), y: (ms) => dy * rise(ms), rotate: (ms) => dx * 0.2 * rise(ms) });
    }

    // A dry run has no layers to draw in.
    if (stage.layers) mountContactShadow(stage, ctx, { at: [312, 906], width: 400, strokes: 2, show: (ms) => (pull.y(ms) - 14) / 30, travel: (ms) => pull.x(ms) * 0.2 });
  },
};
