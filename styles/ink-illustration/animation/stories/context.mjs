import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, smooth } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5200;

// The sockets of the wire, and the place where each sheet is held
const SOCKET = [780, 835];
const DIAGRAM_GRIP = [545, 600];
const NOTES_GRIP = [520, 575];
const CHECK_GRIP = [720, 640];

// What hides the sheets: the clip, both rails of its wire and the right hand
const CLIP_OCCLUDER = [[620, 628], [800, 634], [897, 640], [913, 675], [957, 850], [650, 874], [545, 820], [584, 742], [602, 690]];
const WIRE_OCCLUDER = [
  [800, 634], [852, 555], [875, 512], [906, 487], [938, 483], [965, 492], [977, 516], [978, 536], [950, 530], [950, 515],
  [935, 506], [907, 517], [887, 541], [869, 577], [833, 634],
];
const HAND_OCCLUDER = [
  [905, 585], [917, 556], [932, 541], [950, 534], [980, 536], [1040, 520], [1100, 560], [1164, 682], [1108, 752], [1000, 662],
  [962, 667], [942, 640], [900, 640], [918, 606],
];
// The front sheet, and the thumb that lies on it
const DIAGRAM_OCCLUDER = [[463, 364], [770, 282], [856, 546], [886, 655], [600, 740], [588, 735], [535, 560], [570, 535], [568, 506], [550, 497], [512, 500]];
const THUMB_OCCLUDER = [[460, 520], [488, 512], [515, 500], [550, 497], [566, 508], [569, 520], [560, 536], [535, 558], [509, 574], [484, 600], [470, 570]];
const NOTES_OCCLUDER = [[384, 290], [640, 186], [745, 540], [600, 640], [513, 586]];

/** The sleeve of the left hand gives way to the sheet: the wrist bends, the arm hardly moves. */
const leftReach = (x) => 0.3 + 0.7 * smooth((x - 220) / 260);
const leftRail = (y) => 774 - (y - 700) * 0.59;
const rightRail = (y) => 884 - (y - 700) * 0.5;
const isRightHand = (x, y) => smooth((x - 930 - Math.max(0, y - 675) * 0.25) / 25);
const rightReach = (x) => 1 - 0.7 * smooth((x - 1000) / 280);
/** The wire turns in its sockets, the shell of the clip beside it gives a little, and the right hand goes along. */
const sprung = (x, y) => {
  const wire = smooth((x - leftRail(y) + 95) / 75) * smooth((rightRail(y) + 70 - x) / 45) * smooth((838 - y) / 70);
  const hand = isRightHand(x, y);
  // Above the wire there are only the holes that the sheets left, and those stay.
  return (wire * (1 - hand) + rightReach(x) * hand) * smooth((y - 425) / 45);
};
const upper = (y) => Math.max(0, (560 - y) / 340);

export default {
  key: "ink/context",
  style: "ink",
  name: "context",
  id: "A05",
  title: "Bring context together",
  src: "artwork/context-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Rung 2 adds subtle contact strokes beneath the clip during the gentle verification tug. The drawn wire opens under a slow, measured finger squeeze, the left hand keeps one steady grip while gathering all three sheets, and the bound packet settles calmly open.",
  means:
    "Three sheets gather smoothly into an open binder clip under steady finger pressure; the clip closes cleanly, a small tug confirms they hold as one packet, and the pages fan softly back to rest.",
  says:
    "Right fingers squeeze the clip open smoothly while the left hand gathers three sheets in; the clip bites, a small tug proves they hold, and the packet fans gently home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three fanned sheets, both hands and the binder clip remain clear with motion off.",
  beats: [
    { at: 0, label: "Three pages, two hands, one binder clip at rest" },
    { at: 360, label: "Right fingers press the clip wire open with slow, steady tension" },
    { at: 1120, label: "Left hand keeps a steady grip and draws the three pages neatly into the clip" },
    { at: 2140, label: "The clip closes cleanly onto the gathered sheets" },
    { at: 2500, label: "A gentle tug lifts the bound packet slightly to prove it holds" },
    { at: 3400, label: "The packet settles and the three pages fan calmly back to rest" },
  ],
  rig: {
    basePivot: [780, 835],
    actors: [
      { name: "tick-left", parent: "base", islands: [13], pivot: [930, 430], layer: "front" },
      { name: "tick-mid", parent: "base", islands: [7], pivot: [971, 418], layer: "front" },
      { name: "tick-right", parent: "base", islands: [8], pivot: [1006, 448], layer: "front" },
    ],
    // The clip, its wire and the right hand stay in the base. The sheets are children of it, so a lift takes them along.
    // Each one is put behind the ones before it.
    cuts: [
      {
        // The illustrated sheet, its two text lines and the left hand, whose thumb holds it
        name: "page-diagram",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [452, 360],
          [682, 300],
          [768, 277],
          [773, 279],
          [780, 300],
          [793, 340],
          [805, 379],
          [811, 398],
          [814, 409],
          [824, 440],
          [842, 500],
          [856, 541],
          [849, 552],
          [797, 626],
          [740, 622],
          [619, 619],
          [609, 640],
          [601, 668],
          [594, 698],
          [589, 720],
          [583, 742],
          [577, 702],
          [572, 682],
          [546, 604],
          [529, 562],
          [510, 573],
          [501, 582],
          [509, 608],
          [514, 626],
          [470, 655],
          [440, 692],
          [240, 850],
          [144, 850],
          [144, 430],
          [430, 430],
          [446, 440],
          [452, 454],
          [477, 511],
          [488, 506],
          [503, 498],
        ],
        // One hole for all three sheets, so no hair of ink stays between them
        baseExcludePolygon: [
          [144, 430],
          [430, 430],
          [362, 275],
          [645, 160],
          [668, 245],
          [680, 190],
          [958, 245],
          [955, 290],
          [925, 408],
          [912, 458],
          [884, 496],
          [871, 518],
          [856, 542],
          [849, 553],
          [797, 627],
          [740, 623],
          [619, 620],
          [609, 641],
          [601, 669],
          [594, 699],
          [589, 721],
          [583, 743],
          [565, 712],
          [536, 712],
          [512, 630],
          [470, 660],
          [240, 860],
          [144, 860],
        ],
        attachPaths: [
          { d: "M 849 534 L 866 594", strokeWidth: 11 },
          { d: "M 879 634 L 896 700", strokeWidth: 11 },
          { d: "M 586 738 L 598 790", strokeWidth: 11 },
        ],
        includeIslands: [1, 2, 3, 5, 20, 29, 31, 38, 41, 47],
        pivot: [545, 600],
        layer: "back",
      },
      {
        // The right edge of the same sheet, seen between the two legs of the wire
        name: "page-diagram-edge",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [858, 590],
          [868, 578],
          [878, 612],
          [887, 638],
          [874, 638],
        ],
        pivot: [545, 600],
        layer: "back",
      },
      {
        // The written sheet: above the thumb and, through a slit of no width, its corner below the hand
        name: "page-notes",
        parent: "base",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [370, 275],
          [645, 165],
          [655, 195],
          [669, 266],
          [674, 283],
          [682, 300],
          [452, 360],
          [503, 498],
          [488, 506],
          [510, 573],
          [529, 562],
          [545, 605],
          [570, 680],
          [576, 702],
          [540, 706],
          [514, 626],
          [509, 608],
          [501, 582],
          [510, 573],
          [488, 506],
          [477, 511],
          [452, 454],
          [446, 440],
        ],
        attachPaths: [
          { d: "M 482 506 L 513 586", strokeWidth: 11 },
          { d: "M 679 300 L 745 535", strokeWidth: 11 },
          { d: "M 566 687 L 640 668", strokeWidth: 10 },
        ],
        includeIslands: [4, 6, 18, 21, 26, 32, 33, 37, 43, 45, 46],
        pivot: [520, 575],
        layer: "back",
      },
      {
        name: "page-checklist",
        parent: "base",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [674, 283],
          [669, 266],
          [680, 198],
          [945, 250],
          [945, 285],
          [905, 400],
          [890, 452],
          [878, 495],
          [871, 517],
          [856, 541],
          [844, 500],
          [826, 440],
          [816, 409],
          [813, 398],
          [807, 379],
          [795, 340],
          [782, 300],
          [775, 279],
          [768, 277],
          [682, 300],
        ],
        attachPaths: [
          { d: "M 861 536 L 836 666", strokeWidth: 11 },
          // The dot that the front sheet half covers
          { d: "M 810 395.5 L 810.5 395.5", strokeWidth: 21 },
          { d: "M 672 276 L 610 500", strokeWidth: 11 },
        ],
        includeIslands: [11, 12, 14, 15, 16, 17, 24, 25, 30],
        pivot: [720, 640],
        layer: "back",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // Single causal arc: F2-F4 cohesive open squeeze (+13 deg, ticks stay tight!) & smooth gather -> F5-F6 snap shut + confident lift (-62u) -> set cleanly DOWN by 3600 ms (shadow cleared!) -> gentle grounded relax (+6 deg) to rest.
    const baseX = flow([[0, 0], [2340, 0], [2740, 10], [3120, 9], [3580, 0], [DURATION, 0]]);
    const baseY = flow([[0, 0], [2320, 0], [2740, -62], [3120, -58], [3600, 0], [DURATION, 0]]);
    const baseRot = flow([[0, 0], [2340, 0], [2740, -3.6], [3120, -3.2], [3600, 0], [DURATION, 0]]);
    drive(ctx, "base", { x: baseX, y: baseY, rotate: baseRot });

    // Cohesive jaw squeeze (+13 deg so the 3 ticks stay tight beside the wire), snap shut for lift, then gentle grounded relax (+6 deg) AFTER touchdown (zero mid-air plunge!).
    const spring = flow([
      [0, 0],
      [260, 0],
      [620, 12],
      [1240, 13],
      [1940, 13],
      [2160, 0.4],
      [2340, 0],
      [3680, 0],
      [3940, 6],
      [4340, 0],
      [DURATION, 0],
    ]);
    const squeeze = {
      x: flow([[0, 0], [320, 4], [1160, 2.5], [2020, 0], [3680, 0], [3940, 2], [4340, 0], [DURATION, 0]]),
      y: flow([[0, 0], [320, 4], [1160, 2.5], [2020, 0], [3680, 0], [3940, 2], [4340, 0], [DURATION, 0]]),
      rotate: spring,
    };
    const cuff = flow([
      [0, 0],
      [400, -4],
      [1260, 9],
      [2040, 6],
      [2400, -3],
      [2920, 5],
      [3920, 4],
      [4360, 0],
      [DURATION, 0],
    ]);
    const rightFingerCurl = (ms) => (spring(ms) / 13) * 6;
    const clip = [
      ...carried(SOCKET, squeeze, sprung),
      {
        amount: (ms) => (spring(ms) / 13) * 9,
        shape: (x, y) => {
          const inJawX = smooth((x - 580) / 35) * smooth((920 - x) / 35);
          const inJawY = smooth((y - 605) / 22) * smooth((700 - y) / 32);
          const w = inJawX * inJawY * (1 - isRightHand(x, y));
          if (w <= 0) return [0, 0];
          const side = x < 755 ? -1 : 1;
          return [w * side, -w * 0.55];
        },
      },
      {
        amount: rightFingerCurl,
        shape: (x, y) => {
          const w = smooth((x - 900) / 30) * smooth((1030 - x) / 40) * smooth((y - 520) / 28) * smooth((680 - y) / 35);
          return w > 0 ? [-w * 0.75, w * 0.65] : [0, 0];
        },
      },
      { amount: cuff, shape: (x, y) => [0, smooth((x - 1040) / 140) * isRightHand(x, y)] },
    ];

    // Single smooth gather (no F2 counter-peak causing double-bob): sheets align gently and slide deeply into open jaws, hold through lift, then fan home.
    const diagram = {
      x: flow([[0, 0], [620, 4], [1240, 14], [1900, 22], [2280, 24], [3340, 22], [4040, 5], [4460, 0], [DURATION, 0]]),
      y: flow([[0, 0], [620, 2], [1240, 12], [1900, 20], [2280, 24], [3340, 22], [4040, 5], [4460, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [620, 1.5], [1240, 6], [1900, 9.5], [2280, 10.5], [3340, 9.5], [4040, 2.2], [4460, 0], [DURATION, 0]]),
    };
    const notes = {
      x: flow([[0, 0], [680, 4], [1300, 16], [1960, 24], [2320, 26], [3360, 24], [4080, 6], [4480, 0], [DURATION, 0]]),
      y: flow([[0, 0], [680, 2], [1300, 14], [1960, 22], [2320, 26], [3360, 24], [4080, 6], [4480, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [680, 2], [1300, 8], [1960, 12], [2320, 13], [3360, 12], [4080, 3], [4480, 0], [DURATION, 0]]),
    };
    const checklist = {
      x: flow([[0, 0], [650, -3], [1260, -10], [1940, -16], [2300, -18], [3350, -16], [4060, -4], [4470, 0], [DURATION, 0]]),
      y: flow([[0, 0], [650, 2], [1260, 12], [1940, 20], [2300, 24], [3350, 22], [4060, 5], [4470, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [650, -1.5], [1260, -5], [1940, -8.5], [2300, -9.5], [3350, -8.5], [4060, -2], [4470, 0], [DURATION, 0]]),
    };

    // Stronger staggered paper-top drag during gather (32u) and gentle fan release.
    const paper = (late) => [
      {
        amount: flow([
          [0, 0],
          [620 + late, -10],
          [1320 + late, -32],
          [1940 + late, -28],
          [2280 + late, -8],
          [2820 + late, 0],
          [3580 + late, 16],
          [4200 + late, 3],
          [4520, 0],
          [DURATION, 0],
        ]),
        shape: (_x, y) => [upper(y) ** 2, 0],
      },
    ];
    // Left hand stays coherent with articulated wrist flexion on gather and press.
    const leftWristFlex = flow([
      [0, 0],
      [560, -8],
      [1120, -4],
      [1960, 6],
      [2300, 5],
      [3260, 3.5],
      [4020, 1],
      [4480, 0],
      [DURATION, 0],
    ]);
    const front = [
      ...carried(DIAGRAM_GRIP, diagram, (x) => leftReach(x)),
      ...carried([480, 560], { rotate: leftWristFlex }, (x, y) => clamp01((515 - x) / 140) * clamp01((y - 450) / 120)),
      ...paper(0),
    ];
    const written = [...carried(NOTES_GRIP, notes, () => 1), ...paper(100)];
    const listed = [...carried(CHECK_GRIP, checklist, () => 1), ...paper(70)];

    /** One mask with several holes. Each hole bends with the part that it stands for. */
    const hide = (name, sheets, shapes) => {
      const [first, ...others] = shapes;
      const poly = mountOccluder(stage, { name, targets: sheets.map((actor) => ({ actor })), pivot: null, polygon: first })?.poly;
      if (!poly) return [];
      const more = others.map((points) => {
        const hole = poly.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "polygon");
        hole.setAttribute("fill", "#000000");
        hole.setAttribute("points", points.map(([x, y]) => `${x},${y}`).join(" "));
        poly.parentNode.append(hole);
        return hole;
      });
      return [poly, ...more];
    };
    const [overNotes, thumb] = hide("over-notes", ["page-notes"], [DIAGRAM_OCCLUDER, THUMB_OCCLUDER]);
    const [overList, overListToo] = hide("over-list", ["page-checklist"], [DIAGRAM_OCCLUDER, NOTES_OCCLUDER]);
    const clipHoles = hide("clip", ["page-diagram", "page-diagram-edge", "page-notes", "page-checklist"], [CLIP_OCCLUDER, WIRE_OCCLUDER, HAND_OCCLUDER]);

    bend(stage, ctx, "base", clip, clipHoles);
    bend(stage, ctx, "page-diagram", front, [overNotes, thumb, overList]);
    bend(stage, ctx, "page-diagram-edge", front);
    bend(stage, ctx, "page-notes", written, [overListToo]);
    bend(stage, ctx, "page-checklist", listed);

    // One tiny <=4.5u contact pulse right on the clip close, finished well before 65%.
    const accents = [
      { name: "tick-left", at: 2180, dx: -3.0, dy: -4.2 },
      { name: "tick-mid", at: 2210, dx: 1.4, dy: -4.5 },
      { name: "tick-right", at: 2240, dx: 4.0, dy: -2.8 },
    ];
    for (const { name, at, dx, dy } of accents) {
      drive(ctx, name, {
        x: (ms) => loopBeat(ms, { at, out: 180, hold: 100, back: 440, amp: dx, easeOut: "soft", easeBack: "cinematic" }),
        y: (ms) => loopBeat(ms, { at, out: 180, hold: 100, back: 440, amp: dy, easeOut: "soft", easeBack: "cinematic" }),
      });
    }

    // Crisp lift-coupled contact shadow strictly while elevated (clears completely at 3600 ms before grounded relax).
    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [752, 952],
      width: 410,
      strokes: 2,
      lift: (ms) => clamp01(-baseY(ms) / 62),
      show: (ms) => (ms >= 3600 ? 0 : clamp01(-baseY(ms) / 28) * 0.9),
      duration: DURATION,
    });
  },
};
