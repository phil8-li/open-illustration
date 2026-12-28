import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { loopArc, loopPendulum, rotatePt, smooth } from "../../../../animation/engine/physics.mjs";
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
const ELBOW = [566, 520];
const BACK_TOE = [392, 822];
const BACK_ANKLE = [368, 780];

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
  [526, 420], [512, 434], [510, 466], [466, 454], [433, 550], [462.6, 561], [463, 566.4], [468, 569.8], [470, 574.4],
  [478.6, 579.2], [488, 579.8], [499, 577.4], [513, 582.8], [525, 586.8], [537, 589.6], [580, 589.6], [580, 880],
  [440, 880], [353.4, 835], [353.4, 606], [394, 606], [394, 520], [368, 505], [353.4, 495.5], [346, 487.3], [343.7, 485.3], [332.5, 490.5], [314, 491],
]);
const POLY_VISITOR_BASE_EXCLUDE = [
  [312, 438], [344, 438], [352, 442], [352, 388], [418, 388], [418, 280], [567, 280], [567, 384], [582, 384], [582, 882], [352, 882], [352, 493], [312, 493],
];
const POLY_HEAD = [
  [420, 282], [565, 282], [565, 388], [532, 388], [515, 390.5], [505, 391], [478, 391], [474.5, 383], [462, 383.5], [440, 384], [420, 392],
];
const POLY_ARM = dense([
  [538, 406], [580, 406], [580, 589.6], [537, 589.6], [525, 586.8], [513, 582.8], [499, 577.4], [488, 579.8], [478.6, 579.2],
  [470, 574.4], [468, 569.8], [463, 566.4], [462.6, 561], [433, 550], [466, 454], [510, 466], [512, 434], [526, 420],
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
    "The drawn door, visitor and wall sheets carry the story. The only added ink is two strokes on the floor under the stepping foot. They show only in motion.",
  means:
    "A visitor looks into the room and eases the door open. One foot steps over the threshold, and the eyes go up to the work on the wall. Then the eyes turn to whoever is watching, the head and the shoulder follow, and the arm with the portfolio opens from the elbow: come in. The visitor steps back and brings the door along.",
  says: "The visitor eases the door open, takes one step in, looks up at the work on the wall and opens an arm to invite someone in.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The still drawing: the open door, the visitor, the wall sheets and the desk.",
  beats: [
    { at: 0, label: "The visitor stands in the doorway and looks into the room" },
    { at: 560, label: "The hand eases the door open, and the air stirs the two sheets on the wall once" },
    { at: 1240, label: "One step in: the foot lands, and the weight follows it" },
    { at: 1860, label: "The eyes go up to the work on the wall, and the chin follows" },
    { at: 2340, label: "The eyes turn to whoever is watching, and the head and the shoulder follow" },
    { at: 2600, label: "The arm with the portfolio opens from the elbow: come in" },
    { at: 3540, label: "The arm comes back first, then the foot, then the door" },
    { at: 4760, label: "Quiet again in the doorway" },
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
    ],
    cuts: withOverlap([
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
    ]),
    extras: [
      {
        // The side and the hem of the sweater, behind the arm and the portfolio.
        name: "sweater-side",
        d: "M 530 423 Q 549 448 549 496 Q 549 540 531 570 Q 506 578 478 570.5 L 457 567.5 M 524 572 L 521 595",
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

    // The door is heavy: one slow push starting early for F2 clarity, and the same way home.
    const open = pose([[260, 0], [1160, 1], [3620, 1], [4700, 0]]);
    const doorDeg = (ms) => -8.5 * open(ms);
    const doorSx = (ms) => 1 - 0.155 * open(ms);
    const doorSy = (ms) => Math.cos((doorDeg(ms) * Math.PI) / 180);
    const door = { rotate: doorDeg, skewX: doorDeg, scaleX: doorSx, scaleY: doorSy };
    move(ctx, "door", door);
    const onDoor = ([px, py], ms) => {
      const y = (py - DOOR_HINGE[1]) * doorSy(ms);
      const x = (px - DOOR_HINGE[0]) * doorSx(ms) + y * Math.tan((doorDeg(ms) * Math.PI) / 180);
      return rotatePt([DOOR_HINGE[0] + x, DOOR_HINGE[1] + y], DOOR_HINGE, doorDeg(ms));
    };

    // Weight: gather back toward the door, then cohesive step with visible F3 foot lift and deep knee drop.
    const hipX = pose([[420, 0], [920, -5], [1080, -4], [1740, 16], [3580, 16], [4540, 0]]);
    const hipY = pose([[420, 0], [920, 5], [1280, 2], [1760, 10], [3580, 10], [4540, 0]]);
    const footX = pose([[1000, 0], [1580, 22], [3620, 22], [4260, 0]]);
    const footY = pose([[1000, 0], [1280, -28], [1580, 0], [3620, 0], [3940, -16], [4260, 0]]);
    const frontKnee = pose([[420, 0], [920, 8], [1300, 22], [1760, 20], [3580, 20], [4540, 0]]);
    const backKnee = pose([[1060, 0], [1740, 14], [3580, 14], [4480, 0]]);
    const heel = pose([[1140, 0], [1740, 13], [3580, 13], [4400, 0]]);
    const lean = pose([[420, 0], [960, -3.5], [1760, -2.5], [2480, -2.5], [3000, -5], [3560, -5], [4620, 0]]);

    // Gaze leads: greet the arriving guest at the threshold FIRST in F2, glance to the room/wall, then warmly back.
    const look = pose([[180, 0], [640, 12], [1040, 11], [1560, -4], [1980, -9], [2300, -8], [2820, 9], [3580, 9], [4620, 0]]);
    const round = pose([[160, 0], [620, 1.8], [1080, 1.5], [1640, 0], [2280, 0], [2780, 1.6], [3580, 1.6], [4480, 0]]);
    const eyeX = pose([[100, 0], [180, -10], [1060, -9], [1160, 4], [2240, 3], [2320, -10], [3620, -10], [3720, 0]]);
    const eyeY = pose([[100, 0], [180, 2], [1160, 2], [1260, -5], [2240, -5], [2320, 1], [3620, 1], [3720, 0]]);
    const lid = (ms) => [1080, 2240, 3620].reduce((all, at) => Math.max(all, ms < at || ms > at + 180 ? 0 : ms < at + 70 ? smooth((ms - at) / 70) : 1 - smooth((ms - at - 70) / 110)), 0);
    const [hair] = followChain((ms) => look(ms) + lean(ms), { joints: 1, lag: 50, freq: 2.2, zeta: 0.72, duration: DURATION });
    // Graceful bent-elbow editorial invite (not horizontal T-pose), with slight secondary portfolio follow-through.
    const upper = pose([[2060, 0], [2620, -26], [3500, -26], [4460, 0]]);
    const fore = pose([[2180, 0], [2740, -24], [3500, -24], [4380, 0]]);
    const [folioLag] = followChain((ms) => upper(ms) + fore(ms), { joints: 1, lag: 45, freq: 2.2, zeta: 0.72, duration: DURATION });

    const now = once((ms) => {
      const hand = onDoor(DOOR_GRIP, ms);
      const ankle = rotatePt(BACK_ANKLE, BACK_TOE, heel(ms));
      return {
        lean: lean(ms), x: hipX(ms), y: hipY(ms), footX: footX(ms), footY: footY(ms), frontKnee: frontKnee(ms), backKnee: backKnee(ms), heel: heel(ms), ax: ankle[0] - BACK_ANKLE[0], ay: ankle[1] - BACK_ANKLE[1],
        look: look(ms), round: round(ms), hair: hair(ms), eyeX: eyeX(ms), eyeY: eyeY(ms), lid: lid(ms),
        handX: hand[0] - DOOR_GRIP[0], handY: hand[1] - DOOR_GRIP[1], upper: upper(ms), fore: fore(ms), folioLag: folioLag(ms),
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
          hand: x < 440 && y > 390 && y < 545 ? (1 - smooth((x - 350) / 90)) * (1 - smooth((y - 505) / 36)) : 0,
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
          const kneeArc = Math.sin(Math.PI * d.down);
          const front = [x + p.x * (1 - d.down) + p.footX * d.down + kneeArc * p.frontKnee, y + p.y * (1 - d.down) + p.footY * d.down];
          let back = [x + p.x * (1 - d.down) + p.ax * d.down + kneeArc * p.backKnee, y + p.y * (1 - d.down) + p.ay * d.down];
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
        // The hand holds the door, and the whole sleeve shares the way to it.
        if (d.hand) {
          x += (x0 + p.handX - x) * d.hand;
          y += (y0 + p.handY - y) * d.hand;
        }
        return [x, y];
      },
    };
    // The head turns on the neck, which stays in the collar. To look round, the face goes a little to the front of the head.
    const head = {
      prepare: (x, y) => ({ eye: Math.hypot(x - EYE[0], y - EYE[1]) < 9, free: smooth((398 - y) / 26), hair: smooth((505 - x) / 40) * smooth((385 - y) / 34) }),
      move(d, x0, y0, ms) {
        const p = now(ms);
        let x = x0;
        let y = y0;
        if (d.eye) {
          x += p.eyeX;
          y = EYE[1] + (y - EYE[1]) * (1 - 0.9 * p.lid) + p.eyeY;
        }
        x += (d.hair * p.hair * -0.4 - 4 * p.round) * d.free;
        [x, y] = rotatePt([x, y], NECK, p.look * d.free);
        return chest(x, y, 1, p);
      },
    };
    const arm = {
      prepare: (x, y) => ({
        swing: smooth((y - 404) / 56),
        fore: smooth(((552 - x) * 0.9 + (y - 515) * 0.44 + 16) / 30),
        folio: smooth((548 - y) / 68) * smooth((512 - x) / 36),
        chest: smooth((604 - y) / 76),
      }),
      move(d, x, y, ms) {
        const p = now(ms);
        const lagged = d.folio ? rotatePt([x, y], [492, 548], -0.45 * p.folioLag * d.folio) : [x, y];
        const bent = rotatePt(lagged, ELBOW, p.fore * d.fore);
        const [sx, sy] = rotatePt(bent, SHOULDER, p.upper * d.swing);
        return chest(sx, sy, d.chest, p);
      },
    };

    // The door draft stirs both wall sheets clearly with responsive lower-edge billow.
    const stir = (at, peak, dur = 2200) => ({ rotate: (ms) => loopPendulum(ms, { peak, period: 900, decay: 0.42, at, dur }) });
    const posterTrack = stir(720, 8.0);
    const checkTrack = stir(860, 6.0);
    move(ctx, "wall-poster-left", posterTrack);
    move(ctx, "wall-checklist", checkTrack);
    const [posterLag] = followChain(posterTrack.rotate, { joints: 1, lag: 55, freq: 2.0, zeta: 0.70, duration: DURATION });
    const [checkLag] = followChain(checkTrack.rotate, { joints: 1, lag: 60, freq: 2.0, zeta: 0.70, duration: DURATION });
    bend(stage, ctx, "wall-poster-left", [{ amount: posterLag, shape: (_x, y) => [smooth((y - 310) / 180) ** 2 * 3.0, 0] }]);
    bend(stage, ctx, "wall-checklist", [{ amount: checkLag, shape: (_x, y) => [smooth((y - 310) / 180) ** 2 * 2.8, 0] }]);
    move(ctx, "door-ticks", loopArc(-6, -2, { bow: -1, at: 360, out: 260, hold: 160, back: 520 }));
    // The ticks go along with the head.
    move(ctx, "welcome-ticks", { x: (ms) => hipX(ms) + 4 * lean(ms), y: hipY });
    if (stage.layers) mountContactShadow(stage, ctx, { at: [500, 868], width: 120, strokes: 2, travel: footX, show: (ms) => (footX(ms) / 22) * Math.max(0, 1 + footY(ms) / 28) });

    // What lies in front hides what lies behind.
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const still = [[0, 0], {}];
    const free = dense(FREE_ARM_OCCLUDER);
    const extras = [];
    if (node("visitor")) {
      extras.push(ctx.extra("sweater-side"), ctx.extra("heel"), ctx.extra("cuff"));
      const made = behind(stage, ctx, [node("visitor"), node("sweater-side")], [...still, [free]]);
      if (stage.layers?.base) made.push(...behind(stage, ctx, [stage.layers.base], [...still, [free]]));
      bend(stage, ctx, "portfolio-arm", [arm], made);
      behind(stage, ctx, [node("lintel")], [DOOR_HINGE, door, [DOOR_OCCLUDER]]);
      behind(stage, ctx, [node("heel"), node("cuff")], [DOOR_HINGE, door, [DOOR_OCCLUDER.map(([x, y]) => [x === 351 ? 357 : x, y])]]);
      behind(stage, ctx, [node("door")], [[0, 0], { x: (ms) => now(ms).handX, y: (ms) => now(ms).handY }, [HAND_OCCLUDER]]);
    }
    bend(stage, ctx, "visitor", [visitor], extras);
    bend(stage, ctx, "head", [head]);
  },
};
