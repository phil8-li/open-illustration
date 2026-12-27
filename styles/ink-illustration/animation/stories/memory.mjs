import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { breath, followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5280;

// The seat on the right page, the neck, the ribbon where it enters the gutter, the star and the free tail
const SEAT_PIVOT = [912, 444];
const NECK_PIVOT = [890, 294];
const SHAFT_PIVOT = [734, 480];
const STAR_PIVOT = [745, 272];
const TAIL_PIVOT = [604, 874];
const UPPER_GRIP = [774, 312];
const LOWER_GRIP = [774, 386];

// The white hands, sleeves, sweater and calves of the reader, which hide the ribbon and the page rim behind them
const PERSON_HANDS_OCCLUDER = [
  [750, 304],
  [788, 306],
  [856, 286],
  [934, 296],
  [986, 355],
  [982, 434],
  [926, 446],
  [910, 464],
  [894, 496],
  [832, 496],
  [812, 462],
  [820, 444],
  [838, 400],
  [750, 418],
  [746, 380],
  [784, 372],
  [846, 344],
  [786, 346],
  [752, 340],
];

/** The seat and the shoes stay, the back and the shoulders lean. */
const leaning = (_x, y) => smooth((432 - y) / 105);
/** 1 on the lower arm, 0 on the upper one. */
const isLowerArm = (x, y) => smooth((y - (343 - 0.11 * (x - 750))) / 12);
const alongArm = (x) => smooth((876 - x) / 84);
/** The ribbon is free above the pages and lies still in the gutter. */
const freeRibbon = (y) => 1 - smooth((y - 372) / 146);
const bowOf = (y) => Math.sin(Math.PI * smooth((y - 262) / 256));

export default {
  key: "ink/memory",
  style: "ink",
  name: "memory",
  id: "A02",
  title: "Keep what matters",
  src: "artwork/memory-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: the reader sits up, hops off the page and bends right over it, the ribbon bows between two hands and is tucked into the gutter, and the open pages breathe, dip under the landing and puff up beside it. Only hidden ribbon and page-rim ends are added behind the hands and the spine.",
  means:
    "A tiny reader on a huge open book finds a passage and sits bolt upright. With one eager hop the star ribbon comes out of the fold; they hold it up, tuck it in at the right place with their whole weight, and nod.",
  says:
    "Reading... oh! The reader sits up, hops to pull the star ribbon free, tucks it into the fold with all their weight, and nods as its forked tail swings to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open book, tall star ribbon and seated reader remain clear with motion off.",
  beats: [
    { at: 0, label: "A tiny reader, bent over a huge open book" },
    { at: 520, label: "The eyes stop. Read that again" },
    { at: 860, label: "Oh! Bolt upright: this one matters" },
    { at: 1480, label: "Knees in, and hop! The ribbon comes out of the fold" },
    { at: 2180, label: "Down again: one page dips and the other puffs up" },
    { at: 2760, label: "Right here. Tucked in with the whole body, and once more" },
    { at: 3700, label: "The rays open, one after the other; a nod, and another" },
    { at: 4560, label: "The star stands, and the forked tail swings to rest" },
  ],
  rig: {
    basePivot: [724, 650],
    actors: [
      // Three quiet emphasis ticks upper-left of the star finial (calm outward breath, steady opacity)
      { name: "tick-top", islands: [16], pivot: [614, 144], layer: "front" },
      { name: "tick-mid", islands: [22], pivot: [591, 201], layer: "front" },
      { name: "tick-bot", islands: [15], pivot: [609, 258], layer: "front" },

      // Four interior page lines only (whisper-subtle critically damped cushion; outer book edges stay grounded in base)
      { name: "page-left-top", islands: [6], pivot: [493, 539], layer: "back" },
      { name: "page-left-bot", islands: [10], pivot: [447, 571], layer: "back" },
      { name: "page-right-top", islands: [7], pivot: [974, 621], layer: "back" },
      { name: "page-right-bot", islands: [8], pivot: [949, 658], layer: "back" },
    ],
    cuts: [
      {
        // Tall vertical ribbon shaft sliding smoothly down the (-9 : +78) spine axis into the stationary
        // spine slotClip. `baseExcludePolygon` stops cleanly at y=492 while `polygon` and `slotClip` extend
        // 32px lower to y=524 right into base's solid black spine channel, guaranteeing zero white crack!
        name: "bookmark-shaft",
        fromIsland: 0,
        polygon: [
          [710, 266],
          [745, 250],
          [778, 268],
          [776, 304],
          [758, 314],
          [758, 344],
          [774, 352],
          [772, 374],
          [746, 386],
          [746, 422],
          [781, 430],
          [779, 484],
          [774, 524],
          [702, 524],
          [710, 464],
          [712, 438],
          [714, 360],
        ],
        baseExcludePolygon: [
          [710, 266],
          [745, 250],
          [778, 268],
          [776, 304],
          [758, 314],
          [758, 344],
          [774, 352],
          [772, 374],
          [746, 386],
          [746, 422],
          [781, 430],
          [779, 480],
          [772, 492],
          [708, 492],
          [710, 464],
          [712, 438],
          [714, 360],
        ],
        slotClip: [
          [560, 0],
          [920, 0],
          [920, 524],
          [560, 524],
        ],
        attachPaths: [
          {
            // Rest-hidden ribbon fill behind upper hand grip (masked at t=0 by PERSON_HANDS_OCCLUDER)
            d: "M 748 302 L 774 302 L 772 348 L 748 348 Z",
            fill: "currentColor",
            stroke: "none",
          },
          {
            // Rest-hidden ribbon fill behind lower hand grip (masked at t=0 by PERSON_HANDS_OCCLUDER)
            d: "M 742 372 L 775 372 L 775 432 L 742 432 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        includeIslands: [33, 43, 45, 62, 63, 65, 67, 69],
        pivot: SHAFT_PIVOT,
        layer: "front",
      },
      {
        // Five-pointed star finial analytically locked to `bookmark-shaft` as an unmasked sibling so
        // `PERSON_HANDS_OCCLUDER` masks only `bookmark-shaft`, never slicing the star finial.
        name: "bookmark-star",
        fromIsland: 0,
        polygon: [
          [656, 110],
          [838, 110],
          [838, 280],
          [778, 276],
          [774, 270],
          [745, 256],
          [712, 272],
          [708, 282],
          [656, 282],
        ],
        baseExcludePolygon: [
          [656, 110],
          [838, 110],
          [838, 280],
          [778, 276],
          [774, 268],
          [745, 252],
          [712, 268],
          [708, 282],
          [656, 282],
        ],
        pivot: STAR_PIVOT,
        layer: "front",
      },
      {
        // Bottom swallowtail ribbon tail emerging cleanly out the bottom book spine behind a stationary slotClip.
        // `baseExcludePolygon` begins at y=897 (strictly below base's solid black spine lip y=864..896) so zero
        // vertical white spine crack can ever open during the glide or pendulum swing.
        name: "bookmark-tail",
        fromIsland: 0,
        polygon: [
          [544, 898],
          [636, 898],
          [636, 986],
          [522, 986],
        ],
        baseExcludePolygon: [
          [542, 897],
          [638, 897],
          [636, 986],
          [522, 986],
        ],
        slotClip: [
          [420, 896],
          [546, 896],
          [550, 884],
          [642, 884],
          [646, 896],
          [740, 896],
          [740, 1086],
          [420, 1086],
        ],
        attachPaths: [
          {
            // Rest-hidden upper ribbon continuation locked to the true 90px tail width & -0.25 spine slope
            d: "M 545 904 L 586 738 L 676 738 L 634 904 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: TAIL_PIVOT,
        layer: "front",
      },
      {
        // Tiny charming perched person's torso, seated legs/shoes, and both reaching arms/hands
        // pivoting organically at her seated contact on the right open page rim [912, 444].
        // Back contour cuts strictly above the right page rim (y <= 434 at x >= 968) so zero rim shard lifts.
        name: "person-torso",
        fromIsland: 0,
        polygon: [
          [744, 302],
          [774, 294],
          [838, 272],
          [856, 270],
          [860, 281],
          [868, 294],
          [888, 304],
          [918, 287],
          [925, 270],
          [930, 254],
          [975, 262],
          [1030, 324],
          [1030, 418],
          [984, 426],
          [968, 434],
          [920, 438],
          [910, 464],
          [898, 512],
          [828, 512],
          [812, 468],
          [800, 464],
          [800, 446],
          [830, 424],
          [744, 426],
          [744, 372],
          [776, 354],
          [750, 348],
        ],
        baseExcludePolygon: [
          [754, 302],
          [770, 278],
          [842, 278],
          [856, 282],
          [888, 304],
          [900, 280],
          [905, 250],
          [930, 250],
          [975, 262],
          [1030, 324],
          [1030, 418],
          [984, 426],
          [968, 434],
          [920, 438],
          [906, 460],
          [896, 512],
          [828, 512],
          [812, 468],
          [800, 464],
          [800, 446],
          [834, 422],
          [744, 426],
          [744, 372],
          [776, 354],
          [754, 348],
        ],
        // The sleeve ends behind the outline of the face
        attachPaths: [{ d: "M 857 285 L 868 280", strokeWidth: 11 }],
        pivot: SEAT_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (`parent: "person-torso"`) hinged at neck [890, 294] with all facial feature islands.
        // Inherits the torso's organic forward lean with zero shear and lags 95ms in a warm approving nod.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [840, 212],
          [954, 212],
          [954, 212],
          [930, 254],
          [925, 270],
          [918, 286],
          [888, 308],
          [868, 294],
          [860, 281],
          [856, 270],
          [840, 262],
        ],
        baseExcludePolygon: [
          [840, 212],
          [954, 212],
          [954, 212],
          [930, 254],
          [925, 270],
          [918, 286],
          [888, 304],
          [854, 288],
          [840, 274],
        ],
        includeIslands: [26, 28, 29, 30],
        pivot: NECK_PIVOT,
        layer: "front",
      },
    ],
    extras: [
      {
        // Rest-hidden smooth continuation of the right page's upper rim underneath the perched shoes/seat,
        // masked behind PERSON_HANDS_OCCLUDER so the page rim stays unbroken as she leans forward.
        name: "page-rim-bridge",
        d: "M 796 484 Q 864 442 978 438",
        stroke: "currentColor",
        strokeWidth: 15,
        strokeLinecap: "round",
        pivot: [880, 454],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // The ribbon: yanked out of the fold with the hop, held in the air, then tucked in deeper than it was.
    const shaft = {
      x: flow([[0, 0], [1640, 2], [2000, 4], [2620, 8], [3160, -8], [3560, 2], [4100, 0], [5200, 0]]),
      y: flow([[0, 0], [520, 5], [1200, 2], [1660, 13], [2000, -84], [2280, -58], [2640, -66], [3160, 20], [3380, 8], [3580, 17], [4060, -3], [4500, 0], [5200, 0]]),
      rotate: flow([[0, 0], [640, 1.6], [1640, -2.5], [2000, 3.5], [2340, 5], [2680, 7], [3180, -3], [3560, 1], [4100, 0], [5200, 0]]),
    };
    const bow = flow([[0, 0], [900, 2], [1640, -9], [2000, 10], [2340, 26], [2660, 20], [3100, -14], [3420, 7], [3760, -3], [4200, 0], [5200, 0]]);
    const ribbonAt = ([x, y], ms) => {
      const w = freeRibbon(y);
      const [tx, ty] = xformPt([x, y], SHAFT_PIVOT, shaft.x(ms), shaft.y(ms), shaft.rotate(ms));
      return [x + (tx - x) * w + bow(ms) * bowOf(y), y + (ty - y) * w];
    };
    bend(stage, ctx, "bookmark-shaft", [
      ...carried(SHAFT_PIVOT, shaft, (_x, y) => freeRibbon(y)),
      { amount: bow, shape: (_x, y) => [bowOf(y), 0] },
    ]);

    // The star is the heavy end: it stays behind the yank, swings through and comes to rest two swings later.
    const [star] = followChain((ms) => 3.2 * shaft.rotate(ms) + 0.3 * bow(ms) + 0.12 * shaft.y(ms), { joints: 1, lag: 60, freq: 1.9, zeta: 0.26, duration: DURATION, fade: 420 });
    drive(ctx, "bookmark-star", {
      x: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[0] - STAR_PIVOT[0],
      y: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[1] - 262,
      rotate: (ms) => shaft.rotate(ms) + 0.8 * star(ms),
    });

    // The page under the reader is a cushion: it gives at the push and at the landing, and the other page puffs up for it.
    const dip = flow([[0, 0], [1200, 0], [1660, 9], [1860, -3], [2220, 13], [2420, -2], [2600, 0], [2900, 0], [3180, 9], [3400, 3], [3580, 9], [3900, 0], [5200, 0]]);
    const breathing = breath(() => [0, 1], { amp: 14, period: 2600, duration: DURATION }).amount;
    const puff = flow([[0, 0], [1640, 0], [1880, 8], [2330, 54], [2640, 10], [2860, 18], [3240, 30], [3700, 0], [5200, 0]]);
    const leftPage = (ms) => breathing(ms) + puff(ms);
    const underSeat = (x, y) => Math.exp(-(((x - 910) / 150) ** 2) - ((y - 455) / 90) ** 2);
    const onLeft = (x, y) => Math.exp(-(((x - 440) / 170) ** 2) - ((y - 500) / 190) ** 2) * smooth((690 - x) / 90);
    // Knees first, then off the page and down on it again
    const hop = flow([[0, 0], [1660, 0], [2000, -78], [2200, 0], [2320, -7], [2460, 0], [5200, 0]]);
    const ride = (ms) => hop(ms) + dip(ms);

    // Bent over the page, bolt upright at the thought, a coil, thrown back with the prize, and all the weight into the tuck.
    const lean = {
      x: flow([[0, 0], [620, -6], [1100, 7], [1420, 6], [1660, -2], [2000, 22], [2640, 12], [3160, -7], [3560, -6], [4060, 2], [5120, 0]]),
      y: flow([[0, 0], [620, 11], [1100, -15], [1420, -13], [1660, 22], [1980, -14], [2240, 17], [2480, -6], [2700, -8], [3160, 12], [3400, 4], [3580, 12], [4060, -7], [4500, 0], [5120, 0]]),
      rotate: flow([[0, 0], [620, -11], [780, -11], [1100, 10], [1420, 9], [1660, -8], [2000, 18], [2280, 6], [2640, 10], [3160, -13.5], [3400, -9], [3580, -13.5], [4080, 6], [4600, -1.4], [5120, 0]]),
    };
    const slide = flow([[0, 0], [700, 0], [1200, 6], [1600, 14], [2000, -4], [2640, 6], [3160, 40], [3400, 26], [3580, 42], [4800, 0], [5200, 0]]);
    // Both hands stay on the edge of the ribbon, wherever it bows. The lower one also slides along it.
    const gripTracks = (grip, along) => {
      const goal = (ms) => {
        const [x, y] = ribbonAt([grip[0], grip[1] + along(ms)], ms);
        const leaned = xformPt(grip, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms));
        const w = leaning(...grip);
        return [x - (grip[0] + (leaned[0] - grip[0]) * w), y - (grip[1] + (leaned[1] - grip[1]) * w) - ride(ms)];
      };
      return { x: (ms) => goal(ms)[0], y: (ms) => goal(ms)[1], rotate: (ms) => shaft.rotate(ms) - lean.rotate(ms) * 0.6 };
    };
    // The eyes stop, and only then does the head come up. It finds the star before the hands pull, and nods twice at the end.
    const nod = flow([
      [0, 0], [420, -13], [780, -14], [1020, 13], [1300, 9], [1460, 16], [1680, 4], [2000, 14], [2300, -6], [2620, 12], [3060, -10], [3560, -8], [3860, 7], [4080, -10], [4280, 5], [4460, -8], [4760, 2], [5160, 0],
    ]);
    const reader = [
      { amount: ride, shape: () => [0, 1] },
      ...carried(SEAT_PIVOT, lean, leaning),
      ...carried(UPPER_GRIP, gripTracks(UPPER_GRIP, () => 0), (x, y) => alongArm(x) * (1 - isLowerArm(x, y)) * (y < 440 ? 1 : 0)),
      ...carried(LOWER_GRIP, gripTracks(LOWER_GRIP, slide), (x, y) => alongArm(x) * isLowerArm(x, y) * smooth((452 - y) / 24)),
    ];
    // The collar stays at the nape while the head nods.
    reader.push(...carried(NECK_PIVOT, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => smooth((962 - x) / 36) * smooth((x - 912) / 8) * smooth((304 - y) / 16)));
    const hands = mountOccluder(stage, {
      name: "reader",
      targets: [{ actor: "bookmark-shaft" }, { actor: "page-rim-bridge" }],
      pivot: null,
      polygon: PERSON_HANDS_OCCLUDER,
    });
    bend(stage, ctx, "person-torso", reader, [hands?.poly]);

    drive(ctx, "person-head", {
      x: (ms) => xformPt(NECK_PIVOT, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms))[0] - NECK_PIVOT[0],
      y: (ms) => xformPt(NECK_PIVOT, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms))[1] - NECK_PIVOT[1] + ride(ms),
      rotate: (ms) => lean.rotate(ms) + nod(ms),
    });

    // The pull and the stroke run down the fold. The gutter part of the ribbon passes them on to the tail, late.
    const pulse = flow([[0, 0], [1500, 0], [2040, 20], [2700, 12], [3280, -22], [3760, 8], [4300, 0], [5200, 0]]);
    bend(stage, ctx, "page-rim-bridge", [{ amount: dip, shape: (x, y) => [0, underSeat(x, y)] }]);
    const press = flow([[0, 0], [1700, 0], [2300, 12], [2560, -4], [2900, 0], [3200, 14], [3700, -4], [4200, 0], [5200, 0]]);
    const rimEnd = [710, 445];
    // The end of the left page rim follows the edge of the ribbon, which it touches.
    const beside = (x, y) => smooth((x - 628) / 80) * smooth((744 - x) / 20) * smooth((y - 340) / 60) * smooth((520 - y) / 60);
    bend(stage, ctx, "base", [
      { amount: leftPage, shape: (x, y) => [0, -onLeft(x, y)] },
      { amount: dip, shape: (x, y) => [0, underSeat(x, y)] },
      { amount: (ms) => ribbonAt(rimEnd, ms)[0] - rimEnd[0], shape: (x, y) => [beside(x, y), 0] },
      { amount: (ms) => ribbonAt(rimEnd, ms)[1] - rimEnd[1], shape: (x, y) => [0, beside(x, y)] },
      {
        amount: pulse,
        shape: (x, y) => {
          const aside = (x - (742 - (y - 480) * 0.36)) / 78;
          return [Math.abs(aside) < 1 ? (1 - aside * aside) ** 2 * smooth((y - 510) / 110) * smooth((880 - y) / 120) : 0, 0];
        },
      },
      {
        amount: press,
        shape: (x, y) => [0, smooth((y - 670) / 60) * smooth((850 - y) / 50) * Math.exp(-(((x - 660) / 230) ** 2))],
      },
    ]);
    // The tail bends from the edge of the book: drawn up by the yank, shot out by the tuck. Its points are two joints of one chain.
    const tail = {
      x: ZERO,
      y: flow([[0, 0], [760, 2], [1620, 5], [2080, -30], [2700, -20], [3240, 20], [3620, 9], [4100, 0], [5200, 0]]),
      rotate: flow([[0, 0], [760, 5], [1660, -4], [2120, -20], [2660, -9], [3280, 24], [3680, -12], [4080, 9], [4500, -4], [4900, 1], [5160, 0]]),
    };
    const [near, far] = followChain((ms) => tail.rotate(ms), { joints: 2, lag: 64, freq: 2.2, zeta: 0.34, duration: DURATION, fade: 420 });
    const below = (y) => smooth((y - 893) / 40);
    const tip = (y) => smooth((y - 910) / 60);
    bend(stage, ctx, "bookmark-tail", [
      ...carried(TAIL_PIVOT, tail, (_x, y) => below(y)),
      { amount: near, shape: (x, y) => [-1.1 * tip(y) * smooth((604 - x) / 24), 0] },
      { amount: far, shape: (x, y) => [-1.1 * tip(y) * (1 - smooth((604 - x) / 24)), 0] },
    ]);

    // The written lines lie on their page and go with it.
    const lines = [
      { name: "page-left-top", at: 3000, on: [493, 539], turn: 0.7 },
      { name: "page-right-top", at: 3060, turn: -0.7 },
      { name: "page-left-bot", at: 3120, on: [447, 571], turn: 0.6 },
      { name: "page-right-bot", at: 3180, turn: -0.6 },
    ];
    for (const { name, at, on, turn } of lines) {
      const give = flow([[at - 1300, 0], [at - 700, 1], [at - 300, -0.3], [at + 220, 1], [at + 700, -0.25], [at + 1300, 0]]);
      const share = on ? onLeft(...on) : 0;
      drive(ctx, name, { y: (ms) => 9 * give(ms) - share * leftPage(ms), rotate: (ms) => turn * give(ms) - 0.05 * share * puff(ms) });
    }

    // One ray at the thought, all three when the ribbon is safe
    const rays = [
      { name: "tick-top", at: 3560, thought: 1000, dx: -18, dy: -24 },
      { name: "tick-mid", at: 3650, thought: 1090, dx: -32, dy: 0 },
      { name: "tick-bot", at: 3740, thought: 1180, dx: -21, dy: 20 },
    ];
    for (const { name, at, thought, dx, dy } of rays) {
      const open = flow([[0, 0], [thought - 200, -0.3], [thought + 160, 0.9], [1660, 0.1], [2060, 0.8], [2900, -0.4], [at, 1.15], [at + 420, 0.7], [at + 1300, 0]]);
      drive(ctx, name, { x: (ms) => dx * open(ms), y: (ms) => dy * open(ms) });
    }
  },
};
