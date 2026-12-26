import { ZERO, smooth, xformPt } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5360;

// The seat on the right page, the neck, the ribbon where it enters the gutter, the star and the free tail
const SEAT_PIVOT = [912, 444];
const NECK_PIVOT = [890, 294];
const SHAFT_PIVOT = [734, 480];
const STAR_PIVOT = [745, 272];
const TAIL_PIVOT = [604, 874];
const UPPER_GRIP = [774, 312];
const LOWER_GRIP = [774, 386];

// The white hands, sleeves, sweater and calves of the reader, which hide the ribbon and the page rim behind them
const PERSON_HANDS_OCCLUDER = [
  [750, 304],
  [788, 306],
  [856, 286],
  [934, 296],
  [986, 355],
  [982, 434],
  [926, 446],
  [910, 464],
  [894, 496],
  [832, 496],
  [812, 462],
  [820, 444],
  [838, 400],
  [750, 418],
  [746, 380],
  [784, 372],
  [846, 344],
  [786, 346],
  [752, 340],
];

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

/** Moves a whole actor, or the mover of an occluder. It is drawn in one layer with the rest, so at rest it is the drawing to the pixel. */
function drive(ctx, target, { x = ZERO, y = ZERO, rotate = ZERO }) {
  ctx.tween({
    onUpdate: (_u, ms) => {
      const node = typeof target === "string" ? ctx.actor(target) : target;
      const move = [x(ms), y(ms), rotate(ms)];
      if (move.every((value) => Math.abs(value) < 1e-6)) node?.removeAttribute("transform");
      else node?.setAttribute("transform", `translate(${move[0].toFixed(2)} ${move[1].toFixed(2)}) rotate(${move[2].toFixed(3)})`);
    },
  });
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

/** The seat and the shoes stay, the back and the shoulders lean. */
const leaning = (_x, y) => smooth((432 - y) / 105);
/** 1 on the lower arm, 0 on the upper one. */
const isLowerArm = (x, y) => smooth((y - (343 - 0.11 * (x - 750))) / 12);
const alongArm = (x) => smooth((876 - x) / 84);
/** The ribbon is free above the pages and lies still in the gutter. */
const freeRibbon = (y) => 1 - smooth((y - 372) / 146);
const bowOf = (y) => Math.sin(Math.PI * smooth((y - 262) / 256));

export default {
  key: "ink/memory",
  style: "ink",
  name: "memory",
  id: "A02",
  title: "Keep what matters",
  src: "artwork/memory-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the drawn ink alone: the ribbon bows between the two hands of the reader and is smoothed back into the gutter, a small wave runs down it to the forked tail, and the reader leans from a fixed seat. Only hidden ribbon and page-rim ends are added behind the hands and the spine.",
  means:
    "A tiny reader on a huge open book finds a passage, lifts the star ribbon out of the fold, lays it at the right place and smooths it down until the forked tail hangs still.",
  says:
    "The reader finds the passage, draws the star ribbon clear of the fold and smooths it back into place, then nods while its forked tail swings to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open book, tall star ribbon and seated reader remain clear with motion off.",
  beats: [
    { at: 0, label: "The tiny reader holds the star ribbon over the open book" },
    { at: 300, label: "The gaze drops to the passage and the shoulders follow it forward" },
    { at: 1000, label: "The lower hand slides down the ribbon to a better grip" },
    { at: 1540, label: "The ribbon comes up out of the gutter; the star inclines toward the reader" },
    { at: 2340, label: "Between the hands the ribbon bows toward the chosen page and the tail draws up" },
    { at: 3200, label: "One long stroke smooths it down; the fold and the page stack give a little" },
    { at: 3700, label: "The forked tail swings out, the star stands upright, the three rays open, and the reader nods" },
    { at: 5240, label: "Reader, ribbon and book are back in the drawn pose" },
  ],
  rig: {
    basePivot: [724, 650],
    actors: [
      // Three quiet emphasis ticks upper-left of the star finial (calm outward breath, steady opacity)
      { name: "tick-top", islands: [16], pivot: [614, 144], layer: "front" },
      { name: "tick-mid", islands: [22], pivot: [591, 201], layer: "front" },
      { name: "tick-bot", islands: [15], pivot: [609, 258], layer: "front" },

      // Four interior page lines only (whisper-subtle critically damped cushion; outer book edges stay grounded in base)
      { name: "page-left-top", islands: [6], pivot: [493, 539], layer: "back" },
      { name: "page-left-bot", islands: [10], pivot: [447, 571], layer: "back" },
      { name: "page-right-top", islands: [7], pivot: [974, 621], layer: "back" },
      { name: "page-right-bot", islands: [8], pivot: [949, 658], layer: "back" },
    ],
    cuts: [
      {
        // Tall vertical ribbon shaft sliding smoothly down the (-9 : +78) spine axis into the stationary
        // spine slotClip. `baseExcludePolygon` stops cleanly at y=492 while `polygon` and `slotClip` extend
        // 32px lower to y=524 right into base's solid black spine channel, guaranteeing zero white crack!
        name: "bookmark-shaft",
        fromIsland: 0,
        polygon: [
          [710, 266],
          [745, 250],
          [778, 268],
          [776, 304],
          [758, 314],
          [758, 344],
          [774, 352],
          [772, 374],
          [746, 386],
          [746, 422],
          [781, 430],
          [779, 484],
          [774, 524],
          [702, 524],
          [710, 464],
          [712, 438],
          [714, 360],
        ],
        baseExcludePolygon: [
          [710, 266],
          [745, 250],
          [778, 268],
          [776, 304],
          [758, 314],
          [758, 344],
          [774, 352],
          [772, 374],
          [746, 386],
          [746, 422],
          [781, 430],
          [779, 480],
          [772, 492],
          [708, 492],
          [710, 464],
          [712, 438],
          [714, 360],
        ],
        slotClip: [
          [560, 0],
          [920, 0],
          [920, 524],
          [560, 524],
        ],
        attachPaths: [
          {
            // Rest-hidden ribbon fill behind upper hand grip (masked at t=0 by PERSON_HANDS_OCCLUDER)
            d: "M 748 302 L 774 302 L 772 348 L 748 348 Z",
            fill: "currentColor",
            stroke: "none",
          },
          {
            // Rest-hidden ribbon fill behind lower hand grip (masked at t=0 by PERSON_HANDS_OCCLUDER)
            d: "M 742 372 L 775 372 L 775 432 L 742 432 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        includeIslands: [33, 43, 45, 62, 63, 65, 67, 69],
        pivot: SHAFT_PIVOT,
        layer: "front",
      },
      {
        // Five-pointed star finial analytically locked to `bookmark-shaft` as an unmasked sibling so
        // `PERSON_HANDS_OCCLUDER` masks only `bookmark-shaft`, never slicing the star finial.
        name: "bookmark-star",
        fromIsland: 0,
        polygon: [
          [656, 110],
          [838, 110],
          [838, 280],
          [778, 276],
          [774, 270],
          [745, 256],
          [712, 272],
          [708, 282],
          [656, 282],
        ],
        baseExcludePolygon: [
          [656, 110],
          [838, 110],
          [838, 280],
          [778, 276],
          [774, 268],
          [745, 252],
          [712, 268],
          [708, 282],
          [656, 282],
        ],
        pivot: STAR_PIVOT,
        layer: "front",
      },
      {
        // Bottom swallowtail ribbon tail emerging cleanly out the bottom book spine behind a stationary slotClip.
        // `baseExcludePolygon` begins at y=897 (strictly below base's solid black spine lip y=864..896) so zero
        // vertical white spine crack can ever open during the glide or pendulum swing.
        name: "bookmark-tail",
        fromIsland: 0,
        polygon: [
          [544, 898],
          [636, 898],
          [636, 986],
          [522, 986],
        ],
        baseExcludePolygon: [
          [542, 897],
          [638, 897],
          [636, 986],
          [522, 986],
        ],
        slotClip: [
          [420, 896],
          [546, 896],
          [550, 884],
          [642, 884],
          [646, 896],
          [740, 896],
          [740, 1086],
          [420, 1086],
        ],
        attachPaths: [
          {
            // Rest-hidden upper ribbon continuation locked to the true 90px tail width & -0.25 spine slope
            d: "M 545 904 L 586 738 L 676 738 L 634 904 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: TAIL_PIVOT,
        layer: "front",
      },
      {
        // Tiny charming perched person's torso, seated legs/shoes, and both reaching arms/hands
        // pivoting organically at her seated contact on the right open page rim [912, 444].
        // Back contour cuts strictly above the right page rim (y <= 434 at x >= 968) so zero rim shard lifts.
        name: "person-torso",
        fromIsland: 0,
        polygon: [
          [744, 302],
          [774, 294],
          [838, 280],
          [852, 282],
          [888, 304],
          [918, 287],
          [925, 270],
          [930, 254],
          [975, 262],
          [1030, 324],
          [1030, 418],
          [984, 426],
          [968, 434],
          [920, 438],
          [910, 464],
          [898, 512],
          [828, 512],
          [812, 462],
          [830, 424],
          [744, 426],
          [744, 372],
          [776, 354],
          [750, 348],
        ],
        baseExcludePolygon: [
          [754, 302],
          [770, 278],
          [842, 278],
          [856, 282],
          [888, 304],
          [900, 280],
          [905, 250],
          [930, 250],
          [975, 262],
          [1030, 324],
          [1030, 418],
          [984, 426],
          [968, 434],
          [920, 438],
          [906, 460],
          [896, 512],
          [828, 512],
          [812, 462],
          [834, 422],
          [744, 426],
          [744, 372],
          [776, 354],
          [754, 348],
        ],
        pivot: SEAT_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (`parent: "person-torso"`) hinged at neck [890, 294] with all facial feature islands.
        // Inherits the torso's organic forward lean with zero shear and lags 95ms in a warm approving nod.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [840, 212],
          [954, 212],
          [954, 212],
          [930, 254],
          [925, 270],
          [918, 286],
          [888, 308],
          [854, 292],
          [840, 276],
        ],
        baseExcludePolygon: [
          [840, 212],
          [954, 212],
          [954, 212],
          [930, 254],
          [925, 270],
          [918, 286],
          [888, 304],
          [854, 288],
          [840, 274],
        ],
        includeIslands: [26, 28, 29, 30],
        pivot: NECK_PIVOT,
        layer: "front",
      },
    ],
    extras: [
      {
        // Rest-hidden smooth continuation of the right page's upper rim underneath the perched shoes/seat,
        // masked behind PERSON_HANDS_OCCLUDER so the page rim stays unbroken as she leans forward.
        name: "page-rim-bridge",
        d: "M 796 484 Q 864 442 978 438",
        stroke: "currentColor",
        strokeWidth: 15,
        strokeLinecap: "round",
        pivot: [880, 454],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);

    // The ribbon leads: up out of the fold, then down in one stroke that ends a little deeper than it began.
    const shaft = {
      x: flow([[0, 0], [700, 2], [2340, 9], [3180, -3], [3800, 0]]),
      y: flow([[0, 0], [520, 5], [1400, 1], [2360, -40], [3120, 13], [3560, 4], [4300, 0]]),
      rotate: flow([[0, 0], [640, 1.8], [1400, 1.2], [2360, 5], [3200, -1.6], [3720, 0.7], [4300, 0]]),
    };
    const bow = flow([[0, 0], [900, 3], [1500, 4], [2380, 30], [3060, -9], [3560, 4], [4200, 0]]);
    const ribbonAt = ([x, y], ms) => {
      const w = freeRibbon(y);
      const [tx, ty] = xformPt([x, y], SHAFT_PIVOT, shaft.x(ms), shaft.y(ms), shaft.rotate(ms));
      return [x + (tx - x) * w + bow(ms) * bowOf(y), y + (ty - y) * w];
    };
    bendArt(stage, ctx, "bookmark-shaft", [
      ...carried(SHAFT_PIVOT, shaft, (_x, y) => freeRibbon(y)),
      { amount: bow, shape: (_x, y) => [bowOf(y), 0] },
    ]);

    // The star rides on the top of the ribbon and nods over 100 ms after it.
    const starNod = flow([[0, 0], [620, 3.5], [1300, 1.5], [2440, 7], [3280, -6], [3760, 3.4], [4240, -1.2], [4760, 0]]);
    drive(ctx, "bookmark-star", {
      x: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[0] - STAR_PIVOT[0],
      y: (ms) => ribbonAt([STAR_PIVOT[0], 262], ms)[1] - 262,
      rotate: (ms) => shaft.rotate(ms) + starNod(ms),
    });

    // The reader leans from the seat: forward to read, back to pull, and forward again with the smoothing stroke.
    const lean = {
      x: flow([[0, 0], [1100, -3], [2300, 5], [3200, -5], [4100, 0], [5200, 0]]),
      y: flow([[0, 0], [600, 5], [1400, 4], [2200, -5], [3180, 8], [3900, 2], [4500, -2], [5200, 0]]),
      rotate: flow([[0, 0], [560, -4], [1200, -7], [1560, -6], [2360, 7], [3180, -10], [3640, -8], [4320, 1.4], [5220, 0]]),
    };
    const slide = flow([[0, 0], [640, 0], [1360, 34], [1700, 32], [2400, 14], [3220, 52], [3760, 44], [4900, 0]]);
    // Both hands stay on the edge of the ribbon, wherever it bows. The lower one also slides along it.
    const gripTracks = (grip, along) => {
      const goal = (ms) => {
        const [x, y] = ribbonAt([grip[0], grip[1] + along(ms)], ms);
        const leaned = xformPt(grip, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms));
        const w = leaning(...grip);
        return [x - (grip[0] + (leaned[0] - grip[0]) * w), y - (grip[1] + (leaned[1] - grip[1]) * w)];
      };
      return { x: (ms) => goal(ms)[0], y: (ms) => goal(ms)[1], rotate: (ms) => shaft.rotate(ms) - lean.rotate(ms) * 0.6 };
    };
    // The eyes lead: the head drops before the shoulders do, and nods once when the ribbon lies still.
    const nod = flow([
      [0, 0], [360, -7], [1100, -9], [1700, -2], [2420, 6], [3100, -5], [3700, -1], [4060, 3], [4340, -8], [4700, 1.5], [5180, 0],
    ]);
    const reader = [
      ...carried(SEAT_PIVOT, lean, leaning),
      ...carried(UPPER_GRIP, gripTracks(UPPER_GRIP, () => 0), (x, y) => alongArm(x) * (1 - isLowerArm(x, y)) * (y < 440 ? 1 : 0)),
      ...carried(LOWER_GRIP, gripTracks(LOWER_GRIP, slide), (x, y) => alongArm(x) * isLowerArm(x, y) * smooth((452 - y) / 24)),
    ];
    // The collar stays at the nape while the head nods.
    reader.push(...carried(NECK_PIVOT, { x: ZERO, y: ZERO, rotate: nod }, (x, y) => smooth((962 - x) / 36) * smooth((x - 912) / 8) * smooth((304 - y) / 16)));
    const hands = mountOccluder(stage, {
      name: "reader",
      targets: [{ actor: "bookmark-shaft" }, { actor: "page-rim-bridge" }],
      pivot: null,
      polygon: PERSON_HANDS_OCCLUDER,
    });
    bendArt(stage, ctx, "person-torso", reader, [hands?.poly]);

    drive(ctx, "person-head", {
      x: (ms) => xformPt(NECK_PIVOT, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms))[0] - NECK_PIVOT[0],
      y: (ms) => xformPt(NECK_PIVOT, SEAT_PIVOT, lean.x(ms), lean.y(ms), lean.rotate(ms))[1] - NECK_PIVOT[1],
      rotate: (ms) => lean.rotate(ms) + nod(ms),
    });

    // The pull and the stroke run down the fold. The gutter part of the ribbon passes them on to the tail, late.
    const pulse = flow([[0, 0], [1300, 0], [2100, 9], [2900, 6], [3380, -13], [3860, 5], [4500, 0]]);
    const press = flow([[0, 0], [2700, 0], [3300, 9], [3820, -2.5], [4400, 0]]);
    const rimEnd = [710, 445];
    // The end of the left page rim follows the edge of the ribbon, which it touches.
    const beside = (x, y) => smooth((x - 628) / 80) * smooth((744 - x) / 20) * smooth((y - 340) / 60) * smooth((520 - y) / 60);
    bendArt(stage, ctx, "base", [
      { amount: (ms) => ribbonAt(rimEnd, ms)[0] - rimEnd[0], shape: (x, y) => [beside(x, y), 0] },
      { amount: (ms) => ribbonAt(rimEnd, ms)[1] - rimEnd[1], shape: (x, y) => [0, beside(x, y)] },
      {
        amount: pulse,
        shape: (x, y) => {
          const aside = (x - (742 - (y - 480) * 0.36)) / 78;
          return [Math.abs(aside) < 1 ? (1 - aside * aside) ** 2 * smooth((y - 510) / 110) * smooth((880 - y) / 120) : 0, 0];
        },
      },
      {
        amount: press,
        shape: (x, y) => [0, smooth((y - 670) / 60) * smooth((850 - y) / 50) * Math.exp(-(((x - 660) / 230) ** 2))],
      },
    ]);
    // The tail bends from the edge of the book, and its two points arrive a moment apart.
    const swing = {
      x: ZERO,
      y: flow([[0, 0], [760, 2], [1500, 1], [2480, -13], [3260, 11], [3800, 2], [4500, 0]]),
      rotate: flow([[0, 0], [820, 5], [1500, -2], [2560, -14], [3380, 14], [3960, -10], [4460, 6], [4900, -2], [5240, 0]]),
    };
    const point = (late) =>
      flow([[0, 0], [900 + late, 3], [1600 + late, -2], [2640 + late, 9], [3440 + late, -9], [4020 + late, 8], [4560 + late, -3], [5240, 0]]);
    const below = (y) => smooth((y - 893) / 40);
    const tip = (y) => smooth((y - 910) / 60);
    bendArt(stage, ctx, "bookmark-tail", [
      ...carried(TAIL_PIVOT, swing, (_x, y) => below(y)),
      { amount: point(0), shape: (x, y) => [tip(y) * smooth((604 - x) / 24), 0] },
      { amount: point(90), shape: (x, y) => [tip(y) * (1 - smooth((604 - x) / 24)), 0] },
    ]);

    // The written lines give with the stroke, near the fold first.
    const lines = [
      { name: "page-left-top", at: 3000, turn: 0.7 },
      { name: "page-right-top", at: 3060, turn: -0.7 },
      { name: "page-left-bot", at: 3120, turn: 0.6 },
      { name: "page-right-bot", at: 3180, turn: -0.6 },
    ];
    for (const { name, at, turn } of lines) {
      const give = flow([[at - 1300, 0], [at - 600, -0.5], [at + 260, 1], [at + 760, -0.25], [at + 1300, 0]]);
      drive(ctx, name, { y: (ms) => 9 * give(ms), rotate: (ms) => turn * give(ms) });
    }

    const rays = [
      { name: "tick-top", at: 3180, dx: -14, dy: -17 },
      { name: "tick-mid", at: 3290, dx: -24, dy: 0 },
      { name: "tick-bot", at: 3400, dx: -16, dy: 15 },
    ];
    for (const { name, at, dx, dy } of rays) {
      const open = flow([[0, 0], [600, 0.18], [1700, 0], [2400, -0.5], [at + 440, 1], [at + 900, 0.7], [at + 1700, 0]]);
      drive(ctx, name, { x: (ms) => dx * open(ms), y: (ms) => dy * open(ms) });
    }
  },
};
