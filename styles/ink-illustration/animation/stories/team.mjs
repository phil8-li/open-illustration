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
    "Rung 2 adds only subtle contact strokes under the planted shoes as weight transfers. Knees, hips, spine, and necks move naturally over stationary soles while the envelope shifts gently between two pairs of hands and the card rests securely in its pocket.",
  means:
    "One person smoothly transfers the weight of a large open invitation across to another. The guest absorbs it calmly through grounded knees, looks up to share one warm nod, and together they raise it slightly before setting it down to rest.",
  says:
    "One person transfers the weight of an open invitation; the guest absorbs it steadily, looks up with one warm nod, and with the giver leading slightly they share a calm lift before easing to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both people and the open invitation with its star seal remain clear with motion off.",
  beats: [
    { at: 0, label: "Two people stand grounded holding one open invitation" },
    { at: 400, label: "The giver gathers weight smoothly and passes the invitation across" },
    { at: 1400, label: "The guest absorbs the weight calmly through grounded knees and hips" },
    { at: 1660, label: "A still pause as the guest looks up at the giver and offers one natural nod" },
    { at: 2380, label: "The giver cues a subtle shared lift, the guest joining 120 ms later" },
    { at: 3100, label: "Held calmly together with the card seated cleanly in its pocket" },
    { at: 3380, label: "Both lower the invitation steadily to rest with no rebound" },
    { at: 4880, label: "Figures, envelope, and hair settle quietly at the starting pose" },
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

    // Clear beats: smooth transfer (0..1460), quiet hold + guest nod (1460..2360), subtle shared lift (2380..3120), calm return (3380..4880).
    const envelope = {
      x: flow([[0, 0], [580, -10], [1400, 24], [2340, 22], [3080, 4], [3380, 4], [4120, 1.4], [4540, 0.2], [4880, 0]]),
      y: flow([[0, 0], [580, 12], [1040, -8], [1460, 16], [2340, 16], [2580, 18], [3100, -34], [3380, -32], [4120, -10], [4540, -1.5], [4880, 0]]),
      rotate: flow([[0, 0], [580, -2.6], [1460, 3.8], [2340, 3.6], [3100, -0.8], [3380, -0.7], [4120, -0.2], [4540, 0], [4880, 0]]),
    };
    const sag = flow([[0, 0], [600, 5], [1460, 7], [2360, 7], [2600, 8], [3120, -5], [3400, -4.4], [4140, -1.3], [4540, -0.2], [4880, 0]]);

    // Giver transfers weight calmly across planted feet and leads the shared lift by 120 ms.
    const giver = {
      x: flow([[0, 0], [580, -10], [1380, 13], [2320, 12], [3000, -3], [3360, -2.8], [4100, -0.9], [4540, -0.15], [4880, 0]]),
      y: flow([[0, 0], [580, 12], [1380, 5], [2320, 5], [2520, 10], [3000, -2], [3360, -1.8], [4100, -0.5], [4540, -0.1], [4880, 0]]),
      rotate: flow([[0, 0], [580, -4.5], [1380, 5], [2320, 4.6], [3000, -2.6], [3360, -2.4], [4100, -0.7], [4540, -0.1], [4880, 0]]),
    };
    const giverChest = flow([[0, 0], [640, -1.8], [1420, 2], [2320, 1.8], [3040, -1.2], [3360, -1.1], [4100, -0.3], [4540, 0], [4880, 0]]);

    // Guest holds poised until the transfer arrives, absorbs weight gently in knees/hips (<= 14 u), then joins the lift 120 ms later.
    const guest = {
      x: flow([[0, 0], [960, 1], [1480, 10], [2440, 9.5], [3120, 3], [3400, 2.8], [4140, 0.9], [4540, 0.15], [4880, 0]]),
      y: flow([[0, 0], [960, 1], [1480, 14], [2440, 13.5], [2640, 14], [3120, -2], [3400, -1.8], [4140, -0.5], [4540, -0.1], [4880, 0]]),
      rotate: flow([[0, 0], [960, 0.5], [1480, 4.5], [2440, 4.2], [3120, 1.8], [3400, 1.6], [4140, 0.5], [4540, 0.08], [4880, 0]]),
    };
    const guestChest = flow([[0, 0], [1020, 0.2], [1520, 1.8], [2440, 1.6], [3160, 0.8], [3400, 0.7], [4140, 0.2], [4540, 0], [4880, 0]]);

    // Quiet hold (1480..2360 ms): guest looks up at the giver and gives one warm, unhurried nod; giver meets the gaze.
    const giverNod = flow([[0, 0], [600, 4], [1400, -2], [1940, 2.5], [2300, 4], [3040, -4.5], [3380, -4.1], [4120, -1.3], [4540, -0.2], [4900, 0]]);
    const guestNod = flow([[0, 0], [1000, 0], [1480, 4], [1660, 4], [2000, -6.2], [2240, 4.5], [2440, -1.5], [3140, 5.2], [3400, 4.7], [4140, 1.5], [4540, 0.25], [4900, 0]]);

    const person = (waist, chestPivot, pose, chestRot, neck, nod, headAt, side) => {
      const body = (x, y) => (side(x) ? 1 - held(x, y) : 0);
      const [, hem] = followChain((ms) => pose.x(ms) + pose.y(ms) * 0.35, { joints: 2, lag: 60, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 380 });
      return [
        ...carried(waist, pose, (x, y) => body(x, y) * standing(y)),
        ...carried(chestPivot, { x: ZERO, y: ZERO, rotate: chestRot }, (x, y) => body(x, y) * upperChest(y)),
        { amount: pose.y, shape: (x, y) => [side(x) ? (waist[0] < 700 ? 0.32 : -0.32) * knees(y) : 0, 0] },
        { amount: hem, shape: (x, y) => [side(x) ? 0.2 * smooth((y - 690) / 130) * smooth((886 - y) / 26) : 0, 0] },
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
    // Damped secondary hair follow-through (zeta >= 0.74), quiet amplitude.
    const [, bun, loose] = followChain((ms) => guest.x(ms) - guest.y(ms) * 0.6 - guestNod(ms) * 1.1, { lag: 52, freq: 2.0, zeta: 0.74, duration: DURATION, fade: 380 });
    figures.push(
      { amount: bun, shape: (x, y) => [0.1 * smooth((x - 1130) / 60) * smooth((338 - y) / 60), 0.12 * smooth((x - 1110) / 50) * smooth((330 - y) / 50)] },
      { amount: loose, shape: (x, y) => [0.24 * smooth((x - 1150) / 50) * smooth((y - 370) / 60) * smooth((468 - y) / 24), 0] }
    );

    // The invitation card stays seated inside its pocket with only subtle weight shift.
    const slip = flow([[0, 0], [1560, -8], [2500, -6], [3360, -7], [3520, -6.5], [4240, -2], [4560, -0.3], [4920, 0]]);
    const tilt = flow([[0, 0], [1560, 1.2], [2500, 0.8], [3360, -0.8], [3520, -0.7], [4240, -0.2], [4560, 0], [4920, 0]]);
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

    if (!stage.layers) return;
    for (const [x, pose] of [[342, giver], [1118, guest]]) {
      mountContactShadow(stage, ctx, {
        at: [x, 967],
        width: 430,
        strokes: 2,
        show: (ms) => clamp01(pose.y(ms) / 14) * 0.6 * loopEnvelope(ms, 180, 4760, 260, 320),
        travel: (ms) => pose.x(ms) * 0.16,
      });
    }
  },
};
