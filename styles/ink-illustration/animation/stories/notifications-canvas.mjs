import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { blink, eyeDart, followChain, inkStroke, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopArc, loopPendulum, rotatePt, shortestAngleDeg, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { createUserSpaceMask, wrapPivot } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5000;

// Skeletal joint coordinates (exact SVG viewBox space):
const PERSON_ANKLES = [260, 903];
const PERSON_WAIST = [204, 558];
// The lean turns around the middle of the hem: the back stretches and the front folds.
const PERSON_SPINE = [285, 555];
const PERSON_NECK = [290, 306];
const LEFT_SHOULDER = [242, 372];
const CARD_CUFF = [258, 433];
const RIGHT_SHOULDER = [382, 428];

const POINTING_WRIST = [507, 436];
const POINTING_TIP = [599, 432];
const EYE_PIVOT = [347, 244];
const BELL_FOOT = [1004, 604];

// The pointing sleeve and the pointing hand, each inside its outline. They hide the folio behind them.
const POINTING_ARM_OCCLUDER = [
  [376, 434],
  [412, 402],
  [440, 401],
  [496, 408],
  [508, 412],
  [506, 455],
  [498, 470],
  [424, 471],
  [382, 458],
];
const POINTING_HAND_OCCLUDER = [
  [508, 416],
  [538, 413],
  [562, 416],
  [585, 422],
  [597, 428],
  [601, 434],
  [596, 438],
  [574, 438],
  [571, 454],
  [562, 463],
  [554, 471],
  [545, 471],
  [534, 463],
  [508, 455],
];

// The chest, up to the middle of its right side line. The root of the pointing sleeve is hidden in it.
const CHEST_OCCLUDER = [
  [300, 330],
  [378, 330],
  [380, 372],
  [364, 418],
  [365, 450],
  [367, 480],
  [370, 530],
  [250, 545],
];

// Opaque interior silhouette strictly inside her bent left elbow & forearm (in person-upper local
// space, driven by left-arm) so `left-torso-bridge` stays 100% hidden at t=0 (0.00% restΔ) and
// torso lines never bleed through her swinging forearm sleeve.
const LEFT_ARM_OCCLUDER = [
  [244, 320], [206, 346], [178, 386], [160, 430], [159, 470], [168, 494], [186, 508], [214, 503], [244, 486], [266, 466], [256, 412], [240, 404], [240, 360],
];

// Opaque interior silhouette strictly inside the gripping hand + held update card (in left-arm ->
// held-card-arm nested local space) so hidden shoulder/torso/arm lines stay masked at t=0
// (0.00% restΔ) and reveal cleanly behind the sweeping card with zero bleed-through.
const CARD_AND_HAND_OCCLUDER = [
  [260, 414],
  [286, 386],
  [322, 384],
  [327, 329],
  [429, 334],
  [403, 434],
  [325, 429],
  [322, 439],
  [284, 456],
  [262, 446],
];

// The root of the pointing sleeve, right of the side of the chest. It hides the end of the shoulder line of the sweater.
const SLEEVE_ROOT_OCCLUDER = [
  [386, 352], [421, 393], [440, 404], [424, 466], [386, 454], [384, 400],
];

// Opaque interior silhouette strictly inside the lower sweater hem (above the waist cut line at
// t=0 so 0.00% restΔ), masking any upper trouser ink behind her dipping sweater hem during lean.
const SWEATER_HEM_OCCLUDER = [
  [200, 480],
  [360, 480],
  [364, 544],
  [326, 541],
  [274, 551],
  [202, 559],
];

// The bell, up to the middle of its outline. The sound rings come out from behind it.
const BELL_OCCLUDER = [
  [997, 540], [990, 526], [1004, 519], [1016, 526], [1011, 540], [1036, 556], [1044, 580], [1050, 600], [1004, 612], [956, 600], [962, 580], [972, 556],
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
  key: "ink/notifications-canvas",
  style: "ink",
  name: "notifications-canvas",
  id: "A16",
  title: "From update to understanding",
  src: "artwork/notifications-canvas-v2.svg",
  format: "canvas",
  rung: 2,
  rungWhy:
    "The drawn reader, card, folio and bell do all the acting. The only added ink is one soft sound ring behind the bell and two floor strokes that show the weight over the front foot. They are gone at both ends of the loop.",
  means:
    "The desk bell rings once. The reader looks up, then settles the weight over the front foot and leans in to the open folio. One finger traces around the circle and indicates the triangle while the rest of the scene is still. The chin lifts to the card in the other hand to compare the two, and the reader comes back to the first pose.",
  says:
    "The bell rings once, the reader leans in to the folio, traces the circle and indicates the triangle, and lifts the chin to compare them with the card.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing reader, update card, open folio, desk bell, inbox tray and pinned check stay legible with motion off.",
  beats: [
    { at: 0, label: "The desk bell rings once" },
    { at: 240, label: "The eyes go to the sound, and the head follows" },
    { at: 860, label: "The eyes drop to the folio, the weight goes over the front foot and the back leans in" },
    { at: 1640, label: "The finger goes around the circle while everything else is still" },
    { at: 2280, label: "The finger moves across to indicate the triangle" },
    { at: 2900, label: "The chin and the card lift towards each other to compare" },
    { at: 3400, label: "It matches: the hand leaves first, then the back straightens" },
    { at: 4400, label: "Quiet again, with the finger on the edge of the folio" },
  ],
  rig: {
    actors: [
      {
        // Two attentive ticks beside the brow. They only go along with the head.
        name: "person-ticks",
        islands: [14, 34],
        pivot: [428, 210],
        parent: "person-head",
        layer: "front",
      },
      {
        // The eye leads every turn of the head.
        name: "person-eye",
        islands: [39],
        pivot: EYE_PIVOT,
        parent: "person-head",
        layer: "front",
      },
      {
        name: "bell-ticks",
        islands: [15, 17],
        pivot: [1056, 498],
        layer: "front",
      },
    ],
    cuts: withOverlap([
      {
        // The dome and the button of the bell. The cut runs through the black foot, which stays.
        name: "bell-dome",
        fromIsland: 0,
        polygon: [
          [966, 512], [1044, 512], [1046, 572], [1050, 590], [1054, 600], [1040, 607], [1004, 610], [968, 607], [955, 600], [959, 588], [964, 572],
        ],
        baseExcludePolygon: [
          [966, 512], [1044, 512], [1046, 572], [1050, 590], [1052, 598], [1004, 602], [957, 598], [959, 588], [964, 572],
        ],
        includeIslands: [40, 44],
        pivot: BELL_FOOT,
        layer: "front",
      },
      {
        // Standing person's lower body / trousers carved cleanly between the waist hem and both
        // planted ankle lines (y=903). Pivoting `skewX` at y=903 shifts her hips cleanly forward
        // toward the worktable while keeping BOTH shoes 100% grounded with zero ankle gap.
        name: "person-lower",
        fromIsland: 0,
        polygon: [
          [124, 566],
          [192, 568.2],
          [201, 570.2],
          [232, 568.7],
          [250, 565.2],
          [300, 554.2],
          [318, 551.8000000000001],
          [345, 551.2],
          [354, 552.4000000000001],
          [365, 558.7],
          [374, 553.2],
          [396, 550],
          [396, 903],
          [124, 903],
        ],
        baseExcludePolygon: [
          // Overlap upper torso exclude by 10px at waist (zero AA hairline seam in `base`),
          // while staying razor-exact at y=903 against the stationary planted shoes.
          [120, 544],
          [398, 540],
          [398, 903],
          [120, 903],
        ],
        attachPaths: [
          // The side lines run on inside the hem of the sweater.
          { d: "M 204 582 L 209 552", strokeWidth: 9, strokeLinecap: "round" },
          { d: "M 361 582 L 358 546", strokeWidth: 8.6, strokeLinecap: "round" },
        ],
        includeIslands: [4, 10, 12, 20, 21, 35, 41, 42, 46, 49, 52, 55, 57, 64, 66],
        pivot: PERSON_ANKLES,
        layer: "front",
      },
      {
        // Standing person's upper torso (collar, chest, lower sweater, right shoulder) riding the
        // exact waist weight-shift of `person-lower` and leaning warmly forward toward the desk.
        name: "person-upper",
        fromIsland: 0,
        polygon: [
          [236, 302],
          [250, 298.5],
          [262, 296],
          [269.5, 292.5],
          [274, 300],
          [280, 304],
          [312, 303],
          [323, 301.8],
          [345, 300],
          [374, 325.6],
          [321, 322],
          [292, 378],
          [251, 405],
          [255, 436],
          [268, 463],
          [326, 446],
          [333, 431.6],
          [368, 432.4],
          [368, 462],
          [377, 544],
          [374, 552],
          [365, 557.5],
          [354, 551.2],
          [345, 550],
          [318, 550.6],
          [300, 553],
          [250, 564],
          [232, 567.5],
          [201, 569],
          [192, 567],
          [184, 562],
          [193, 516],
          [204, 513],
          [228, 503.5],
          [252, 489],
          [276, 473],
          [268, 463],
          [255, 436],
          [251, 405],
          [235, 408],
          [236, 374],
        ],
        baseExcludePolygon: [
          // Generous overlap with adjacent moving person cuts (head, left-arm, held-card-arm,
          // pointing-arm, person-lower) eliminates every 1px anti-aliased ghost seam in `base`.
          [125, 294],
          [395, 294],
          [448, 324],
          [432, 488],
          [395, 572],
          [125, 572],
        ],
        pivot: PERSON_WAIST,
        layer: "front",
      },
      {
        // The rigid frame of the ribs. The head and both arms ride on it, and the sweater bends towards it.
        name: "person-chest",
        fromIsland: null,
        parent: "person-upper",
        pivot: PERSON_SPINE,
        layer: "front",
      },
      {
        // Articulated pointing right arm + hand (mounted to `person-upper`, pivoting at right
        // shoulder [382, 428]) so her pointing finger stays leveled on the folio diagram during
        // her forward lean instead of plunging rigidly downward with the torso.
        name: "pointing-arm",
        fromIsland: 0,
        parent: "person-chest",
        polygon: [
          [368, 432.4],
          [408, 434.8],
          [419, 385],
          [420, 378],
          [432, 382],
          [506, 400],
          [512, 409.4],
          [508, 425],
          [507.4, 450],
          [512.4, 459],
          [511, 466],
          [503, 468.4],
          [503, 480],
          [420, 488],
          [368, 462],
        ],
        baseExcludePolygon: [
          [368, 434],
          [405, 439],
          [416, 384],
          [432, 382],
          [556, 404],
          [570, 404],
          [594, 410],
          [598, 420],
          [606, 424],
          [606, 444],
          [585, 444],
          [576, 444],
          [576, 456],
          [562, 472],
          [554, 476],
          [544, 479],
          [420, 488],
          [368, 462],
        ],
        includeIslands: [38],
        attachPaths: [
          // Dark armpit & hidden shoulder top continuations (shoulder tucked behind held card).
          { d: "M 344 430 Q 362 446 384 457.5", strokeWidth: 8.6, strokeLinecap: "round" },
          { d: "M 378 338 Q 400 356 421 387", strokeWidth: 8.4, strokeLinecap: "round" },
        ],
        pivot: RIGHT_SHOULDER,
        layer: "front",
      },
      {
        // The pointing hand turns in its cuff, so the finger can trace while the sleeve stays calm.
        name: "pointing-hand",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "pointing-arm",
        polygon: [
          [511.4, 409],
          [516, 405],
          [556, 405],
          [564, 408],
          [568, 415],
          [574, 416],
          [587, 418],
          [594, 420],
          [606, 424],
          [606, 444],
          [585, 444],
          [576, 444],
          [576, 456],
          [562, 472],
          [554, 476],
          [544, 479],
          [514, 468],
          [511.8, 459.4],
          [506.6, 450],
          [507.2, 425],
        ],
        pivot: POINTING_WRIST,
        layer: "front",
      },
      {
        // Skeletal child head mounted on `person-upper`, pivoting cleanly at her neck [290, 306].
        name: "person-head",
        fromIsland: 0,
        parent: "person-chest",
        polygon: [
          [200, 150],
          [385, 150],
          [385, 306],
          [345, 300],
          [323, 301.8],
          [312, 303],
          [280, 304],
          [274, 300],
          [269.5, 291.2],
          [262, 294.4],
          [240, 298.4],
          [200, 300],
        ],
        baseExcludePolygon: [
          [198, 148],
          [387, 148],
          [387, 305],
          [198, 305],
        ],
        attachPaths: [
          { d: "M 264 302 L 268 312", strokeWidth: 8.4, strokeLinecap: "round" },
          { d: "M 319 298 L 316.5 311", strokeWidth: 7.6, strokeLinecap: "round" },
        ],
        pivot: PERSON_NECK,
        layer: "front",
      },
      {
        // Articulated left upper arm + bent elbow + forearm mounted on `person-upper`, pivoting
        // at the exact center of curvature of her left shoulder [242, 372] so her elbow & wrist
        // sweep boldly forward along a graceful circular arc with zero shoulder kink.
        name: "left-arm",
        fromIsland: 0,
        parent: "person-chest",
        polygon: [
          [140, 305],
          [236, 302],
          [236, 374],
          [235, 408],
          [251, 405],
          [255, 436],
          [268, 463],
          [276, 473],
          [252, 489],
          [228, 503.5],
          [204, 513],
          [193, 516],
          [140, 520],
        ],
        baseExcludePolygon: [
          [138, 301],
          [236, 301],
          [236, 374],
          [235, 408],
          [251, 405],
          [255, 436],
          [268, 463],
          [276, 473],
          [252, 489],
          [228, 503.5],
          [204, 513],
          [193, 516],
          [138, 520],
        ],
        pivot: LEFT_SHOULDER,
        layer: "front",
      },
      {
        // The rigid frame of the left forearm. The sleeve bends towards it from the shoulder down.
        name: "left-reach",
        fromIsland: null,
        parent: "person-chest",
        pivot: LEFT_SHOULDER,
        layer: "front",
      },
      {
        // Skeletal child gripping hand + fresh update card mounted on `left-arm`, rotating
        // smoothly around her rolled wrist cuff [258, 433] with overlapping paper-drag follow-
        // through so the card traces a bold curved arc forward toward the open folio.
        name: "held-card-arm",
        fromIsland: 0,
        parent: "left-reach",
        polygon: [
          [251, 405],
          [292, 378],
          [321, 322],
          [372, 326],
          [446, 326],
          [420, 384],
          [404, 434.2],
          [362, 431.8],
          [333, 431],
          [326, 446],
          [268, 463],
          [255, 436],
        ],
        baseExcludePolygon: [
          [249, 404],
          [290, 376],
          [319, 321],
          [372, 326],
          [448, 324],
          [422, 384],
          [405, 439],
          [362, 435],
          [333, 437],
          [326, 446],
          [266, 464],
          [253, 436],
        ],
        includeIslands: [26, 28],
        attachPaths: [
          // Rest-hidden top & bottom sleeve overlaps tucked strictly inside dark cuff/sleeve ink.
          { d: "M 230 421 L 244 414.6 L 256 411", strokeWidth: 8, strokeLinecap: "round" },
          { d: "M 259 477.5 L 271 465", strokeWidth: 8.4, strokeLinecap: "round" },
        ],
        pivot: CARD_CUFF,
        layer: "front",
      },
    ]),
    extras: [
      {
        // Outer folio left-border continuation strictly behind her pointing hand & curled fingers
        // at t=0 (masked by POINTING_ARM_OCCLUDER so 0.00% restΔ, revealing cleanly as she leans).
        name: "folio-left-bridge",
        d: "M 577.4 406 L 556.6 484",
        strokeWidth: 6.6,
        strokeLinecap: "round",
        pivot: [564, 446],
        layer: "back",
      },
      {
        // Inner folio left page-border continuation strictly behind her pointing index finger at t=0.
        name: "folio-inner-bridge",
        d: "M 590.4 410 L 580.6 447",
        strokeWidth: 3.2,
        strokeLinecap: "round",
        pivot: [584, 433],
        layer: "back",
      },
      {
        // Smooth convex right-shoulder & vertical torso-side continuations hidden behind the held
        // update card at t=0 (pivot [0, 0] keeps identity coords matching userSpaceOnUse cardMask).
        name: "card-torso-bridge",
        d: "M 362 326 Q 388 341 405 383 M 358.5 408 L 361.4 440",
        strokeWidth: 7.6,
        strokeLinecap: "round",
        parent: "person-upper",
        pivot: [0, 0],
        layer: "back",
      },
      {
        // Left torso side continuation strictly hidden behind her bent forearm at t=0 (masked by
        // LEFT_ARM_OCCLUDER for 0.00% restΔ, revealing cleanly as her left elbow swings forward).
        name: "left-torso-bridge",
        d: "M 196 526 Q 199.5 492 208 462",
        strokeWidth: 8.0,
        strokeLinecap: "round",
        parent: "person-upper",
        pivot: [0, 0],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    trimCuts(stage);

    // -------------------------------------------------------------------------
    // F2 (600 ms): bold bell jump, rock, and full fude-weight acoustic arcs.
    // -------------------------------------------------------------------------
    const bellDome = {
      y: flow([[0, 0], [160, 0], [420, -14], [620, -11], [860, 0], [DURATION, 0]]),
      rotate: (ms) => loopPendulum(ms, { peak: 14, period: 220, decay: 0.58, at: 160, dur: 960 }),
    };
    move(ctx, "bell-dome", bellDome);
    move(ctx, "bell-ticks", loopArc(8, -8, { bow: -2, at: 180, out: 280, hold: 240, back: 460 }));
    const arcPts = (r, a0, a1, n = 16) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
        return [1004 + r * Math.cos(a), 560 + r * Math.sin(a)];
      });
    const rings = !stage.layers
      ? []
      : [
          ...inkStroke(stage, ctx, { points: arcPts(62, -138, -68), widths: [3.5, 11.5, 11.5, 3.5], at: 160, dur: 300, hold: 240, fadeDur: 260 }),
          ...inkStroke(stage, ctx, { points: arcPts(92, -138, -68), widths: [3.5, 11.5, 11.5, 3.5], at: 280, dur: 300, hold: 240, fadeDur: 260 }),
        ];

    // -------------------------------------------------------------------------
    // Distinct 3-silhouette arc: F2 recoil -> F3-F4 deep lean across folio -> F5-F6 straighten & compare card.
    // -------------------------------------------------------------------------
    const hipX = flow([[0, 0], [180, 0], [560, -10], [820, -8], [1360, 28], [2140, 28], [2620, 10], [3360, 10], [4360, 0], [DURATION, 0]]);
    const hipY = flow([[0, 0], [180, 0], [560, 1], [820, 1], [1360, 10], [2140, 10], [2620, 3], [3360, 3], [4360, 0], [DURATION, 0]]);
    const knee = flow([[0, 0], [180, 0], [560, -4], [820, -3], [1360, 22], [2140, 22], [2620, 8], [3360, 8], [4360, 0], [DURATION, 0]]);
    const lean = flow([[0, 0], [180, 0], [560, -3], [840, -2], [1400, 15], [2140, 15], [2620, 4], [3360, 4], [4380, 0], [DURATION, 0]]);
    const legs = (y) => clamp01((897 - y) / 330);
    bend(stage, ctx, "person-lower", [
      { amount: hipX, shape: (_x, y) => [legs(y), 0] },
      { amount: hipY, shape: (_x, y) => [0, legs(y)] },
      { amount: knee, shape: (_x, y) => [Math.sin(Math.PI * legs(y)), 0] },
    ]);
    const upper = { x: hipX, y: hipY };
    const chest = { rotate: lean };
    move(ctx, "person-upper", upper);
    move(ctx, "person-chest", chest);

    // -------------------------------------------------------------------------
    // The card: still while the finger works, then up towards the eyes to compare.
    // -------------------------------------------------------------------------
    const leftArm = { rotate: flow([[0, 0], [2160, 0], [2680, -38], [3380, -38], [4340, 0], [DURATION, 0]]) };
    const heldCard = { rotate: flow([[0, 0], [2240, 0], [2760, 20], [3380, 20], [4360, 0], [DURATION, 0]]) };
    move(ctx, "left-reach", leftArm);
    const upperSleeve = carried(LEFT_SHOULDER, leftArm, (_x, y) => smooth((y - 306) / 105));
    move(ctx, "held-card-arm", heldCard);
    // The end of the sleeve goes along with the wrist.
    bend(stage, ctx, "left-arm", [...upperSleeve, ...carried(CARD_CUFF, heldCard, (x, y) => smooth(1.25 - Math.hypot(x - 262, y - 440) / 60))]);
    const [flutter] = followChain((ms) => leftArm.rotate(ms) + heldCard.rotate(ms) + lean(ms), { joints: 1, lag: 30, freq: 2.6, zeta: 0.72, duration: DURATION });
    const paper = { amount: flutter, shape: (x, y) => { const far = smooth((Math.hypot(x - 325, y - 420) - 34) / 90); return [-0.9 * far, 2.2 * far]; } };

    // -------------------------------------------------------------------------
    // The finger: traces circle (F3-F4), taps triangle, then eases back as reader straightens to compare card.
    // -------------------------------------------------------------------------
    const around = flow([[0, 0], [1380, 0], [1920, 2 * Math.PI], [DURATION, 2 * Math.PI]]);
    const fingerX = flow([[0, 0], [920, 0], [1380, 32], [1920, 32], [2180, 62], [2340, 62], [2680, 32], [3360, 32], [4360, 0], [DURATION, 0]]);
    const fingerY = flow([[0, 0], [920, 0], [1380, -14], [1920, -14], [2180, -8], [2340, -8], [2680, -4], [3360, -4], [4360, 0], [DURATION, 0]]);
    const finger = { x: (ms) => fingerX(ms) + 12 * (1 - Math.cos(around(ms))), y: (ms) => fingerY(ms) - 12 * Math.sin(around(ms)) };
    // The wrist gives a little later than the arm.
    const pointingHand = { rotate: flow([[0, 0], [1000, 0], [1480, -5], [2200, -7], [2720, -4], [3380, -4], [4320, 0], [DURATION, 0]]) };
    const armAt = once((ms) => {
      const shoulder = xformPt(RIGHT_SHOULDER, PERSON_SPINE, hipX(ms), hipY(ms), lean(ms));
      const line = ([ax, ay], [bx, by]) => [Math.hypot(bx - ax, by - ay), (Math.atan2(by - ay, bx - ax) * 180) / Math.PI];
      const [restFar, restDeg] = line(RIGHT_SHOULDER, rotatePt(POINTING_TIP, POINTING_WRIST, pointingHand.rotate(ms)));
      const [far, deg] = line(shoulder, [POINTING_TIP[0] + finger.x(ms), POINTING_TIP[1] + finger.y(ms)]);
      // The lean does the reaching. The shoulder blade gives the last few units, behind the card.
      const slide = Math.max(-22, Math.min(22, far - restFar));
      const along = ((deg - lean(ms)) * Math.PI) / 180;
      return { x: slide * Math.cos(along), y: slide * Math.sin(along), rotate: shortestAngleDeg(restDeg, deg) - lean(ms) };
    });
    const pointingArm = { x: (ms) => armAt(ms).x, y: (ms) => armAt(ms).y, rotate: (ms) => armAt(ms).rotate };
    move(ctx, "pointing-arm", pointingArm);
    move(ctx, "pointing-hand", pointingHand);

    // -------------------------------------------------------------------------
    // The look: every thought starts in the eyes, and the head follows.
    // -------------------------------------------------------------------------
    const headTurn = flow([[0, 0], [200, 0], [560, -14], [840, -13], [1360, 12], [2160, 13], [2720, -13], [3380, -13], [4380, 0], [DURATION, 0]]);
    move(ctx, "person-head", { rotate: headTurn });
    // The curls arrive a little late.
    const [hair] = followChain((ms) => headTurn(ms) + lean(ms), { joints: 1, lag: 40, freq: 2.2, zeta: 0.72, duration: DURATION });
    bend(stage, ctx, "person-head", [
      // The neck stays in the collar.
      ...carried(PERSON_NECK, { rotate: (ms) => -headTurn(ms) }, (_x, y) => smooth((y - 270) / 32)),
      { amount: hair, shape: (x, y) => [2.4 * smooth((296 - y) / 120) * smooth((350 - x) / 80), -0.9 * smooth((330 - x) / 90) * smooth((296 - y) / 60)] },
    ]);
    const eyeInk = stage.frames?.get?.("person-eye")?.inner.firstChild ?? null;
    eyeDart(ctx, eyeInk, [[160, 8, 1], [820, 6, 6], [1980, 8, 5], [2200, -1, 6], [2680, 5, -3], [3580, 0, 0]]);
    blink(ctx, "person-eye", [840, 3560]);

    const weight = (ms) => Math.max(0, hipX(ms)) / 28;
    if (stage.layers) mountContactShadow(stage, ctx, { at: [342, 961], width: 180, travel: (ms) => 0.4 * hipX(ms), strokes: 2, show: weight });

    // -------------------------------------------------------------------------
    // What lies in front hides what lies behind.
    // -------------------------------------------------------------------------
    const cardShape = [[0, 0], {}, [LEFT_ARM_OCCLUDER], [LEFT_SHOULDER, leftArm, [], [CARD_CUFF, heldCard, [CARD_AND_HAND_OCCLUDER]]]];
    const copies = (shape, polygons) => polygons.filter((polygon) => polygon.getAttribute("points") === shape.join(" "));
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const sweater = [...(stage.frames?.get?.("person-upper")?.inner.children ?? [])].filter((child) => child !== node("person-chest"));
    behind(stage, ctx, Object.values(stage.layers ?? {}).slice(0, 2), [PERSON_WAIST, upper, [], [PERSON_SPINE, chest, [], [RIGHT_SHOULDER, pointingArm, [POINTING_ARM_OCCLUDER], [POINTING_WRIST, pointingHand, [POINTING_HAND_OCCLUDER]]]]]);
    // `bend` leaves out a group that also holds an extra, so the ink of the sweater is named here.
    const knit = sweater.filter((child) => !child.hasAttribute("data-actor")).flatMap((child) => (child.tagName === "path" ? [child] : [...child.querySelectorAll("path")]));
    const cards = behind(stage, ctx, sweater, [PERSON_SPINE, chest, [], cardShape, [RIGHT_SHOULDER, pointingArm, [SLEEVE_ROOT_OCCLUDER]]]);
    if (sweater.length) {
      behind(stage, ctx, rings, [BELL_FOOT, bellDome, [BELL_OCCLUDER]]);
      cards.push(...behind(stage, ctx, [node("pointing-arm")], cardShape, [[0, 0], {}, [CHEST_OCCLUDER]]));
      behind(stage, ctx, [node("person-lower")], [PERSON_WAIST, upper, [SWEATER_HEM_OCCLUDER]]);
    }

    bend(stage, ctx, "held-card-arm", [paper], copies(CARD_AND_HAND_OCCLUDER, cards));
    bend(stage, ctx, null, upperSleeve, copies(LEFT_ARM_OCCLUDER, cards));
    const ribs = (x, y) => smooth((562 - 0.1 * (x - 190) - y) / 95);
    bend(stage, ctx, "person-upper", carried(PERSON_SPINE, chest, ribs), [...knit, stage.layers && ctx.extra("card-torso-bridge"), stage.layers && ctx.extra("left-torso-bridge")]);
  },
};
