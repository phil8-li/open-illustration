import { bend, carried, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { ZERO, clamp01, smooth } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5200;

const ENVELOPE = [700, 420];
const GIVER_WAIST = [318, 594];
const GIVER_NECK = [318, 362];
const GUEST_WAIST = [1115, 592];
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
    "Rung 2 adds only short contact strokes under the four shoes, drawn while a body presses down. The acting is the drawn ink: knees, waists, arms and necks bend over planted shoes, the envelope sags between two pairs of hands, and the card slips in its pocket behind it.",
  means:
    "One person gathers the weight of a big open invitation and throws it over in an arc. The other buckles under it, looks up, nods, and both dip once and heave it high on the same beat.",
  says:
    "One person heaves over a big invitation; the other buckles under its weight, looks up, nods yes, and on one shared beat they lift it high together.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both people and the open invitation with its star seal remain clear with motion off.",
  beats: [
    { at: 0, label: "Two people hold one open invitation" },
    { at: 160, label: "The giver sinks into both knees and gathers its weight" },
    { at: 860, label: "Up and over in one long arc: this is for you" },
    { at: 1500, label: "Heavier than it looks! The guest buckles, and the card pops up" },
    { at: 2080, label: "A held breath, a look up at the giver, and a nod" },
    { at: 2860, label: "Both dip on the same beat, then heave" },
    { at: 3420, label: "High between them, and light at last" },
    { at: 4240, label: "Down together; card, hair and hems settle late" },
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

    // One closed loop: down left, up and over, a drop on the right, a wait, and up the middle on a shared beat.
    const envelope = {
      x: flow([[0, 0], [420, -14], [860, -30], [1360, 40], [1720, 56], [2500, 50], [2960, 26], [3480, 0], [4200, 0], [5040, 0]]),
      y: flow([[0, 0], [240, -4], [840, 56], [1330, -62], [1720, 54], [1940, 38], [2160, 44], [2560, 42], [2940, 62], [3440, -84], [3700, -70], [4000, -76], [4520, 16], [4800, -4], [5060, 0]]),
      rotate: flow([[0, 0], [240, 0.8], [840, -6.4], [1300, -3], [1740, 8.4], [1960, 6.4], [2560, 6.8], [2960, 2.4], [3440, -1.4], [3760, 0.8], [4520, -0.6], [5060, 0]]),
    };
    // Paper under load: the middle hangs, and whips up when the hands stop.
    const sag = flow([[0, 0], [820, 14], [1300, -16], [1760, 24], [2060, 12], [2520, 14], [2920, 26], [3400, -22], [3680, 8], [4060, 0], [4540, 16], [4840, -4], [5080, 0]]);
    // The giver works from the ground up: knees, then waist, then arms.
    const giver = {
      x: flow([[0, 0], [840, -30], [1360, 40], [1800, 46], [2560, 40], [2960, 18], [3460, -8], [4040, -6], [4600, 3], [5040, 0]]),
      y: flow([[0, 0], [220, -8], [820, 58], [1280, -16], [1780, 8], [2560, 4], [2920, 44], [3400, -20], [3760, -12], [4040, -15], [4520, 17], [4820, -3], [5040, 0]]),
      rotate: flow([[0, 0], [220, 1.6], [820, -11], [1340, 14], [1800, 11], [2560, 9], [2940, 5], [3460, -7], [4060, -5], [4560, 1.6], [5040, 0]]),
    };
    // The guest hardly moves until the load is there. Then the knees go.
    const guest = {
      x: flow([[0, 0], [700, -10], [1320, 26], [1760, 40], [2060, 24], [2560, 26], [2960, 12], [3500, 6], [4060, 6], [4640, -2], [5060, 0]]),
      y: flow([[0, 0], [700, 4], [1300, -6], [1780, 66], [1990, 50], [2180, 56], [2560, 54], [2960, 64], [3470, -20], [3780, -11], [4060, -14], [4580, 18], [4860, -3], [5060, 0]]),
      rotate: flow([[0, 0], [700, -5], [1320, 7], [1760, 12], [2060, 8], [2560, 9], [2960, -2], [3500, 6], [4060, 5], [4620, -1.4], [5060, 0]]),
    };
    // Each one looks first at the load, then at the other. The nod is the only thing that moves in the held breath.
    const giverNod = flow([[0, 0], [260, -6], [820, 14], [1340, -12], [1800, -4], [2100, 5], [2660, 5], [2820, 12], [3000, 4], [3500, -13], [4100, -9], [4620, 3], [5080, 0]]);
    const guestNod = flow([[0, 0], [360, -5], [900, -3], [1360, 9], [1720, -14], [2060, 11], [2500, 12], [2660, -13], [2800, 9], [3000, -8], [3520, 14], [4100, 10], [4680, -4], [5100, 0]]);

    const person = (waist, pose, neck, nod, headAt, side) => {
      const body = (x, y) => (side(x) ? 1 - held(x, y) : 0);
      // The hem swings on after the hips and has an ankle to swing around.
      const [, hem] = followChain((ms) => pose.x(ms) + pose.y(ms) * 0.4, { joints: 2, lag: 60, freq: 2.4, zeta: 0.42, duration: DURATION, fade: 420 });
      return [
        ...carried(waist, pose, (x, y) => body(x, y) * standing(y)),
        // Knees go forward as the hips go down.
        { amount: pose.y, shape: (x, y) => [side(x) ? (waist[0] < 700 ? 0.62 : -0.62) * knees(y) : 0, 0] },
        { amount: hem, shape: (x, y) => [side(x) ? 0.42 * smooth((y - 690) / 130) * smooth((886 - y) / 26) : 0, 0] },
        ...carried(neck, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => body(x, y) * headAt(x, y)),
      ];
    };
    const paper = [
      ...carried(ENVELOPE, envelope, held),
      { amount: sag, shape: (x) => [0, Math.sin(Math.PI * clamp01((x - 476) / 466)) ** 2] },
    ];
    const figures = [
      ...paper,
      ...person(GIVER_WAIST, giver, GIVER_NECK, giverNod, giverHead, (x) => x < 700),
      ...person(GUEST_WAIST, guest, GUEST_NECK, guestNod, guestHead, (x) => x >= 700),
    ];
    // The bun goes up while the body drops. The loose hair is one joint further from the head and comes last.
    const [, bun, loose] = followChain((ms) => guest.x(ms) - guest.y(ms) * 0.7 - guestNod(ms) * 1.6, { lag: 48, freq: 2.2, zeta: 0.36, duration: DURATION, fade: 420 });
    figures.push(
      { amount: bun, shape: (x, y) => [0.2 * smooth((x - 1130) / 60) * smooth((338 - y) / 60), 0.26 * smooth((x - 1110) / 50) * smooth((330 - y) / 50)] },
      { amount: loose, shape: (x, y) => [0.5 * smooth((x - 1150) / 50) * smooth((y - 370) / 60) * smooth((468 - y) / 24), 0] }
    );

    // The card is loose in the pocket: a stop throws it up, a lift presses it down.
    const slip = flow([[0, 0], [860, -8], [1200, 7], [1620, -74], [1960, -30], [2160, -40], [2560, -36], [2900, -30], [3220, 6], [3580, -58], [3860, -26], [4160, -34], [4640, 5], [4860, -3], [5080, 0]]);
    const tilt = flow([[0, 0], [860, -1.4], [1300, -1], [1660, 4.4], [2020, -1.6], [2560, 0], [3180, 0], [3600, -3], [3920, 1], [4660, 0.6], [5060, 0]]);
    const card = [
      ...paper,
      { amount: slip, shape: () => [0.09, 1] },
      ...carried([700, 400], { x: ZERO, y: ZERO, rotate: tilt }, () => 1),
    ];

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    const pocket = mask("pocket", POCKET_OCCLUDER, ["invitation-card", "envelope-flap"]);
    const cardFace = mask("card", CARD_OCCLUDER, ["envelope-flap"]);

    bend(stage, ctx, "base", figures, [pocket]);
    bend(stage, ctx, "invitation-card", card, [cardFace]);
    bend(stage, ctx, "envelope-flap", paper);

    // A dry run has no layers to draw in.
    if (!stage.layers) return;
    for (const [x, pose] of [[342, giver], [1118, guest]]) {
      mountContactShadow(stage, ctx, { at: [x, 967], width: 430, strokes: 2, show: (ms) => (pose.y(ms) - 12) / 40, travel: (ms) => pose.x(ms) * 0.2 });
    }
  },
};
