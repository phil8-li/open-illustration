/** Tools and hardware. A tool lies along the x axis, with its working end at the origin. */

/** A short pencil. The tip is the origin and the eraser points along +x. */
export function pencil({ length = 460, w = 100 }, kit) {
  const b = w / 2;
  const cone = w * 1.18;
  const end = length;
  const band = end - w * 0.95;
  const wave = [[cone, -b], [cone + w * 0.09, -b * 0.55], [cone + w * 0.3, -b * 0.3], [cone + w * 0.12, b * 0.08], [cone + w * 0.27, b * 0.42], [cone * 0.98, b * 0.98]];
  const lead = 0.4;
  const strokes = [
    kit.stroke("upper", kit.route([[cone * lead * 0.6, -b * lead * 0.62], [cone, -b], [band, -b * 1.03]], { radius: 14, bow: 0.008 }), "sweep", "line", { tooth: [0.72] }),
    kit.stroke("lower", kit.route([[cone * lead * 0.6, b * lead * 0.6], [cone * 0.98, b], [band, b * 0.99]], { radius: 14, bow: -0.01 }), "drag", "load", { tooth: [0.5] }),
    kit.stroke("shaving", kit.curve(wave), "edge", "line"),
    kit.stroke("facet", kit.route([[cone + w * 0.32, -b * 0.26], [band - w * 0.1, -b * 0.24]], { bow: 0.012 }), "sweep", "thin"),
    kit.stroke("band", kit.curve([[band, -b * 1.12], [band + w * 0.09, 0], [band + 2, b * 1.12]]), "edge", "load"),
    kit.stroke("band-2", kit.curve([[band + w * 0.3, -b * 1.12], [band + w * 0.39, b * 0.05], [band + w * 0.29, b * 1.1]]), "edge", "line"),
    kit.stroke("eraser", kit.route([[band + w * 0.3, -b * 1.08], [end, -b * 0.98], [end + w * 0.02, b * 0.96], [band + w * 0.28, b * 1.06]], { radius: w * 0.32, bow: 0.02 }), "edge", "load"),
  ];
  const fills = [kit.route([[0, 0], [cone * lead, -b * lead * 1.12], [cone * lead * 1.16, b * 0.02], [cone * lead, b * lead * 1.1]], { radius: [3, 8, 14, 8], bow: 0.02, close: true })];
  return {
    strokes,
    fills,
    silhouette: kit.route([[0, 0], [cone, -b], [band, -b], [end, -b], [end, b], [band, b], [cone, b]], { radius: [2, 14, 2, w * 0.3, w * 0.3, 2, 14], close: true, bow: 0 }),
    pivot: [0, 0],
    anchors: { tip: [0, 0], end: [end, 0], middle: [length * 0.55, 0] },
  };
}

/**
 * A flashlight. The middle of the lens is the origin; it shines along +x and the barrel lies along -x.
 * The beam is a second layer: loose strokes that start clear of the lens, thin out and leave the light open.
 * It has no outline and no fill, so it cannot read as a solid cone.
 */
export function flashlight({ length = 400, w = 96, lens = 176, beam, front }, kit) {
  const b = w / 2;
  const m = lens / 2;
  const neck = -lens * 0.62;
  const tail = -length;
  const r = kit.weight.radius;
  const rim = [[0, -m], [lens * 0.13, 0], [2, m], [-lens * 0.13, 4]];
  const body = {
    strokes: [
      kit.stroke("glass", kit.curve(rim, { close: true, tension: 0.52 }), "edge", "load"),
      kit.stroke("crown", kit.route([[-4, -m], [neck * 0.45, -m * 0.96], [neck, -b], [tail, -b * 0.96]], { radius: r * 1.2, bow: 0.01 }), "sweep", "load", { tooth: [0.7] }),
      kit.stroke("belly", kit.route([[0, m], [neck * 0.45, m * 0.98], [neck, b], [tail, b * 0.98]], { radius: r * 1.2, bow: -0.01 }), "drag", "heavy", { tooth: [0.55] }),
      kit.stroke("cap", kit.route([[tail, -b * 0.96], [tail - w * 0.16, 0], [tail, b * 0.98]], { radius: r * 2.4 }), "edge", "load"),
    ],
    fills: [
      kit.route([[neck, -b], [neck * 0.5, -m * 0.95], [neck * 0.42, m * 0.97], [neck, b]], { radius: [4, r, r, 4], bow: [0, 0.05, 0, 0.05], close: true }),
      kit.route([[neck * 2, -b * 1.02], [neck * 1.52, -b * 1.02], [neck * 1.55, -b * 0.52], [neck * 1.98, -b * 0.5]], { radius: 8, close: true }),
    ],
    silhouette: kit.route([[0, -m], [lens * 0.12, 0], [0, m], [neck * 0.45, m * 0.98], [neck, b], [tail, b], [tail - w * 0.12, 0], [tail, -b], [neck, -b], [neck * 0.45, -m * 0.98]], { radius: r, close: true, bow: 0 }),
    pivot: [(neck + tail) / 2, 0],
    anchors: { lens: [0, 0], grip: [(neck + tail) / 2, 0], tail: [tail, 0] },
  };
  if (!beam) return body;
  const { reach = 520, spread = 17, rays = 3 } = beam;
  const strokes = [];
  const at = (deg, near, far, off) => {
    const t = Math.tan((deg * Math.PI) / 180);
    const line = (x) => [x, off + (x - 0) * t];
    return [line(near), line(far)];
  };
  strokes.push(kit.stroke("ray-high", kit.route(at(-spread, lens * 0.32, reach, -m * 0.84), { bow: 0.012 }), "drag", "line", { fray: true, tooth: [0.75] }));
  strokes.push(kit.stroke("ray-low", kit.route(at(spread * 0.94, lens * 0.34, reach * 0.93, m * 0.86), { bow: -0.012 }), "drag", "line", { fray: true, tooth: [0.7] }));
  const inner = [[-0.36, 0.34, 0.62], [0.05, 0.44, 0.86], [0.42, 0.33, 0.56], [-0.62, 0.6, 0.88], [0.7, 0.62, 0.86]];
  for (let i = 0; i < rays; i++) {
    const [k, near, far] = inner[i];
    strokes.push(kit.stroke(`ray-${i + 1}`, kit.route(at(spread * k, reach * near, reach * far, m * k * 0.86), { bow: 0.01 }), "dab", "line", { fray: true }));
  }
  return [body, { suffix: "beam", depth: front, strokes, silhouette: null, pivot: [0, 0], anchors: { spot: [reach, 0] } }];
}

/** A post with up to three pointing boards. `arms`: `[{ y, w, turn, side }]`, `side` 1 points right. */
export function signpost({ h = 640, w = 44, arms = [{ y: 0.12, w: 320, turn: -4, side: 1 }, { y: 0.36, w: 280, turn: 5, side: -1 }] }, kit) {
  const r = kit.weight.radius;
  const top = [2, -h];
  const post = {
    strokes: [
      kit.stroke("left", kit.route([[-w * 0.52, 0], [-w * 0.46, -h * 0.97], [w * 0.44, -h * 0.985]], { radius: r * 0.7, bow: 0.006 }), "sweep", "line"),
      kit.stroke("right", kit.route([[w * 0.44, -h * 0.985], [w * 0.55, 0]], { bow: -0.008 }), "drag", "heavy", { tooth: [0.6] }),
      kit.stroke("ground", kit.route([[-w * 2.4, 4], [w * 2.7, 8]], { bow: 0.012 }), "sweep", "line"),
    ],
    silhouette: kit.route([[-w * 0.5, 0], [-w * 0.46, -h * 0.97], [w * 0.44, -h * 0.98], [w * 0.54, 0]], { radius: r * 0.5, close: true, bow: 0 }),
    pivot: [0, 0],
    anchors: { foot: [0, 0], top },
  };
  const boards = arms.map(({ y, w: long, turn, side }, i) => {
    const hh = 44;
    const t = (turn * Math.PI) / 180;
    const [cx, cy] = [side * long * 0.12, -h * (1 - y)];
    const at = ([x, yy]) => [cx + side * x * Math.cos(t) - yy * Math.sin(t) * side, cy + x * Math.sin(t) + yy];
    const ring = [[-long * 0.45, -hh], [long * 0.36, -hh * 1.04], [long * 0.55, 0], [long * 0.35, hh], [-long * 0.44, hh * 0.96]].map(at);
    return {
      suffix: `arm-${i + 1}`,
      strokes: [kit.stroke("board", kit.route(ring, { radius: r * 0.7, bow: 0.01, close: true }), "edge", "load", { tooth: [0.3] }), kit.stroke("word", kit.route([at([-long * 0.27, 0]), at([long * 0.24, 3])], { bow: 0.01 }), "prose", "load")],
      silhouette: kit.route(ring, { radius: r * 0.7, bow: 0.01, close: true }),
      pivot: [0, cy],
      anchors: { tip: ring[2] },
    };
  });
  return [post, ...boards];
}

/**
 * One chunky link along the x axis. `over: { at: [0.1, 0.35], depth }` draws that share of the ring again on top,
 * so that the link passes over its neighbour there and under it everywhere else. The share runs clockwise from the right end.
 */
export function chainLink({ length = 320, w = 190, gauge = 44, over }, kit) {
  const outer = (inset) => {
    const [l, h] = [length / 2 - inset, w / 2 - inset];
    const c = Math.min(l, h);
    return [[l, h * 0.04], [l - c * 0.3, h * 0.74], [l - c, h], [-l + c * 0.94, h * 0.98], [-l + c * 0.27, h * 0.7], [-l, -h * 0.03], [-l + c * 0.31, -h * 0.75], [-l + c * 1.04, -h], [l - c * 0.95, -h * 0.97], [l - c * 0.26, -h * 0.72]];
  };
  const a = outer(0);
  const b = outer(gauge);
  const ring = (points) => kit.curve(points, { close: true, tension: 0.52 });
  const whole = {
    strokes: [kit.stroke("rim", ring(a), "edge", "load", { tooth: [0.32] }), kit.stroke("hole", ring(b), "edge", "line")],
    silhouette: `${ring(a)}${ring([...b].reverse())}`,
    pivot: [0, 0],
    anchors: { left: [-length / 2 + gauge / 2, 0], right: [length / 2 - gauge / 2, 0], center: [0, 0] },
  };
  if (!over) return whole;
  return [whole, { suffix: "over", depth: over.depth, copyOf: "", sector: { center: [0, 0], from: over.at[0], to: over.at[1], reach: length }, pivot: [0, 0], anchors: {} }];
}

/** A padlock. `open` lifts the shackle and turns it out of its left hole. */
export function padlock({ w = 300, h = 260, open = false, front }, kit) {
  const r = kit.weight.radius;
  const body = [[-w * 0.5, -h * 0.48], [w * 0.49, -h * 0.5], [w * 0.47, h * 0.5], [-w * 0.46, h * 0.48]];
  const g = w * 0.13;
  const [sx, sy, rise] = [w * 0.31, -h * 0.4, h * 0.78];
  const lift = open ? h * 0.2 : 0;
  const arch = (inset, foot) => [[-sx + inset, sy + foot - lift], [-sx + inset, sy - rise * 0.52 - lift], [-inset * 0.2, sy - rise + inset - lift], [sx - inset, sy - rise * 0.5 - lift], [sx - inset, sy + 24]];
  const left = open ? -h * 0.18 : 24;
  const shackle = {
    strokes: [kit.stroke("bow", kit.curve(arch(0, left)), "sweep", "load", { tooth: [0.55] }), kit.stroke("inner", kit.curve(arch(g, left)), "edge", "line"), ...(open ? [kit.stroke("end", kit.route([arch(0, left)[0], arch(g, left)[0]]), "edge", "line")] : [])],
    silhouette: `${kit.curve(arch(0, left))}L${kit.pair([sx - g, sy + 24])}${kit.curve(arch(g, left).reverse()).replace(/^M[^C]*/, "")}Z`,
    pivot: [sx - g / 2, sy],
    anchors: { end: [-sx + g / 2, sy + left - lift] },
  };
  const [kx, ky] = [0, -h * 0.02];
  return [shackle, {
    suffix: "body",
    depth: front,
    strokes: [
      kit.stroke("rise", kit.route([kit.mix(body[3], body[2], 0.2), body[3], body[0], body[1]], { radius: r * 1.6 }), "sweep", "load"),
      kit.stroke("fall", kit.route([body[1], body[2], kit.mix(body[3], body[2], 0.12)], { radius: r * 1.6 }), "drag", "heavy", { tooth: [0.6] }),
    ],
    fills: [kit.curve([[kx - 25, ky - 12], [kx + 2, ky - 40], [kx + 27, ky - 10], [kx + 11, ky + 16], [kx + 20, ky + 62], [kx - 20, ky + 60], [kx - 10, ky + 15]], { close: true, tension: 0.42 })],
    silhouette: kit.route(body, { radius: r * 1.6, close: true }),
    pivot: [0, h * 0.5],
    anchors: { hole: [kx, ky], left: [-w * 0.5, 0], right: [w * 0.48, 0], foot: [0, h * 0.5] },
  }];
}

/** A cord through `points`. Its ends are anchors, and a frayed end is loose. */
export function cord({ points, weight = "load", frayed = false }, kit) {
  const strokes = [kit.stroke("cord", kit.curve(points), "sweep", weight, { fray: false, tooth: [0.4] })];
  if (frayed) {
    const [p, q] = [points.at(-2), points.at(-1)];
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const s = kit.weight.heavy * 1.7;
    for (const [i, [turn, k]] of [[-0.62, 1], [0.08, 1.35], [0.66, 0.9]].entries()) {
      strokes.push(kit.stroke(`thread-${i + 1}`, kit.route([q, [q[0] + Math.cos(a + turn) * s * k, q[1] + Math.sin(a + turn) * s * k]], { bow: 0.06 * (i - 1) }), "dab", "line"));
    }
  }
  return { strokes, silhouette: null, pivot: points[0], anchors: { start: points[0], end: points.at(-1), middle: points[Math.floor(points.length / 2)] } };
}
