import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { blink, eyeDart, followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { rotatePt, shortestAngleDeg, smooth, twoBoneIK, xformPt } from "../../../../animation/engine/physics.mjs";
import { createUserSpaceMask, wrapPivot } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5600;
const DEG = Math.PI / 180;

// The cover turns around its drawn spine, from the front corner A to the back crease B. Both corners stay in place.
const SPINE_A = [565, 558];
const SPINE_B = [732, 480];
const COVER_TL = [501, 381];
const COVER_GRIP = [695, 326];
const RIBBON_PIVOT = [560, 360];

// The seated reader leans from the edge of the chair. Each sleeve is one piece that bends at the shoulder and the elbow.
const SEAT = [1092, 544];
const NECK = [945, 316];
const EYE_PIVOT = [877, 280];
const LEFT_ARM = { shoulder: [1034, 376], elbow: [1050, 498], tip: [892, 535], bend: -1 };
const RIGHT_ARM = { shoulder: [886, 360], elbow: [796, 418], tip: COVER_GRIP, bend: -1 };

// The loose sheet on the right half of the open book: its bound edge in the fold, and what leads from there to the
// free edge while it lies flat and while it stands up.
const SHEET_FOLD = [[802, 490], [706, 576]];
const SHEET_FLAT = [[142, 21], [155, 29]];
const SHEET_UP = [-14, -138];
// A place for the mask of the sheet. Every frame gives it the shape of the sheet.
const SHEET_OCCLUDER = [
  [0, 0], [1, 0], [0, 1],
];

// Inset opaque interior silhouette of the upright binder cover (strictly inside solid ink borders,
// so 0 pixels are masked at rest; occludes the stationary back-left desk edge behind the opening cover).
const COVER_OCCLUDER = [
  [505, 383],
  [544, 371],
  [580, 359],
  [691, 330],
  [728, 478],
  [569, 554],
];

// Inset opaque interior silhouette of the hanging notched silk ribbon bookmark (occludes the
// cover's rest-hidden top-edge bridge directly behind the swinging silk loop).
const RIBBON_OCCLUDER = [
  [547, 360],
  [564, 355],
  [575, 365],
  [584, 420],
  [573, 412],
  [565, 428],
  [554, 375],
];

// Inset opaque interior silhouette of the stationary open flat book on the desk so the leaning
// person's lower front chest edge tucks cleanly behind the full open book in light and dark themes.
const OPEN_BOOK_OCCLUDER = [
  [572, 558],
  [732, 483],
  [807, 490],
  [890, 503],
  [946, 512],
  [954, 518],
  [915, 565],
  [865, 616],
  [572, 608],
];

// Inset opaque interior silhouette of person-torso's back/right side (x >= 994) ONLY,
// so chair backrest & back-right desk continuations stay cleanly hidden behind her leaning back
// while NEVER overlapping or erasing the open flat binder page (x <= 958) in front of her chest.
const TORSO_OCCLUDER = [
  [994, 318],
  [1002, 318],
  [1046, 354],
  [1066, 388],
  [1081, 440],
  [1083, 500],
  [1078, 541],
  [994, 540],
];

// The left arm from shoulder to fingertips, inside its outline. It hides the desk, the chair and the page behind it.
const LEFT_ARM_OCCLUDER = [
  [1014, 394], [1070, 390], [1080, 424], [1090, 460], [1096, 502], [1086, 524], [1062, 540], [1016, 544], [976, 544], [963, 540], [939, 543],
  [922, 547], [910, 551], [898, 545], [892, 535], [901, 516], [922, 505], [952, 503], [962, 496], [972, 493], [1002, 481], [1018, 474], [1014, 440],
];

// The sleeve of the right arm, inside its outline. It hides the desk and the book when the lean lowers it.
const RIGHT_ARM_OCCLUDER = [
  [722, 392], [744, 382], [757, 354], [776, 364], [797, 377], [835, 357], [872, 338], [870, 426], [850, 438], [820, 452], [798, 457], [772, 450], [744, 428],
];

// The right half of the cover below the gripping fingers. It hides the sleeve that passes behind it.
const COVER_OVER_ARM_OCCLUDER = [
  [600, 440],
  [692, 356],
  [702, 356],
  [733, 478],
  [569, 554],
];

// Exact disjoint cut polygons (baseExcludePolygon covers every moving region with zero ghost slivers)
const POLY_BINDER_COVER = [
  [486, 378],
  [535, 365],
  [544.5, 367.5],
  [547, 373.4],
  [554, 440],
  [592, 429],
  [584, 385],
  [577.5, 363],
  [574.5, 356],
  [571, 351],
  [572, 344],
  [644, 326],
  [652, 336],
  [688, 331],
  [698.4, 331],
  [703.4, 352.5],
  [709, 366],
  [716, 392],
  [737, 478],
  [727, 483],
  [566, 558],
  [555, 559],
  [536, 501],
  [532, 485],
];

const POLY_RIBBON = [
  [536, 356],
  [566, 348],
  [571, 351],
  [574.5, 356],
  [577.5, 363],
  [584, 385],
  [592, 429],
  [554, 440],
  [547, 373.4],
  [544.5, 367.5],
  [535, 365],
];

// Seated person's torso (collar, chest, upper left shoulder cap), carved cleanly clear of
// left-upper-arm, left-forearm-hand, and stationary chair/open flat binder top border.
const POLY_TORSO = [
  [876, 327.2],
  [885, 323.2],
  [900, 323],
  [912, 323.2],
  [917, 325],
  [921, 331],
  [929, 335],
  [945, 326],
  [974, 304],
  [1024, 304],
  [1066, 346],
  [1078, 388],
  [1004, 396],
  [1004, 471],
  [990, 475],
  [967, 481.5],
  [958, 486],
  [946, 493.6],
  [930, 493.4],
  [914, 495],
  [905, 501.5],
  [872, 495.5],
  [864, 493],
  [864, 468],
  [867, 436],
  [869, 424],
  [870, 380],
  [876, 336],
];

const POLY_HEAD = [
  [788, 150],
  [1035, 150],
  [1035, 304],
  [974, 304],
  [945, 326],
  [929, 335],
  [921, 331],
  [917, 325],
  [912, 323.2],
  [900, 323],
  [885, 322],
  [868, 324],
  [850, 324],
  [788, 286],
];

// Extends 1.5px into adjacent moving POLY_TORSO/POLY_RIGHT_UPPER along the internal neck/chin cut
// so Chromium's anti-aliased base SVG mask never leaves a subpixel hairline along y=316 or y=304.
const POLY_HEAD_BASE_EXCLUDE = [
  [788, 150],
  [1035, 150],
  [1035, 305.5],
  [974, 305.5],
  [945, 328],
  [929, 337],
  [860, 334],
  [788, 286],
];

const POLY_LEFT_ARM = [
  [1004, 396], [1078, 388], [1082, 405], [1096, 450], [1104, 496], [1101, 518], [1095, 528], [1088, 537], [1078, 543], [1068, 548], [1056, 554], [966, 558], [934, 549],
  [914, 557], [901, 555], [889, 549], [886, 543], [884, 535], [885, 528], [890, 520], [894, 512], [905, 502.5], [914, 495], [930, 493], [946, 492.5],
  [958, 485.5], [967, 480.5], [990, 474], [1002, 470], [1000, 458], [1000, 446], [1001, 434], [1002, 422], [1003, 409],
];

const POLY_LEFT_ARM_BASE_EXCLUDE = [
  [1002.5, 394.5], [1078, 386.5], [1082, 405], [1096, 450], [1104, 496], [1101, 518], [1088, 536], [1068, 544], [1054.5, 554], [966, 558], [934, 549],
  [914, 557], [901, 555], [889, 549], [884.5, 543.5], [882.4, 535], [883, 528], [888, 519], [892, 511], [903, 505], [912, 493.5], [930, 492], [946, 492],
  [957, 484.5], [967, 480], [990, 473.5], [1002.5, 460.5],
];

// The right arm with the hand on the cover. The fingers in front of the cover belong to the hand.
const POLY_RIGHT_ARM = [
  [628, 276], [742, 276], [796, 334], [850, 324], [868, 324], [876, 323], [876, 336], [870, 380], [869, 424], [867, 440], [864, 468], [796, 468],
  [733, 460], [717, 392], [710, 366], [704.4, 352.5], [699.4, 333], [688, 334.5], [652, 338], [643, 328], [628, 326],
];

const POLY_RIGHT_ARM_BASE_EXCLUDE = [
  [625, 273], [744, 273], [797.5, 332], [850, 327], [868, 326], [877.5, 323], [877.5, 336], [871.5, 380], [870.5, 424], [868.5, 436], [865.5, 472],
  [794.5, 472], [730, 464], [694, 332], [688, 331], [652, 336], [644, 326], [625, 326],
];

// What the base layer loses: every cut above and a little of the white around it, so no soft edge of it stays behind.
const POLY_BINDER_COVER_BASE_EXCLUDE = [
  [482, 378],
  [534, 356],
  [566, 345],
  [580, 344],
  [644, 320],
  [652, 330],
  [688, 325],
  [698, 326],
  [738, 478],
  [727, 483],
  [566, 558],
  [553, 559],
  [534.4, 501],
  [532.4, 487],
];

const POLY_TORSO_BASE_EXCLUDE = [
  [874, 326],
  [884, 321],
  [917, 321],
  [929, 333],
  [945, 324],
  [973, 299],
  [1027, 299],
  [1071, 342],
  [1082, 388],
  [1004, 398],
  [1004, 472],
  [990, 476],
  [967, 482.5],
  [958, 487],
  [946, 494.6],
  [930, 494.4],
  [914, 496],
  [905, 502.5],
  [872, 496],
  [864, 493],
  [863, 468],
  [866, 436],
  [868, 424],
  [869, 380],
  [874, 336],
];

/** The 2x2 matrix that keeps the spine, turns the free edge of the cover by `deg` and shortens it by `length`. */
function hinge(deg, length) {
  const [ux, uy] = [SPINE_B[0] - SPINE_A[0], SPINE_B[1] - SPINE_A[1]];
  const [vx, vy] = [COVER_TL[0] - SPINE_A[0], COVER_TL[1] - SPINE_A[1]];
  const [px, py] = rotatePt([vx * length, vy * length], [0, 0], deg);
  const det = ux * vy - uy * vx;
  return [(ux * vy - px * uy) / det, (px * ux - ux * vx) / det, (uy * vy - py * uy) / det, (py * ux - uy * vx) / det];
}

function invert2x2([a, b, c, d]) {
  const det = a * d - b * c || 1;
  return [d / det, -b / det, -c / det, a / det];
}

function mul2x2([a0, b0, c0, d0], [a1, b1, c1, d1]) {
  return [
    a0 * a1 + b0 * c1,
    a0 * b1 + b0 * d1,
    c0 * a1 + d0 * c1,
    c0 * b1 + d0 * d1,
  ];
}

function rotMat(deg) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, -s, s, c];
}

function decompose2x2([a, b, c, d]) {
  const sx = Math.hypot(a, c);
  const rot = Math.atan2(c, a);
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const p = b * cr + d * sr;
  const q = -b * sr + d * cr;
  return {
    rotate: (rot * 180) / Math.PI,
    skewX: (Math.atan2(p, q) * 180) / Math.PI,
    scaleX: sx,
    scaleY: q,
  };
}

function apply2x2([a, b, c, d], pt, piv) {
  const x = pt[0] - piv[0];
  const y = pt[1] - piv[1];
  return [piv[0] + a * x + b * y, piv[1] + c * x + d * y];
}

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

/** Long curves in up to four pieces, so a line keeps its width through a wide bend. */
function supple(stage, ...names) {
  const mid = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  for (const name of names) {
    for (const path of stage.frames?.get?.(name)?.inner.querySelectorAll?.("path[data-island], [clip-path] > path") ?? []) {
      let from;
      path.setAttribute("d", path.getAttribute("d").replace(/([MLC])([^A-Z]*)/g, (text, kind, list) => {
        const v = list.match(/-?\d*\.?\d+/g).map(Number);
        const start = from;
        from = v.slice(-2);
        const parts = v.length === 6 ? Math.min(4, Math.round(Math.hypot(from[0] - start[0], from[1] - start[1]) / 18)) : 1;
        if (parts < 2) return text;
        let [a, b, c, d] = [start, v.slice(0, 2), v.slice(2, 4), from];
        let out = "";
        for (let n = parts; n > 1; n--) {
          const [ab, bc, cd] = [mid(a, b, 1 / n), mid(b, c, 1 / n), mid(c, d, 1 / n)];
          const [abc, bcd] = [mid(ab, bc, 1 / n), mid(bc, cd, 1 / n)];
          const at = mid(abc, bcd, 1 / n);
          out += `C ${[...ab, ...abc, ...at].map((x) => x.toFixed(1)).join(" ")} `;
          [a, b, c] = [at, bcd, cd];
        }
        return `${out}C ${[...b, ...c, ...d].map((x) => x.toFixed(1)).join(" ")} `;
      }));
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
  key: "ink/recents-canvas",
  style: "ink",
  name: "recents-canvas",
  id: "A17",
  title: "Return to a project",
  src: "artwork/recents-canvas-v2.svg",
  format: "canvas",
  rung: 2,
  rungWhy:
    "The drawn reader, cover, ribbon and hands carry the story. One loose sheet is added: the swing of the cover throws it up from the open book, a hand catches it and smooths it back. It lies in the drawn page at both ends, so nothing is added to the picture at rest.",
  means:
    "The reader finds the ribbon in the open project and sits back to load. The cover swings wide around its spine, and its air lifts a page. The page hangs, the reader starts and stops, and the free hand catches the page and smooths it down. Then the reader leans across the book to the checklist, taps the next line, nods, sits up and brings the cover home while the ribbon swings to rest.",
  says:
    "The reader swings the bookmarked cover wide, catches the page that flies up, smooths it flat, and reaches across to the next item on the checklist.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "The still drawing: the seated reader, the bookmarked project, the folders, the loose pages and the open notebook.",
  beats: [
    { at: 0, label: "The reader sits behind the open project with one hand on the cover and one on the page" },
    { at: 520, label: "The eye finds the ribbon, a blink, and the reader sits back to load the pull" },
    { at: 1400, label: "The whole back goes into it: the cover swings wide and the ribbon trails" },
    { at: 2060, label: "The air of the cover lifts a page. It hangs, and the reader starts upright and watches it" },
    { at: 2400, label: "The free hand catches the page near the fold and smooths it down to its edge" },
    { at: 3260, label: "The reader leans across the book and the hand lands on the checklist" },
    { at: 3700, label: "This is the next one: a tap on the line and a nod" },
    { at: 4640, label: "The reader sits up, the cover comes home and the ribbon swings to rest" },
  ],
  rig: {
    actors: [
      {
        // The eye leads every look by a few frames.
        name: "person-eye",
        islands: [54],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // Upright bookmarked project binder cover + interior diagram card (#7, #15, #16).
        name: "binder-cover",
        fromIsland: 0,
        polygon: POLY_BINDER_COVER,
        baseExcludePolygon: POLY_BINDER_COVER_BASE_EXCLUDE,
        includeIslands: [7, 15, 16],
        pivot: SPINE_A,
        layer: "front",
      },
      {
        // Skeletal child notched silk ribbon bookmark mounted directly inside binder-cover.
        name: "ribbon-bookmark",
        parent: "binder-cover",
        fromIsland: 0,
        polygon: POLY_RIBBON,
        baseExcludePolygon: POLY_RIBBON,
        pivot: RIBBON_PIVOT,
        layer: "front",
      },
      {
        // Seated person's torso, carved cleanly clear of the stationary chair backrest,
        // back-right desk edge, flat open book, and both articulated 2-link arms.
        name: "person-torso",
        fromIsland: 0,
        polygon: POLY_TORSO,
        baseExcludePolygon: POLY_TORSO_BASE_EXCLUDE,
        // The shoulder line under the jaw, and the side of the chest behind the open book.
        attachPaths: [
          { d: "M 874 331 Q 892 322.4 913 322.2", strokeWidth: 7.4 },
          { d: "M 871 478 L 868 516", strokeWidth: 7.4 },
        ],
        pivot: SEAT,
        layer: "front",
      },
      {
        // Skeletal child head (hair, face, ear, neck + eye #54), pivoting cleanly in the neck.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_HEAD,
        baseExcludePolygon: POLY_HEAD_BASE_EXCLUDE,
        pivot: NECK,
        layer: "front",
      },
      {
        name: "left-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_LEFT_ARM,
        baseExcludePolygon: POLY_LEFT_ARM_BASE_EXCLUDE,
        pivot: LEFT_ARM.shoulder,
        layer: "front",
      },
      {
        name: "right-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: POLY_RIGHT_ARM,
        baseExcludePolygon: POLY_RIGHT_ARM_BASE_EXCLUDE,
        pivot: RIGHT_ARM.shoulder,
        layer: "front",
      },
    ]),
    extras: [
      {
        // Rest-hidden top-edge bridge on binder-cover revealed cleanly behind the swinging silk ribbon.
        name: "cover-top-bridge",
        parent: "binder-cover",
        d: "M 534,368.6 L 584,350.6 M 540,374.2 L 584,360.6",
        strokeWidth: 3.8,
        strokeLinecap: "round",
        pivot: RIBBON_PIVOT,
        layer: "back",
      },
      {
        // Rest-hidden open flat right binder page corner aligned seamlessly with base's top border
        // (centerline slope 0.1636 through (884, 501.8) -> (944, 511.6)) and right page edge
        // ((944, 511.6) -> (901, 558)), plus closed outer thickness corner ((944, 511.6) -> (947, 516.5) -> (921, 557)).
        name: "open-book-right-edge-bridge",
        d: "M 894,503.5 L 944,511.6 L 901,558 M 944,511.6 L 947,516.5 L 921,557",
        strokeWidth: 4.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        pivot: [924, 532],
        layer: "back",
      },
      {
        // Her back, hidden under the left sleeve until the arm reaches forward.
        name: "torso-back-line",
        parent: "person-torso",
        d: "M 1070,388 Q 1086,440 1086,500 Q 1085,526 1079,546",
        strokeWidth: 7,
        strokeLinecap: "round",
        pivot: [0, 0],
        layer: "back",
      },
      {
        // The corner of the drawn box on the page, hidden under the fingertips at rest.
        name: "page-box-bridge",
        d: "M 884 522.4 L 896 524.8 L 880 545",
        strokeWidth: 3,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        pivot: [888, 534],
        layer: "back",
      },
      {
        // The left edge of the chair back, hidden under the drawn sleeve at rest.
        name: "chair-back-bridge",
        d: "M 1088,402.4 Q 1079,400 1080.5,409 L 1093,460 L 1100.5,506 L 1107.6,547",
        strokeWidth: 7.4,
        strokeLinecap: "round",
        pivot: [1060, 400],
        layer: "back",
      },
      {
        // Rest-hidden back-right desk edge continuation revealed behind her lower back.
        name: "desk-back-right-bridge",
        d: "M 1118,550.6 L 1084,545.4",
        strokeWidth: 4.8,
        strokeLinecap: "round",
        pivot: [1090, 546],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    trimCuts(stage);
    supple(stage, "left-arm", "right-arm");
    const still = [[0, 0], {}];

    // -------------------------------------------------------------------------
    // The lean: back into the chair to load, over the cover, up with a start, down on the page, across to the list.
    // -------------------------------------------------------------------------
    const lean = flow([[0, 0], [360, -0.6], [860, 6], [1400, -7], [1700, -6], [1980, 2.5], [2130, 3], [2300, -11], [2760, -9], [3240, -17], [3860, -17], [4560, 2.5], [5000, 1], [5400, 0]]);
    const seat = { rotate: lean };
    move(ctx, "person-torso", seat);

    // -------------------------------------------------------------------------
    // The cover: a small resistance, a wide swing around the spine, and a slow lift home.
    // -------------------------------------------------------------------------
    const open = flow([[0, 0], [480, 0], [880, 0.17], [1060, 0.05], [1420, -1.06], [1600, -0.98], [3950, -1], [4980, 0.05], [5300, 0]]);
    const coverAt = once((ms) => hinge(24 * open(ms), 1 + 0.06 * Math.min(0, open(ms))));
    const parts = (solve) => {
      const at = once((ms) => decompose2x2(solve(ms)));
      return { rotate: (ms) => at(ms).rotate, skewX: (ms) => at(ms).skewX, scaleX: (ms) => at(ms).scaleX, scaleY: (ms) => at(ms).scaleY };
    };
    const cover = parts(coverAt);
    move(ctx, "binder-cover", cover);

    // The ribbon hangs in the room, not in the cover. It is thrown by each move and settles in smaller and smaller swings.
    const [silk, silkEnd] = followChain((ms) => 24 * open(ms), { joints: 2, lag: 40, freq: 1.7, zeta: 0.2, duration: DURATION });
    const hang = (ms) => -9 * open(ms) + 1.1 * silk(ms);
    const ribbon = parts((ms) => {
      const curve = Math.tan(0.7 * (silkEnd(ms) - silk(ms)) * DEG);
      return mul2x2(invert2x2(coverAt(ms)), mul2x2(rotMat(hang(ms)), [1, curve, 0, 1]));
    });
    move(ctx, "ribbon-bookmark", ribbon);

    // -------------------------------------------------------------------------
    // The page: the swing of the cover lifts it, it hangs in the air, falls back, and is caught and smoothed flat.
    // -------------------------------------------------------------------------
    const lift = flow([[0, 0], [1240, 0], [1560, 42], [1840, 70], [2060, 74], [2220, 58], [2310, 36], [2400, 27], [2720, 8], [2880, 0], [DURATION, 0]]);
    /** A row of points from the fold to the free edge, `v` of the way from the back to the front. The free edge is late. */
    const across = (ms, v, from, to, n) => {
      const mix = (a, b) => [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
      const [fx, fy] = mix(...SHEET_FLAT);
      let [x, y] = mix(...SHEET_FOLD);
      const curl = 2.2 * (lift(ms - 110) - lift(ms));
      const row = [];
      for (let k = 0; k <= 24; k++) {
        const u = k / 24;
        if (u >= from - 1e-6 && u <= to + 1e-6 && k % n === 0) row.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
        const turn = (lift(ms) * (0.55 + 0.45 * u) + curl * u * u) * DEG;
        x += (fx * Math.cos(turn) + SHEET_UP[0] * Math.sin(turn)) / 24;
        y += (fy * Math.cos(turn) + SHEET_UP[1] * Math.sin(turn)) / 24;
      }
      return row;
    };
    const doc = stage.svg.ownerDocument;
    const sheet = [6, 3].map((width) => {
      const path = doc?.createElementNS(SVG_NS, "path");
      Object.entries({ fill: "none", stroke: "currentColor", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" }).forEach(([name, value]) => path?.setAttribute(name, value));
      return path;
    });
    if (doc) stage.layers.front.append(...sheet);

    // -------------------------------------------------------------------------
    // The arms. The right hand stays on the corner of the cover. The left hand lets the page go, sees it rise, catches it
    // near the fold, smooths it to the edge, and goes on to the list.
    // -------------------------------------------------------------------------
    const armBend = ({ shoulder, elbow, tip, bend: side }, handAt, pastShoulder, pastElbow) => {
      const far = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
      const [upperLen, lowerLen] = [far(shoulder, elbow), far(elbow, tip)];
      const rest = twoBoneIK({ root: shoulder, target: tip, upperLen, lowerLen, bend: side });
      const at = once((ms) => {
        const target = rotatePt(handAt(ms), SEAT, -lean(ms));
        const reach = far(shoulder, target);
        const slide = Math.max(0, reach - (upperLen + lowerLen - 2)) / reach;
        const [x, y] = [(target[0] - shoulder[0]) * slide, (target[1] - shoulder[1]) * slide];
        const now = twoBoneIK({ root: [shoulder[0] + x, shoulder[1] + y], target, upperLen, lowerLen, bend: side });
        const upper = shortestAngleDeg(rest.upperDeg, now.upperDeg);
        const joint = xformPt(elbow, shoulder, x, y, upper);
        return { x, y, upper, ex: joint[0] - elbow[0], ey: joint[1] - elbow[1], lower: shortestAngleDeg(rest.lowerDeg, now.lowerDeg) };
      });
      return [
        ...carried(shoulder, { x: (ms) => at(ms).x, y: (ms) => at(ms).y, rotate: (ms) => at(ms).upper }, (x, y) => pastShoulder(x, y) * (1 - pastElbow(x, y))),
        ...carried(elbow, { x: (ms) => at(ms).ex, y: (ms) => at(ms).ey, rotate: (ms) => at(ms).lower }, (x, y) => pastShoulder(x, y) * pastElbow(x, y)),
      ];
    };
    const gripAt = (ms) => apply2x2(coverAt(ms), COVER_GRIP, SPINE_A);
    const palm = {
      x: flow([[0, 0], [400, 3], [860, 40], [1400, 26], [1900, -14], [2160, -4], [2310, -70], [2420, -66], [2800, 4], [3000, -4], [3260, -98], [3520, -98], [3600, -108], [3860, -106], [4300, -20], [4640, 22], [5200, 0]]),
      y: flow([[0, 0], [400, 2], [860, -30], [1400, -40], [1900, -96], [2160, -104], [2310, -30], [2420, -24], [2800, 12], [3000, -2], [3260, 70], [3520, 70], [3600, 78], [3860, 74], [4300, -16], [4640, -14], [5200, 0]]),
    };
    const leftArm = armBend(LEFT_ARM, (ms) => [LEFT_ARM.tip[0] + palm.x(ms), LEFT_ARM.tip[1] + palm.y(ms)], (_x, y) => smooth((y - 384) / 60), (x, y) => smooth(((1050 - x) * 0.57 + (y - 498) * 0.82 + 62) / 124));
    const rightArm = armBend(RIGHT_ARM, gripAt, (x) => smooth((868 - x) / 52), (x) => smooth((842 - x) / 92));

    // -------------------------------------------------------------------------
    // The look: the ribbon, the page in the air, the hand that catches it, and the next line on the list.
    // -------------------------------------------------------------------------
    const look = flow([[0, 0], [220, 0], [520, 6], [860, 3], [1400, -4], [1760, -3], [1960, 11], [2160, 10], [2340, -9], [2800, -4], [3240, -4], [3420, 1], [3620, -10], [3800, 0], [3960, -8], [4300, 4], [4700, 5], [5300, 0]]);
    move(ctx, "person-head", { rotate: look });
    const [hair] = followChain((ms) => look(ms) + lean(ms), { joints: 1, lag: 40, freq: 2.4, zeta: 0.3, duration: DURATION });
    bend(stage, ctx, "person-head", [
      // The neck stays in the collar.
      ...carried(NECK, { rotate: (ms) => -look(ms) }, (x, y) => smooth((y - 296) / 18) * smooth((x - 868) / 24)),
      { amount: hair, shape: (_x, y) => [1.5 * smooth((262 - y) / 90), 0] },
    ]);
    eyeDart(ctx, stage.frames?.get?.("person-eye")?.inner.firstChild ?? null, [[100, -8, 1], [900, -7, 3], [1660, 2, 7], [1860, 1, -4], [2200, -4, 7], [2700, 2, 8], [2980, -7, 8], [3420, -3, 9], [3560, -8, 9], [4020, -7, 1], [4760, 0, 0]]);
    blink(ctx, "person-eye", [420, 1780, 3000, 3700, 4560]);

    // The camera moves in on the hands.
    const near = flow([[0, 1], [900, 1], [2300, 1.05], [3600, 1.06], [4900, 1], [DURATION, 1]]);
    move(ctx, stage.layers?.base?.parentNode ?? null, { x: (ms) => 780 * (1 - near(ms)), y: (ms) => 520 * (1 - near(ms)), scaleX: near, scaleY: near });

    // -------------------------------------------------------------------------
    // What lies in front hides what lies behind.
    // -------------------------------------------------------------------------
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const copies = (shape, polygons) => polygons.filter((polygon) => polygon.getAttribute("points") === shape.join(" "));
    const arms = [...still, [LEFT_ARM_OCCLUDER, RIGHT_ARM_OCCLUDER]];
    const made = behind(stage, ctx, Object.values(stage.layers ?? {}).slice(0, 2), [SPINE_A, cover, [COVER_OCCLUDER]], [SEAT, seat, [TORSO_OCCLUDER], arms], [...still, [SHEET_OCCLUDER]]);
    if (node("person-torso")) {
      const upright = { rotate: (ms) => -lean(ms) };
      const chest = [...stage.frames.get("person-torso").inner.children].filter((child) => !child.hasAttribute("data-actor"));
      made.push(...behind(stage, ctx, sheet, [SEAT, seat, [], [...still, [LEFT_ARM_OCCLUDER]]]));
      made.push(...behind(stage, ctx, [node("person-torso")], [SPINE_A, cover, [COVER_OVER_ARM_OCCLUDER]]));
      made.push(...behind(stage, ctx, chest, [SEAT, upright, [OPEN_BOOK_OCCLUDER, SHEET_OCCLUDER]]));
      made.push(...behind(stage, ctx, [node("right-arm")], [SEAT, upright, [SHEET_OCCLUDER]]));
      made.push(...behind(stage, ctx, [node("torso-back-line")], [...still, [LEFT_ARM_OCCLUDER]]));
      behind(stage, ctx, [node("cover-top-bridge")], [RIBBON_PIVOT, ribbon, [RIBBON_OCCLUDER]]);
    }
    bend(stage, ctx, "left-arm", leftArm, copies(LEFT_ARM_OCCLUDER, made));
    bend(stage, ctx, "right-arm", rightArm, copies(RIGHT_ARM_OCCLUDER, made));

    const shadows = copies(SHEET_OCCLUDER, made);
    let shown = false;
    ctx.tween({
      onUpdate(_u, ms) {
        const up = lift(ms) > 0.3;
        if (!up && !shown) return;
        shown = up;
        const edge = up ? [...across(ms, 0, 0, 1, 2), ...across(ms, 1, 0, 1, 2).reverse()] : SHEET_OCCLUDER;
        for (const polygon of shadows) polygon.setAttribute("points", edge.join(" "));
        sheet[0].setAttribute("d", up ? `M${edge.join("L")}Z` : "");
        sheet[1].setAttribute("d", up ? [0.24, 0.4, 0.56, 0.72].map((v, i) => `M${across(ms, v, i ? 0.17 : 0.25, i ? 0.84 : 0.7, 2).join("L")}`).join("") : "");
      },
    });
  },
};
