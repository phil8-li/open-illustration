import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5280;

// The seat on the right page, chest, neck, ribbon where it enters the gutter, star and free tail
const SEAT_PIVOT = [912, 444];
const CHEST_PIVOT = [902, 366];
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

/** The seat and the shoes stay grounded; the lower and upper back lean sequentially. */
const leaning = (_x, y) => smooth((432 - y) / 105);
const upperBack = (_x, y) => smooth((380 - y) / 86);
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
    "Rung 1 acts with the drawn ink alone: the perched reader leans down to grip the ribbon, straightens proudly as both hands hoist the star ribbon while shortening the bottom tail in 1:1 continuity, pauses in a warm admiration ma as the pages breathe gently, and settles unhurriedly to rest.",
  means:
    "A small reader perched on a heavy open book leans down to grip the ribbon, then straightens their spine and gazes upward as they hoist the star high while pulling the forked tail visibly into the bottom spine, holding a poetic admiration pause before easing back to rest.",
  says:
    "Perched on an open book, the reader leans to grip and proudly hoists the star ribbon high as the bottom tail shortens in sync, pausing in warm admiration before returning calmly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open book, tall star ribbon and seated reader remain clear with motion off.",
  beats: [
    { at: 0, label: "A small reader sits perched on the open book beside the star ribbon" },
    { at: 620, label: "The reader leans intently forward over the page to gather a firm grip" },
    { at: 1080, label: "Spine straightens and gaze rises as both hands hoist the star ribbon high" },
    { at: 2220, label: "The star crests aloft with a crisp breath of the ticks while the bottom tail shortens into the spine" },
    { at: 2260, label: "A warm admiration ma holds the star high while the open pages breathe gently" },
    { at: 3360, label: "Posture, star ribbon, forked tail, and book pages ease monotonically back to rest" },
    { at: 4600, label: "The heavy book, star ribbon, and seated reader rest cleanly at start" },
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

    // Continuous 1:1 supple silk ribbon hoist (1080..2200 ms) with organic S-curve sway -> admiration ma (2260..3360 ms) -> monotonic settle.
    const shaft = {
      x: flow([[0, 0], [1060, -3], [2200, 8], [3360, 6.5], [3590, 5.4], [4180, 1.4], [4600, 0]]),
      y: flow([[0, 0], [1060, 4], [2200, -68], [2820, -64], [3360, -60], [3590, -50], [4180, -13], [4600, 0]]),
      rotate: flow([[0, 0], [1060, -1.6], [2200, 5.2], [3360, 4.4], [3590, 3.6], [4180, 1.0], [4600, 0]]),
    };
    const bow = flow([[0, 0], [1080, -6], [1760, 22], [2260, 14], [2920, -6], [3360, 4], [3590, 3.2], [4180, 0.8], [4600, 0]]);
    const [shaftSway] = followChain((ms) => shaft.y(ms) * 0.35 + bow(ms), { joints: 1, lag: 72, freq: 2.0, zeta: 0.72, duration: DURATION, fade: 360 });
    const sWaveOf = (y) => Math.sin(2 * Math.PI * smooth((y - 262) / 256)) * freeRibbon(y);
    const ribbonAt = ([x, y], ms) => {
      const w = freeRibbon(y);
      const [tx, ty] = xformPt([x, y], SHAFT_PIVOT, shaft.x(ms), shaft.y(ms), shaft.rotate(ms));
      return [x + (tx - x) * w + bow(ms) * bowOf(y) + 0.42 * shaftSway(ms) * sWaveOf(y), y + (ty - y) * w];
    };
    bend(stage, ctx, "bookmark-shaft", [
      ...carried(SHAFT_PIVOT, shaft, (_x, y) => freeRibbon(y)),
      { amount: bow, shape: (_x, y) => [bowOf(y), 0] },
      { amount: shaftSway, shape: (_x, y) => [0.42 * sWaveOf(y), 0] },
    ]);

    // Critically damped star finial lag (zeta >= 0.74), settling cleanly with the curving ribbon shaft.
    const [star] = followChain((ms) => 1.5 * shaft.rotate(ms) + 0.14 * bow(ms), { joints: 1, lag: 56, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 360 });
    drive(ctx, "bookmark-star", {
      x: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[0] - STAR_PIVOT[0],
      y: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[1] - 262,
      rotate: (ms) => shaft.rotate(ms) + 0.24 * star(ms),
    });

    // Noticeable open book-page flutter (±13 u outer corners across F2-F5) + subtle under-seat cushion.
    const dip = flow([[0, 0], [1060, 5], [2240, -2], [3360, -1.4], [3590, -1.1], [4180, -0.3], [4600, 0]]);
    const leftPageBreath = flow([[0, 0], [640, 10], [1260, -12], [2240, -13], [3360, -9], [3590, -7.2], [4180, -1.8], [4600, 0]]);
    const rightPageBreath = flow([[0, 0], [740, 11], [1380, -11], [2340, -13], [3360, -9], [3590, -7.2], [4180, -1.8], [4600, 0]]);
    const underSeat = (x, y) => Math.exp(-(((x - 910) / 150) ** 2) - ((y - 455) / 90) ** 2);
    const leftOuterPage = (x, y) => smooth((610 - x) / 240) * smooth((y - 430) / 190) * (1 - smooth((y - 840) / 100));
    const rightOuterPage = (x, y) => smooth((x - 840) / 240) * smooth((y - 450) / 190) * (1 - smooth((y - 850) / 100));

    // Sharpened proud reach posture: grip anticipation crouch -> tall proud hoist (+14 deg lean, +15 deg nod) -> admiration ma -> monotonic return.
    const lean = {
      x: flow([[0, 0], [620, -5], [1060, -6], [2260, 12], [3360, 11], [3590, 9.2], [4180, 2.4], [4600, 0]]),
      y: flow([[0, 0], [620, 7], [1060, 8], [2260, -9], [3360, -8], [3590, -6.7], [4180, -1.7], [4600, 0]]),
      rotate: flow([[0, 0], [620, -6.5], [1060, -7.5], [2260, 14], [3360, 12.8], [3590, 10.7], [4180, 2.8], [4600, 0]]),
    };
    const chest = flow([[0, 0], [640, -3.5], [1060, -4], [2260, 7.5], [3360, 6.8], [3590, 5.7], [4180, 1.5], [4600, 0]]);
    const slide = flow([[0, 0], [1080, 0], [2200, 14], [3360, 12], [3590, 10], [4180, 2.6], [4600, 0]]);

    const torsoAt = (pt, ms) => {
      const b = xformPt(pt, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms));
      const c = xformPt(CHEST_PIVOT, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms));
      return rotatePt(b, c, chest(ms) * upperBack(...pt));
    };

    // Both hands stay seated on the curving ribbon edge as arms hoist and hold it aloft.
    const gripTracks = (grip, along) => {
      const goal = (ms) => {
        const [x, y] = ribbonAt([grip[0], grip[1] + along(ms)], ms);
        const leaned = torsoAt(grip, ms);
        const w = leaning(...grip);
        return [x - (grip[0] + (leaned[0] - grip[0]) * w), y - (grip[1] + (leaned[1] - grip[1]) * w) - dip(ms)];
      };
      return { x: (ms) => goal(ms)[0], y: (ms) => goal(ms)[1], rotate: (ms) => shaft.rotate(ms) - (lean.rotate(ms) + chest(ms)) * 0.5 };
    };

    // Head leans down onto the grip during anticipation, then gazes proudly upward (+15 deg) at the raised star through ma.
    const nod = flow([[0, 0], [560, -7], [1040, -8], [2260, 15], [3360, 13.8], [3590, 11.5], [4180, 3], [4600, 0]]);
    const reader = [
      { amount: dip, shape: () => [0, 1] },
      ...carried(SEAT_PIVOT, lean, leaning),
      ...carried(CHEST_PIVOT, { x: ZERO, y: ZERO, rotate: chest }, upperBack),
      ...carried(UPPER_GRIP, gripTracks(UPPER_GRIP, () => 0), (x, y) => alongArm(x) * (1 - isLowerArm(x, y)) * (y < 440 ? 1 : 0)),
      ...carried(LOWER_GRIP, gripTracks(LOWER_GRIP, slide), (x, y) => alongArm(x) * isLowerArm(x, y) * smooth((452 - y) / 24)),
      ...carried(NECK_PIVOT, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => smooth((962 - x) / 36) * smooth((x - 912) / 8) * smooth((304 - y) / 16)),
    ];
    const hands = mountOccluder(stage, {
      name: "reader",
      targets: [{ actor: "bookmark-shaft" }, { actor: "page-rim-bridge" }],
      pivot: null,
      polygon: PERSON_HANDS_OCCLUDER,
    });
    bend(stage, ctx, "person-torso", reader, [hands?.poly]);

    drive(ctx, "person-head", {
      x: (ms) => torsoAt(NECK_PIVOT, ms)[0] - NECK_PIVOT[0],
      y: (ms) => torsoAt(NECK_PIVOT, ms)[1] - NECK_PIVOT[1] + dip(ms),
      rotate: (ms) => lean.rotate(ms) + chest(ms) + nod(ms),
    });

    // Subtle gutter continuity, under-seat cushion, and wider staggered open book-page flutter (±13 u) inside one bend() on base.
    const pulse = flow([[0, 0], [1080, -4], [2220, 14], [3360, 10], [3590, 8.4], [4180, 2.2], [4600, 0]]);
    bend(stage, ctx, "page-rim-bridge", [{ amount: dip, shape: (x, y) => [0, underSeat(x, y)] }]);
    const rimEnd = [710, 445];
    const beside = (x, y) => smooth((x - 628) / 80) * smooth((744 - x) / 20) * smooth((y - 340) / 60) * smooth((520 - y) / 60);
    bend(stage, ctx, "base", [
      { amount: dip, shape: (x, y) => [0, underSeat(x, y)] },
      { amount: leftPageBreath, shape: (x, y) => [0, leftOuterPage(x, y)] },
      { amount: rightPageBreath, shape: (x, y) => [0, rightOuterPage(x, y)] },
      { amount: (ms) => ribbonAt(rimEnd, ms)[0] - rimEnd[0], shape: (x, y) => [beside(x, y), 0] },
      { amount: (ms) => ribbonAt(rimEnd, ms)[1] - rimEnd[1], shape: (x, y) => [0, beside(x, y)] },
      {
        amount: pulse,
        shape: (x, y) => {
          const aside = (x - (742 - (y - 480) * 0.36)) / 78;
          return [Math.abs(aside) < 1 ? (1 - aside * aside) ** 2 * smooth((y - 510) / 110) * smooth((880 - y) / 120) : 0, 0];
        },
      },
    ]);

    // Sympathetic flutter on interior page lines matching left/right book-page breath.
    for (const name of ["page-left-top", "page-left-bot"]) drive(ctx, name, { y: (ms) => 0.45 * leftPageBreath(ms) });
    for (const name of ["page-right-top", "page-right-bot"]) drive(ctx, name, { y: (ms) => 0.45 * rightPageBreath(ms) });

    // Single crisp outward breath (<= 4.5 u) on star arrival at 2220 ms, returning cleanly by 2900 ms.
    const starArrive = flow([[0, 0], [1980, 0], [2220, 1], [2900, 0], [DURATION, 0]]);
    for (const [name, dx, dy] of [["tick-top", -3, -3.5], ["tick-mid", -4.2, -1], ["tick-bot", -3.2, 2.5]]) {
      drive(ctx, name, { x: (ms) => dx * starArrive(ms), y: (ms) => dy * starArrive(ms) });
    }

    // Deepened bottom swallowtail pull (-64 u along -0.247 spine slope into slotClip) with expressive ±20 deg silk swing.
    const tailSlide = flow([[0, 0], [1080, 3], [2220, -64], [3360, -58], [3590, -48], [4180, -12], [4600, 0]]);
    const tailRot = flow([[0, 0], [1080, 3], [2260, -20], [2940, 11], [3360, 8], [3590, 6.4], [4180, 1.6], [4600, 0]]);
    const [near, far] = followChain(tailRot, { joints: 2, lag: 64, freq: 2.0, zeta: 0.72, duration: DURATION, fade: 360 });
    const below = (y) => smooth((y - 893) / 40);
    const tip = (y) => smooth((y - 910) / 60);
    bend(stage, ctx, "bookmark-tail", [
      { amount: tailSlide, shape: () => [-0.247, 1] },
      ...carried(TAIL_PIVOT, { x: ZERO, y: ZERO, rotate: tailRot }, (_x, y) => below(y)),
      { amount: near, shape: (x, y) => [-1.5 * tip(y) * smooth((604 - x) / 24), 0] },
      { amount: far, shape: (x, y) => [-1.5 * tip(y) * (1 - smooth((604 - x) / 24)), 0] },
    ]);
  },
};
