import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { blink, eyeDart, followChain, mountContactShadow, particles, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopArc, loopPendulum, shortestAngleDeg, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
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
    "The drawn reader, card, folio and bell do all the acting. A few extra ink marks carry what a still drawing cannot show: two sound rings that wake the scene, dry speed lines behind the thrown finger, and floor strokes under the feet that take the weight. They are gone at both ends of the loop.",
  means:
    "The desk bell rings. A reader looks up, pulls the update card close to the face and sinks back on the heels, then folds deep over the open folio and throws a finger at the circle. The finger follows the circle, stops, and jumps to the triangle. The answer lands: the reader springs upright with the finger still out, holds the card up to compare, and nods. The hand comes home on a low arc and the card settles against the chest.",
  says:
    "The bell rings, the reader checks the card, folds over the folio to trace the circle and the triangle, springs upright as it clicks, compares the card once more and nods.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the standing reader, update card, open folio, desk bell, inbox tray and pinned check stay legible with motion off.",
  beats: [
    { at: 0, label: "Ding: the desk bell rocks on its foot and the eye darts towards it" },
    { at: 700, label: "The reader pulls the update card close and sinks back on the heels to read it" },
    { at: 1300, label: "Of course, the folio: the whole body folds forward behind one thrown finger" },
    { at: 1900, label: "The finger follows the circle, stops, then jumps to the triangle and taps twice" },
    { at: 2960, label: "It clicks: the reader springs upright, chin up, with the finger still pointing" },
    { at: 3300, label: "Double check: the card comes up to the eye while the arm drops away" },
    { at: 3780, label: "A blink and one clear nod, and the pinned check on the wall agrees" },
    { at: 4400, label: "The card settles against the chest and the finger is back on the folio" },
  ],
  rig: {
    actors: [
      {
        // Two attentive ticks beside the standing person's brow, mounted to her skeletal head.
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
      {
        // Subtle graphic confirmation ticks beside the stationary wall-pinned checkmark sheet.
        name: "wall-ticks",
        islands: [16, 22],
        pivot: [945, 186],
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
    // The bell calls: the dome rocks on its foot, and the sound opens in rings.
    // -------------------------------------------------------------------------
    move(ctx, "bell-dome", { rotate: (ms) => loopPendulum(ms, { peak: 6, period: 170, decay: 0.72, at: 40, dur: 1100 }) });
    const ring = loopArc(12, -12, { bow: -3, at: 60, out: 240, hold: 260, back: 900 });
    move(ctx, "bell-ticks", ring);
    const rings = !stage.layers ? [] : particles(stage, ctx, { preset: "chime", origin: [1004, 580], spread: [0, 0], count: 3, birth: 20, life: 720, seed: 5 });

    // -------------------------------------------------------------------------
    // Weight: up to listen, down into the heels, a full fold over the folio, and a quick recoil.
    // -------------------------------------------------------------------------
    const hipX = flow([[0, 0], [460, 3], [1180, -15], [1720, 13], [2760, 18], [3180, -6], [3700, -4], [4300, 1.5], [4760, 0]]);
    const hipY = flow([[0, 0], [460, -2], [1180, 11], [1480, 3], [1820, 10], [2760, 13], [3140, -3], [3640, 2], [4200, 0]]);
    const knee = flow([[0, 0], [460, -3], [1180, 13], [1500, 5], [1840, 15], [2760, 18], [3140, -3], [3640, 3], [4300, 0]]);
    const lean = flow([[0, 0], [440, -3], [1180, -6.5], [1740, 18], [2100, 19.5], [2780, 21], [2900, 21], [3200, -4], [3420, -5], [3960, 2], [4640, 0]]);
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
    // The card: up to the face, aside for the folio, up again to compare, then hugged to the chest.
    // -------------------------------------------------------------------------
    const leftArm = { rotate: flow([[0, 0], [420, 3], [1160, -25], [1420, -22], [1900, 3], [2860, 2], [3320, -24], [3860, -21], [4320, 4], [4800, 0]]) };
    const heldCard = { rotate: flow([[0, 0], [500, 3], [1240, 11], [1500, 8], [2000, -7], [2900, -5], [3400, 10], [3900, 8], [4400, -4], [4860, 0]]) };
    move(ctx, "left-reach", leftArm);
    const upperSleeve = carried(LEFT_SHOULDER, leftArm, (_x, y) => smooth((y - 306) / 105));
    move(ctx, "held-card-arm", heldCard);
    // The end of the sleeve goes along with the wrist.
    bend(stage, ctx, "left-arm", [...upperSleeve, ...carried(CARD_CUFF, heldCard, (x, y) => smooth(1.25 - Math.hypot(x - 262, y - 440) / 60))]);
    const [flutter] = followChain((ms) => leftArm.rotate(ms) + heldCard.rotate(ms) + lean(ms), { joints: 1, lag: 30, freq: 3, zeta: 0.3, duration: DURATION });
    const paper = { amount: flutter, shape: (x, y) => { const far = smooth((Math.hypot(x - 325, y - 420) - 34) / 90); return [-0.35 * far, 0.8 * far]; } };

    // -------------------------------------------------------------------------
    // The finger: withdrawn, thrown at the circle, around it, a stop, then straight to the triangle.
    // -------------------------------------------------------------------------
    const finger = {
      x: flow([[0, 0], [420, -6], [1220, -34], [1680, 24], [1900, 44], [2080, 60], [2300, 60], [2440, 80], [2660, 92], [3080, 90], [3700, 8], [4060, -10], [4700, 0]]),
      y: flow([[0, 0], [420, -6], [1220, 14], [1680, 14], [1900, 26], [2080, 16], [2300, 16], [2440, 8], [2660, 18], [3080, 18], [3560, 48], [4060, 14], [4700, 0]]),
    };
    const armAt = once((ms) => {
      const shoulder = xformPt(RIGHT_SHOULDER, PERSON_SPINE, hipX(ms), hipY(ms), lean(ms));
      const line = ([ax, ay], [bx, by]) => [Math.hypot(bx - ax, by - ay), (Math.atan2(by - ay, bx - ax) * 180) / Math.PI];
      const [restFar, restDeg] = line(RIGHT_SHOULDER, POINTING_TIP);
      const [far, deg] = line(shoulder, [POINTING_TIP[0] + finger.x(ms), POINTING_TIP[1] + finger.y(ms)]);
      // What the lean does not reach, the shoulder gives: it slides out from behind the card.
      const slide = Math.max(-26, Math.min(26, far - restFar));
      const along = ((deg - lean(ms)) * Math.PI) / 180;
      return { x: slide * Math.cos(along), y: slide * Math.sin(along), rotate: shortestAngleDeg(restDeg, deg) - lean(ms) };
    });
    const pointingArm = { x: (ms) => armAt(ms).x, y: (ms) => armAt(ms).y, rotate: (ms) => armAt(ms).rotate };
    // The wrist cocks, drops on the detail, taps twice at the triangle, and trails on the way home.
    const pointingHand = { rotate: flow([[0, 0], [1200, -14], [1560, 9], [1900, -4], [2300, 3], [2440, -7], [2580, 5], [2700, -4], [2820, 3], [3100, 0], [3600, 14], [4140, -6], [4760, 0]]) };
    move(ctx, "pointing-arm", pointingArm);
    move(ctx, "pointing-hand", pointingHand);
    if (stage.layers) smear(stage, ctx, { of: (ms) => [560 + finger.x(ms), 452 + finger.y(ms)], at: 1260, dur: 460, threshold: 0.12, bristles: 3 });

    // -------------------------------------------------------------------------
    // The look: every thought starts in the eye, and the head follows.
    // -------------------------------------------------------------------------
    const headTurn = flow([[0, 0], [260, 0], [520, -8], [760, -7], [1140, 13], [1400, 11], [1760, 3], [2200, 5], [2420, 0], [2860, 1], [3080, -16], [3260, -15], [3500, 10], [3700, -9], [3920, 9], [4220, -3], [4760, 0]]);
    move(ctx, "person-head", { rotate: headTurn });
    // The curls and the free corner of the card arrive late.
    const [hair] = followChain((ms) => headTurn(ms) + lean(ms), { joints: 1, lag: 40, freq: 2.4, zeta: 0.32, duration: DURATION });
    bend(stage, ctx, "person-head", [
      // The neck stays in the collar.
      ...carried(PERSON_NECK, { rotate: (ms) => -headTurn(ms) }, (_x, y) => smooth((y - 282) / 20)),
      { amount: hair, shape: (x, y) => [1.5 * smooth((296 - y) / 120) * smooth((350 - x) / 80), -0.5 * smooth((330 - x) / 90) * smooth((296 - y) / 60)] },
    ]);
    const eyeInk = stage.frames?.get?.("person-eye")?.inner.firstChild ?? null;
    eyeDart(ctx, eyeInk, [[120, 7, 3], [860, -4, 7], [1240, 7, 4], [2160, 9, 1], [2960, 6, -6], [3260, -5, 7], [3600, 7, 0], [3980, 0, 0]]);
    blink(ctx, "person-eye", [300, 1330, 3040, 3800]);

    move(ctx, "person-ticks", loopArc(16, -14, { bow: -4, at: 2960, out: 200, hold: 420, back: 900 }));
    move(ctx, "wall-ticks", loopArc(14, -8, { bow: -3, at: 3720, out: 240, hold: 200, back: 800 }));
    if (stage.layers) mountContactShadow(stage, ctx, { at: [342, 961], width: 200, travel: (ms) => 0.6 * hipX(ms), strokes: 2 });

    // The camera leans in with the reader. It takes the whole picture along, so nothing comes apart.
    const near = flow([[0, 1], [1200, 1], [2100, 1.045], [2800, 1.05], [3500, 1.005], [4300, 1], [DURATION, 1]]);
    move(ctx, stage.layers?.base?.parentNode ?? null, { x: (ms) => 620 * (1 - near(ms)), y: (ms) => 470 * (1 - near(ms)), scaleX: near, scaleY: near });

    // -------------------------------------------------------------------------
    // What lies in front hides what lies behind.
    // -------------------------------------------------------------------------
    const cardShape = [[0, 0], {}, [LEFT_ARM_OCCLUDER], [LEFT_SHOULDER, leftArm, [], [CARD_CUFF, heldCard, [CARD_AND_HAND_OCCLUDER]]]];
    const copies = (shape, polygons) => polygons.filter((polygon) => polygon.getAttribute("points") === shape.join(" "));
    const node = (name) => stage.frames?.get?.(name)?.outer;
    const sweater = [...(stage.frames?.get?.("person-upper")?.inner.children ?? [])].filter((child) => child !== node("person-chest"));
    behind(stage, ctx, Object.values(stage.layers ?? {}).slice(0, 2), [PERSON_WAIST, upper, [], [PERSON_SPINE, chest, [], [RIGHT_SHOULDER, pointingArm, [POINTING_ARM_OCCLUDER], [POINTING_WRIST, pointingHand, [POINTING_HAND_OCCLUDER]]]]]);
    const cards = behind(stage, ctx, sweater, [PERSON_SPINE, chest, [], cardShape, [RIGHT_SHOULDER, pointingArm, [SLEEVE_ROOT_OCCLUDER]]]);
    if (sweater.length) {
      behind(stage, ctx, rings, [BELL_FOOT, {}, [BELL_OCCLUDER]]);
      cards.push(...behind(stage, ctx, [node("pointing-arm")], cardShape, [[0, 0], {}, [CHEST_OCCLUDER]]));
      behind(stage, ctx, [node("person-lower")], [PERSON_WAIST, upper, [SWEATER_HEM_OCCLUDER]]);
    }

    bend(stage, ctx, "held-card-arm", [paper], copies(CARD_AND_HAND_OCCLUDER, cards));
    bend(stage, ctx, null, upperSleeve, copies(LEFT_ARM_OCCLUDER, cards));
    const ribs = (x, y) => smooth((562 - 0.1 * (x - 190) - y) / 95);
    bend(stage, ctx, "person-upper", carried(PERSON_SPINE, chest, ribs), [stage.layers && ctx.extra("card-torso-bridge"), stage.layers && ctx.extra("left-torso-bridge")]);
  },
};
