import { bend, carried, drive, flow, restUncut } from "../../../../animation/engine/cinema.mjs";
import { mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { loopWave, smooth } from "../../../../animation/engine/physics.mjs";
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
    "Rung 2 adds only short contact strokes under the clip, drawn when it bites and when it drops back on the table. The acting is the drawn ink: the wire of the clip strains and yields in its sockets under the right hand, the left hand sweeps three separate sheets into its mouth, and the sheets bend, slip and fan.",
  means:
    "Three different pages drift apart until two hands gather them. The spring resists, one page tries to get away, then the clip bites. A hard tug proves that they hold, and the thumb fans them out to be read.",
  says:
    "One hand strains the clip open, the other scoops three loose pages in, one slips out and is whipped back; snap! It passes a hard tug and fans out as one packet.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three fanned sheets, both hands and the binder clip remain clear with motion off.",
  beats: [
    { at: 0, label: "Three pages, two hands, one clip" },
    { at: 160, label: "The pages drift apart while the right hand takes the wire" },
    { at: 620, label: "Squeeze... the spring will not give yet" },
    { at: 1260, label: "It yields, and the left hand scoops the pages in" },
    { at: 2060, label: "Wait! The written one slips out, caught at the last moment" },
    { at: 2800, label: "Snap! The bite runs up through all three pages" },
    { at: 3300, label: "A hard tug: everything comes along" },
    { at: 4160, label: "Down it drops, and the thumb fans one packet out to be read" },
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

    // The bite goes through the clip, then the tug lifts everything off the table and lets it drop.
    drive(ctx, "base", {
      x: flow([[0, 0], [2820, 0], [3240, -4], [3640, 12], [3900, 9], [4240, 0], [5000, 0]]),
      y: flow([[0, 0], [2800, 0], [2890, 20], [3040, -5], [3260, 13], [3620, -84], [3860, -74], [4180, 9], [4340, -9], [4520, 2], [4700, 0], [5000, 0]]),
      rotate: flow([[0, 0], [2800, 0], [2890, 1.2], [3240, 1.4], [3640, -5.4], [3900, -4], [4200, 1], [4400, -0.4], [4700, 0], [5000, 0]]),
    });

    // Steel: the hand works and shakes before the wire moves at all. Then it yields, is held, and is gone in 90 ms.
    const strain = flow([[420, 0], [700, 0.7], [1080, 1], [1300, 0.25], [2780, 0.35], [2800, 0]]);
    const spring = flow([[0, 0], [420, -3], [760, 1.4], [1080, 2.2], [1420, 13.5], [2100, 14.6], [2790, 13.8], [2880, -5.5], [3000, 3], [3130, -1.4], [3300, 0], [3680, -3], [4240, 1], [4640, 0], [5000, 0]]);
    const squeeze = {
      x: flow([[0, 0], [420, 9], [1080, 5], [1500, 0], [5000, 0]]),
      y: flow([[0, 0], [420, 8], [1080, 5], [1500, 0], [5000, 0]]),
      rotate: (ms) => spring(ms) + 0.42 * strain(ms) * Math.sin(ms / 17),
    };
    // The cuff arrives late, and is thrown when the wire snaps.
    const cuff = flow([[0, 0], [520, -9], [1080, -4], [1520, 19], [2790, 14], [2960, -24], [3180, 9], [3420, 0], [3780, 15], [4300, -6], [4760, 2], [5080, 0]]);
    const clip = [
      ...carried(SOCKET, squeeze, sprung),
      { amount: cuff, shape: (x, y) => [0, smooth((x - 1040) / 140) * isRightHand(x, y)] },
    ];

    // Loose pages drift wide apart. One scoop brings them in, and the clip bites them together.
    const diagram = {
      x: flow([[0, 0], [560, -16], [1240, -12], [1940, 30], [2300, 16], [2660, 24], [2880, 32], [3240, 28], [3820, 27], [4520, -2], [4780, 1], [5100, 0]]),
      y: flow([[0, 0], [560, -26], [1240, -20], [1940, 26], [2300, 8], [2660, 24], [2880, 38], [3240, 33], [3820, 32], [4520, -3], [5100, 0]]),
      rotate: flow([[0, 0], [560, -8], [1240, -5.6], [1940, 15.5], [2300, 8.6], [2660, 12], [2880, 15], [3240, 13], [3820, 12.6], [4480, -4], [4800, 1.4], [5100, 0]]),
    };
    // The written page is the unruly one: it comes 130 ms late, slips out again on the far side, and is whipped back in.
    const notes = {
      x: flow([[0, 0], [660, -26], [1340, -20], [2040, 14], [2380, -28], [2700, 34], [2890, 38], [3260, 32], [3900, 30], [4600, -5], [4860, 1], [5100, 0]]),
      y: flow([[0, 0], [660, -30], [1340, -24], [2040, 10], [2380, -34], [2700, 30], [2890, 42], [3260, 36], [3900, 35], [4600, -4], [4860, 1], [5100, 0]]),
      rotate: flow([[0, 0], [660, -13], [1340, -9.5], [2040, 13], [2380, -9], [2700, 23], [2890, 20], [3260, 21.5], [3900, 18.5], [4540, -7.5], [4860, 2.4], [5100, 0]]),
    };
    // 90 ms late, from the other side
    const checklist = {
      x: flow([[0, 0], [620, 14], [1300, 10], [2020, -20], [2400, -10], [2700, -24], [2890, -30], [3860, -25], [4560, 5], [5100, 0]]),
      y: flow([[0, 0], [620, -20], [1300, -14], [2020, 26], [2400, 16], [2700, 34], [2890, 46], [3860, 38], [4560, -2], [5100, 0]]),
      rotate: flow([[0, 0], [620, 10.5], [1300, 7.5], [2020, -11.5], [2400, -6], [2700, -13], [2890, -15], [3860, -12.6], [4500, 6], [4820, -2.4], [5100, 0]]),
    };

    // Thin paper: the free tops trail each sweep, and the bite sends one ripple up through all three.
    const paper = (late) => {
      const wave = (phase) => (ms) => loopWave(ms, { amp: 12, cycles: 3, phase, at: 2810 + late / 2, dur: 900, fadeIn: 70, fadeOut: 720 });
      return [
        {
          amount: flow([[0, 0], [380 + late, 26], [900 + late, -16], [1300 + late, 5], [1620 + late, -48], [2020 + late, 26], [2300 + late, 14], [2560 + late, -30], [2820 + late, 10], [3300 + late, 0], [3500 + late, 14], [3860 + late, -9], [4260 + late, 40], [4640 + late, -13], [5110, 0]]),
          shape: (_x, y) => [upper(y) ** 2, 0],
        },
        { amount: wave(0), shape: (_x, y) => [upper(y) * Math.cos(y / 42), 0] },
        { amount: wave(Math.PI / 2), shape: (_x, y) => [upper(y) * Math.sin(y / 42), 0] },
      ];
    };
    // The back of the hand ends at the edge of the written sheet and stays with it.
    const atSheet = (x, y) => smooth((x - 388) / 60) * smooth((470 - x) / 14) * smooth((492 - y) / 30) * smooth((y - 422) / 14);
    const front = [
      ...carried(DIAGRAM_GRIP, diagram, (x, y) => leftReach(x) * (1 - atSheet(x, y))),
      ...carried(NOTES_GRIP, notes, atSheet),
      ...paper(0),
    ];
    const written = [...carried(NOTES_GRIP, notes, () => 1), ...paper(130)];
    const listed = [...carried(CHECK_GRIP, checklist, () => 1), ...paper(90)];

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

    // The accents draw in toward the coming contact and jump out with the snap.
    const accents = [
      { name: "tick-left", at: 2800, dx: -16, dy: -30 },
      { name: "tick-mid", at: 2820, dx: 8, dy: -36 },
      { name: "tick-right", at: 2840, dx: 32, dy: -20 },
    ];
    for (const { name, at, dx, dy } of accents) {
      const burst = flow([[0, 0], [480, 0.25], [1300, -0.45], [at - 20, -0.55], [at + 110, 1.3], [at + 480, 0.7], [at + 1300, 0]]);
      // The list swings under them, so they make way for it.
      drive(ctx, name, { x: (ms) => dx * burst(ms) + 5 * Math.max(0, checklist.rotate(ms)), y: (ms) => dy * burst(ms) });
    }

    // A dry run has no layers to draw in.
    if (!stage.layers) return;
    const pressed = flow([[2800, 0], [2890, 1], [3140, 0.5], [3280, 0.9], [3460, 0], [4060, 0], [4190, 1], [4400, 0.5], [4760, 0]]);
    mountContactShadow(stage, ctx, { at: [752, 952], width: 430, strokes: 2, show: pressed });
  },
};
