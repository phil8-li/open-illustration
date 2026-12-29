/** Things made of paper and board. Every part is drawn around its own middle; the compiler puts it in place. */

/** Four corners that are not quite square, so that no side is parallel to another. */
const quad = (w, h, k = 1) => [
  [-w * 0.5, -h * 0.485],
  [w * 0.49, -h * 0.5 - h * 0.012 * k],
  [w * 0.505, h * 0.492],
  [-w * 0.485, h * 0.5 + h * 0.01 * k],
];
const corners = ([tl, tr, br, bl], { mix }) => ({ tl, tr, br, bl, top: mix(tl, tr, 0.5), foot: [bl, br], right: mix(tr, br, 0.5), bottom: mix(bl, br, 0.5), left: mix(tl, bl, 0.5), center: [0, 0] });
const LINE_LENGTHS = [0.94, 0.78, 1, 0.6, 0.86];

/** Lines of writing, inside a box around `[x, y]`. They never flip: writing starts at the left. */
export function lines(kit, { count, x = 0, y = 0, w, gap, base = "line" }) {
  return Array.from({ length: count }, (_, i) => {
    const long = w * LINE_LENGTHS[i % LINE_LENGTHS.length];
    const top = y + (i - (count - 1) / 2) * gap;
    const left = x - w / 2 + (i % 2) * w * 0.02;
    return kit.stroke(`line-${i + 1}`, kit.route([[left, top], [left + long, top + long * 0.022]], { bow: -0.014 }), "prose", base, { noFlip: true, at: [x, top], fray: kit.family !== "micro-spot", tooth: i === 0 ? [0.8] : undefined });
  });
}

/** A sheet of paper. `fold` names the corner that is turned over: `tl`, `tr`, `br` or `bl`. */
export function sheet({ w = 320, h = 420, fold, foldSize = 0.2, foldInk = false, bow = 0.014, lines: count = 0, radius, heavy = "load" }, kit) {
  const q = quad(w, h);
  const micro = kit.family === "micro-spot";
  const r = radius ?? kit.weight.radius * (micro ? 1.05 : 0.65);
  const ring = [...q];
  const strokes = [];
  const fills = [];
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
    strokes.push(kit.stroke("fold", kit.route([enter, inner, leave], { radius: r * (micro ? 0.55 : 1.35) }), "edge", "line"));
    if (foldInk) fills.push(kit.route([enter, inner, leave], { radius: r * 0.8, close: true }));
    start = index + 1;
  }
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  if (micro && index < 0) {
    // One continuous closed loop keeps all four corners softly rounded with zero seam loops.
    strokes.unshift(kit.stroke("rim", kit.route(turned, { radius: r, bow, close: true }), "loop", heavy, { tooth: [0.35, 0.72] }));
  } else if (micro && index >= 0) {
    // Start and end at the folded corner so every real corner rounds continuously.
    const [lead, ...rest] = turned;
    const foldEdge = kit.route([turned.at(-1), lead], { bow: 0.01 });
    strokes.unshift(
      kit.stroke("perimeter", kit.route([lead, ...rest], { radius: r, bow }), "loop", heavy, { tooth: [0.22, 0.58, 0.84] }),
      kit.stroke("crease-edge", foldEdge, "edge", "line"),
    );
  } else {
    const cut = Math.ceil(turned.length / 2);
    strokes.unshift(
      kit.stroke("near", kit.route(turned.slice(0, cut + 1), { radius: r, bow }), "sweep", "line", { tooth: [0.68] }),
      kit.stroke("far", kit.route([...turned.slice(cut), turned[0]], { radius: r, bow }), "drag", heavy, { tooth: [0.42] }),
    );
  }
  if (count) strokes.push(...lines(kit, { count, y: h * 0.02, w: w * 0.62, gap: Math.min(h * 0.17, kit.weight.line * 4.6) }));
  return { strokes, fills, silhouette: kit.route(turned, { radius: r, bow, close: true }), pivot: kit.mix(q[2], q[3], 0.5), anchors: corners(q, kit) };
}

/** A stiff card with round corners. `mark`: `lines`, `eyes` (two dots, no smile) or nothing. */
export function card({ w = 420, h = 280, mark, radius, eyeGap = 0.2, eyeY = 0, eyeSize = 1 }, kit) {
  const q = quad(w, h, -0.6);
  const r = radius ?? kit.weight.radius * 1.5;
  const strokes = [
    kit.stroke("rim", kit.route(q, { radius: r, bow: 0.012, close: true }), "loop", "load", { tooth: [0.1, 0.6] }),
  ];
  const fills = [];
  if (mark === "lines") strokes.push(...lines(kit, { count: 2, w: w * 0.56, gap: h * 0.26 }));
  if (mark === "eyes") {
    const e = kit.weight.heavy * 0.95 * eyeSize;
    for (const [side, k] of [[-1, 0.9], [1, 0.87]]) fills.push(kit.blob([side * w * eyeGap * 0.5, h * eyeY + side * e * 0.12], e, k));
  }
  return { strokes, fills, silhouette: kit.route(q, { radius: r, bow: 0.012, close: true }), pivot: kit.mix(q[2], q[3], 0.5), anchors: corners(q, kit) };
}

/** An open envelope. The pocket is its own layer at depth `front`, so that a card can stand between both. */
export function envelope({ w = 620, h = 380, flap = 0.62, dip = 0.4, lining = true, seal = false, front }, kit) {
  const q = quad(w, h, 1.4);
  const micro = kit.family === "micro-spot";
  const r = kit.weight.radius * (micro ? 1.05 : 1.2);
  const [tl, tr, br, bl] = q;
  const peak = [w * 0.03, tl[1] - h * flap];
  const heart = [w * 0.015, tl[1] + h * dip];
  const seamStyle = micro ? "edge" : "dab";
  const back = {
    strokes: [
      kit.stroke("flap", kit.route([tl, peak, tr], { radius: r * 2.1, bow: [0.02, 0.025] }), "sweep", "load", { tooth: [0.3] }),
      // The dark inside of the envelope, along the lip. The card covers its middle.
      ...(lining ? [kit.stroke("lining", kit.route([kit.mix(tl, heart, 0.04), kit.mix(heart, peak, 0.05), kit.mix(tr, heart, 0.04)], { radius: r, bow: [-0.02, -0.02] }), "lining", "heavy")] : []),
    ],
    silhouette: kit.route([tl, peak, tr, heart], { radius: [r * 0.3, r * 2.1, r * 0.3, r], bow: 0.02, close: true }),
    pivot: kit.mix(bl, br, 0.5),
    anchors: { peak, mouth: kit.mix(tl, tr, 0.5) },
  };
  const seamBase = micro ? "line" : "load";
  const pocketStrokes = [
    kit.stroke("fold", kit.route([tl, heart, tr], { radius: r * 1.2, bow: [-0.02, -0.02] }), "edge", "load", { tooth: [0.72] }),
    kit.stroke("left-seam", kit.route([kit.mix(bl, heart, 0.02), kit.mix(bl, heart, seal ? 0.44 : 0.74)], { bow: 0.03 }), seamStyle, seamBase),
    kit.stroke("right-seam", kit.route([kit.mix(br, heart, 0.02), kit.mix(br, heart, seal ? 0.42 : 0.7)], { bow: -0.03 }), seamStyle, seamBase),
    kit.stroke("body", kit.route([tl, bl, br, tr], { radius: r, bow: 0.014 }), "sweep", micro ? "load" : "heavy", { tooth: [0.45, 0.62] }),
  ];
  const pocketFills = [];
  if (seal) {
    // Bold embossed wax-seal crest + unmistakable V-ribbon tails (keeps micro-spot p98 <= 43 and >= 34u air).
    const s = Math.min(w, h) * 0.165;
    const sc = [heart[0], heart[1] + s * 0.66];
    const sealRing = kit.blob(sc, s, 1.05);
    pocketStrokes.push(
      kit.stroke("seal", sealRing, "loop", "heavy"),
      kit.stroke("ribbon-l", kit.route([[sc[0] - s * 0.42, sc[1] + s * 0.82], [sc[0] - s * 1.38, sc[1] + s * 2.28]], { bow: 0.08 }), "edge", "heavy"),
      kit.stroke("ribbon-r", kit.route([[sc[0] + s * 0.46, sc[1] + s * 0.82], [sc[0] + s * 1.44, sc[1] + s * 2.18]], { bow: -0.08 }), "edge", "heavy"),
    );
  }
  const pocket = {
    suffix: "front",
    depth: front,
    strokes: pocketStrokes,
    fills: pocketFills,
    silhouette: kit.route([tl, heart, tr, br, bl], { radius: [2, r * 1.2, 2, r, r], bow: [-0.02, -0.02, 0.014, 0.014, 0.014], close: true }),
    pivot: kit.mix(bl, br, 0.5),
    anchors: { ...corners(q, kit), heart, lip: [[tl[0] * 0.9, heart[1]], [tr[0] * 0.9, heart[1]]] },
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
    { suffix: "front", depth: front, strokes, silhouette: kit.route(step, { radius: r, close: true, bow: 0.01 }), pivot: kit.mix(bl, br, 0.5), anchors: { ...corners([tl, tr, br, bl], kit), lip: [step[2], step[3]] } },
  ];
}

/** An open letter tray, seen from a little above. The front wall is its own layer at depth `front`. */
export function tray({ w = 600, h = 160, reach = 120, front, notch = true }, kit) {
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
      anchors: { lip: [a, b], left: a, right: f, foot: kit.mix(c, d, 0.5) },
    },
  ];
}

/** A clipboard with an oblique 3D board edge and a yielding sheet under a solid black clip. */
export function clipboard({ w = 460, h = 600, clip = 0.42, margin = 0.1 }, kit) {
  const r = kit.weight.radius;
  const board = quad(w, h, 1.3);
  const m = w * margin;
  const dx = w * 0.074, dy = h * 0.048;
  // Leave the board edge at a crisp ~55-degree bevel with consistent clearance along the right edge.
  const depthEdge = [[board[1][0] - 4, board[1][1] + r * 2.2], [board[1][0] + dx, board[1][1] + r * 2.2 + dy * 1.15], [board[2][0] + dx * 0.98, board[2][1] + dy], [board[3][0] + dx * 0.72, board[3][1] + dy * 0.95], [board[3][0] + r * 1.8, board[3][1] - 4]];
  const curl = Math.min(w, h) * 0.14;
  const pbl = [board[3][0] + m * 0.95, board[3][1] - m];
  const paper = [
    [board[0][0] + m, board[0][1] + m * 1.35],
    [board[1][0] - m * 0.95, board[1][1] + m * 1.45],
    [board[2][0] - m, board[2][1] - m * 0.95],
    [pbl[0] + curl * 1.05, pbl[1]],
    [pbl[0], pbl[1] - curl],
  ];
  const curlIn = [paper[4][0] + curl * 0.96, paper[3][1] - curl * 0.92];
  const cw = w * clip;
  const [cx, cy] = kit.mix(board[0], board[1], 0.5);
  const jaw = [[cx - cw * 0.35, cy - h * 0.038], [cx + cw * 0.36, cy - h * 0.042], [cx + cw * 0.5, cy + h * 0.052], [cx - cw * 0.48, cy + h * 0.055]];
  const bail = [[cx - cw * 0.2, cy - h * 0.045], [cx - cw * 0.17, cy - h * 0.1], [cx + cw * 0.19, cy - h * 0.104], [cx + cw * 0.21, cy - h * 0.045]];
  return {
    strokes: [
      kit.stroke("board", kit.route(board, { radius: r * 1.7, bow: [0.014, 0.018, 0.016, -0.014], close: true }), "loop", "load", { tooth: [0.42, 0.63, 0.86] }),
      kit.stroke("thickness", kit.route(depthEdge, { radius: r * 1.4, bow: 0.01 }), "sweep", "load", { tooth: [0.48, 0.72] }),
      kit.stroke("paper", kit.route([[paper[0][0] + cw * 0.3, paper[0][1]], paper[0], paper[4], paper[3], paper[2], paper[1], [paper[1][0] - cw * 0.3, paper[1][1]]], { radius: [r * 0.5, r * 0.6, r * 0.3, r * 0.3, r * 0.6, r * 0.6, r * 0.5], bow: 0.012 }), "sweep", "line", { fray: kit.family !== "micro-spot", tooth: [0.7] }),
      kit.stroke("paper-curl", kit.route([paper[4], curlIn, paper[3]], { radius: r * 0.5 }), "edge", "thin"),
      kit.stroke("bail", kit.route(bail, { radius: r * 1.6 }), "edge", "load"),
    ],
    fills: [kit.route(jaw, { radius: r * 0.8, bow: 0.02, close: true })],
    silhouette: kit.route([board[0], jaw[3], jaw[0], bail[1], bail[2], jaw[1], jaw[2], board[1], depthEdge[1], depthEdge[2], depthEdge[3], board[3]], { radius: r * 0.8, close: true }),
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
    kit.stroke("page", kit.route([tl, bl, br, tr], { radius: r, bow: 0.01 }), "sweep", "heavy", { tooth: [0.5] }),
  ];
  const cell = (i) => {
    const x = -w * 0.5 + (w * ((i % cols) + 0.5)) / cols;
    const y = -h * 0.5 + h * head + (h * (1 - head) * (Math.floor(i / cols) + 0.52)) / rows;
    return [x, y];
  };
  for (let i = 0; i < cols * rows; i++) {
    const [x, y] = cell(i);
    if (i === marked) fills.push(kit.blob([x, y], s * 0.74));
    else strokes.push(kit.stroke(`day-${i + 1}`, kit.route([[x - s * 0.55, y], [x + s * 0.5, y + s * 0.05]], { bow: 0.02 }), "prose", "load"));
  }
  for (const [name, k] of [["ring-left", 0.26], ["ring-right", 0.75]]) {
    const [x, y] = kit.mix(tl, tr, k);
    strokes.push(kit.stroke(name, kit.route([[x, y - h * 0.09], [x + 3, y + 2]], { bow: 0.04 }), "dab", "heavy"));
  }
  return { strokes, fills, silhouette: kit.route(q, { radius: r, bow: 0.01, close: true }), pivot: kit.mix(bl, br, 0.5), anchors: { ...corners(q, kit), day: cell(marked ?? 0) } };
}
