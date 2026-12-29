/** Things made of paper and board. Every part is drawn around its own middle; the compiler puts it in place. */

/** Four corners that are not quite square, so that no side is parallel to another. */
const quad = (w, h, k = 1) => [
  [-w * 0.5, -h * 0.485],
  [w * 0.49, -h * 0.5 - h * 0.012 * k],
  [w * 0.505, h * 0.492],
  [-w * 0.485, h * 0.5 + h * 0.01 * k],
];
const corners = ([tl, tr, br, bl], { mix }) => ({ tl, tr, br, bl, top: mix(tl, tr, 0.5), right: mix(tr, br, 0.5), bottom: mix(bl, br, 0.5), left: mix(tl, bl, 0.5), center: [0, 0] });
const LINE_LENGTHS = [0.94, 0.78, 1, 0.6, 0.86];

/** Lines of writing, inside a box around `[x, y]`. They never flip: writing starts at the left. */
export function lines(kit, { count, x = 0, y = 0, w, gap, base = "line" }) {
  return Array.from({ length: count }, (_, i) => {
    const long = w * LINE_LENGTHS[i % LINE_LENGTHS.length];
    const top = y + (i - (count - 1) / 2) * gap;
    const left = x - w / 2 + (i % 2) * w * 0.02;
    return kit.stroke(`line-${i + 1}`, kit.route([[left, top], [left + long, top + long * 0.022]], { bow: -0.014 }), "prose", base, { noFlip: true, at: [x, top], tooth: i === 0 ? [0.8] : undefined });
  });
}

/** A sheet of paper. `fold` names the corner that is turned over: `tl`, `tr`, `br` or `bl`. */
export function sheet({ w = 320, h = 420, fold, foldSize = 0.2, bow = 0.014, lines: count = 0, radius, heavy = "load" }, kit) {
  const q = quad(w, h);
  const r = radius ?? kit.weight.radius * 0.55;
  const ring = [...q];
  const strokes = [];
  const index = ["tl", "tr", "br", "bl"].indexOf(fold);
  let start = 0;
  if (index >= 0) {
    const f = Math.min(w, h) * foldSize;
    const [p, before, after] = [q[index], q[(index + 3) % 4], q[(index + 1) % 4]];
    const toward = (a, b, size) => kit.mix(a, b, size / Math.hypot(b[0] - a[0], b[1] - a[1]));
    const enter = toward(p, before, f * 1.06);
    const leave = toward(p, after, f * 0.94);
    const inner = [enter[0] + leave[0] - p[0], enter[1] + leave[1] - p[1]];
    ring.splice(index, 1, enter, leave);
    strokes.push(kit.stroke("fold", kit.route([enter, inner, leave], { radius: r }), "edge", "line"));
    start = index + 1;
  }
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  const cut = Math.ceil(turned.length / 2);
  strokes.unshift(
    kit.stroke("near", kit.route(turned.slice(0, cut + 1), { radius: r, bow }), "sweep", "line", { tooth: [0.68] }),
    kit.stroke("far", kit.route([...turned.slice(cut), turned[0]], { radius: r, bow }), "drag", heavy, { tooth: [0.42] }),
  );
  if (count) strokes.push(...lines(kit, { count, y: h * 0.02, w: w * 0.62, gap: Math.min(h * 0.17, kit.weight.line * 4.6) }));
  return { strokes, silhouette: kit.route(turned, { radius: r, bow, close: true }), pivot: kit.mix(q[2], q[3], 0.5), anchors: corners(q, kit) };
}

/** A stiff card with round corners. `mark`: `lines`, `eyes` (two dots, no smile) or nothing. */
export function card({ w = 420, h = 280, mark, radius, eyeGap = 0.2, eyeY = 0 }, kit) {
  const q = quad(w, h, -0.6);
  const r = radius ?? kit.weight.radius * 1.5;
  const strokes = [
    kit.stroke("top", kit.route([kit.mix(q[3], q[0], 0.25), q[0], q[1], kit.mix(q[1], q[2], 0.72)], { radius: r, bow: 0.012 }), "sweep", "load", { tooth: [0.42] }),
    kit.stroke("foot", kit.route([kit.mix(q[1], q[2], 0.68), q[2], q[3], kit.mix(q[3], q[0], 0.28)], { radius: r, bow: 0.012 }), "drag", "load", { tooth: [0.36] }),
  ];
  const fills = [];
  if (mark === "lines") strokes.push(...lines(kit, { count: 2, w: w * 0.56, gap: h * 0.26 }));
  if (mark === "eyes") {
    const e = kit.weight.heavy * 0.52;
    for (const [side, k] of [[-1, 1], [1, 0.93]]) {
      const [x, y] = [side * w * eyeGap * 0.5, h * eyeY + side * e * 0.12];
      fills.push(kit.curve([[x, y - e * 1.22 * k], [x + e * 0.86 * k, y + e * 0.06], [x - e * 0.06, y + e * 1.18 * k], [x - e * 0.9 * k, y - e * 0.04]], { close: true }));
    }
  }
  return { strokes, fills, silhouette: kit.route(q, { radius: r, bow: 0.012, close: true }), pivot: kit.mix(q[2], q[3], 0.5), anchors: corners(q, kit) };
}

/** An open envelope. The pocket is its own layer at depth `front`, so that a card can stand between both. */
export function envelope({ w = 620, h = 380, flap = 0.62, dip = 0.4, lining = true, front }, kit) {
  const q = quad(w, h, 1.4);
  const r = kit.weight.radius * 1.2;
  const [tl, tr, br, bl] = q;
  const peak = [w * 0.03, tl[1] - h * flap];
  const heart = [w * 0.015, tl[1] + h * dip];
  const back = {
    strokes: [kit.stroke("flap", kit.route([tl, peak, tr], { radius: r * 2.1, bow: [0.02, 0.025] }), "sweep", "load", { tooth: [0.3] })],
    fills: lining ? [kit.route([tl, kit.mix(tl, peak, 0.16), [heart[0] - w * 0.04, tl[1] - h * 0.02], kit.mix(tr, peak, 0.12), tr, heart], { radius: r * 0.7, bow: -0.02, close: true })] : [],
    silhouette: kit.route([tl, peak, tr, heart], { radius: [r * 0.3, r * 2.1, r * 0.3, r], bow: 0.02, close: true }),
    pivot: kit.mix(bl, br, 0.5),
    anchors: { peak, mouth: kit.mix(tl, tr, 0.5) },
  };
  const pocket = {
    suffix: "front",
    depth: front,
    strokes: [
      kit.stroke("fold", kit.route([tl, heart, tr], { radius: r * 1.2, bow: [-0.02, -0.02] }), "edge", "load", { tooth: [0.72] }),
      kit.stroke("left-seam", kit.route([bl, kit.mix(bl, heart, 0.74)], { bow: 0.03 }), "dab", "load"),
      kit.stroke("right-seam", kit.route([br, kit.mix(br, heart, 0.7)], { bow: -0.03 }), "dab", "load"),
      kit.stroke("side", kit.route([tl, bl, kit.mix(bl, br, 0.62)], { radius: r, bow: 0.014 }), "sweep", "load"),
      kit.stroke("foot", kit.route([kit.mix(bl, br, 0.55), br, tr], { radius: r, bow: 0.014 }), "drag", "load", { tooth: [0.24] }),
    ],
    silhouette: kit.route([tl, heart, tr, br, bl], { radius: [2, r * 1.2, 2, r, r], bow: [-0.02, -0.02, 0.014, 0.014, 0.014], close: true }),
    pivot: kit.mix(bl, br, 0.5),
    anchors: { ...corners(q, kit), heart },
  };
  return [back, pocket];
}

/** A manila folder that stands open. The front leaf is its own layer at depth `front`. */
export function folder({ w = 640, h = 420, open = 0.12, label = true, front }, kit) {
  const r = kit.weight.radius;
  const [tl, tr, br, bl] = quad(w, h, 1);
  const lift = h * 0.1;
  const tabs = [[tl[0] + w * 0.1, tl[1] + 4], [tl[0] + w * 0.12, tl[1] - lift], [tr[0] + w * open, tr[1] - lift * 0.2], [br[0] - w * 0.005, br[1]]];
  const step = [tl, [tl[0] + w * 0.42, tl[1] - h * 0.005], [tl[0] + w * 0.47, tl[1] + h * 0.1], [tr[0] - w * 0.03, tr[1] + h * 0.11], br, bl];
  const strokes = [
    kit.stroke("lip", kit.route(step.slice(0, 5), { radius: [r, r, r, r * 1.4, r], bow: 0.01 }), "sweep", "load", { tooth: [0.45] }),
    kit.stroke("foot", kit.route([step[4], step[5], step[0]], { radius: r * 0.8, bow: 0.01 }), "drag", "heavy", { tooth: [0.25] }),
  ];
  if (label) {
    const box = [[-w * 0.24, -h * 0.02], [w * 0.2, 0], [w * 0.21, h * 0.25], [-w * 0.22, h * 0.24]];
    strokes.push(kit.stroke("label", kit.route(box, { radius: r * 1.4, close: true }), "edge", "line"));
    strokes.push(...lines(kit, { count: 1, x: -w * 0.01, y: h * 0.12, w: w * 0.28, gap: 1, base: "load" }));
  }
  return [
    { strokes: [kit.stroke("back", kit.route(tabs, { radius: r * 1.3, bow: 0.01 }), "sweep", "load", { tooth: [0.6] })], silhouette: kit.route([...tabs, bl], { radius: r, close: true }), pivot: bl, anchors: { mouth: kit.mix(tl, tr, 0.5) } },
    { suffix: "front", depth: front, strokes, silhouette: kit.route(step, { radius: r, close: true, bow: 0.01 }), pivot: kit.mix(bl, br, 0.5), anchors: { ...corners([tl, tr, br, bl], kit), lip: step[2] } },
  ];
}

/** An open letter tray, seen from a little above. The front wall is its own layer at depth `front`. */
export function tray({ w = 600, h = 160, depth: reach = 120, front, notch = true }, kit) {
  const r = kit.weight.radius * 0.6;
  const [l, t] = [-w * 0.56, -h * 0.35];
  const a = [l, t], b = [l + w, t + w * 0.1], c = [l + w * 0.99, t + w * 0.1 + h], d = [l + w * 0.02, t + h * 0.96];
  const e = [l + reach * 0.96, t - reach * 0.8], f = [b[0] + reach * 0.82, b[1] - reach * 0.95], g = [f[0] - 6, f[1] + h * 0.86];
  const lip = notch
    ? [a, [l + w * 0.26, t + w * 0.028], [l + w * 0.3, t + w * 0.028 + h * 0.42], [l + w * 0.68, t + w * 0.068 + h * 0.42], [l + w * 0.735, t + w * 0.072], b]
    : [a, b];
  return [
    { strokes: [kit.stroke("rim", kit.route([a, e, f, b], { radius: r, bow: 0.006 }), "edge", "line"), kit.stroke("corner", kit.route([e, [e[0] + 6, e[1] + h * 0.5]]), "dab", "line")], silhouette: kit.route([a, e, f, b], { radius: r, close: true, bow: 0.006 }), pivot: kit.mix(c, d, 0.5), anchors: { mouth: kit.mix(a, f, 0.5) } },
    {
      suffix: "front",
      depth: front,
      strokes: [
        kit.stroke("lip", kit.route(lip, { radius: r, bow: 0.008 }), "edge", "line", { tooth: [0.55] }),
        kit.stroke("left", kit.route([a, d], { bow: 0.01 }), "edge", "load"),
        kit.stroke("foot", kit.route([d, c], { bow: 0.008 }), "drag", "heavy", { tooth: [0.5] }),
        kit.stroke("post", kit.route([b, c], { bow: 0.012 }), "edge", "load", { tooth: [0.6] }),
        kit.stroke("side", kit.route([c, g, f], { radius: r, bow: 0.012 }), "sweep", "line", { tooth: [0.7] }),
      ],
      silhouette: kit.route([...lip, f, g, c, d], { radius: r, close: true, bow: 0.008 }),
      pivot: kit.mix(c, d, 0.5),
      anchors: { lip: kit.mix(a, b, 0.5), left: a, right: f, foot: kit.mix(c, d, 0.5) },
    },
  ];
}

/** A clipboard with a sheet under a solid black clip. */
export function clipboard({ w = 460, h = 600, clip = 0.42, margin = 0.1 }, kit) {
  const r = kit.weight.radius;
  const board = quad(w, h, 0.8);
  const m = w * margin;
  const paper = [[board[0][0] + m, board[0][1] + m * 1.35], [board[1][0] - m * 0.95, board[1][1] + m * 1.45], [board[2][0] - m, board[2][1] - m * 0.95], [board[3][0] + m * 0.95, board[3][1] - m]];
  const cw = w * clip;
  const [cx, cy] = kit.mix(board[0], board[1], 0.5);
  const jaw = [[cx - cw * 0.36, cy - h * 0.045], [cx + cw * 0.37, cy - h * 0.05], [cx + cw * 0.52, cy + h * 0.06], [cx - cw * 0.5, cy + h * 0.064]];
  const bail = [[cx - cw * 0.2, cy - h * 0.045], [cx - cw * 0.17, cy - h * 0.1], [cx + cw * 0.19, cy - h * 0.104], [cx + cw * 0.21, cy - h * 0.045]];
  return {
    strokes: [
      kit.stroke("rise", kit.route([board[3], board[0], board[1]], { radius: r * 1.7, bow: 0.008 }), "sweep", "load", { tooth: [0.3] }),
      kit.stroke("fall", kit.route([board[1], board[2], board[3]], { radius: r * 1.7, bow: 0.008 }), "drag", "heavy", { tooth: [0.3, 0.72] }),
      kit.stroke("paper-left", kit.route([[paper[0][0] + cw * 0.3, paper[0][1]], paper[0], paper[3], kit.mix(paper[3], paper[2], 0.6)], { radius: r * 0.5 }), "sweep", "line"),
      kit.stroke("paper-right", kit.route([kit.mix(paper[3], paper[2], 0.55), paper[2], paper[1], [paper[1][0] - cw * 0.3, paper[1][1]]], { radius: r * 0.5 }), "edge", "line"),
      kit.stroke("bail", kit.route(bail, { radius: r * 1.6 }), "edge", "load"),
    ],
    fills: [kit.route(jaw, { radius: r * 0.8, bow: 0.02, close: true })],
    silhouette: kit.route([board[0], jaw[3], jaw[0], bail[1], bail[2], jaw[1], jaw[2], board[1], board[2], board[3]], { radius: r * 0.8, close: true }),
    pivot: kit.mix(board[2], board[3], 0.5),
    anchors: { ...corners(board, kit), clip: [cx, cy] },
  };
}

/** A calendar page: a solid head, two rings and a few days. */
export function calendar({ w = 460, h = 440, cols = 3, rows = 2, marked }, kit) {
  const r = kit.weight.radius;
  const q = quad(w, h, 0.8);
  const [tl, tr, br, bl] = q;
  const head = 0.26;
  const fills = [kit.route([[tl[0], tl[1]], [tr[0], tr[1]], kit.mix(tr, br, head), kit.mix(tl, bl, head * 1.04)], { radius: [r, r * 1.2, 3, 3], bow: 0.01, close: true })];
  const s = Math.min(w / cols, (h * (1 - head)) / rows) * 0.3;
  const strokes = [
    kit.stroke("side", kit.route([tl, bl, kit.mix(bl, br, 0.6)], { radius: r, bow: 0.01 }), "sweep", "load"),
    kit.stroke("foot", kit.route([kit.mix(bl, br, 0.5), br, tr], { radius: r, bow: 0.01 }), "drag", "heavy", { tooth: [0.3] }),
  ];
  const cell = (i) => {
    const x = -w * 0.5 + (w * ((i % cols) + 0.5)) / cols;
    const y = -h * 0.5 + h * head + (h * (1 - head) * (Math.floor(i / cols) + 0.52)) / rows;
    return [x, y];
  };
  for (let i = 0; i < cols * rows; i++) {
    const [x, y] = cell(i);
    if (i === marked) fills.push(kit.curve([[x - s * 0.72, y], [x, y - s * 0.8], [x + s * 0.78, y + 2], [x - 2, y + s * 0.74]], { close: true }));
    else strokes.push(kit.stroke(`day-${i + 1}`, kit.route([[x - s * 0.55, y], [x + s * 0.5, y + s * 0.05]], { bow: 0.02 }), "prose", "load"));
  }
  for (const [name, k] of [["ring-left", 0.26], ["ring-right", 0.75]]) {
    const [x, y] = kit.mix(tl, tr, k);
    strokes.push(kit.stroke(name, kit.route([[x, y - h * 0.09], [x + 3, y + 2]], { bow: 0.04 }), "dab", "heavy"));
  }
  return { strokes, fills, silhouette: kit.route(q, { radius: r, bow: 0.01, close: true }), pivot: kit.mix(bl, br, 0.5), anchors: { ...corners(q, kit), day: cell(marked ?? 0) } };
}
