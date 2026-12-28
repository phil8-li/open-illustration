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

    // Unfrozen lower body: F2-F3 knee-dip + back-heel lift -> strong backward hip counterbalance at F4 -> living admiring ma at F5-F6 -> air-cushion closure.
    const pull = {
      x: flow([[0, 0], [560, -18], [1160, -24], [1980, -28], [2680, 10], [3260, 14], [3500, 13], [3672, 11], [4300, 3.2], [4700, 0]]),
      y: flow([[0, 0], [560, 20], [1160, 24], [1980, 26], [2680, 6], [3260, 3], [3500, 2.8], [3672, 2.4], [4300, 0.7], [4700, 0]]),
      rotate: flow([[0, 0], [560, -7.5], [1160, -9.5], [1980, -10.5], [2680, 4.2], [3260, 6.8], [3500, 6.2], [3672, 5.2], [4300, 1.5], [4700, 0]]),
    };
    // Back heel lightens subtly during F2-F3 crouch/push and settles firmly flat during backward counterbalance.
    const backHeel = flow([[0, 0], [560, 14], [1160, 16], [1980, 4], [2720, 0], [DURATION, 0]]);
    // Upper chest spreads tension through the spine during gather/counterbalance, then opens proudly as the sheet crests.
    const chest = flow([[0, 0], [600, -3.5], [1160, -4.5], [1980, -5], [2680, 2.8], [3260, 5.5], [3500, 5], [3672, 4.2], [4300, 1.2], [4700, 0]]);
    // Gaze focuses down at the grip during gather, then nods warmly upward admiring the risen sheet during F5-F6 ma.
    const nod = flow([[0, 0], [520, 6.5], [1120, 8], [1980, -2], [2680, -9], [3260, -12.5], [3500, -11.5], [3672, -9.8], [4300, -2.6], [4700, 0]]);

    // Staggered arms (110 ms lead): upper arm initiates rear cover open (-90 / -76 u) with cardstock flex; soft air-cushion closure in F7-F8.
    const near = {
      x: flow([[0, 0], [920, -10], [2180, 18], [3480, 16], [3672, 13.8], [4180, 5.2], [4480, 1.4], [4720, 0]]),
      y: flow([[0, 0], [920, 12], [2180, -90], [3480, -84], [3672, -72], [4180, -26], [4480, -6], [4720, 0]]),
    };
    const far = {
      x: flow([[0, 0], [1040, -6], [2340, 22], [3520, 20], [3672, 17.2], [4220, 6.4], [4500, 1.6], [4720, 0]]),
      y: flow([[0, 0], [1040, 8], [2340, -76], [3520, -70], [3672, -60], [4220, -22], [4500, -5], [4720, 0]]),
    };
    // Cardstock cover flex on lift and soft air-cushion compression during F7-F8 closure.
    const bow = flow([[0, 0], [960, 24], [1640, -16], [2340, 2], [3480, 0], [4140, -14], [4520, -3], [4720, 0]]);
    // Lower arm trails upper arm by 110 ms tipping front cover wide open, closing with soft cushion.
    const front = {
      x: flow([[0, 0], [1030, -6], [2290, -16], [3500, -14], [3672, -12], [4200, -4.4], [4480, -1], [4720, 0]]),
      y: flow([[0, 0], [1030, 8], [2290, 58], [3500, 54], [3672, 46], [4200, 16], [4480, 3.6], [4720, 0]]),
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
    // Critically damped hair bun follow-through (zeta >= 0.72).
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
        { amount: pull.y, shape: (x, y) => [0.78 * onBody(x, y) * knees(y), 0] },
        { amount: backHeel, shape: (x, y) => [0, -onBody(x, y) * smooth((310 - x) / 60) * smooth((y - 770) / 60)] },
        { amount: bunUp, shape: (x, y) => [0, 0.22 * inBun(x, y)] },
        { amount: bunBack, shape: (x, y) => [0.16 * inBun(x, y), 0] },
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

    // Inner sheet lags behind the opening flap, surges high (-84 u) with richer corner-curl air drag (-32 u), then cushions gently shut.
    const page = {
      x: flow([[0, 0], [1560, 0], [2700, 16], [3480, 14], [3672, 12], [4200, 4.2], [4480, 1], [4720, 0]]),
      y: flow([[0, 0], [1560, 0], [2700, -84], [3480, -78], [3672, -67], [4200, -22], [4480, -5], [4720, 0]]),
      rotate: flow([[0, 0], [1560, 0], [2660, -3.6], [3480, -3], [3672, -2.5], [4200, -0.8], [4480, -0.18], [4720, 0]]),
    };
    const flick = flow([[0, 0], [1600, 0], [2280, -32], [2860, -11], [3480, -8], [4180, 6], [4560, 0]]);
    bend(stage, ctx, "inner-page", [
      ...carried(PAGE_PIVOT, page, () => 1),
      {
        amount: flick,
        shape: (x, y) => [
          0.26 * smooth((460 - y) / 90) * Math.sin(Math.PI * clamp01((x - 660) / 430)),
          smooth((460 - y) / 90) * Math.max(0, (x - 740) / 350) ** 2,
        ],
      },
    ]);

    // The three drawn rays clear the rising sheet smoothly without outward bursting, rotation, or overshoot.
    for (const name of ["reveal-tick-left", "reveal-tick-mid", "reveal-tick-right"]) {
      drive(ctx, name, { y: (ms) => 0.84 * page.y(ms) });
    }

    // Crouch-only grounded contact strokes under the planted shoes, clearing cleanly before F9.
    if (stage.layers) {
      mountContactShadow(stage, ctx, {
        at: [312, 906],
        width: 400,
        strokes: 2,
        show: (ms) => clamp01((pull.y(ms) - 4) / 20) * 0.65 * smooth(ms / 220) * smooth((4640 - ms) / 260),
        travel: (ms) => pull.x(ms) * 0.16,
      });
    }
  },
};
