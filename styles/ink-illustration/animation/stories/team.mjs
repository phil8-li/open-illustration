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

/** Poses joined by quintic curves: a pose that the motion only passes keeps its speed, and speed and acceleration never jump. */
function flow(poses) {
  const last = poses.length - 1;
  const slope = (i) => (poses[i + 1][1] - poses[i][1]) / (poses[i + 1][0] - poses[i][0]);
  const speeds = poses.map((_, i) => {
    if (i === 0 || i === last) return 0;
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (ms) => {
    if (ms <= poses[0][0]) return poses[0][1];
    if (ms >= poses[last][0]) return poses[last][1];
    const i = poses.findIndex(([at]) => at > ms) - 1;
    const span = poses[i + 1][0] - poses[i][0];
    const u = (ms - poses[i][0]) / span;
    const s = u * u * u * (u * (u * 6 - 15) + 10);
    const leave = u - u ** 3 * (6 - 8 * u + 3 * u * u);
    const arrive = -(u ** 3) * (4 - 7 * u + 3 * u * u);
    return poses[i][1] + (poses[i + 1][1] - poses[i][1]) * s + span * (speeds[i] * leave + speeds[i + 1] * arrive);
  };
}

/** At both ends of the loop the stage shows the drawing uncut: no edge of a cut or a mask is left in the picture at rest. */
function restUncut(stage, ctx) {
  const rigged = stage.layers?.base?.parentNode;
  if (!rigged) return;
  const islands = new Map();
  for (const path of rigged.querySelectorAll("path[data-island]")) islands.set(path.getAttribute("data-island"), path.getAttribute("d"));
  const drawing = stage.svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  drawing.setAttribute("fill", "currentColor");
  drawing.setAttribute("fill-rule", "evenodd");
  drawing.setAttribute("d", [...islands.values()].join(" "));
  stage.svg.append(drawing);
  ctx.tween({
    onUpdate: (_u, ms) => {
      const atRest = ms <= 0 || ms >= DURATION;
      drawing.style.display = atRest ? "" : "none";
      rigged.style.display = atRest ? "none" : "";
    },
  });
}

const POINT = /(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g;

/**
 * Bends the drawn material itself. Each point of the actor's own ink, of its cut and of `polygons` moves by the sum of
 * `amount(ms) * shape(x, y)`, so printed marks stay on their surface and lines keep their weight.
 */
function bendArt(stage, ctx, name, modes, polygons = []) {
  const inner = stage.frames?.get?.(name)?.inner;
  const own = [...(inner?.children ?? [])].filter((node) => !node.hasAttribute("data-actor") && !node.querySelector("[data-actor]"));
  // The clip of a cut, or for the base the holes that the cuts left in it.
  const outlines = !inner ? [] : stage.svg.querySelectorAll(`[id="${stage.uid}-cut-${name}"] polygon${name === "base" ? `, [id^="${stage.uid}-m-isl-"] polygon` : ""}`);
  const bent = [];
  const bind = (node, attr) => {
    const text = node.getAttribute(attr);
    const out = [];
    const points = [];
    let from = 0;
    for (const match of text.matchAll(POINT)) {
      const [x, y] = [Number(match[1]), Number(match[2])];
      const reach = modes.map(({ shape }) => shape(x, y));
      if (reach.every(([rx, ry]) => Math.abs(rx) + Math.abs(ry) < 0.002)) continue;
      out.push(text.slice(from, match.index), match[0]);
      points.push([out.length - 1, x, y, reach]);
      from = match.index + match[0].length;
    }
    out.push(text.slice(from));
    if (points.length) bent.push({ node, attr, text, out, points });
  };
  for (const node of own) {
    for (const path of node.tagName === "path" ? [node] : node.querySelectorAll("path")) bind(path, "d");
  }
  for (const polygon of inner ? [...outlines, ...polygons] : []) if (polygon) bind(polygon, "points");
  ctx.tween({
    onUpdate: (_u, ms) => {
      const amounts = modes.map(({ amount }) => amount(ms));
      const still = amounts.every((value) => Math.abs(value) < 1e-6);
      for (const { node, attr, text, out, points } of bent) {
        if (!still) {
          for (const [i, x, y, reach] of points) {
            let [px, py] = [x, y];
            for (let m = 0; m < reach.length; m++) {
              px += amounts[m] * reach[m][0];
              py += amounts[m] * reach[m][1];
            }
            out[i] = `${px.toFixed(1)},${py.toFixed(1)}`;
          }
        }
        node.setAttribute(attr, still ? text : out.join(""));
      }
    },
  });
}

/** Bend modes that carry ink along with a part that moves by `x`, `y` and turns by `rotate` around `pivot`, `weight(x, y)` of the way. */
function carried([px, py], { x, y, rotate }, weight) {
  const rad = (ms) => (rotate(ms) * Math.PI) / 180;
  const by = (shape) => (qx, qy) => {
    const w = weight(qx, qy);
    const [sx, sy] = shape(qx - px, qy - py);
    return [w * sx, w * sy];
  };
  return [
    { amount: x, shape: by(() => [1, 0]) },
    { amount: y, shape: by(() => [0, 1]) },
    { amount: (ms) => Math.cos(rad(ms)) - 1, shape: by((dx, dy) => [dx, dy]) },
    { amount: (ms) => Math.sin(rad(ms)), shape: by((dx, dy) => [-dy, dx]) },
  ];
}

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
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: knees, waists, arms and necks of both people bend over planted shoes, the envelope goes from one pair of hands to the weight of the other, and the card slips in its pocket. Only the hidden lower edges of the card are added behind the envelope.",
  means:
    "One person gathers the weight of a big open invitation and offers it in an arc. The other bends to catch it, nods, and tips it back to the middle so that both can look at the seal.",
  says:
    "One person offers a big open invitation in a rising arc; the other takes its weight, nods, and lifts it back to the middle for both to see.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both people and the open invitation with its star seal remain clear with motion off.",
  beats: [
    { at: 0, label: "Two people hold one open invitation" },
    { at: 200, label: "The giver bends elbows and knees under its weight; the guest inclines toward the seal" },
    { at: 1420, label: "Lowest on the side of the giver: the offer has weight and direction" },
    { at: 1700, label: "Up and across in one arc, while the card slips in its pocket and shows more of the seal" },
    { at: 3030, label: "The guest catches the weight in the knees, and nods" },
    { at: 3700, label: "Together they tip the invitation back to the middle and look at the seal" },
    { at: 4400, label: "The card seats itself; hair and hem finish late" },
    { at: 5120, label: "Both people are back in the drawn pose" },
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

    // One closed loop that never goes back the way it came: down left, up right, down right, up to the middle.
    const envelope = {
      x: flow([[0, 0], [620, -13], [1420, -21], [2280, 34], [3020, 52], [3500, 34], [4080, 5], [4540, -4], [5080, 0]]),
      y: flow([[0, 0], [480, 13], [1420, 34], [2260, -40], [2660, -26], [3060, 17], [3440, -4], [4060, -42], [4560, -3], [4820, 4], [5080, 0]]),
      rotate: flow([[0, 0], [640, -2.4], [1420, -4.2], [2240, -1], [3060, 4.2], [3560, 2], [4080, -1], [4540, 0.6], [5080, 0]]),
    };
    // The giver works from the ground up: knees, then waist, then arms.
    const giver = {
      x: flow([[0, 0], [600, -9], [1360, -15], [2200, 27], [3000, 30], [3560, 14], [4080, -2], [5000, 0]]),
      y: flow([[0, 0], [500, 10], [1360, 29], [2180, -9], [3000, 3], [4040, -10], [4560, 3], [5000, 0]]),
      rotate: flow([[0, 0], [560, -2], [1380, -6], [2240, 8], [3040, 6], [4080, -3], [4600, 0.8], [5040, 0]]),
    };
    // The guest prepares, and the load comes down on bent knees 80 ms after the hands have it.
    const guest = {
      x: flow([[0, 0], [700, -11], [1480, -17], [2360, 2], [3100, 19], [4120, -8], [4640, 2], [5080, 0]]),
      y: flow([[0, 0], [700, 5], [1480, 10], [2340, -5], [3120, 30], [3560, 12], [4120, -11], [4640, 4], [5080, 0]]),
      rotate: flow([[0, 0], [700, -3], [1480, -6], [2360, 0], [3120, 6.5], [4140, -4], [4680, 1], [5080, 0]]),
    };
    const giverNod = flow([[0, 0], [420, 6], [1300, 8], [2320, -6], [2860, -2], [3380, 7], [3740, 0], [4160, 7], [4700, -1], [5080, 0]]);
    const guestNod = flow([[0, 0], [480, -6], [1500, -10], [2380, -2], [2960, 3], [3260, -13], [3600, 2], [4180, -10], [4740, 2], [5120, 0]]);

    const person = (waist, pose, neck, nod, headAt, side) => {
      const body = (x, y) => (side(x) ? 1 - held(x, y) : 0);
      return [
        ...carried(waist, pose, (x, y) => body(x, y) * standing(y)),
        // Knees go forward as the hips go down.
        { amount: pose.y, shape: (x, y) => [side(x) ? (waist[0] < 700 ? 0.55 : -0.55) * knees(y) : 0, 0] },
        ...carried(neck, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => body(x, y) * headAt(x, y)),
      ];
    };
    const paper = carried(ENVELOPE, envelope, held);
    const figures = [
      ...paper,
      ...person(GIVER_WAIST, giver, GIVER_NECK, giverNod, giverHead, (x) => x < 700),
      ...person(GUEST_WAIST, guest, GUEST_NECK, guestNod, guestHead, (x) => x >= 700),
    ];
    // The bun and the loose hair swing on after the head, 110 ms late.
    const hair = flow([[0, 0], [700, 5], [1700, 7], [2500, -4], [3080, -7], [3400, 10], [3760, -5], [4320, 8], [4860, -3], [5160, 0]]);
    figures.push({
      amount: hair,
      shape: (x, y) => [smooth((x - 1150) / 50) * (smooth((330 - y) / 60) + smooth((y - 370) / 60) * smooth((456 - y) / 24)), 0],
    });

    // The card is loose in the pocket: it lags the lift, flies on a little when the envelope slows, and sits down again.
    const slip = flow([[0, 0], [600, 1], [1500, 2], [2380, -46], [2820, -14], [3120, 2], [3400, 0], [4180, -34], [4600, 3], [4820, -2], [5000, 0]]);
    const tilt = flow([[0, 0], [1500, -0.8], [2420, 2.6], [2900, -1], [3300, 0], [4220, -1.8], [4640, 0.6], [5000, 0]]);
    const card = [
      ...carried(ENVELOPE, envelope, () => 1),
      { amount: slip, shape: () => [0.09, 1] },
      ...carried([700, 400], { x: ZERO, y: ZERO, rotate: tilt }, () => 1),
    ];

    const mask = (name, polygon, actors) =>
      mountOccluder(stage, { name, targets: actors.map((actor) => ({ actor })), pivot: null, polygon })?.poly;
    const pocket = mask("pocket", POCKET_OCCLUDER, ["invitation-card", "envelope-flap"]);
    const cardFace = mask("card", CARD_OCCLUDER, ["envelope-flap"]);

    bendArt(stage, ctx, "base", figures, [pocket]);
    bendArt(stage, ctx, "invitation-card", card, [cardFace]);
    bendArt(stage, ctx, "envelope-flap", paper);
  },
};
