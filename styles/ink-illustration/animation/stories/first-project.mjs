import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, clamp01, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5400;

const WAIST = [300, 508];
const CHEST = [332, 415];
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
const upperChest = (x, y) => onBody(x, y) * smooth((470 - y) / 90);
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
    "Rung 2 adds only subtle contact strokes under the planted shoes as weight settles. Grounded hips and knees absorb the effort, tension travels smoothly through the spine and arms, the folder opens cleanly so the first sheet rises into view, and the cover lowers once without rebound.",
  means:
    "A small person grounds their stance and draws open a heavy folder with steady effort. The cover opens smoothly, the first sheet rises while their gaze follows it, and they lower the cover gently back into place.",
  says:
    "A small person grounds their weight and draws open a heavy folder; the first sheet rises smoothly as their gaze follows it, then the cover lowers once calmly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the person, the open folder, its first sheet and the three rays remain clear with motion off.",
  beats: [
    { at: 0, label: "A small person stands grounded holding the large folder" },
    { at: 420, label: "Knees soften and hips sink slightly as steady tension gathers through back and arms" },
    { at: 1080, label: "The rear cover yields and opens upward smoothly while the front cover tips clear" },
    { at: 1860, label: "The first sheet rises cleanly from the pocket into the open space" },
    { at: 2220, label: "Head and gaze follow the rising sheet, holding in quiet attention" },
    { at: 3500, label: "The sheet glides back into the pocket as the cover lowers in one controlled descent" },
    { at: 4720, label: "Posture, cover, and hair bun ease softly into exact rest" },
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

    // Grounded effort: knees and hips take the weight (drop <= 13 u, shift <= 11 u), no shake, no launch.
    const pull = {
      x: flow([[0, 0], [560, -8], [1020, -11], [1980, 4], [2960, 6], [3500, 5.5], [4300, 2], [4740, 0.4], [5120, 0]]),
      y: flow([[0, 0], [560, 10], [1020, 13], [1980, 3], [2960, 4], [3500, 4], [4300, 2], [4740, 0.4], [5120, 0]]),
      rotate: flow([[0, 0], [560, -3.5], [1020, -5.2], [2000, 2.5], [2980, 3.8], [3500, 3.5], [4300, 1.3], [4740, 0.2], [5120, 0]]),
    };
    // Upper chest spreads the tension through the spine rather than pivoting rigidly at the waist.
    const chest = flow([[0, 0], [620, -1.8], [1080, -2.4], [2080, 1.4], [3020, 2.2], [3520, 2], [4320, 0.7], [4740, 0.1], [5120, 0]]);
    // Gaze steadies on the grip, then lifts naturally to follow the rising page before easing home.
    const nod = flow([[0, 0], [480, 4.5], [1020, 5], [1960, -4.5], [2860, -6.5], [3460, -5.5], [4280, -2], [4740, -0.3], [5120, 0]]);

    // Rear cover opens smoothly once; the far corner trails 110 ms behind. Lowered once calmly with zero slam.
    const near = {
      x: flow([[0, 0], [940, -5], [2120, 10], [3500, 10], [4320, 3.5], [4740, 0.6], [5120, 0]]),
      y: flow([[0, 0], [940, 6], [2120, -58], [3500, -56], [4320, -18], [4740, -2.5], [5120, 0]]),
    };
    const far = {
      x: flow([[0, 0], [1020, -3], [2240, 13], [3540, 12], [4360, 4.2], [4760, 0.7], [5160, 0]]),
      y: flow([[0, 0], [1020, 4], [2240, -48], [3540, -46], [4360, -15], [4760, -2], [5160, 0]]),
    };
    // Subtle paper resistance as tension builds, then gentle release — no rebound waves.
    const bow = flow([[0, 0], [980, 9], [1640, -5], [2240, 0], [3500, 0], [4120, -4], [4700, 0]]);
    // Front cover tips open smoothly to clear the pocket, then closes once without bounce.
    const front = {
      x: flow([[0, 0], [940, -3], [2140, -9], [3500, -8.5], [4320, -3], [4740, -0.5], [5120, 0]]),
      y: flow([[0, 0], [940, 4], [2140, 38], [3500, 36], [4320, 12], [4740, 1.8], [5120, 0]]),
    };
    const share = (x) => clamp01((x - 560) / 620);
    const inBody = (point) => (ms) => {
      const w = xformPt(point, WAIST, pull.x(ms), pull.y(ms), pull.rotate(ms));
      const c = xformPt(CHEST, WAIST, pull.x(ms), pull.y(ms), pull.rotate(ms));
      return rotatePt(w, c, chest(ms) * smooth((470 - point[1]) / 90));
    };
    const arm = ({ root, tip }, cover, grip, weight) => {
      const hold = grip(...tip);
      return limb(root, tip, inBody(root), (ms) => [tip[0] + cover.x(ms) * hold, tip[1] + cover.y(ms) * hold], weight);
    };
    // Critically damped hair bun follow-through (zeta >= 0.72), restrained amplitude.
    const [, bunUp] = followChain((ms) => pull.y(ms) + 1.2 * nod(ms), { joints: 2, lag: 56, freq: 2.2, zeta: 0.74, duration: DURATION, fade: 360 });
    const [, bunBack] = followChain((ms) => pull.x(ms) + 2.2 * pull.rotate(ms), { joints: 2, lag: 56, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 360 });
    const inBun = (x, y) => (x < 335 ? smooth((262 - y) / 40) * smooth((335 - x) / 40) : 0);

    const pocket = mountOccluder(stage, { name: "pocket", targets: [{ actor: "inner-page" }], pivot: null, polygon: POCKET_OCCLUDER })?.poly;
    bend(
      stage,
      ctx,
      "base",
      [
        ...carried(WAIST, pull, (x, y) => onBody(x, y) * standing(y)),
        ...carried(CHEST, { x: ZERO, y: ZERO, rotate: chest }, upperChest),
        ...carried(NECK, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => onBody(x, y) * isHead(x, y)),
        { amount: pull.y, shape: (x, y) => [0.36 * onBody(x, y) * knees(y), 0] },
        { amount: bunUp, shape: (x, y) => [0, 0.16 * inBun(x, y)] },
        { amount: bunBack, shape: (x, y) => [0.1 * inBun(x, y), 0] },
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

    // Once the covers open, the first sheet rises smoothly into view, holds calmly, and glides back without overshoot.
    const page = {
      x: flow([[0, 0], [1680, 0], [2860, 8], [3460, 7.5], [4280, 2.5], [4720, 0.4], [5080, 0]]),
      y: flow([[0, 0], [1680, 0], [2860, -52], [3460, -50], [4280, -16], [4720, -2], [5080, 0]]),
      rotate: flow([[0, 0], [1680, 0], [2780, -1.8], [3460, -1.6], [4280, -0.5], [4720, -0.1], [5080, 0]]),
    };
    const flick = flow([[0, 0], [1800, 0], [2500, -7], [3060, -2], [3500, -1.5], [4280, 0]]);
    bend(stage, ctx, "inner-page", [
      ...carried(PAGE_PIVOT, page, () => 1),
      { amount: flick, shape: (x, y) => [0, smooth((460 - y) / 90) * Math.max(0, (x - 800) / 290) ** 2] },
    ]);

    // The three drawn rays clear the rising sheet smoothly without outward bursting, rotation, or overshoot.
    for (const name of ["reveal-tick-left", "reveal-tick-mid", "reveal-tick-right"]) {
      drive(ctx, name, { y: (ms) => 0.84 * page.y(ms) });
    }

    // Grounded contact strokes under the planted shoes as weight shifts into the legs.
    if (stage.layers) {
      mountContactShadow(stage, ctx, {
        at: [312, 906],
        width: 400,
        strokes: 2,
        show: (ms) => clamp01(pull.y(ms) / 13) * 0.65 * smooth(ms / 240) * smooth((DURATION - ms) / 360),
        travel: (ms) => pull.x(ms) * 0.16,
      });
    }
  },
};
