/** Things on a wall. */

/** A picture frame that hangs from a nail. With `picture: false` the wall shows through it. */
export function frame({ w = 520, h = 400, border = 46, hang = 130, nail = true }, kit) {
  const r = kit.weight.radius * 0.45;
  const ring = (inset, k) => [[-w / 2 + inset, -h / 2 + inset * 1.02], [w / 2 - inset * 0.98, -h / 2 + inset - 5 * k], [w / 2 - inset + 3 * k, h / 2 - inset], [-w / 2 + inset * 1.03, h / 2 - inset * 0.97 + 4 * k]];
  const outer = ring(0, 1);
  const inner = ring(border, -0.6);
  const peak = [w * 0.03, -h / 2 - hang];
  const [tl, tr, br, bl] = outer;
  const strokes = [
    kit.stroke("top", kit.route([bl, tl, tr], { radius: r, bow: 0.006 }), "sweep", "line", { tooth: [0.7] }),
    kit.stroke("foot", kit.route([tr, br, bl], { radius: r, bow: 0.006 }), "swell", "heavy", { tooth: [0.24, 0.6] }),
    kit.stroke("inner", kit.route(inner, { radius: r, bow: 0.008, close: true }), "edge", "line"),
    ...outer.map((p, i) => kit.stroke(`mitre-${i + 1}`, kit.route([p, inner[i]]), "edge", "thin")),
  ];
  if (hang) strokes.push(kit.stroke("wire", kit.route([kit.mix(tl, tr, 0.16), peak, kit.mix(tl, tr, 0.86)], { radius: 6, bow: 0.012 }), "edge", "thin"));
  const fills = nail && hang ? [kit.blob([peak[0], peak[1] - 4], 17)] : [];
  return { strokes, fills, silhouette: kit.route(outer, { radius: r, bow: 0.006, close: true }), pivot: hang ? peak : [0, 0], anchors: { nail: peak, tl, tr, br, bl, center: [0, 0], sill: kit.mix(inner[2], inner[3], 0.5) } };
}
