import { bend, carried, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, clamp01, loopEnvelope, smooth } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5200;

const ENVELOPE = [700, 420];
const GIVER_WAIST = [318, 594];
const GIVER_CHEST = [322, 478];
const GIVER_NECK = [318, 362];
const GUEST_WAIST = [1115, 592];
const GUEST_CHEST = [1106, 496];
const GUEST_NECK = [1090, 408];

// The front of the envelope hides the card, and the white of the card hides the flap
const POCKET_OCCLUDER = [
  [526, 334], [540, 343], [570, 362], [659, 416], [697, 402], [739, 416], [850, 332], [867, 319], [925, 280], [945, 300],
  [955, 560], [470, 560], [468, 302],
];
const CARD_OCCLUDER = [[522, 217], [862, 181], [873, 310], [886, 470], [560, 498], [534, 338]];

/** Whatever lies between the wrists goes with the envelope. A sleeve goes with it from the shoulder on, more and more. */
const held = (x, y) => {
  const aboveHips = smooth((602 - y) / 28);
  return x < 700 ? smooth((x - 352) / 112) * aboveHips : smooth((1078 - x) / 112) * aboveHips;
};
/** Over planted shoes the trousers give from the waist down to the hem. */
const standing = (y) => 1 - smooth((y - 600) / 272);
const upperChest = (y) => smooth((560 - y) / 96);
const knees = (y) => Math.sin(Math.PI * clamp01((y - 612) / 262)) ** 2;
const giverHead = (_x, y) => 1 - smooth((y - 340) / 36);
/** Loose hair hangs over the back of the guest and only half follows the head. */
const guestHead = (x, y) => (x > 1130 ? 1 - smooth((y - 372) / 84) : 1 - smooth((y - 386) / 34));

export default {
  key: "ink/team",
  style: "ink",
  name: "team",
  id: "A03",
  title: "Invite someone to join",
  src: "artwork/team-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 2 adds subtle crouch-load contact strokes under the planted shoes only while knees absorb weight. One bold horizontal offer-and-receive handoff carries the open invitation across to the guest over opposing bent knees into a shared recognition pause with warm reciprocal nods, lagging envelope flap, and subtle inertial card breath.",
  means:
    "One person gathers briefly and lunges forward to hand a large open invitation decisively across to another. The guest cushions the transfer back through grounded knees, they share a warm recognition pause with reciprocal nods while the card stays honestly seated inside its pocket, and ease calmly back to rest.",
  says:
    "The giver lunges forward to hand the open invitation boldly across in one arc; the guest cushions back through bent knees, they exchange warm reciprocal nods in a shared pause, and return calmly to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both people and the open invitation with its star seal remain clear with motion off.",
  beats: [
    { at: 0, label: "Two people stand grounded holding one open invitation" },
    { at: 460, label: "The giver gathers briefly over bent knees to initiate the offer" },
    { at: 960, label: "The giver lunges forward passing the invitation boldly right along one high arc while the flap lags" },
    { at: 1840, label: "The guest cushions the incoming weight back through opposing bent knees" },
    { at: 2320, label: "A shared recognition ma across F4-F6 as guest and giver exchange unmistakable warm reciprocal nods" },
    { at: 3240, label: "Both ease the invitation monotonically home with no rebound" },
    { at: 4480, label: "Figures, envelope, flap, card, and hair settle quietly at the starting pose" },
  ],
  rig: {
    basePivot: [700, 420],
    // Both people and the envelope in their hands are one layer that bends, so no wrist, waist or neck can come apart.
    actors: [],
    cuts: [
      {
        // The open flap and the inner sides of the envelope, behind the card
        name: "envelope-flap",
        fromIsland: 0,
        polygon: [
          [455, 115],
          [960, 115],
          [960, 262],
          [927, 270],
          [867, 317],
          [880, 300],
          [875, 245],
          [872, 224],
          [868, 181],
          [858, 174],
          [806, 178],
          [780, 180],
          [574, 202],
          [521, 210],
          [514, 218],
          [517, 253],
          [521, 290],
          [526, 331],
          [479, 303],
          [466, 296],
          [455, 290],
        ],
        // One hole for the flap and the card
        baseExcludePolygon: [
          [455, 115],
          [960, 115],
          [960, 262],
          [927, 270],
          [867, 317],
          [850, 330],
          [739, 414],
          [697, 400],
          [659, 414],
          [570, 360],
          [540, 341],
          [479, 303],
          [466, 296],
          [455, 290],
        ],
        includeIslands: [7],
        pivot: [692, 200],
        layer: "back",
      },
      {
        name: "invitation-card",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [514, 218],
          [521, 210],
          [574, 202],
          [780, 180],
          [806, 178],
          [858, 174],
          [868, 181],
          [872, 224],
          [875, 245],
          [880, 300],
          [867, 311],
          [850, 324],
          [739, 407],
          [697, 393],
          [659, 407],
          [570, 353],
          [541, 334],
          [526, 327],
          [521, 290],
          [517, 253],
        ],
        attachPaths: [
          // The card goes on inside the pocket
          { d: "M 533 326 L 560 494", strokeWidth: 12 },
          { d: "M 873 306 L 886 470", strokeWidth: 12 },
        ],
        includeIslands: [1, 2, 3, 12, 28],
        pivot: [700, 300],
        layer: "back",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // ONE bold horizontal handoff arc (x: +78 u, y: -32 u -> -24 u, zero double-bob!) -> F4-F6 ma + reciprocal nods -> monotonic return.
    const envelope = {
      x: flow([[0, 0], [440, -6], [1340, 52], [1840, 78], [3240, 74], [3520, 62], [4120, 15], [4460, 1], [4720, 0]]),
      y: flow([[0, 0], [440, 5], [1320, -32], [1840, -24], [3240, -22], [3520, -18], [4120, -4.5], [4460, -0.3], [4720, 0]]),
      rotate: flow([[0, 0], [440, -2], [1340, 6], [1840, 8], [3240, 7.2], [3520, 6], [4120, 1.5], [4460, 0.1], [4720, 0]]),
    };
    const sag = flow([[0, 0], [460, 6], [1320, -14], [1880, 14], [3240, 4], [3520, 3.2], [4120, 0.8], [4460, 0], [4720, 0]]);

    // Giver gathers briefly over bent knees, then lunges boldly forward (+38 u, +11 deg) offering the invitation across.
    const giver = {
      x: flow([[0, 0], [460, -8], [1760, 38], [3240, 35], [3520, 29], [4120, 7], [4460, 0.5], [4720, 0]]),
      y: flow([[0, 0], [460, 10], [1320, 2], [1760, 6], [3240, 5], [3520, 4.2], [4120, 1], [4460, 0.08], [4720, 0]]),
      rotate: flow([[0, 0], [460, -4], [1760, 11], [3240, 10], [3520, 8.4], [4120, 2], [4460, 0.15], [4720, 0]]),
    };
    const giverChest = flow([[0, 0], [480, -2], [1800, 5], [3240, 4.5], [3520, 3.8], [4120, 0.9], [4460, 0.08], [4720, 0]]);

    // Guest holds poised until receipt, then cushions incoming weight deeply back (+30 / +26 u, +9.5 deg) through opposing knees.
    const guest = {
      x: flow([[0, 0], [880, 0], [1840, 30], [3240, 28], [3520, 23.5], [4120, 5.8], [4460, 0.4], [4720, 0]]),
      y: flow([[0, 0], [880, 0], [1840, 26], [2600, 22], [3240, 20], [3520, 17], [4120, 4.2], [4460, 0.3], [4720, 0]]),
      rotate: flow([[0, 0], [880, 0], [1840, 9.5], [3240, 8.6], [3520, 7.2], [4120, 1.8], [4460, 0.12], [4720, 0]]),
    };
    const guestChest = flow([[0, 0], [920, 0], [1880, 4.5], [3240, 4], [3520, 3.4], [4120, 0.8], [4460, 0.06], [4720, 0]]);

    // Shared F4-F6 ma pause (1840..3240 ms): unmistakable warm reciprocal nods (-13 deg / +8 deg).
    const giverNod = flow([[0, 0], [480, 3.5], [1780, -4], [2600, 8.5], [3240, 5], [3520, 4.1], [4120, 1], [4460, 0.08], [4720, 0]]);
    const guestNod = flow([[0, 0], [960, 0], [1820, 5], [2320, -13], [2760, 8], [3240, 3], [3520, 2.4], [4120, 0.6], [4460, 0.05], [4720, 0]]);

    const person = (waist, chestPivot, pose, chestRot, neck, nod, headAt, side) => {
      const body = (x, y) => (side(x) ? 1 - held(x, y) : 0);
      const [, hem] = followChain((ms) => pose.x(ms) + pose.y(ms) * 0.35, { joints: 2, lag: 60, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 380 });
      return [
        ...carried(waist, pose, (x, y) => body(x, y) * standing(y)),
        ...carried(chestPivot, { x: ZERO, y: ZERO, rotate: chestRot }, (x, y) => body(x, y) * upperChest(y)),
        { amount: pose.y, shape: (x, y) => [side(x) ? (waist[0] < 700 ? 0.72 : -0.72) * knees(y) : 0, 0] },
        { amount: hem, shape: (x, y) => [side(x) ? 0.28 * smooth((y - 690) / 130) * smooth((886 - y) / 26) : 0, 0] },
        ...carried(neck, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => body(x, y) * headAt(x, y)),
      ];
    };
    const paper = [
      ...carried(ENVELOPE, envelope, held),
      { amount: sag, shape: (x) => [0, Math.sin(Math.PI * clamp01((x - 476) / 466)) ** 2] },
    ];
    const figures = [
      ...paper,
      ...person(GIVER_WAIST, GIVER_CHEST, giver, giverChest, GIVER_NECK, giverNod, giverHead, (x) => x < 700),
      ...person(GUEST_WAIST, GUEST_CHEST, guest, guestChest, GUEST_NECK, guestNod, guestHead, (x) => x >= 700),
    ];
    // Damped secondary hair follow-through (zeta >= 0.74).
    const [, bun, loose] = followChain((ms) => guest.x(ms) - guest.y(ms) * 0.6 - guestNod(ms) * 1.1, { lag: 52, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 380 });
    figures.push(
      { amount: bun, shape: (x, y) => [0.16 * smooth((x - 1130) / 60) * smooth((338 - y) / 60), 0.18 * smooth((x - 1110) / 50) * smooth((330 - y) / 50)] },
      { amount: loose, shape: (x, y) => [0.36 * smooth((x - 1150) / 50) * smooth((y - 370) / 60) * smooth((468 - y) / 24), 0] }
    );

    // Card stays honestly seated in its pocket with only gentle inertial breath (-6 u max, never levitating).
    const slip = flow([[0, 0], [880, 0], [1840, -6], [3240, -5], [3520, -4], [4120, -1], [4460, -0.08], [4720, 0]]);
    const tilt = flow([[0, 0], [880, 0], [1840, 1.4], [3240, 1.2], [3520, 1], [4120, 0.25], [4460, 0], [4720, 0]]);
    const card = [
      ...paper,
      { amount: slip, shape: () => [0.09, 1] },
      ...carried([700, 400], { x: ZERO, y: ZERO, rotate: tilt }, () => 1),
    ];
    // Independent secondary lag on the triangular envelope flap.
    const [flapLag] = followChain(envelope.y, { joints: 1, lag: 58, freq: 2.1, zeta: 0.72, duration: DURATION, fade: 360 });

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    const pocket = mask("pocket", POCKET_OCCLUDER, ["invitation-card", "envelope-flap"]);
    const cardFace = mask("card", CARD_OCCLUDER, ["envelope-flap"]);

    bend(stage, ctx, "base", figures, [pocket]);
    bend(stage, ctx, "invitation-card", card, [cardFace]);
    bend(stage, ctx, "envelope-flap", [
      ...paper,
      { amount: flapLag, shape: (_x, y) => [0, 0.52 * smooth((290 - y) / 160) ** 2] },
    ]);

    if (!stage.layers) return;
    for (const [x, pose] of [[342, giver], [1118, guest]]) {
      mountContactShadow(stage, ctx, {
        at: [x, 967],
        width: 430,
        strokes: 2,
        show: (ms) => clamp01((pose.y(ms) - 4) / 16) * 0.55 * loopEnvelope(ms, 200, 4440, 200, 260),
        travel: (ms) => pose.x(ms) * 0.16,
      });
    }
  },
};
