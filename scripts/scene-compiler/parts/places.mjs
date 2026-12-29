/** Bigger things that a scene can happen on. */

/** A picture frame that hangs from a nail. With `picture: false` the wall shows through it. */
export function frame({ w = 520, h = 400, border = 46, hang = 130, nail = true }, kit) {
  const r = kit.weight.radius * 0.45;
  const ring = (inset, k) => [[-w / 2 + inset, -h / 2 + inset * 1.02], [w / 2 - inset * 0.98, -h / 2 + inset - 5 * k], [w / 2 - inset + 3 * k, h / 2 - inset], [-w / 2 + inset * 1.03, h / 2 - inset * 0.97 + 4 * k]];
  const outer = ring(0, 1);
  const inner = ring(border, -0.6);
  const peak = [w * 0.03, -h / 2 - hang];
  const [tl, tr, br, bl] = outer;
  const strokes = [
    kit.stroke("top", kit.route([bl, tl, tr], { radius: r, bow: 0.006 }), "sweep", "load", { tooth: [0.7] }),
    kit.stroke("foot", kit.route([tr, br, bl], { radius: r, bow: 0.006 }), "drag", "heavy", { tooth: [0.24, 0.6] }),
    kit.stroke("inner", kit.route(inner, { radius: r, bow: 0.008, close: true }), "edge", "line"),
    ...outer.map((p, i) => kit.stroke(`mitre-${i + 1}`, kit.route([p, inner[i]]), "edge", "thin")),
  ];
  if (hang) strokes.push(kit.stroke("wire", kit.route([kit.mix(tl, tr, 0.16), peak, kit.mix(tl, tr, 0.86)], { radius: 6, bow: 0.012 }), "edge", "thin"));
  const fills = nail && hang ? [kit.curve([[peak[0] - 15, peak[1] - 6], [peak[0] + 1, peak[1] - 22], [peak[0] + 17, peak[1] - 5], [peak[0], peak[1] + 10]], { close: true })] : [];
  return { strokes, fills, silhouette: kit.route(outer, { radius: r, bow: 0.006, close: true }), pivot: hang ? peak : [0, 0], anchors: { nail: peak, tl, tr, br, bl, center: [0, 0], sill: kit.mix(inner[2], inner[3], 0.5) } };
}

/** One bank of a footbridge: a post, a rail and `planks` boards that end in the air along +x. */
export function bridge({ planks = 3, plank = 92, h = 210, thick = 40, sag = 0.06, broken = true }, kit) {
  const strokes = [];
  const fills = [];
  const post = 46;
  fills.push(kit.route([[-post, -h], [0, -h - 5], [4, thick * 2.6], [-post - 3, thick * 2.6]], { radius: 10, bow: 0.012, close: true }));
  let x = 12;
  let end = [x, 0];
  for (let i = 0; i < planks; i++) {
    const y = (x - 12) * sag * (1 + i * 0.3);
    const last = broken && i === planks - 1;
    const w = last ? plank * 0.86 : plank * (i % 2 ? 0.95 : 1);
    const tilt = w * (sag + (last ? 0.2 : 0.02 * i));
    const far = last ? [[x + w, y + tilt], [x + w * 0.8, y + tilt + thick * 0.45], [x + w * 0.98, y + tilt + thick]] : [[x + w, y + tilt], [x + w - 2, y + tilt + thick]];
    strokes.push(kit.stroke(`plank-${i + 1}`, kit.route([[x, y], ...far, [x + 1, y + thick]], { radius: 6, bow: 0.01, close: true }), "edge", i % 2 ? "load" : "line"));
    end = far[0];
    x += w + kit.weight.line * 1.5;
  }
  return { strokes, fills, silhouette: null, pivot: [0, 0], anchors: { end, post: [-post / 2, -h], foot: [-post / 2, thick * 2.6] } };
}
