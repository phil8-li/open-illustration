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
    "Rung 1 acts with the drawn ink alone: the reader stays seated on the heavy open book, looks up, straightens their spine, draws the star ribbon smoothly with both hands, tucks it once into the fold, and settles unhurriedly to rest.",
  means:
    "A small reader seated on a heavy open book finds a passage worth keeping. They look up, straighten their back, draw the star ribbon smoothly with coordinated arms, press it gently into the fold, and settle back calmly.",
  says:
    "Seated on a heavy open book, the reader looks up, straightens their spine, draws the star ribbon up and tucks it once into the fold before returning calmly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open book, tall star ribbon and seated reader remain clear with motion off.",
  beats: [
    { at: 0, label: "A small reader sits grounded on the heavy open book, bent gently over the page" },
    { at: 520, label: "Gaze pauses on a passage worth keeping" },
    { at: 720, label: "Head lifts first, followed smoothly by the spine straightening while staying seated" },
    { at: 1380, label: "Both arms draw the star ribbon smoothly upward from the fold" },
    { at: 2200, label: "Leaning gently forward, the reader tucks the ribbon once cleanly into the gutter" },
    { at: 3040, label: "A quiet, still moment with the place safely marked" },
    { at: 3360, label: "Head, posture, ribbon, and forked tail ease back calmly to rest" },
    { at: 4920, label: "The heavy book, star ribbon, and seated reader rest cleanly at start" },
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

    // Smooth seated draw of the ribbon (1380..2160 ms) followed by one calm tuck into the fold (2200..3040 ms) and unhurried return.
    const shaft = {
      x: flow([[0, 0], [1380, 0], [2100, 3.5], [3020, -3], [3360, -2.8], [4120, -0.9], [4600, -0.12], [4920, 0]]),
      y: flow([[0, 0], [1360, 0], [2100, -34], [2320, -32], [3040, 10], [3360, 9.4], [4140, 3], [4600, 0.4], [4920, 0]]),
      rotate: flow([[0, 0], [1360, 0], [2120, 2.8], [3040, -1.6], [3360, -1.5], [4140, -0.45], [4600, -0.06], [4920, 0]]),
    };
    const bow = flow([[0, 0], [1380, 0], [2120, 8], [3000, -5], [3360, -4.5], [4140, -1.3], [4600, -0.18], [4920, 0]]);
    const ribbonAt = ([x, y], ms) => {
      const w = freeRibbon(y);
      const [tx, ty] = xformPt([x, y], SHAFT_PIVOT, shaft.x(ms), shaft.y(ms), shaft.rotate(ms));
      return [x + (tx - x) * w + bow(ms) * bowOf(y), y + (ty - y) * w];
    };
    bend(stage, ctx, "bookmark-shaft", [
      ...carried(SHAFT_PIVOT, shaft, (_x, y) => freeRibbon(y)),
      { amount: bow, shape: (_x, y) => [bowOf(y), 0] },
    ]);

    // Critically damped star finial lag (zeta >= 0.76), settling cleanly with the shaft.
    const [star] = followChain((ms) => 1.6 * shaft.rotate(ms) + 0.14 * bow(ms), { joints: 1, lag: 56, freq: 2.0, zeta: 0.76, duration: DURATION, fade: 360 });
    drive(ctx, "bookmark-star", {
      x: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[0] - STAR_PIVOT[0],
      y: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[1] - 262,
      rotate: (ms) => shaft.rotate(ms) + 0.35 * star(ms),
    });

    // The open book stays heavy and grounded: only a whisper of cushion under the seat during the tuck (no hop, puff, or heaving).
    const dip = flow([[0, 0], [2200, 0], [3020, 3], [3360, 2.8], [4140, 0.8], [4600, 0.1], [4920, 0]]);
    const underSeat = (x, y) => Math.exp(-(((x - 910) / 150) ** 2) - ((y - 455) / 90) ** 2);

    // Seated posture: gentle read, smooth spine straightening (head -> chest -> waist), one calm forward tuck, monotonic return.
    const lean = {
      x: flow([[0, 0], [520, -2.5], [1380, 4.5], [2120, 5.5], [3040, -4.5], [3360, -4.2], [4140, -1.2], [4600, -0.15], [4920, 0]]),
      y: flow([[0, 0], [520, 2.5], [1380, -3.5], [2120, -4], [3040, 4.5], [3360, 4.2], [4140, 1.2], [4600, 0.15], [4920, 0]]),
      rotate: flow([[0, 0], [520, -2.8], [840, -2.5], [1400, 4], [2140, 4.5], [3040, -4.2], [3360, -4], [4140, -1.2], [4600, -0.15], [4920, 0]]),
    };
    const chest = flow([[0, 0], [540, -1.6], [820, -1.5], [1340, 2.8], [2140, 3], [3040, -2.4], [3360, -2.2], [4140, -0.6], [4600, -0.08], [4920, 0]]);
    const slide = flow([[0, 0], [1360, 0], [2120, 8], [3040, 18], [3360, 17], [4140, 5], [4600, 0.7], [4920, 0]]);

    const torsoAt = (pt, ms) => {
      const b = xformPt(pt, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms));
      const c = xformPt(CHEST_PIVOT, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms));
      return rotatePt(b, c, chest(ms) * upperBack(...pt));
    };

    // Both hands stay seated on the ribbon edge as arms draw and tuck it.
    const gripTracks = (grip, along) => {
      const goal = (ms) => {
        const [x, y] = ribbonAt([grip[0], grip[1] + along(ms)], ms);
        const leaned = torsoAt(grip, ms);
        const w = leaning(...grip);
        return [x - (grip[0] + (leaned[0] - grip[0]) * w), y - (grip[1] + (leaned[1] - grip[1]) * w) - dip(ms)];
      };
      return { x: (ms) => goal(ms)[0], y: (ms) => goal(ms)[1], rotate: (ms) => shaft.rotate(ms) - (lean.rotate(ms) + chest(ms)) * 0.5 };
    };

    // Eyes/head lead the look up at 740 ms, follow the rising star softly, incline into the tuck, and settle cleanly (no late double-nod).
    const nod = flow([[0, 0], [480, -4.5], [720, -4.5], [1180, 6.2], [2140, 7.2], [3020, -3.5], [3360, -3.2], [4140, -1], [4600, -0.15], [4920, 0]]);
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

    // Subtle gutter continuity and quiet under-seat page cushion; opposite page and written lines remain completely steady.
    const pulse = flow([[0, 0], [1400, 0], [2140, 6], [3060, -7], [3360, -6.5], [4140, -1.8], [4600, -0.25], [4920, 0]]);
    bend(stage, ctx, "page-rim-bridge", [{ amount: dip, shape: (x, y) => [0, underSeat(x, y)] }]);
    const rimEnd = [710, 445];
    const beside = (x, y) => smooth((x - 628) / 80) * smooth((744 - x) / 20) * smooth((y - 340) / 60) * smooth((520 - y) / 60);
    bend(stage, ctx, "base", [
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
    ]);

    // The forked tail answers the draw and tuck smoothly with critically damped silk inertia (zeta >= 0.74).
    const tail = {
      x: ZERO,
      y: flow([[0, 0], [1420, 0], [2160, -14], [3060, 8], [3360, 7.5], [4140, 2.2], [4600, 0.3], [4920, 0]]),
      rotate: flow([[0, 0], [1440, 0], [2180, -6], [3080, 7], [3380, 6.5], [4160, 1.8], [4600, 0.25], [4920, 0]]),
    };
    const [near, far] = followChain((ms) => tail.rotate(ms), { joints: 2, lag: 64, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 360 });
    const below = (y) => smooth((y - 893) / 40);
    const tip = (y) => smooth((y - 910) / 60);
    bend(stage, ctx, "bookmark-tail", [
      ...carried(TAIL_PIVOT, tail, (_x, y) => below(y)),
      { amount: near, shape: (x, y) => [-0.48 * tip(y) * smooth((604 - x) / 24), 0] },
      { amount: far, shape: (x, y) => [-0.48 * tip(y) * (1 - smooth((604 - x) / 24)), 0] },
    ]);
  },
};
