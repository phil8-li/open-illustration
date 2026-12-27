import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { blink, eyeDart, followChain, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { rotatePt, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { createUserSpaceMask, wrapPivot } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5200;
const DEG = Math.PI / 180;

// Joints of both people. Legs and sweaters bend like cloth between planted feet and a rigid chest; heads and hands ride
// on the chest. The colleague's supporting arm and her free hand stand on the table, so the body moves against them.
const PRESENTER_SPINE = [290, 552];
const PRESENTER_NECK = [316, 336];
const PRESENTER_CUFF = [404, 444];
const POINTING_CUFF = [414, 424];
const POINTING_TIP = [497, 376];
const PRESENTER_EYE = [363, 271];

const COLLEAGUE_SPINE = [1190, 548];
const COLLEAGUE_NECK = [1098, 384];
const COLLEAGUE_ELBOW = [1040, 548];
const COLLEAGUE_CHIN = [1052, 366];
const COLLEAGUE_WRIST = [1102, 590];
const COLLEAGUE_BUN = [1151, 284];
const COLLEAGUE_TAIL = [1163, 350];
const COLLEAGUE_EYE = [1053, 309];

const BUBBLE_LEFT_PIVOT = [664, 188];
const BUBBLE_RIGHT_PIVOT = [808, 236];

// Opaque interior silhouette strictly inside the left speech bubble so the hidden upper-left
// corner of `bubble-right` stays 100% masked at t=0 (0.00% restΔ) and emerges cleanly closed
// as both bubbles drift apart in light and dark themes.
const BUBBLE_LEFT_OCCLUDER = [
  [580, 126],
  [748, 114],
  [754, 178],
  [756, 222],
  [688, 229],
  [650, 262],
  [648, 233],
  [588, 236],
];

// Stationary tabletop & front-left table leg occluders for `presenter-lower` + `presenter-lower-shin`
// so dark trousers glide seamlessly behind the hollow white tabletop and front-left table leg with
// zero bleed-through and 0.00% restΔ.
const TABLE_LEFT_OCCLUDER = [
  [268, 687],
  [482, 556],
  [590, 556],
  [590, 720],
  [268, 715],
];
const TABLE_LEFT_LEG_OCCLUDER = [
  [293, 712],
  [314, 712],
  [314, 948],
  [293, 948],
];

// Theme-neutral opaque interior silhouette strictly inside the left presenter's hollow white
// sweater (masked on `presenter-lower`) so her solid-ink trousers never bleed inside her sweater
// hem as she leans forward over the worktable.
const PRESENTER_TORSO_OCCLUDER = [
  [208, 544],
  [367, 544],
  [371, 490],
  [298, 498],
  [220, 468],
];

// The right end of the table and its back leg. The trousers of the colleague pass behind them.
const TABLE_RIGHT_OCCLUDER = [
  [1040, 558], [1144, 598], [1128, 636], [1128, 864], [1040, 864],
];

// The colleague's sweater with its table-side sleeve, up to the middle of the outline.
const COLLEAGUE_SWEATER_OCCLUDER = [
  [1068, 432], [1071, 470], [1076, 500], [1084, 522], [1080, 543], [1074, 558], [1090, 574], [1110, 582], [1128, 594], [1140, 580], [1150, 566],
  [1186, 556], [1226, 536], [1214, 500], [1200, 462], [1183, 426], [1160, 390], [1128, 376], [1104, 392], [1086, 398],
];

// The supporting forearm with its fist, up to the middle of the outline. It hides the jaw and the rim of the table.
const SUPPORT_ARM_OCCLUDER = [
  [1000, 500], [1003, 462], [1012, 430], [1024, 416], [1024, 396], [1020, 378], [1026, 361], [1038, 351], [1048, 357], [1058, 362], [1067, 370],
  [1070, 384], [1064, 396], [1064, 410], [1066, 428], [1067, 470], [1067, 505], [1062, 530], [1050, 545], [1034, 551], [1016, 545], [1004, 526],
];

// The page in the hand of the presenter, up to the middle of its outline. It hides the box behind it.
const PAGE_OCCLUDER = [
  [507, 301], [566, 310], [626, 321], [606, 398], [585, 476], [524, 469], [466, 461], [486, 385],
];

// The pointing hand, inside its outline and up to the middle of the page edge. It hides the page behind it.
const POINTING_HAND_OCCLUDER = [
  [410, 407],
  [446, 379],
  [484, 369],
  [495, 370],
  [498, 376],
  [492, 384],
  [484, 389],
  [478.6, 410],
  [472, 434],
  [452, 446],
  [434, 451],
  [424, 440],
];

// The rolled sleeve of the presenter. The wrist of the pointing hand is hidden in it.
const PRESENTER_SLEEVE_OCCLUDER = [
  [300, 440],
  [396, 408],
  [405, 407],
  [423, 445],
  [426, 454],
  [392, 484],
  [300, 500],
];

// The free hand of the colleague, inside its outline. It hides the notebook corner behind it.
const NOTEBOOK_HAND_OCCLUDER = [
  [1024, 600],
  [1032, 585],
  [1052, 575],
  [1080, 571],
  [1108, 583],
  [1114, 596],
  [1100, 609],
  [1076, 607],
  [1060, 614],
  [1036, 611],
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
  key: "ink/chats-canvas",
  style: "ink",
  name: "chats-canvas",
  id: "A15",
  title: "Talk through the work",
  src: "artwork/chats-canvas-v2.svg",
  format: "canvas",
  rung: 2,
  rungWhy:
    "The two drawn people, one page and one notebook play the whole exchange, with speech bubbles that only follow whose turn it is. The one addition is a pair of floor strokes under the nearest foot of each person, which take the weight as they lean. They are gone at both ends of the loop.",
  means:
    "A presenter takes a breath and sweeps along two lines of a page. The colleague listens with her chin on her fist, glances at the notebook and finds the answer first. She lets go of her chin, leans in and taps the page in the middle of the next gesture. The presenter stops with the finger in the air while the page still flaps, then leans over the table to look, and nods. Both ease back, and the chin returns to the fist.",
  says:
    "The presenter explains two lines, the colleague finds the answer in the notebook and taps it in mid-sentence, and one look and a small nod settle it.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both people, the page, the speech bubbles, the notebook and the worktable stay legible with motion off.",
  beats: [
    { at: 0, label: "The presenter is in full flow; the colleague listens with her chin on her fist" },
    { at: 560, label: "A breath in, a lean forward, and the finger runs along the first line, then the next" },
    { at: 1540, label: "Her eyes drop to the notebook. Hang on..." },
    { at: 1760, label: "She lets go of her chin and leans in, just as the finger goes up for one more point" },
    { at: 2040, label: "Tap! Right here. The presenter stops in mid-gesture while the page still flaps" },
    { at: 2440, label: "The presenter leans over the table to look, and she looks up to check" },
    { at: 3160, label: "A blink, a small nod, and another: she is right" },
    { at: 3700, label: "Both ease back, and her chin finds her fist again" },
  ],
  rig: {
    actors: [
      {
        name: "presenter-eye",
        islands: [38],
        pivot: PRESENTER_EYE,
        parent: "presenter-head",
        layer: "front",
      },
      {
        name: "colleague-eye",
        islands: [40],
        pivot: COLLEAGUE_EYE,
        parent: "colleague-head",
        layer: "front",
      },
      {
        // Two quiet speech ticks beside the left presenter's face, mounted to her skeletal head.
        name: "presenter-ticks",
        islands: [14, 23],
        pivot: [443, 266],
        parent: "presenter-head",
        layer: "front",
      },
      {
        // Two quiet attentive ticks beside the right colleague's brow, mounted to her head.
        name: "colleague-ticks",
        islands: [15, 16],
        pivot: [980, 278],
        parent: "colleague-head",
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Left presenter's dark trousers (left leg + both upper thighs above the slanted tabletop rim),
        // anchored at planted ankles [245, 850] in `back` and masked behind the stationary tabletop.
        name: "presenter-lower",
        fromIsland: 0,
        polygon: [
          [174, 551],
          [378, 551],
          [378, 613],
          [263, 685],
          [263, 718],
          [238, 847],
          [130, 847],
          [130, 740],
        ],
        baseExcludePolygon: [
          [172, 550],
          [379, 550],
          [379, 613],
          [263, 685],
          [263, 718],
          [238, 847],
          [128, 847],
          [128, 740],
        ],
        includeIslands: [39, 43],
        attachPaths: [
          // Rest-hidden solid dark trouser fill tucked strictly behind the masked tabletop edge
          // so slight anticipation recoil never exposes a white gap along the table rim (0.00% restΔ).
          {
            d: "M 271 687 L 374 624 L 378 646 L 271 710 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: PRESENTER_SPINE,
        layer: "back",
      },
      {
        // Left presenter's lower right dark trouser shin below the tabletop and right of the
        // front-left table leg, moving in 100% lockstep with `presenter-lower` around [245, 850].
        name: "presenter-lower-shin",
        fromIsland: 0,
        polygon: [
          [315, 716],
          [384, 716],
          [384, 845],
          [315, 845],
        ],
        baseExcludePolygon: [
          [315, 718],
          [386, 718],
          [386, 845],
          [315, 845],
        ],
        includeIslands: [41],
        attachPaths: [
          // Rest-hidden solid dark trouser continuation strictly inside the masked table-leg &
          // tabletop-bottom zones so shifting right away from the table leg reveals solid pant ink.
          {
            d: "M 297 704 L 378 704 L 378 720 L 318 720 L 318 844 L 297 844 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: PRESENTER_SPINE,
        layer: "back",
      },
      {
        // Left presenter's torso and intact foreground rolled sleeve + cuff carved along her waist
        // hem (y=552), neck collar seam (y=334), and rolled cuff rim. Tracks exact waist shift of
        // `presenter-lower` with a smooth +6.4 deg waist lean and rest-hidden dark trouser tuck.
        name: "presenter-torso",
        fromIsland: 0,
        polygon: [
          [174, 336],
          [232, 330],
          [262, 326],
          [280, 322.5],
          [291.5, 322.5],
          [296, 331],
          [300, 334],
          [336, 332],
          [347.5, 329],
          [372, 328],
          [410, 380],
          [413, 398.5],
          [409.5, 411],
          [422.5, 436],
          [427, 446],
          [429, 456],
          [412, 482],
          [390, 492],
          [383, 498],
          [383, 524],
          [372, 552],
          [174, 552],
        ],
        baseExcludePolygon: [
          [172, 330],
          [376, 328],
          [412, 378],
          [412, 406],
          [430, 442],
          [436, 460],
          [416, 484],
          [394, 494],
          [386, 500],
          [386, 526],
          [374, 553],
          [172, 553],
        ],
        attachPaths: [
          // Rest-hidden solid-ink trouser skirt strictly inside her dark trousers (0.00% restΔ)
          // sealing the back-waist seam during both anticipation recoil and forward lean.
          {
            d: "M 214 555 L 355 555 L 356 568 L 210 568 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: PRESENTER_SPINE,
        layer: "front",
      },
      {
        // The rigid frame of the ribs. The head, the page and the pointing hand ride on it.
        name: "presenter-chest",
        fromIsland: null,
        parent: "presenter-torso",
        pivot: PRESENTER_SPINE,
        layer: "front",
      },
      {
        // Skeletal child head of the left presenter mounted on `presenter-torso` with ink-tuck
        // neck roots strictly inside the collar strokes (0.00% restΔ).
        name: "presenter-head",
        fromIsland: 0,
        parent: "presenter-chest",
        polygon: [
          [232, 188],
          [402, 188],
          [402, 332],
          [372, 328],
          [347.5, 329],
          [336, 332],
          [300, 334],
          [296, 331],
          [291.5, 322.5],
          [280, 322.5],
          [262, 326],
          [232, 330],
        ],
        baseExcludePolygon: [
          [230, 186],
          [404, 186],
          [404, 336],
          [372, 336],
          [230, 340],
        ],
        attachPaths: [
          { d: "M 293.5 328 L 297 341", strokeWidth: 8, strokeLinecap: "round" },
          { d: "M 342 328 L 339.5 342", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: PRESENTER_NECK,
        layer: "front",
      },
      {
        // Skeletal gesturing hand + holding lower forearm + wireframe reference page mounted
        // on `presenter-torso`, carved cleanly outside her intact rolled sleeve cuff and strictly
        // clear of the stationary file box rim, extending outward along her forearm axis.
        name: "presenter-gesture",
        fromIsland: 0,
        parent: "presenter-chest",
        polygon: [
          [480, 357],
          [478, 282],
          [634, 282],
          [634, 360],
          [594, 492],
          [516, 492],
          [495, 524],
          [383, 524],
          [383, 498],
          [390, 492],
          [412, 482],
          [432, 460],
          [440, 459],
          [456, 452],
          [463, 441],
          [471, 436],
          [478.6, 410],
          [484, 390],
          [486, 385.5],
          [494, 388],
          [502, 383],
          [502, 370],
          [495, 365],
          [487, 363],
        ],
        baseExcludePolygon: [
          [404, 378],
          [438, 356],
          [476, 280],
          [636, 280],
          [636, 360],
          [596, 494],
          [516, 494],
          [495, 526],
          [380, 526],
          [380, 498],
          [386, 490],
          [408, 480],
          [428, 460],
          [422, 442],
          [404, 406],
        ],
        includeIslands: [8, 9, 10, 18, 20, 27],
        attachPaths: [
          // Rest-hidden ink tucks strictly inside existing solid cuff & forearm strokes so her
          // outward along-sleeve presentation reach (+10px, -4.5px) stays 100% sealed (0.00% restΔ).
          { d: "M 492.5 358 L 468.5 448", strokeWidth: 6.6, strokeLinecap: "round" },
          { d: "M 385 491 Q 398 497.5 412 502", strokeWidth: 9, strokeLinecap: "round" },
        ],
        pivot: PRESENTER_CUFF,
        layer: "front",
      },
      {
        // The pointing hand, in front of the page. Its wrist runs on inside the rolled sleeve.
        name: "presenter-hand",
        fromIsland: 0,
        parent: "presenter-chest",
        maskOutFromBase: false,
        polygon: [
          [414, 398.4],
          [425, 380],
          [446, 362],
          [480, 357],
          [487, 363],
          [495, 365],
          [502, 370],
          [502, 383],
          [494, 388],
          [486, 385.5],
          [484, 390],
          [478.6, 410],
          [471, 436],
          [463, 441],
          [456, 452],
          [440, 459],
          [431, 459],
          [428.2, 446],
          [423.8, 436],
          [410.8, 411],
        ],
        attachPaths: [
          { d: "M 416 401 L 366 440", strokeWidth: 7.4, strokeLinecap: "round" },
          { d: "M 432 438.5 L 380 458", strokeWidth: 6.4, strokeLinecap: "round" },
        ],
        pivot: POINTING_CUFF,
        layer: "front",
      },
      {
        // Left foreground floating speech bubble carved cleanly from #1 (with its 2 message lines).
        name: "bubble-left",
        fromIsland: 1,
        polygon: [
          [568, 104],
          [750, 104],
          [753, 150],
          [754.2, 163.5],
          [754.9, 170],
          [757, 190],
          [759.2, 212],
          [759, 221],
          [752, 227.6],
          [728, 230.6],
          [721, 232],
          [685, 280],
          [568, 280],
        ],
        baseExcludePolygon: [
          [564, 100],
          [908, 100],
          [908, 330],
          [564, 330],
        ],
        includeIslands: [6, 7],
        pivot: BUBBLE_LEFT_PIVOT,
        layer: "front",
      },
      {
        // Right background reply speech bubble carved cleanly from #1, with its rest-hidden
        // upper-left corner masked behind `bubble-left` at t=0.
        name: "bubble-right",
        fromIsland: 1,
        polygon: [
          [755.6, 155],
          [904, 155],
          [904, 326],
          [712, 326],
          [712, 234.5],
          [721, 233.4],
          [728, 231.8],
          [752.4, 229],
          [760.3, 221.6],
          [760.4, 212],
          [758.2, 190],
          [756.1, 170],
          [755.4, 163.5],
        ],
        baseExcludePolygon: [
          [564, 100],
          [908, 100],
          [908, 330],
          [564, 330],
        ],
        includeIslands: [11, 12],
        attachPaths: [
          {
            d: "M 723.4 246 L 727 176 Q 727.5 164 738 165 L 762 167.4",
            strokeWidth: 6.2,
            strokeLinecap: "round",
            strokeLinejoin: "round",
          },
        ],
        pivot: BUBBLE_RIGHT_PIVOT,
        layer: "back",
      },
      {
        // Right colleague's white trousers + all 15 vertical pant-crease hatch marks, anchored at
        // planted ankles [1210, 848] in `back` and masked behind the stationary tabletop & table leg.
        name: "colleague-lower",
        fromIsland: 0,
        polygon: [
          [1146, 573.4],
          [1152, 569.8],
          [1158, 569.4],
          [1180, 563.8],
          [1200, 555.8],
          [1219, 545.8],
          [1229, 539.4],
          [1236, 531.4],
          [1318, 825],
          [1304, 842],
          [1284, 844],
          [1246, 854],
          [1215, 857],
          [1204, 840],
          [1128, 838],
          [1128, 636],
          [1146, 608],
          [1143, 582],
        ],
        baseExcludePolygon: [
          [1143, 561],
          [1218, 529],
          [1238, 522],
          [1320, 825],
          [1304, 842],
          [1284, 844],
          [1246, 854],
          [1215, 857],
          [1204, 840],
          [1130, 838],
          [1130, 636],
          [1146, 608],
        ],
        includeIslands: [31, 33, 44, 45, 46, 51, 53, 55, 58, 59, 61, 62, 66, 68, 69],
        // Both trouser lines run on inside the ink of the sweater, which hides them.
        attachPaths: [
          { d: "M 1232 556 L 1222 520", strokeWidth: 9, strokeLinecap: "round" },
          { d: "M 1147 604 L 1145.5 588 L 1151 556", strokeWidth: 6, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_SPINE,
        layer: "back",
      },
      {
        // Right colleague's sweater torso + supporting downward left sleeve down to her planted
        // wrist cuff (excluding her separately articulated chin-supporting right forearm so her
        // elbow stays strictly on/above the tabletop rim at every frame).
        name: "colleague-torso",
        fromIsland: 0,
        polygon: [
          [1062, 510],
          [1062, 426],
          [1066, 420],
          [1068, 404],
          [1074, 396],
          [1084, 390],
          [1104, 378],
          [1112.8, 371.4],
          [1125.1, 373.4],
          [1139.6, 377.4],
          [1151.6, 383.4],
          [1162.6, 396.4],
          [1172, 410],
          [1183, 422],
          [1224, 426],
          [1236, 500],
          [1236, 530.4],
          [1229, 538.4],
          [1219, 544.8],
          [1200, 554.8],
          [1180, 562.8],
          [1158, 568.4],
          [1152, 568.8],
          [1146, 572.4],
          [1142, 580],
          [1140, 587],
          [1128, 600.5],
          [1117, 603],
          [1112.4, 599],
          [1112, 591],
          [1108, 584.6],
          [1094, 577],
          [1080, 572.6],
          [1064, 571.6],
          [1062, 568],
          [1064, 547],
          [1068, 530],
        ],
        baseExcludePolygon: [
          [1065, 422],
          [1068, 402],
          [1074, 394],
          [1112, 368],
          [1166, 396],
          [1183, 420],
          [1226, 424],
          [1238, 500],
          [1238, 532],
          [1218, 548],
          [1144, 574],
          [1142, 581],
          [1140, 588],
          [1128, 601.5],
          [1122, 605],
          [1114, 613],
          [1106, 606],
          [1106, 592],
          [1062, 570],
          [1062, 546],
          [1069, 546],
        ],
        attachPaths: [
          // Rest-hidden end of the cuff under the free hand.
          { d: "M 1082 571 L 1122 594", strokeWidth: 7, strokeLinecap: "round" },
          // Rest-hidden upward back-shoulder continuation tucked strictly inside solid black ponytail.
          { d: "M 1184 432 Q 1175 402 1162 374", strokeWidth: 9.4, strokeLinecap: "round" },
          // Rest-hidden upward collar continuation tucked strictly inside right collar & hair ink.
          { d: "M 1108 386 L 1123 361", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: COLLEAGUE_SPINE,
        layer: "front",
      },
      {
        // The rigid frame of the ribs. The head rides on it.
        name: "colleague-chest",
        fromIsland: null,
        pivot: COLLEAGUE_SPINE,
        layer: "front",
      },
      {
        // The free hand on the notebook, which turns at the wrist to tap the page.
        name: "colleague-hand",
        fromIsland: 0,
        polygon: [
          [1012, 588],
          [1026, 583.5],
          [1036, 576],
          [1050, 570],
          [1064, 570.6],
          [1080, 571.6],
          [1094, 576],
          [1108, 583.6],
          [1113, 591],
          [1113.4, 599],
          [1110, 612],
          [1100, 620],
          [1064, 619],
          [1054, 618.5],
          [1046, 616.5],
          [1024, 613],
          [1012, 604],
        ],
        pivot: COLLEAGUE_WRIST,
        layer: "front",
      },
      {
        // The supporting forearm and its fist in one piece. The elbow stands on the table, and the arm bends above it.
        name: "colleague-support",
        fromIsland: 0,
        polygon: [
          [978, 547], [978, 410], [1006, 400], [1006, 370], [1014, 354], [1028, 349], [1034.5, 344], [1040, 347.5], [1044, 352], [1052, 357], [1060, 361], [1068, 367],
          [1071.5, 376], [1072, 386], [1071, 394], [1067, 402], [1066, 418], [1069, 424], [1069, 547],
        ],
        baseExcludePolygon: [
          [976, 400], [1004, 368], [1012, 352], [1038, 343], [1072, 360], [1074, 394], [1069, 422], [1070, 546], [976, 546],
        ],
        attachPaths: [
          // The line that the sleeve shares with the chest at rest, and the round end of the elbow.
          { d: "M 1068 436 L 1069.5 503 Q 1069 530 1057 545", strokeWidth: 6 },
          { d: "M 1013 545 C 1024 554 1048 554 1064 543", strokeWidth: 5.6 },
          // The knuckles that press into the jaw.
          { d: "M 1029 354 Q 1038 350.5 1046 356.5 Q 1057 360.5 1066 371", strokeWidth: 6 },
        ],
        pivot: COLLEAGUE_ELBOW,
        layer: "front",
      },
      {
        // The head without the fist, which holds the chin at rest and lets it go for the interruption.
        name: "colleague-head",
        fromIsland: 0,
        parent: "colleague-chest",
        polygon: [
          [995, 232], [1141, 232], [1141, 262], [1158, 286], [1161, 301], [1164, 326], [1172, 333], [1177, 356], [1163, 395], [1152, 382], [1140, 376],
          [1125.5, 372], [1112.5, 370.5], [1104, 378], [1084, 390], [1074, 396], [1072, 386], [1071.5, 376], [1068, 367], [1060, 361], [1052, 357],
          [1044, 352], [1039, 347], [1033.5, 342.5], [1028, 334], [995, 334],
        ],
        baseExcludePolygon: [
          [993, 230], [1226, 230], [1226, 428], [1183, 424], [1166, 412], [1112, 384], [1074, 398], [1068, 406], [1066, 427], [1022, 420], [993, 418],
        ],
        attachPaths: [{ d: "M 1077.5 384 L 1082 395", strokeWidth: 8 }],
        pivot: COLLEAGUE_NECK,
        layer: "front",
      },
      {
        // The bun is pinned to the head at one edge and settles after every nod.
        name: "colleague-bun",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "colleague-head",
        polygon: [
          [1136, 236],
          [1204, 236],
          [1204, 308],
          [1161.5, 306],
          [1161, 300.5],
          [1146, 300],
          [1132, 276],
          [1141, 261.5],
          [1141, 250],
        ],
        pivot: COLLEAGUE_BUN,
        layer: "front",
      },
      {
        // The ponytail hangs from the nape and drags behind the head.
        name: "colleague-tail",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "colleague-head",
        polygon: [
          [1150, 334],
          [1163, 326],
          [1224, 318],
          [1224, 428],
          [1186, 420],
          [1183, 422],
          [1166, 410],
          [1150, 390],
          [1144, 372],
        ],
        pivot: COLLEAGUE_TAIL,
        layer: "front",
      },
    ]),
    extras: [
      {
        // The front of the colleague's chest, behind her fist at rest.
        name: "chest-front",
        d: "M 1079 399 Q 1069 412 1067.8 434 L 1067.8 500",
        strokeWidth: 8,
        pivot: [0, 0],
        layer: "front",
      },
      {
        // The table rim behind the sleeve of the colleague.
        name: "table-rim",
        d: "M 1062 552.4 L 1078 552.4",
        strokeWidth: 5.4,
        strokeLinecap: "butt",
        pivot: [1070, 552],
        layer: "back",
      },
      {
        // The top edge and the corner of the notebook, hidden under the free hand at rest.
        name: "notebook-corner",
        d: "M 1026 581.5 Q 1046 586 1066 588 L 1057 620",
        strokeWidth: 6.4,
        strokeLinecap: "round",
        pivot: [1060, 600],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    trimCuts(stage);
    const still = [[0, 0], {}];

    // -------------------------------------------------------------------------
    // Presenter: a breath, a confident sweep, a gesture that never lands, a look over the table, and a small nod.
    // -------------------------------------------------------------------------
    const standX = flow([[0, 0], [520, -11], [1080, 11], [1700, 15], [1960, 3], [2420, 4], [2880, 27], [3420, 26], [4040, -5], [4680, 0]]);
    const standY = flow([[0, 0], [520, 2], [1080, 3], [1700, 5], [1960, -3], [2420, -2], [2880, 12], [3420, 11], [4040, 1], [4680, 0]]);
    const knee = flow([[0, 0], [520, 4], [1080, 5], [1960, -2], [2420, -2], [2880, 15], [3420, 13], [4040, 1], [4680, 0]]);
    const explain = flow([[0, 0], [520, -5.5], [1080, 7], [1700, 9.5], [1960, -1], [2420, -0.5], [2880, 16], [3420, 14.5], [4040, -3.5], [4720, 0]]);
    const legs = (y) => Math.max(0, Math.min(1, (843 - y) / 288));
    const stride = [
      { amount: standX, shape: (_x, y) => [legs(y), 0] },
      { amount: standY, shape: (_x, y) => [0, legs(y)] },
      { amount: knee, shape: (_x, y) => [Math.sin(Math.PI * legs(y)), 0] },
    ];
    const stand = { x: standX, y: standY };
    const chest = { rotate: explain };
    move(ctx, "presenter-torso", stand);
    move(ctx, "presenter-chest", chest);

    const nod = flow([[0, 0], [520, -8], [1080, 4], [1640, 6], [1940, -7], [2300, -7], [2480, 7], [2900, 5], [3080, 4], [3240, 17], [3400, 3], [3560, 11], [3760, -2], [4200, -4], [4820, 0]]);
    move(ctx, "presenter-head", { rotate: nod });
    eyeDart(ctx, stage.frames?.get?.("presenter-eye")?.inner.firstChild ?? null, [[260, 7, -2], [860, 4, 7], [1420, 6, 9], [1800, 8, -3], [2200, 9, 0], [2330, 9, 9], [3060, 8, -2], [3620, 6, 5], [4300, 0, 0]]);
    blink(ctx, "presenter-eye", [420, 2420, 3180, 4120]);
    // The ticks belong to the voice: they open with the sentence, and stay clear of the page when the head goes down.
    move(ctx, "presenter-ticks", {
      x: flow([[0, 0], [700, 0], [1100, -8], [1900, -4], [2300, 0], [2880, -34], [3440, -34], [4000, 0], [DURATION, 0]]),
      y: flow([[0, 0], [700, 0], [1100, -12], [1900, -14], [2300, 0], [2880, -46], [3440, -50], [4000, 0], [DURATION, 0]]),
    });

    // The page is held in one hand and is as light as paper: it flaps on when the hand stops.
    const page = {
      x: flow([[0, 0], [540, -5], [1120, 6], [1700, 8], [1980, -2], [2500, -1], [2900, -10], [3420, -9], [4080, -3], [4700, 0]]),
      y: flow([[0, 0], [540, 5], [1080, -13], [1700, -9], [1980, -18], [2500, -15], [2900, 4], [3420, 4], [4080, 3], [4700, 0]]),
      rotate: flow([[0, 0], [540, 6], [1080, -8], [1700, -7], [1980, -11], [2500, -9], [2900, -13], [3420, -12], [4120, 3], [4760, 0]]),
    };
    move(ctx, "presenter-gesture", page);
    const [flap] = followChain((ms) => page.rotate(ms) + explain(ms), { joints: 1, lag: 40, freq: 2.7, zeta: 0.24, duration: DURATION });
    const paper = [{ amount: flap, shape: (x, y) => { const far = smooth((Math.hypot(x - 478, y - 452) - 40) / 150); return [-0.5 * far, 1.5 * far]; } }];

    // The fingertip in the page: back, along one line, along the next, up for a third point, and then it hangs there.
    const tip = {
      x: flow([[0, 0], [540, -15], [960, 6], [1260, 24], [1440, 4], [1720, 24], [1960, -14], [2420, -14], [2900, -4], [3420, -6], [4060, -10], [4760, 0]]),
      y: flow([[0, 0], [540, 6], [960, -4], [1260, 0], [1440, 21], [1720, 24], [1960, -34], [2160, -30], [2420, -29], [2900, 26], [3420, 24], [4060, 8], [4760, 0]]),
    };
    const pointingAt = once((ms) => {
      const [x, y] = xformPt([POINTING_TIP[0] + tip.x(ms), POINTING_TIP[1] + tip.y(ms)], PRESENTER_CUFF, page.x(ms), page.y(ms), page.rotate(ms));
      const angle = ([px, py]) => Math.atan2(py - POINTING_CUFF[1], px - POINTING_CUFF[0]) / DEG;
      const rotate = angle([x, y]) - angle(POINTING_TIP);
      const turned = rotatePt(POINTING_TIP, POINTING_CUFF, rotate);
      return { x: x - turned[0], y: y - turned[1], rotate };
    });
    const pointing = { x: (ms) => pointingAt(ms).x, y: (ms) => pointingAt(ms).y, rotate: (ms) => pointingAt(ms).rotate };
    move(ctx, "presenter-hand", pointing);

    // -------------------------------------------------------------------------
    // Colleague: she listens, finds it, lets go of her chin, and taps the notebook in the middle of his sentence.
    // -------------------------------------------------------------------------
    const leanX = flow([[0, 0], [760, 4], [1460, 1], [1800, 9], [2060, -24], [2640, -21], [3300, -17], [3960, 6], [4680, 0]]);
    const leanY = flow([[0, 0], [760, 3], [1460, 0], [1800, -4], [2060, 6], [2640, 5], [3300, 3], [3960, 0], [4680, 0]]);
    const bow = flow([[0, 0], [760, 1.5], [1460, -0.5], [1800, 6], [2060, -11], [2640, -9.5], [3300, -8], [3960, 3], [4680, 0]]);
    const her = { x: leanX, y: leanY, rotate: bow };
    const herLegs = (y) => Math.max(0, Math.min(1, (838 - y) / 270));
    const step = [
      { amount: leanX, shape: (_x, y) => [herLegs(y), 0] },
      { amount: leanY, shape: (_x, y) => [0, herLegs(y)] },
    ];
    move(ctx, "colleague-chest", her);

    // The free hand stands on the notebook: lifted with the thought, one hard tap, and a softer one for good measure.
    const hand = {
      x: flow([[0, 0], [1640, 0], [1900, 2], [2060, -17], [3300, -17], [3900, 3], [4500, 0], [DURATION, 0]]),
      y: flow([[0, 0], [1640, 0], [1920, -15], [2060, 1], [2120, -4], [2200, 0], [2600, 0], [2700, -8], [2790, 1], [2900, 0], [DURATION, 0]]),
      rotate: flow([[0, 0], [1640, 0], [1930, 27], [2060, -5], [2130, 8], [2220, -1], [2600, 0], [2700, 14], [2790, -4], [2880, 0], [3300, 0], [3900, 5], [4500, 0], [DURATION, 0]]),
    };
    move(ctx, "colleague-hand", hand);
    const planted = (x, y) => smooth((1150 - x) / 30) * smooth((y - 520) / 45);
    const ribs = (x, y) => smooth((572 - 0.46 * Math.max(0, x - 1150) - y) / 105) * (1 - planted(x, y));
    const sweater = [
      ...carried(COLLEAGUE_SPINE, { rotate: bow }, ribs),
      ...carried(COLLEAGUE_SPINE, { x: leanX, y: leanY }, (x, y) => 1 - planted(x, y)),
      ...carried(COLLEAGUE_WRIST, { x: hand.x, y: hand.y }, planted),
    ];

    // Her head finds the answer before her body does.
    const gaze = flow([[0, 0], [700, -3], [1240, -1], [1460, -6], [1600, -6], [1800, 9], [2060, -7], [2380, -7], [2560, 12], [3060, 12], [3320, -3], [3500, 9], [3800, 1], [4200, -2], [4760, 0]]);
    move(ctx, "colleague-head", { rotate: gaze });
    const inRoom = (ms) => gaze(ms) + bow(ms);
    const [bun, , ] = followChain(inRoom, { joints: 1, lag: 50, freq: 2.6, zeta: 0.32, duration: DURATION });
    const [tail, tailEnd] = followChain(inRoom, { joints: 2, lag: 60, freq: 1.9, zeta: 0.34, duration: DURATION });
    move(ctx, "colleague-bun", { rotate: (ms) => 0.6 * bun(ms) });
    move(ctx, "colleague-tail", { rotate: (ms) => 0.6 * tail(ms) + 0.35 * tailEnd(ms) });
    eyeDart(ctx, stage.frames?.get?.("colleague-eye")?.inner.firstChild ?? null, [[300, -6, 2], [1180, -2, 9], [1560, -7, 0], [1700, -3, 9], [2380, -8, -3], [3120, -5, 7], [3420, -7, -2], [4060, 0, 0]]);
    blink(ctx, "colleague-eye", [900, 1720, 3240, 4300]);
    move(ctx, "colleague-ticks", { x: flow([[0, 0], [1660, 0], [1840, -14], [2200, -14], [3000, 0], [DURATION, 0]]), y: flow([[0, 0], [1660, 0], [1840, -16], [2200, -16], [3000, 0], [DURATION, 0]]) });

    // The fist holds the chin, drops flat on the table when she goes for the notebook, and comes back under the chin.
    const free = flow([[0, 0], [1700, 0], [1980, 1], [3420, 1], [4160, 0], [DURATION, 0]]);
    const chin = once((ms) => {
      const inChest = rotatePt(COLLEAGUE_CHIN, COLLEAGUE_NECK, gaze(ms));
      return xformPt(inChest, COLLEAGUE_SPINE, leanX(ms), leanY(ms), bow(ms));
    });
    const held = (k) => (ms) => (1 - free(ms)) * (chin(ms)[k] - COLLEAGUE_CHIN[k]);
    const upright = (y) => smooth((548 - y) / 105);
    const support = [
      ...carried(COLLEAGUE_CHIN, { x: held(0), y: held(1), rotate: (ms) => 0.5 * (1 - free(ms)) * inRoom(ms) }, (_x, y) => upright(y)),
      ...carried(COLLEAGUE_ELBOW, { rotate: (ms) => -56 * free(ms) }, (_x, y) => upright(y)),
    ];

    move(ctx, "chest-front", { opacity: (ms) => smooth(free(ms) * 12 - 0.4) });

    // -------------------------------------------------------------------------
    // The bubbles follow the actors: his grows with the explanation, stops, and gives way to hers.
    // -------------------------------------------------------------------------
    const his = flow([[0, 0], [620, 0], [1100, 0.6], [1900, 1], [2060, 0.9], [2300, -0.15], [3300, -0.1], [4000, 0.1], [4600, 0]]);
    const hers = flow([[0, 0], [1900, 0], [2010, -0.25], [2160, 1.2], [2300, 0.85], [2420, 1], [3300, 0.8], [4100, -0.08], [4600, 0]]);
    const leftBubble = { x: (ms) => -8 * his(ms), y: (ms) => -22 * his(ms), rotate: (ms) => -3.5 * his(ms), scaleX: (ms) => 1 + 0.08 * his(ms), scaleY: (ms) => 1 + 0.05 * his(ms) };
    move(ctx, "bubble-left", leftBubble);
    move(ctx, "bubble-right", { x: (ms) => 14 * hers(ms), y: (ms) => -26 * hers(ms), rotate: (ms) => 5 * hers(ms), scaleX: (ms) => 1 + 0.1 * hers(ms), scaleY: (ms) => 1 + 0.1 * hers(ms) });

    if (stage.layers) mountContactShadow(stage, ctx, { at: [214, 920], width: 170, strokes: 2, travel: (ms) => 0.5 * standX(ms) });
    if (stage.layers) mountContactShadow(stage, ctx, { at: [1262, 948], width: 130, strokes: 2, travel: (ms) => 0.5 * leanX(ms) });

    // -------------------------------------------------------------------------
    // What lies in front hides what lies behind.
    // -------------------------------------------------------------------------
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const copies = (shape, polygons) => polygons.filter((polygon) => polygon.getAttribute("points") === shape.join(" "));
    const cuff = [PRESENTER_CUFF, page, [PAGE_OCCLUDER]];
    const front = behind(stage, ctx, Object.values(stage.layers ?? {}).slice(0, 2), [PRESENTER_SPINE, stand, [], [PRESENTER_SPINE, chest, [], cuff]], [...still, [COLLEAGUE_SWEATER_OCCLUDER, SUPPORT_ARM_OCCLUDER]], [COLLEAGUE_WRIST, hand, [NOTEBOOK_HAND_OCCLUDER]]);
    if (node("base")) {
      behind(stage, ctx, [node("bubble-right")], [BUBBLE_LEFT_PIVOT, leftBubble, [BUBBLE_LEFT_OCCLUDER]]);
      behind(stage, ctx, [node("presenter-lower"), node("presenter-lower-shin")], [...still, [TABLE_LEFT_OCCLUDER, TABLE_LEFT_LEG_OCCLUDER]], [PRESENTER_SPINE, stand, [PRESENTER_TORSO_OCCLUDER]]);
      front.push(...behind(stage, ctx, [node("colleague-lower")], [...still, [TABLE_RIGHT_OCCLUDER, COLLEAGUE_SWEATER_OCCLUDER]]));
      front.push(...behind(stage, ctx, [node("colleague-support")], [...still, [COLLEAGUE_SWEATER_OCCLUDER]]));
      front.push(...behind(stage, ctx, [node("colleague-chest")], [...still, [SUPPORT_ARM_OCCLUDER]]));
      behind(stage, ctx, [node("presenter-gesture")], [POINTING_CUFF, pointing, [POINTING_HAND_OCCLUDER]]);
      behind(stage, ctx, [node("presenter-hand")], [...still, [PRESENTER_SLEEVE_OCCLUDER]]);
    }
    bend(stage, ctx, "presenter-lower", stride);
    bend(stage, ctx, "presenter-lower-shin", stride);
    bend(stage, ctx, "presenter-torso", carried(PRESENTER_SPINE, chest, (_x, y) => smooth((548 - y) / 62)));
    bend(stage, ctx, "presenter-gesture", paper, copies(PAGE_OCCLUDER, front));
    bend(stage, ctx, "colleague-lower", step);
    bend(stage, ctx, "colleague-torso", sweater, [...copies(COLLEAGUE_SWEATER_OCCLUDER, front), stage.layers && ctx.extra("chest-front")]);
    bend(stage, ctx, "colleague-support", support, copies(SUPPORT_ARM_OCCLUDER, front));
  },
};
