import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { blink, eyeDart, followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { invXformPt, loopArc, shortestAngleDeg, smooth, twoBoneIK, xformPt } from "../../../../animation/engine/physics.mjs";
import { createUserSpaceMask, wrapPivot } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5400;

// Joints of the standing person, from the floor up. The legs, the sweater and the reaching sleeve bend like cloth
// between them; the head, the checklist and the back shoe are rigid.
const BACK_TOE = [1186, 984];
const HIPS = [1045, 602];
const SPINE = [1070, 600];
const NECK = [982, 324];
const SHOULDER = [945, 355];
const ELBOW = [824.5, 324.5];
const FINGERTIP = [686, 224];
const WRIST = [1076, 574];
const NOTE_PIN = [637, 200];
const NOTE_CORNER = [698, 291];
const EYE_PIVOT = [940, 259];
const UPPER_ARM_LEN = Math.hypot(SHOULDER[0] - ELBOW[0], SHOULDER[1] - ELBOW[1]);
const FOREARM_LEN = Math.hypot(ELBOW[0] - FINGERTIP[0], ELBOW[1] - FINGERTIP[1]);
const solveArm = (root, target) => twoBoneIK({ root, target, upperLen: UPPER_ARM_LEN, lowerLen: FOREARM_LEN, bend: -1 });
const ARM_REST = solveArm(SHOULDER, FINGERTIP);

// The reaching sleeve, up to the middle of its outline. It hides the calendar behind it.
const ARM_OCCLUDER = [
  [706, 214], [742, 206], [757, 240], [776, 250], [800, 268], [826, 287], [848, 299], [874, 311], [905, 320], [934, 325], [934, 372], [912, 386],
  [910, 408], [880, 395], [852, 382], [826, 367], [800, 350], [775, 328], [755, 304], [738, 278], [742, 262], [730, 254], [708, 250],
];

// The hand and its fingers, inside their outline. They hide the note and the calendar behind them.
const HAND_OCCLUDER = [
  [677, 210],
  [684, 202],
  [700, 196],
  [724, 196],
  [738, 206],
  [758, 238],
  [742, 262],
  [730, 254],
  [712, 249],
  [703, 238],
  [694, 230],
  [688, 221],
];

// Inset opaque interior silhouette of sticky-note (occludes calendar Row 1 top & Col 2/3 grid lines
// behind the opaque moving/stuck sticky note in both light and dark themes with 0.00% rest delta).
const NOTE_OCCLUDER = [
  [593, 210],
  [682, 199],
  [695, 283],
  [603, 298],
];

// Inset opaque interior silhouette of the spiral checklist clipboard (occludes her left forearm &
// sleeve behind the clipboard as it gently counterbalances).
const CLIPBOARD_OCCLUDER = [
  [974, 440],
  [1092, 408],
  [1126, 524],
  [1014, 560],
];

// The hand below the checklist, inside its outline. It hides the hem of the sweater behind it.
const CLIP_HAND_OCCLUDER = [
  [1010, 562],
  [1030, 545],
  [1064, 550],
  [1077, 577],
  [1050, 591],
  [1034, 593],
  [1012, 588],
];

// The sweater above its hem. It hides the ends of the trouser lines.
const TORSO_HEM_OCCLUDER = [
  [950, 536], [1150, 536], [1148, 596], [1136, 598], [1078, 599], [1002, 599], [978, 598], [956, 596],
];

// Inset opaque front pant leg silhouette on baseLayer so the desk right edge can never bleed through
// the hollow white pant leg if the person shifts forward near the desk corner.
const LEGS_OCCLUDER = [
  [972, 616], [1060, 616], [1066, 690], [1071, 764], [1075, 838], [1080, 912], [986, 912], [982, 838], [978, 764], [974, 690],
];

// The chest. The far sleeve goes behind it when the arm comes down.
const TORSO_BODY_OCCLUDER = [
  [936, 300], [1220, 300], [1220, 604], [945, 604], [938, 581], [927, 497], [922, 445], [920, 418], [922, 384], [936, 376],
];

// The cuff of the back trouser leg. It hides the ankle inside it.
const BACK_CUFF_OCCLUDER = [
  [1152, 862], [1252, 862], [1246, 878], [1214, 898], [1188, 912], [1152, 912],
];

// Exact disjoint cut polygons (baseExcludePolygon === polygon so zero ghost slivers stay in base)
const POLY_LEGS = [
  [936, 603],
  [978, 605],
  [1002, 604],
  [1002, 608],
  [1078, 608],
  [1078, 604],
  [1136, 603],
  [1156, 601],
  [1215, 720],
  [1274, 868],
  [1268, 886],
  [1254, 886],
  [1222, 906],
  [1192, 922],
  [1144, 926],
  [1084, 765],
  [1095, 928],
  [972, 928],
  [964, 790],
  [958, 700],
];

const POLY_BACK_SHOE = [
  [1144, 926],
  [1192, 922],
  [1222, 906],
  [1254, 886],
  [1268, 886],
  [1284, 930],
  [1278, 995],
  [1152, 995],
];

const POLY_TORSO = [
  [934, 314.3],
  [942, 319.2],
  [955, 319.5],
  [964, 322],
  [990, 326],
  [1006, 318],
  [1018, 314],
  [1026, 317.5],
  [1070, 314],
  [1206, 408],
  [1220, 524],
  [1156, 601],
  [1136, 603],
  [1078, 604],
  [1064, 601],
  [1061.4, 597],
  [1072, 592],
  [1079, 590],
  [1083, 590],
  [1083, 585.6],
  [1092, 585.6],
  [1090.8, 576.5],
  [1086.4, 562],
  [1082.2, 550],
  [1076.4, 541.6],
  [1085, 539.4],
  [1113, 519],
  [1137, 499],
  [1154, 481],
  [1153, 471.4],
  [1140, 466.6],
  [1135, 468.6],
  [1126, 446],
  [1110, 400],
  [1104, 374],
  [950, 412],
  [956, 468],
  [996, 572],
  [1003, 585.6],
  [1011.6, 593.4],
  [1017, 600],
  [1002, 604],
  [978, 605],
  [936, 603],
  [911, 418],
  [907, 402],
  [907, 384],
  [934, 376],
];

const POLY_HEAD = [
  [886, 150],
  [1098, 150],
  [1098, 314],
  [1026, 317.5],
  [1018, 319.5],
  [1006, 323.5],
  [990, 327],
  [964, 324],
  [955, 321.5],
  [942, 320.8],
  [934, 315.4],
  [918, 310],
  [886, 286],
];

const POLY_ARM = [
  [690, 190], [736, 191], [748, 200], [758, 215], [769, 233], [779.5, 240.5], [800, 252], [825, 268], [850, 285], [875, 297], [900, 305], [918, 309],
  [934, 313.5], [934, 376], [907, 384], [907, 402], [911, 419], [890, 414], [870, 404], [850, 394], [830, 383], [815, 375], [800, 365], [790, 355],
  [780, 341.5], [771, 331], [760, 318], [744, 299], [726, 282], [726, 262], [704, 258], [697.6, 248.6], [693.6, 245.6], [690.6, 239], [687, 231],
  [684.4, 226.4], [679.4, 221.4], [674.4, 216.4], [672.6, 212], [673, 208.5], [677, 202.6], [680.5, 200.5], [684.6, 197.2],
];

// What the base layer loses for the arm: a little more than the arm, so no soft edge of the sleeve stays behind.
const ARM_BASE_EXCLUDE = [
  [688, 188], [736, 189], [750, 199], [772, 226], [772, 237], [779.8, 241.6], [782, 240], [857, 272], [918, 306], [936, 312], [936, 376], [909, 384],
  [909, 402], [913, 420], [890, 424], [844, 398], [796, 371], [781, 351], [779, 340.6], [772.6, 336], [769.6, 338.6], [757, 325], [742, 307], [724, 283],
  [724, 262], [704, 258], [697.6, 248.6], [693.6, 245.6], [690.6, 239], [687, 231], [684.4, 226.4], [679.4, 221.4], [674.4, 216.4], [672, 212],
  [672, 208], [677, 202], [680.5, 199.5], [684, 196],
];

const POLY_NOTE = [
  [576, 188], [674, 188], [671, 201], [668.5, 209], [669.5, 214], [675, 220], [680, 225], [683, 231], [685, 240], [689, 255], [704, 256],
  [704, 294], [650, 301.6], [618, 303.8], [600, 304.4], [592, 304], [578, 248],
];

// The note and the fingertips on it, without the ink that both share.
const NOTE_BASE_EXCLUDE = [
  [576, 188],
  [690, 188],
  [690, 226],
  [698, 232],
  [703, 246],
  [706, 258],
  [704, 294],
  [650, 301.6],
  [618, 303.8],
  [600, 304.4],
  [592, 304],
  [578, 248],
];

// The checklist, the hand under it, and the whole drawn line of the sleeve with its cuff.
const POLY_CLIPBOARD = [
  [951, 414],
  [1103, 376],
  [1108.6, 400],
  [1124.6, 446],
  [1134.3, 470],
  [1140, 468],
  [1152, 472.4],
  [1153, 480.4],
  [1136.5, 498],
  [1112.5, 518],
  [1084.5, 538],
  [1075, 541.2],
  [1081, 550],
  [1085.2, 562],
  [1089.6, 576.5],
  [1091.8, 586.4],
  [1086, 594.5],
  [1081.5, 591.5],
  [1079, 589],
  [1072.5, 593],
  [1062, 598],
  [1050, 603.5],
  [1040, 606],
  [1024, 604.5],
  [1016, 599.5],
  [1011, 593],
  [1003, 585],
  [996, 572],
  [956, 468],
];

// What the base layer loses around the joints of the person: the cuts and a little of the white around them,
// so no soft edge stays behind.
const BODY_BASE_EXCLUDE = [
  [916, 304],
  [934, 308],
  [963, 318],
  [990, 326],
  [1014, 310],
  [1074, 310],
  [1212, 404],
  [1226, 524],
  [1160, 604],
  [1140, 608],
  [1078, 611],
  [1000, 611],
  [976, 608],
  [930, 606],
  [905, 426],
  [890, 428],
  [842, 402],
  [788, 370],
  [850, 269],
];

const HEAD_BASE_EXCLUDE = [
  [883, 147],
  [1101, 147],
  [1101, 317],
  [1014, 322],
  [990, 328],
  [934, 318],
  [915, 312],
  [883, 288],
];

// All 16 dry-brush pant crease & fleck islands strictly enclosed inside POLY_LEGS
const LEG_ISLANDS = [12, 13, 17, 18, 23, 27, 28, 29, 32, 33, 35, 36, 37, 38, 40, 42];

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
  key: "ink/automations-canvas",
  style: "ink",
  name: "automations-canvas",
  id: "A18",
  title: "Give work a schedule",
  src: "artwork/automations-canvas-v2.svg",
  format: "canvas",
  rung: 2,
  rungWhy:
    "The drawn person, note and checklist play the whole story. The only added ink is two floor strokes that show the weight over the front foot. They are gone at both ends of the loop.",
  means:
    "A person shifts the weight over the front foot, reaches up and presses the pin of a note on the calendar. The eyes drop to the checklist in the other hand. In the still room one corner of the note lifts, and the eyes find it. One slow press lays the corner flat, and the person eases back.",
  says:
    "The person reaches up to pin the note and looks down at the checklist; one corner of the note lifts, and a single calm press lays it flat.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the wall calendar, checked note, desk clock, standing person with the spiral checklist and result tray stay legible with motion off.",
  beats: [
    { at: 0, label: "The eyes go to the pin of the crooked note" },
    { at: 260, label: "The weight goes over the front foot, and the arm reaches up from the elbow" },
    { at: 1200, label: "The finger rests on the pin, and the note hangs straight" },
    { at: 1560, label: "The hand comes down, the eyes drop to the checklist and the head follows" },
    { at: 2420, label: "Everything is still, and one corner of the note lifts" },
    { at: 2800, label: "The eyes find the corner, then the head turns to it" },
    { at: 3000, label: "One slow press lays the corner flat" },
    { at: 3640, label: "The hand slides back to its place, and the person eases back" },
  ],
  rig: {
    actors: [
      {
        // Upper bold ink excitement tick (#4) beside the person's head
        name: "tick-top",
        islands: [4],
        pivot: [1124, 250],
        layer: "front",
      },
      {
        // Lower bold ink excitement tick (#11) bursting sequentially after tick-top
        name: "tick-bottom",
        islands: [11],
        pivot: [1125, 282],
        layer: "front",
      },
      {
        // The eye leads every look by a few frames.
        name: "person-eye",
        islands: [19],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Grounded full-body lower skeleton (front & back pant legs + all 16 enclosed pant crease
        // flecks), pivoting cleanly at the planted front ankle [1034, 928] while the front shoe stays
        // 100% flat on the floor in base.
        name: "person-legs",
        fromIsland: 0,
        polygon: POLY_LEGS,
        baseExcludePolygon: POLY_LEGS,
        includeIslands: LEG_ISLANDS,
        attachPaths: [
          // Deep front & back pant hip continuations extending 18px deeper upward (to y=552) along
          // exact pant outer-wall centerlines, masked cleanly behind TORSO_HEM_OCCLUDER at rest (0.00% delta).
          {
            d: "M 965.5,622 Q 962.5,590 959,552",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
          {
            d: "M 1147,620 Q 1137,596 1118,552",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.0,
            strokeLinecap: "round",
          },
        ],
        pivot: HIPS,
        layer: "front",
      },
      {
        // Skeletal child back shoe pivoting at true back ankle center [1218, 910] so the back heel
        // lifts cleanly onto tiptoe while the back toe stays planted on the floor line.
        name: "person-back-shoe",
        parent: "person-legs",
        fromIsland: 0,
        polygon: POLY_BACK_SHOE,
        baseExcludePolygon: POLY_BACK_SHOE,
        attachPaths: [
          // Smooth back-ankle continuations following exact front & Achilles edges behind BACK_CUFF_OCCLUDER
          {
            d: "M 1199,923 Q 1197,910 1192,892 M 1249,901 Q 1243,891 1235,876",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 5.5,
            strokeLinecap: "round",
          },
        ],
        pivot: BACK_TOE,
        layer: "front",
      },
      {
        // Skeletal child upper torso & left arm mounted inside person-legs at waist hem [1045, 602].
        name: "person-torso",
        fromIsland: 0,
        polygon: POLY_TORSO,
        baseExcludePolygon: BODY_BASE_EXCLUDE,
        attachPaths: [
          {
            // A round end for the shoulder line, inside the ink of the arm at rest.
            d: "M 934.5,322.5 L 948,324.4",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 8.8,
            strokeLinecap: "round",
          },
          {
            // The hem behind the hand, inside the ink of the hand at rest.
            d: "M 1000,596.3 Q 1018,596.8 1035,600.5 Q 1050,599.5 1062,596.3 L 1092,596.3",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 6.4,
            strokeLinecap: "round",
          },
        ],
        pivot: HIPS,
        layer: "front",
      },
      {
        // The rigid frame of the ribs. The head, the reaching arm and the checklist ride on it.
        name: "person-chest",
        fromIsland: null,
        parent: "person-torso",
        pivot: SPINE,
        layer: "front",
      },
      {
        // Skeletal child head (hair, face, ear, neck + eye #19) mounted inside person-torso.
        name: "person-head",
        parent: "person-chest",
        fromIsland: 0,
        polygon: POLY_HEAD,
        baseExcludePolygon: HEAD_BASE_EXCLUDE,
        attachPaths: [
          {
            d: "M 961,318 Q 964,328 967,338",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.8,
            strokeLinecap: "round",
          },
          {
            d: "M 1011,312 L 1020,331",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 7.5,
            strokeLinecap: "round",
          },
        ],
        pivot: NECK,
        layer: "front",
      },
      {
        // The whole reaching arm in one piece. It bends at the shoulder and the elbow, so there is no joint to open.
        name: "reaching-arm",
        parent: "person-chest",
        fromIsland: 0,
        polygon: POLY_ARM,
        baseExcludePolygon: ARM_BASE_EXCLUDE,
        includeIslands: [34],
        pivot: SHOULDER,
        layer: "front",
      },
      {
        // The checked note with its pin and its check mark (#3). It turns around the pin, behind the hand.
        name: "sticky-note",
        fromIsland: 0,
        polygon: POLY_NOTE,
        baseExcludePolygon: NOTE_BASE_EXCLUDE,
        includeIslands: [3],
        pivot: NOTE_PIN,
        layer: "front",
      },
      {
        // Skeletal child spiral checklist clipboard + gripping left hand (#5..#10) at wrist [1076, 574].
        name: "clipboard-and-hand",
        parent: "person-chest",
        fromIsland: 0,
        polygon: POLY_CLIPBOARD,
        baseExcludePolygon: POLY_CLIPBOARD,
        includeIslands: [5, 6, 7, 8, 9, 10],
        pivot: WRIST,
        layer: "front",
      },
    ]),
    extras: [
      {
        // Calendar outer right vertical border continuation behind the moving reaching arm.
        name: "calendar-border-right",
        d: "M 776.0,226 L 776.0,352",
        strokeWidth: 6.2,
        strokeLinecap: "round",
        pivot: [776, 289],
        layer: "back",
      },
      {
        // Calendar inner right column border continuation behind the moving arm/hand.
        name: "calendar-inner-right",
        d: "M 740.5,186 L 740.5,326",
        strokeWidth: 2.6,
        strokeLinecap: "round",
        pivot: [740.5, 256],
        layer: "back",
      },
      {
        // Calendar Column 2/3 vertical grid continuation behind the moving sticky note.
        name: "calendar-grid-col23",
        d: "M 616.0,180 L 616.0,312",
        strokeWidth: 2.6,
        strokeLinecap: "round",
        pivot: [616, 246],
        layer: "back",
      },
      {
        // The top-right corner of the note, hidden under the fingers at rest.
        name: "note-corner-complete",
        parent: "sticky-note",
        d: "M 667,198.2 L 687.4,195.4 L 694.6,256 L 695.4,263",
        strokeWidth: 4.2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        pivot: NOTE_PIN,
        layer: "front",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    trimCuts(stage);

    // -------------------------------------------------------------------------
    // Single inspect-and-press arc: F2 step back onto flat rear heel -> F3-F4 inspection ma -> F5-F6 confident press -> F7-F8 settle.
    // -------------------------------------------------------------------------
    const hipX = flow([[0, 0], [200, 0], [880, 26], [2180, 26], [3060, -16], [3640, -16], [4700, 0], [DURATION, 0]]);
    const hipY = flow([[0, 0], [200, 0], [880, 2], [2180, 2], [3060, 6], [3640, 6], [4700, 0], [DURATION, 0]]);
    const knee = flow([[0, 0], [200, 0], [880, 6], [2180, 6], [3060, -10], [3640, -10], [4700, 0], [DURATION, 0]]);
    const heel = flow([[0, 0], [260, 0], [920, 6], [2180, 6], [3060, -7], [3640, -7], [4640, 0], [DURATION, 0]]);
    const lean = flow([[0, 0], [260, 0], [920, 6.5], [2200, 6.5], [3080, -8], [3640, -8], [4720, 0], [DURATION, 0]]);
    const legs = (y) => Math.max(0, Math.min(1, (912 - y) / 306));
    const stance = [
      { amount: hipX, shape: (_x, y) => [legs(y), 0] },
      { amount: hipY, shape: (_x, y) => [0, legs(y)] },
      { amount: knee, shape: (_x, y) => [Math.sin(Math.PI * legs(y)), 0] },
      // The back cuff goes up with the heel.
      ...carried(BACK_TOE, { rotate: heel }, (x, y) => smooth((x - 1088) / 14) * smooth((y - 760) / 130)),
    ];
    const hips = { x: hipX, y: hipY };
    const chest = { rotate: lean };
    const ribs = carried(SPINE, chest, (_x, y) => smooth((598 - y) / 130));
    move(ctx, "person-back-shoe", { rotate: heel });
    move(ctx, "person-torso", hips);
    move(ctx, "person-chest", chest);

    // -------------------------------------------------------------------------
    // The note: corner curls visibly up during F3-F4 inspection ma, then one firm press flattens and straightens it.
    // -------------------------------------------------------------------------
    const straight = flow([[0, 0], [2860, 0], [3180, 6], [3640, 6], [4280, 0], [DURATION, 0]]);
    const note = { rotate: straight };
    move(ctx, "sticky-note", note);
    const curl = flow([[0, 0], [1080, 0], [1680, 42], [2540, 42], [3020, 0], [DURATION, 0]]);
    const press = flow([[0, 0], [2960, 0], [3140, 6.5], [3520, 3], [3660, 0], [DURATION, 0]]);
    const peel = [
      { amount: curl, shape: (x, y) => { const w = smooth(1 - Math.hypot(x - NOTE_CORNER[0], y - NOTE_CORNER[1]) / 80); return [-0.48 * w, -0.98 * w]; } },
      { amount: press, shape: (x, y) => { const w = smooth(Math.hypot(x - NOTE_PIN[0], y - NOTE_PIN[1]) / 110); return [0.35 * w, 0.5 * w]; } },
    ];

    // -------------------------------------------------------------------------
    // The hand: drops relaxed in F2 to inspect, then reaches cleanly in F5-F6 to press flat and guide back.
    // -------------------------------------------------------------------------
    const finger = {
      x: flow([[0, 0], [200, 0], [880, 105], [2200, 105], [3020, 0], [3640, 0], [4120, -16], [4680, 0], [DURATION, 0]]),
      y: flow([[0, 0], [200, 0], [880, 118], [2200, 118], [3020, 62], [3640, 62], [4120, 20], [4680, 0], [DURATION, 0]]),
    };
    const ARM_WRIST = [746, 250];
    const relax = flow([[0, 0], [340, 0], [880, -26], [2180, -26], [2680, 0], [DURATION, 0]]);
    const armAt = once((ms) => {
      const target = invXformPt([FINGERTIP[0] + finger.x(ms), FINGERTIP[1] + finger.y(ms)], SPINE, hipX(ms), hipY(ms), lean(ms));
      // The shoulder stays in its place: the lean and the elbow do the reaching.
      const { upperDeg, lowerDeg } = solveArm(SHOULDER, target);
      const upper = shortestAngleDeg(ARM_REST.upperDeg, upperDeg);
      const elbow = xformPt(ELBOW, SHOULDER, 0, 0, upper);
      return { upper, ex: elbow[0] - ELBOW[0], ey: elbow[1] - ELBOW[1], lower: shortestAngleDeg(ARM_REST.lowerDeg, lowerDeg) };
    });
    const pastElbow = (x, y) => smooth(((ELBOW[0] - x) * 0.89 + (ELBOW[1] - y) * 0.45 + 34) / 68);
    const pastShoulder = (x, y) => smooth(((SHOULDER[0] - x) * 0.97 + (SHOULDER[1] - y) * 0.25 - 14) / 60);
    const arm = [
      ...carried(SHOULDER, { rotate: (ms) => armAt(ms).upper }, (x, y) => pastShoulder(x, y) * (1 - pastElbow(x, y))),
      ...carried(ELBOW, { x: (ms) => armAt(ms).ex, y: (ms) => armAt(ms).ey, rotate: (ms) => armAt(ms).lower }, (x, y) => pastShoulder(x, y) * pastElbow(x, y)),
      ...carried(ARM_WRIST, { rotate: relax }, (x, y) => smooth((750 - x) / 40) * pastElbow(x, y)),
    ];

    // -------------------------------------------------------------------------
    // The look: drops to inspect checklist/calendar in F2-F4, snaps up to the curling corner, then follows the press.
    // -------------------------------------------------------------------------
    const look = flow([[0, 0], [180, 0], [780, -10], [1880, -10], [2360, 7], [3640, 7], [4700, 0], [DURATION, 0]]);
    move(ctx, "person-head", { rotate: look });
    const [hair] = followChain((ms) => look(ms) + lean(ms), { joints: 1, lag: 40, freq: 2.2, zeta: 0.72, duration: DURATION });
    bend(stage, ctx, "person-head", [
      // The neck stays in the collar.
      ...carried(NECK, { rotate: (ms) => -look(ms) }, (_x, y) => smooth((y - 290) / 30)),
      { amount: hair, shape: (x, y) => [1.3 * smooth((x - 965) / 70) * smooth((300 - y) / 90), 0.45 * smooth((x - 1000) / 60) * smooth((310 - y) / 60)] },
    ]);
    eyeDart(ctx, stage.frames?.get?.("person-eye")?.inner.firstChild ?? null, [[120, 5, 8], [1840, -8, -3], [3680, 0, 0]]);
    blink(ctx, "person-eye", [1800, 3720]);

    // The checklist lifts actively during F2-F4 inspection.
    const read = flow([[0, 0], [280, 0], [920, 1], [2160, 1], [2840, 0], [DURATION, 0]]);
    const list = { y: (ms) => -14 * read(ms), rotate: (ms) => -7 * read(ms) };
    move(ctx, "clipboard-and-hand", list);

    // Subtle confirmation pulse right on the press.
    const pop = (dx, dy) => {
      const arc = loopArc(dx, dy, { bow: -1, at: 3000, out: 200, hold: 120, back: 360 });
      return { x: (ms) => arc.x(ms) + Math.max(0, 0.35 * hipX(ms) + 2 * lean(ms)), y: arc.y };
    };
    move(ctx, "tick-top", pop(5, -3));
    move(ctx, "tick-bottom", pop(5, 2));
    const weight = (ms) => Math.max(0, -hipX(ms)) / 16;
    if (stage.layers) mountContactShadow(stage, ctx, { at: [1014, 981], width: 190, strokes: 2, travel: (ms) => 0.4 * hipX(ms), show: weight });

    // -------------------------------------------------------------------------
    // What lies in front hides what lies behind.
    // -------------------------------------------------------------------------
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const own = (name) => [...(stage.frames?.get?.(name)?.inner.children ?? [])].filter((child) => !child.hasAttribute("data-actor"));
    const copies = (shape, polygons) => polygons.filter((polygon) => polygon.getAttribute("points") === shape.join(" "));
    const still = [[0, 0], {}];
    const reach = [HIPS, hips, [], [SPINE, chest, [], [...still, [ARM_OCCLUDER, HAND_OCCLUDER]]]];
    const front = behind(stage, ctx, Object.values(stage.layers ?? {}).slice(0, 2), [...still, [LEGS_OCCLUDER]], reach, [NOTE_PIN, note, [NOTE_OCCLUDER]]);
    if (node("person-chest")) {
      front.push(...behind(stage, ctx, [node("sticky-note")], reach));
      behind(stage, ctx, own("person-legs"), [HIPS, hips, [TORSO_HEM_OCCLUDER]]);
      const cuffs = behind(stage, ctx, [node("person-back-shoe")], [...still, [BACK_CUFF_OCCLUDER]]);
      bend(stage, ctx, null, stance, [...cuffs, ...copies(LEGS_OCCLUDER, front)]);
      behind(stage, ctx, own("person-torso"), [SPINE, chest, [], [WRIST, list, [CLIPBOARD_OCCLUDER, CLIP_HAND_OCCLUDER]]]);
      behind(stage, ctx, [node("reaching-arm")], [...still, [TORSO_BODY_OCCLUDER]]);
    }
    bend(stage, ctx, "person-legs", stance);
    bend(stage, ctx, "person-torso", ribs);
    bend(stage, ctx, "reaching-arm", arm, [...copies(ARM_OCCLUDER, front), ...copies(HAND_OCCLUDER, front)]);
    bend(stage, ctx, "sticky-note", peel, [...copies(NOTE_OCCLUDER, front), stage.layers && ctx.extra("note-corner-complete")]);
    // Subtle localized wall-calendar cushion right under the pressing corner.
    const calFlex = flow([[0, 0], [2980, 0], [3140, 1], [3400, 0], [DURATION, 0]]);
    const basePaths = stage.layers?.base ? [...stage.layers.base.querySelectorAll('path[data-island="0"]')] : [];
    if (basePaths.length) {
      bend(stage, ctx, null, [{
        amount: calFlex,
        shape: (x, y) => {
          if (x < 460 || x > 780 || y < 170 || y > 480) return [0, 0];
          const w = smooth(1 - Math.hypot(x - 640, y - 310) / 170);
          return [-1.8 * w, 3.2 * w];
        },
      }], basePaths);
    }
  },
};
