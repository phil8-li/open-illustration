import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { loopArc, loopBeat, loopPendulum, rotatePt, smooth, sum } from "../../../../animation/engine/physics.mjs";
import { createUserSpaceMask, wrapPivot } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5400;

// The door turns on its left hinge, and the hand stays on its free edge.
const DOOR_HINGE = [187, 502];
const DOOR_GRIP = [338, 466];
const PELVIS = [470, 585];
const NECK = [493, 396];
const EYE = [524.5, 352.5];
const SHOULDER = [526, 424];
const BACK_TOE = [392, 822];
const BACK_ANKLE = [368, 780];
const SPEECH_TOP_PIVOT = [1159, 329];

/** Points at most 16 units apart, so that an outline can bend. */
const dense = (polygon) =>
  polygon.flatMap(([x, y], i) => {
    const [a, b] = polygon[(i + 1) % polygon.length];
    const n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / 16));
    return Array.from({ length: n }, (_, k) => [Number((x + ((a - x) * k) / n).toFixed(1)), Number((y + ((b - y) * k) / n).toFixed(1))]);
  });

// The visitor is one drawing, so no knee, hip or neck can open. Only the arm with the portfolio is its own piece.
const POLY_VISITOR = dense([
  [314, 440], [343, 440], [344.5, 445.2], [353.5, 448], [368, 436], [420, 392], [440, 384], [462, 383.5], [474.5, 383], [478, 391], [505, 391],
  [515, 390.5], [532, 388], [538, 406],
  [526, 420], [512, 434], [510, 466], [466, 454], [434, 548], [464, 558], [466, 583], [508, 586], [536, 591], [580, 591], [580, 880],
  [440, 880], [353.4, 835], [353.4, 606], [394, 606], [394, 520], [368, 505], [353.4, 495.5], [346, 487.3], [343.7, 485.3], [332.5, 490.5], [314, 491],
]);
const POLY_VISITOR_BASE_EXCLUDE = [
  [312, 438], [344, 438], [352, 442], [352, 388], [418, 388], [418, 280], [567, 280], [567, 384], [582, 384], [582, 882], [352, 882], [352, 493], [312, 493],
];
const POLY_HEAD = [
  [420, 282], [565, 282], [565, 388], [532, 388], [515, 390.5], [505, 391], [478, 391], [474.5, 383], [462, 383.5], [440, 384], [420, 392],
];
const POLY_ARM = dense([
  [538, 406], [580, 406], [580, 591], [536, 591], [508, 586], [466, 583], [464, 558], [434, 548], [466, 454], [510, 466], [512, 434], [526, 420],
]);

// The hand and the cuff, which lie in front of the door.
const HAND_OCCLUDER = [
  [318, 447], [330, 443], [343, 444], [354, 452], [374, 450], [374, 488], [355, 491], [343, 486], [332, 489], [318, 484],
];
const DOOR_OCCLUDER = [
  [192, 207], [345, 141], [351, 141], [351, 866], [192, 788],
];
const FREE_ARM_OCCLUDER = [
  [532, 412],
  [546, 424],
  [564, 480],
  [564, 522],
  [544, 566],
  [532, 582],
  [470, 578],
  [468, 554],
  [444, 544],
  [472, 464],
  [512, 474],
  [516, 438],
];

const SPEECH_TOP_OCCLUDER = [
  [1112, 336],
  [1209, 332],
  [1211, 404],
  [1182, 414],
  [1152, 419],
  [1140, 440],
  [1132, 421],
  [1110, 416],
];
const TOP_SHEET_OCCLUDER = [
  [1085, 570],
  [1159, 562],
  [1167, 580],
  [1177, 608],
  [1184, 640],
  [1183, 645],
  [1085, 648],
];

const boxOf = (text) => {
  const box = [1e9, 1e9, -1e9, -1e9];
  text.match(/-?\d*\.?\d+/g).forEach((n, i) => {
    box[i & 1] = Math.min(box[i & 1], n);
    box[2 + (i & 1)] = Math.max(box[2 + (i & 1)], n);
  });
  return box;
};
const cutOf = (stage, holder) => stage.svg.querySelector(`[id="${holder.getAttribute("clip-path").slice(5, -1)}"] polygon`).getAttribute("points");

/** Black shapes that go along with the joints: `[pivot, tracks, polygons, ...children]`. */
function solid(ctx, doc, [pivot, tracks, polygons, ...children]) {
  const { outer, mover, inner } = wrapPivot("solid", pivot, [], doc);
  for (const polygon of polygons) {
    const node = doc.createElementNS(SVG_NS, "polygon");
    node.setAttribute("points", polygon.join(" "));
    node.setAttribute("fill", "#000000");
    inner.append(node);
  }
  inner.append(...children.map((child) => solid(ctx, doc, child)));
  move(ctx, mover, tracks);
  return outer;
}

/** Hide `nodes`, which are neighbours, where the solids are, in light and in dark. Returns the polygons. */
function behind(stage, ctx, nodes, ...solids) {
  const made = createUserSpaceMask(stage);
  if (!made || !nodes.length) return [];
  made.mask.append(...solids.map((tree) => solid(ctx, made.doc, tree)));
  const holder = made.doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${made.id})`);
  nodes[0].parentNode.insertBefore(holder, nodes[0]);
  holder.append(...nodes);
  // A mask costs what it covers, so it covers only the cuts that it hides, with room to move.
  const cuts = [...holder.querySelectorAll("[clip-path]")].map((node) => cutOf(stage, node));
  if (cuts.length && !holder.querySelector('[data-actor="base"]')) {
    const [x0, y0, x1, y1] = boxOf(cuts.join(" "));
    Object.entries({ x: x0 - 160, y: y0 - 160, width: x1 - x0 + 320, height: y1 - y0 + 320 }).forEach(([name, value]) => made.mask.setAttribute(name, value));
  }
  return [...made.mask.querySelectorAll("polygon")];
}

/** Move every edge of a polygon out by `by`. */
function grown(polygon, by) {
  const n = polygon.length;
  const area = polygon.reduce((all, [x, y], i) => all + x * polygon[(i + 1) % n][1] - polygon[(i + 1) % n][0] * y, 0);
  const side = area > 0 ? 1 : -1;
  const normal = ([ax, ay], [bx, cy]) => {
    const len = Math.hypot(bx - ax, cy - ay) || 1;
    return [(side * (cy - ay)) / len, (side * (ax - bx)) / len];
  };
  return polygon.map((pt, i) => {
    const [a, b] = [normal(polygon[(i + n - 1) % n], pt), normal(pt, polygon[(i + 1) % n])];
    const [mx, my] = [a[0] + b[0], a[1] + b[1]];
    const k = by / Math.max(0.5, (mx * mx + my * my) / 2);
    return [Number((pt[0] + mx * k).toFixed(2)), Number((pt[1] + my * k).toFixed(2))];
  });
}

/** Each cut takes a hair more than the base gives up, so no soft edge shows between two parts at rest. */
const withOverlap = (cuts) =>
  cuts.map((cut) => (cut.polygon ? { ...cut, polygon: grown(cut.polygon, 0.6), baseExcludePolygon: cut.baseExcludePolygon ?? cut.polygon } : cut));

/** Each cut carries its whole island. Keep only the lines near the cut, so there is less to bend and to paint. */
function trimCuts(stage) {
  const lines = new Map();
  for (const { inner } of stage.frames?.values?.() ?? []) {
    for (const holder of inner.children) {
      if (!holder.hasAttribute("clip-path")) continue;
      const [x0, y0, x1, y1] = boxOf(cutOf(stage, holder));
      const path = holder.firstChild;
      const d = path.getAttribute("d");
      if (!lines.has(d)) lines.set(d, d.split(/(?=M )/).map((text) => [text, boxOf(text)]));
      path.setAttribute("d", lines.get(d).filter(([, b]) => b[0] < x1 + 60 && b[2] > x0 - 60 && b[1] < y1 + 60 && b[3] > y0 - 60).map(([text]) => text).join(""));
    }
  }
}

/** Several parts ask for the same pose in one frame. */
function once(solve) {
  let at;
  let pose;
  return (ms) => (ms === at ? pose : ((at = ms), (pose = solve(ms))));
}


export default {
  key: "ink/welcome-canvas",
  style: "ink",
  name: "welcome-canvas",
  id: "A14",
  title: "Room for your work",
  src: "artwork/welcome-canvas-v2.svg",
  format: "canvas",
  rung: 2,
  rungWhy:
    "The drawn door, visitor and clipped sheets carry the story. Two things are added: short strokes for the draft that the door lets in, and two strokes on the floor under the stepping foot. Both show only in motion.",
  means:
    "A visitor listens, gathers, and pushes the door wide. The head looks in first, then one foot steps over the threshold and the draft stirs the wall. The visitor stops to take it in, turns back to whoever waits outside and holds the work out towards the room. Then the visitor steps back and guides the door home.",
  says: "The visitor pushes the door wide, steps in to look, turns back to invite someone and guides the door home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The still drawing: the open door, the visitor, the wall sheets and the desk.",
  beats: [
    { at: 0, label: "The visitor waits in the doorway and listens" },
    { at: 620, label: "A breath in: knees soft, shoulders back, the hand tight on the door" },
    { at: 950, label: "The door swings wide and the head looks in first" },
    { at: 1460, label: "One foot steps over the threshold, and the draft stirs the wall" },
    { at: 1900, label: "A still moment with the chin up: all of this is ready" },
    { at: 2500, label: "The face snaps back to the hallway: come and see" },
    { at: 2800, label: "Weight back, the work held out towards the room, a small nod" },
    { at: 4800, label: "The foot steps back and the hand brings the door to its first angle" },
  ],
  rig: {
    actors: [
      {
        name: "door-ticks",
        islands: [26, 35],
        pivot: [152, 522],
        layer: "front",
      },
      {
        name: "welcome-ticks",
        islands: [29, 30],
        pivot: [586, 366],
        layer: "front",
      },
      {
        name: "speech-ticks",
        islands: [16, 18],
        pivot: [1258, 322],
        layer: "front",
      },
      {
        name: "desk-pencil",
        islands: [11],
        pivot: [1024, 596],
        parent: "desk-journal",
        layer: "back",
      },
    ],
    cuts: withOverlap([
      {
        name: "loose-sheet",
        fromIsland: 3,
        polygon: [
          [1164.5, 570],
          [1250, 566],
          [1250, 690],
          [1096, 690],
          [1096, 650.2],
          [1108, 648.6],
          [1122, 647.4],
          [1183, 645.8],
          [1186.4, 643],
          [1185.6, 638],
          [1179.2, 616],
          [1176, 604],
          [1168.6, 580],
        ],
        baseExcludePolygon: [
          [760, 520],
          [1260, 520],
          [1260, 700],
          [760, 700],
        ],
        attachPaths: [
          { d: "M 1170 577.5 L 1136 572.5", strokeWidth: 4.6 },
          { d: "M 1126 650.5 L 1090 642.5", strokeWidth: 4.6 },
          { d: "M 1178 604.5 L 1166 602", strokeWidth: 2.4 },
          { d: "M 1181 615 L 1168 613", strokeWidth: 2.4 },
        ],
        includeIslands: [54],
        pivot: [1112, 640],
        layer: "back",
      },
      {
        name: "desk-journal",
        fromIsland: 3,
        maskOutFromBase: false,
        polygon: [
          [760, 520],
          [1164.5, 520],
          [1164.5, 570],
          [1169, 580],
          [1176.4, 604],
          [1179.6, 616],
          [1186, 638],
          [1187, 643],
          [1184, 646.4],
          [1122, 648],
          [1108, 649.2],
          [1096, 650.8],
          [1096, 690],
          [760, 690],
        ],
        includeIslands: [20, 21, 22, 28, 32, 53, 57, 58, 63],
        pivot: [1010, 606],
        layer: "back",
      },
      {
        name: "door",
        fromIsland: 0,
        polygon: [
          [176, 130],
          [353.5, 130],
          [353.5, 449],
          [344.5, 445.2],
          [343, 440],
          [314, 440],
          [314, 491],
          [332.5, 490.5],
          [343.7, 485.3],
          [346, 487.3],
          [351.2, 494.7],
          [351.5, 600],
          [350.4, 700],
          [349.7, 882],
          [176, 882],
        ],
        baseExcludePolygon: [
          [174, 128],
          [355, 128],
          [355, 445],
          [342, 445],
          [342, 439],
          [312, 439],
          [312, 493],
          [355, 493],
          [355, 884],
          [174, 884],
        ],
        includeIslands: [
          5, 7, 8, 9, 12, 14, 23, 24, 44, 50, 92, 93, 101, 103, 105, 107, 112, 122,
          136, 139, 141, 144, 145,
        ],
        attachPaths: [
          { d: "M 331.7 436 L 330.3 496", strokeWidth: 3.2, strokeLinecap: "round" },
          { d: "M 348.7 436 L 347.6 496", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: DOOR_HINGE,
        layer: "back",
      },
      {
        name: "visitor",
        fromIsland: 0,
        polygon: POLY_VISITOR,
        baseExcludePolygon: POLY_VISITOR_BASE_EXCLUDE,
        includeIslands: [17, 31, 43, 51, 55, 79, 80, 82, 95, 99, 106, 113, 118, 133, 134, 135],
        pivot: PELVIS,
        layer: "front",
      },
      {
        name: "head",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: POLY_HEAD,
        includeIslands: [78],
        attachPaths: [
          { d: "M 476 389 L 478 398", strokeWidth: 7.2, strokeLinecap: "round" },
          { d: "M 510 386 L 508 396", strokeWidth: 7.2, strokeLinecap: "round" },
        ],
        pivot: NECK,
        layer: "front",
      },
      {
        name: "portfolio-arm",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: POLY_ARM,
        includeIslands: [45, 49, 64],
        pivot: SHOULDER,
        layer: "front",
      },
      {
        name: "wall-poster-left",
        fromIsland: 2,
        polygon: [
          [766, 293],
          [832, 293],
          [832, 311],
          [867, 311],
          [867, 293],
          [924, 293],
          [924, 494],
          [766, 494],
        ],
        baseExcludePolygon: [
          [764, 293],
          [832, 293],
          [832, 311],
          [867, 311],
          [867, 293],
          [926, 293],
          [926, 496],
          [764, 496],
        ],
        slotClip: [
          [735, 292],
          [950, 292],
          [950, 520],
          [735, 520],
        ],
        attachPaths: [
          { d: "M 830 298 L 869 299", strokeWidth: 5.2, strokeLinecap: "round" },
        ],
        includeIslands: [
          10, 36, 40, 41, 70, 77, 84, 87, 88, 89, 91, 98, 120, 124, 140,
        ],
        pivot: [849, 300],
        layer: "back",
      },
      {
        name: "wall-checklist",
        fromIsland: 2,
        polygon: [
          [928, 302],
          [984, 302],
          [984, 321],
          [1023, 321],
          [1023, 302],
          [1086, 302],
          [1086, 502],
          [928, 502],
        ],
        baseExcludePolygon: [
          [926, 302],
          [984, 302],
          [984, 321],
          [1023, 321],
          [1023, 302],
          [1088, 302],
          [1088, 504],
          [926, 504],
        ],
        slotClip: [
          [900, 301],
          [1118, 301],
          [1118, 525],
          [900, 525],
        ],
        attachPaths: [
          { d: "M 982 308 L 1025 309", strokeWidth: 5.2, strokeLinecap: "round" },
        ],
        includeIslands: [
          33, 34, 37, 42, 47, 48, 61, 114, 130, 137, 138, 142, 143,
        ],
        pivot: [1003, 310],
        layer: "back",
      },
      {
        name: "speech-note-top",
        fromIsland: 4,
        polygon: [
          [1098, 316],
          [1218, 316],
          [1218, 378],
          [1216, 408],
          [1184, 417],
          [1156, 452],
          [1098, 452],
        ],
        baseExcludePolygon: [
          [1094, 312],
          [1306, 312],
          [1306, 506],
          [1094, 506],
        ],
        includeIslands: [19, 25],
        pivot: SPEECH_TOP_PIVOT,
        layer: "front",
      },
      {
        name: "speech-note-bottom",
        fromIsland: 4,
        polygon: [
          [1218, 378],
          [1302, 378],
          [1302, 502],
          [1178, 502],
          [1178, 417],
          [1184, 417],
          [1216, 408],
        ],
        baseExcludePolygon: [
          [1094, 312],
          [1306, 312],
          [1306, 506],
          [1094, 506],
        ],
        attachPaths: [
          { d: "M 1185 418 L 1186 381 L 1218 383", strokeWidth: 5.4, strokeLinecap: "round", strokeLinejoin: "round" },
        ],
        includeIslands: [27, 39],
        pivot: [1222, 386],
        layer: "back",
      },
    ]),
    extras: [
      {
        // The side and the hem of the sweater, behind the arm and the portfolio.
        name: "sweater-side",
        d: "M 530 423 Q 549 448 549 496 Q 549 540 531 570 Q 506 578 478 568 M 524 572 L 521 595",
        strokeWidth: 7,
        strokeLinejoin: "round",
        pivot: [0, 0],
        layer: "front",
      },
      {
        // The heel of the back shoe, behind the door.
        name: "heel",
        d: "M 353 775 Q 345 790 353 807",
        strokeWidth: 8,
        strokeLinecap: "round",
        pivot: [0, 0],
        layer: "front",
      },
      {
        // The back of the trouser leg, behind the door.
        name: "cuff",
        d: "M 353 731 L 347 744 Q 344 754 353 760",
        strokeWidth: 6,
        strokeLinecap: "round",
        pivot: [0, 0],
        layer: "front",
      },
      {
        // The top of the door frame, behind the door.
        name: "lintel",
        d: "M 353 190.5 L 290 196.3 M 353 200 L 290 205.3",
        strokeWidth: 4,
        pivot: [0, 0],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    trimCuts(stage);
    /** Poses with the drawn pose at both ends. */
    const pose = (points, rest = 0) => flow([[0, rest], ...points, [DURATION, rest]]);

    // The door is heavy: a small draw, one push, a little coast, and a slow drift home.
    const open = pose([[620, -0.08], [1150, 1.07], [1420, 1], [3500, 0.95], [4800, -0.03], [5100, 0]]);
    const doorDeg = (ms) => -6 * open(ms);
    const doorSx = (ms) => 1 - 0.23 * open(ms);
    const doorSy = (ms) => Math.cos((doorDeg(ms) * Math.PI) / 180);
    const door = { rotate: doorDeg, skewX: doorDeg, scaleX: doorSx, scaleY: doorSy };
    move(ctx, "door", door);
    const onDoor = ([px, py], ms) => {
      const y = (py - DOOR_HINGE[1]) * doorSy(ms);
      const x = (px - DOOR_HINGE[0]) * doorSx(ms) + y * Math.tan((doorDeg(ms) * Math.PI) / 180);
      return rotatePt([DOOR_HINGE[0] + x, DOOR_HINGE[1] + y], DOOR_HINGE, doorDeg(ms));
    };

    // Weight: back and down, then over the foot that steps into the room, then back.
    const hipX = pose([[260, 0], [620, -9], [1150, 14], [1480, 34], [1950, 31], [2350, 28], [2800, -9], [3100, -7], [3480, -6], [3950, -4], [4500, 0]]);
    const hipY = pose([[260, 0], [620, 10], [1100, 0], [1270, -6], [1480, 10], [1760, -2], [2150, -5], [2500, 3], [2800, 6], [3400, 3], [3720, -5], [3950, 6], [4400, 0]]);
    const footX = pose([[1080, 0], [1460, 38], [3520, 38], [3920, 0]]);
    const footY = pose([[1080, 0], [1270, -34], [1460, 0], [3520, 0], [3720, -28], [3920, 0]]);
    const heel = pose([[1150, 0], [1520, 17], [2300, 14], [2800, 2], [3500, 5], [3950, 0]]);
    const lean = pose([[260, 0], [620, -5], [950, 6], [1220, 11], [1500, 9], [1850, 3], [2150, -2], [2400, 0], [2800, -8], [3100, -6], [3450, -5], [3900, 4], [4400, -1], [4800, 0]]);

    // The head leads: it looks in before the body does, and turns back before the body does.
    const peek = pose([[600, -4], [880, 15], [1150, 9], [1520, 10], [1950, 6], [2380, 0], [2520, -6], [3000, -11], [3450, -6], [3700, 4], [4200, 0]]);
    const look = pose([[300, 2], [600, 7], [900, 5], [1150, 1], [1450, 5], [1720, -12], [2080, -11], [2250, -3], [2400, 0], [2760, -6], [3000, 8], [3200, -2], [3450, -3], [3720, 5], [4300, -2], [4800, 0]]);
    const turn = pose([[2370, 1], [2500, -1], [3440, -1], [3570, 1]], 1);
    const eyeX = pose([[120, 0], [190, 4], [520, 4], [580, 0], [1500, 0], [1570, 3], [2230, 3], [2300, -12], [2370, -10], [2500, 0], [3300, 0], [3380, -12], [3440, -9], [3570, 0], [3900, -5], [4500, -5], [4700, 0]]);
    const eyeY = pose([[120, 0], [190, -2], [520, -2], [580, 0], [1500, 0], [1570, -5], [2200, -5], [2300, 0], [3600, 0], [3900, 5], [4500, 5], [4700, 0]]);
    const lid = (ms) => [430, 2390, 3420, 4520].reduce((all, at) => Math.max(all, ms < at || ms > at + 180 ? 0 : ms < at + 70 ? smooth((ms - at) / 70) : 1 - smooth((ms - at - 70) / 110)), 0);
    const [hair] = followChain((ms) => peek(ms) + 1.6 * lean(ms) + hipX(ms), { joints: 1, lag: 50, freq: 2.3, zeta: 0.3, duration: DURATION });
    const offer = pose([[260, 0], [620, 7], [1100, 5], [1500, -5], [1950, -7], [2180, -26], [2350, -21], [2760, -48], [3000, -42], [3250, -47], [3480, -40], [4120, 5], [4500, 0]]);

    const now = once((ms) => {
      const hand = onDoor(DOOR_GRIP, ms);
      const ankle = rotatePt(BACK_ANKLE, BACK_TOE, heel(ms));
      const s = turn(ms);
      return {
        lean: lean(ms), x: hipX(ms), y: hipY(ms), footX: footX(ms), footY: footY(ms), heel: heel(ms), ax: ankle[0] - BACK_ANKLE[0], ay: ankle[1] - BACK_ANKLE[1],
        look: look(ms), peek: peek(ms), hair: hair(ms), turn: (s < 0 ? -1 : 1) * Math.max(0.42, Math.abs(s)), eyeX: eyeX(ms), eyeY: eyeY(ms), lid: lid(ms),
        handX: hand[0] - DOOR_GRIP[0], handY: hand[1] - DOOR_GRIP[1], offer: offer(ms),
      };
    });
    const chest = (x, y, share, p) => {
      const [rx, ry] = rotatePt([x, y], PELVIS, p.lean * share);
      return [rx + p.x, ry + p.y];
    };

    const visitor = {
      prepare(x, y) {
        const onHand = y > 437 && y < 494 && x >= 311;
        if ((x < 344 && !onHand) || x > 600 || y > 890 || y < 376) return null;
        return {
          hand: x < 420 && y > 400 && y < 545 ? (1 - smooth((x - 350) / 64)) * (1 - smooth((y - 505) / 36)) : 0,
          chest: smooth((604 - y) / 76),
          // How far down a leg: 0 at the hip, 1 at the ankle. Then which leg.
          down: smooth((y - 586) / 224),
          front: smooth((x - (458 - (y - 600) * 0.17) + 6) / 12),
          shoe: x < 420 ? smooth((y - 766) / 14) : 0,
        };
      },
      move(d, x0, y0, ms) {
        const p = now(ms);
        let x = x0;
        let y = y0;
        if (y0 <= 586) [x, y] = chest(x, y, d.chest, p);
        else {
          const hip = chest(x, y, d.chest, p);
          const bendKnee = Math.sin(Math.PI * d.down) * -0.55 * p.footY;
          const front = [x + p.x * (1 - d.down) + p.footX * d.down + bendKnee, y + p.y * (1 - d.down) + p.footY * d.down];
          let back = [x + p.x * (1 - d.down) + p.ax * d.down, y + p.y * (1 - d.down) + p.ay * d.down];
          if (d.shoe) {
            const [sx, sy] = rotatePt([x, y], BACK_TOE, p.heel);
            back = [back[0] + (sx - back[0]) * d.shoe, back[1] + (sy - back[1]) * d.shoe];
          }
          const leg = [back[0] + (front[0] - back[0]) * d.front, back[1] + (front[1] - back[1]) * d.front];
          // The top of the trousers goes on with the sweater hem.
          const join = smooth((y0 - 586) / 24);
          x = hip[0] + (leg[0] - hip[0]) * join;
          y = hip[1] + (leg[1] - hip[1]) * join;
        }
        // The hand holds the door, and the sleeve stretches from the shoulder to it.
        if (d.hand) {
          x += (x0 + p.handX - x) * d.hand;
          y += (y0 + p.handY - y) * d.hand;
        }
        return [x, y];
      },
    };
    // The head turns as one flat piece about the neck: a mirror of it looks back at the hallway.
    const head = {
      prepare: (x, y) => ({ eye: Math.hypot(x - EYE[0], y - EYE[1]) < 9, hair: smooth((505 - x) / 40) * smooth((385 - y) / 34) }),
      move(d, x0, y0, ms) {
        const p = now(ms);
        let x = x0;
        let y = y0;
        if (d.eye) {
          x += p.eyeX;
          y = EYE[1] + (y - EYE[1]) * (1 - 0.9 * p.lid) + p.eyeY;
        }
        x += d.hair * p.hair * -0.7;
        x = NECK[0] + (x - NECK[0]) * p.turn;
        [x, y] = rotatePt([x, y], NECK, p.look);
        return chest(x + 0.2 * p.peek, y, 1, p);
      },
    };
    const arm = {
      prepare: (x, y) => ({ swing: smooth((y - 404) / 56), chest: smooth((604 - y) / 76) }),
      move(d, x, y, ms) {
        const p = now(ms);
        const [sx, sy] = rotatePt([x, y], SHOULDER, p.offer * d.swing);
        return chest(sx, sy, d.chest, p);
      },
    };

    // The draft goes across the room from left to right, and the free end of each sheet is late.
    const draft = (at, peak, period) => {
      const sway = (ms) => loopPendulum(ms, { peak, period, decay: 0.5, at, dur: 5080 - at });
      return { rotate: sway, skewX: (ms) => -0.7 * sway(ms - 120) };
    };
    move(ctx, "wall-poster-left", draft(1180, 8, 900));
    move(ctx, "wall-checklist", draft(1300, 7, 860));
    const speechTop = draft(1420, -8, 800);
    move(ctx, "speech-note-top", speechTop);
    move(ctx, "speech-note-bottom", draft(1500, -9, 740));
    const gusty = { at: 1500, out: 420, hold: 160, back: 1500 };
    move(ctx, "loose-sheet", {
      x: (ms) => loopBeat(ms, { ...gusty, amp: 12 }),
      y: (ms) => loopBeat(ms, { ...gusty, amp: -10 }),
      rotate: sum((ms) => loopBeat(ms, { ...gusty, amp: -9 }), (ms) => loopPendulum(ms, { peak: -3, period: 560, decay: 0.5, at: 2000, dur: 2400 })),
    });
    const pencil = loopArc(-12, 4.5, { bow: 2.5, at: 1700, out: 900, hold: 520, back: 1200 });
    move(ctx, "desk-pencil", { ...pencil, rotate: (ms) => loopBeat(ms, { at: 1700, out: 900, hold: 520, back: 1200, amp: -6 }) });
    const tick = (dx, dy, at) => ({ ...loopArc(dx, dy, { bow: -3, at, out: 420, hold: 300, back: 900 }) });
    move(ctx, "speech-ticks", tick(12, -9, 1500));
    move(ctx, "door-ticks", tick(-14, -5, 850));
    // The marks of surprise stay with the face, and are gone while it looks back.
    const surprise = loopArc(10, -8, { bow: -3, at: 1560, out: 200, hold: 240, back: 400 });
    move(ctx, "welcome-ticks", {
      x: (ms) => surprise.x(ms) + hipX(ms) + peek(ms) + 3 * lean(ms),
      y: (ms) => surprise.y(ms) + hipY(ms),
      opacity: pose([[2180, 1], [2360, 0], [3560, 0], [3900, 1]], 1),
    });

    if (stage.layers) {
      if (stage.layers) particles(stage, ctx, { count: 9, preset: "gust", origin: [668, 390], spread: [40, 250], birth: 1000, life: 620, duration: DURATION, seed: 7 });
      if (stage.layers) particles(stage, ctx, { count: 5, preset: "gust", origin: [1085, 255], spread: [200, 40], birth: 1350, life: 560, duration: DURATION, seed: 3 });
      if (stage.layers) mountContactShadow(stage, ctx, { at: [500, 868], width: 130, strokes: 2, travel: footX, lift: (ms) => -footY(ms) / 34 });
    }

    // What lies in front hides what lies behind.
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const still = [[0, 0], {}];
    const free = dense(FREE_ARM_OCCLUDER);
    const extras = [];
    if (node("visitor")) {
      extras.push(ctx.extra("sweater-side"), ctx.extra("heel"), ctx.extra("cuff"));
      const made = behind(stage, ctx, [node("visitor"), node("sweater-side")], [...still, [free]]);
      bend(stage, ctx, "portfolio-arm", [arm], made);
      behind(stage, ctx, [node("lintel")], [DOOR_HINGE, door, [DOOR_OCCLUDER]]);
      behind(stage, ctx, [node("heel"), node("cuff")], [DOOR_HINGE, door, [DOOR_OCCLUDER.map(([x, y]) => [x === 351 ? 357 : x, y])]]);
      behind(stage, ctx, [node("door")], [[0, 0], { x: (ms) => now(ms).handX, y: (ms) => now(ms).handY }, [HAND_OCCLUDER]]);
      behind(stage, ctx, [node("loose-sheet")], [...still, [TOP_SHEET_OCCLUDER]]);
      behind(stage, ctx, [node("speech-note-bottom")], [SPEECH_TOP_PIVOT, speechTop, [SPEECH_TOP_OCCLUDER]]);
    }
    bend(stage, ctx, "visitor", [visitor], extras);
    bend(stage, ctx, "head", [head]);
  },
};
