const DURATION = 4200;
// Face of the loose wheel, its floor contact, and the hub of the wheel that is still on.
const FACE = { cx: 1108, cy: 753, rx: 103, ry: 141, tilt: 14 };
const CONTACT = [1090, 892];
const HUB = [377, 758];

/** A smooth curve through `[ms, value]` keys: no jump in speed, no overshoot, at rest at both ends. */
function flow(points) {
  const slope = points.map(([t, v], i) => {
    if (i === 0 || i === points.length - 1) return 0;
    const before = (v - points[i - 1][1]) / (t - points[i - 1][0]);
    const after = (points[i + 1][1] - v) / (points[i + 1][0] - t);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return (ms) => {
    const i = points.findIndex(([t]) => t >= ms);
    if (i <= 0) return i === 0 ? points[0][1] : points[points.length - 1][1];
    const [t0, v0] = points[i - 1];
    const [t1, v1] = points[i];
    const h = t1 - t0;
    const u = (ms - t0) / h;
    return (
      v0 * (1 + 2 * u) * (1 - u) ** 2 +
      slope[i - 1] * h * u * (1 - u) ** 2 +
      v1 * u * u * (3 - 2 * u) +
      slope[i] * h * u * u * (u - 1)
    );
  };
}

/**
 * Bends the ink of whole islands point by point, so joined strokes stay joined. `prepare(x, y)` runs once for each
 * point and returns `null` for ink that holds still. At rest each path gets its own `d` back.
 */
function inkWarp(stage, ids, prepare, move) {
  const sheets = ids
    .flatMap((id) => [...(stage.svg?.querySelectorAll?.(`path[data-island="${id}"]`) ?? [])])
    .map((node) => {
      const d = node.getAttribute("d");
      const parts = d.split(/(-?\d*\.?\d+)/);
      const points = [];
      for (let i = 1; i + 2 < parts.length; i += 4) {
        const data = prepare(Number(parts[i]), Number(parts[i + 2]));
        if (data) points.push({ i, x: Number(parts[i]), y: Number(parts[i + 2]), data });
      }
      return { node, d, parts, points };
    });
  return (ms) => {
    for (const { node, d, parts, points } of sheets) {
      if (ms <= 0 || ms >= DURATION) {
        node.setAttribute("d", d);
        continue;
      }
      const next = parts.slice();
      for (const { i, x, y, data } of points) {
        const [nx, ny] = move(data, x, y, ms);
        next[i] = nx.toFixed(2);
        next[i + 2] = ny.toFixed(2);
      }
      node.setAttribute("d", next.join(""));
    }
  };
}

/** Turns a point round the centre of a wheel face that is seen as a tilted ellipse. */
function spin([x, y], deg) {
  const tilt = (FACE.tilt * Math.PI) / 180;
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const u = ((x - FACE.cx) * c + (y - FACE.cy) * s) / FACE.rx;
  const v = (-(x - FACE.cx) * s + (y - FACE.cy) * c) / FACE.ry;
  const a = (deg * Math.PI) / 180;
  const nu = (u * Math.cos(a) - v * Math.sin(a)) * FACE.rx;
  const nv = (u * Math.sin(a) + v * Math.cos(a)) * FACE.ry;
  return [FACE.cx + nu * c - nv * s, FACE.cy + nu * s + nv * c];
}

/** The offset that keeps the floor contact of the wheel under the travel while it leans. */
function lean(deg) {
  const a = (deg * Math.PI) / 180;
  const dx = FACE.cx - CONTACT[0];
  const dy = FACE.cy - CONTACT[1];
  return [dx * Math.cos(a) - dy * Math.sin(a) - dx, dx * Math.sin(a) + dy * Math.cos(a) - dy];
}

/**
 * Poses groups by attribute on the run clock and takes the attribute off at rest. A transform effect, even one that
 * moves nothing, is painted on its own layer with other edges than the picture has.
 */
function poser(stage, ctx) {
  const poses = [];
  ctx.tween({ duration: DURATION, onUpdate: (u, ms) => poses.forEach((pose) => pose(ms)) });
  return (target, { x, y, rotate, skewX, scaleX, scaleY, opacity }) => {
    const node = typeof target === "string" ? stage.actors.get(target) : target;
    poses.push((ms) => {
      if (opacity) node.style.opacity = String(opacity(ms));
      if (ms <= 0 || ms >= DURATION) return node.removeAttribute("transform");
      node.setAttribute(
        "transform",
        `translate(${x?.(ms) ?? 0} ${y?.(ms) ?? 0}) rotate(${rotate?.(ms) ?? 0}) skewX(${skewX?.(ms) ?? 0}) scale(${scaleX?.(ms) ?? 1} ${scaleY?.(ms) ?? 1})`
      );
    });
  };
}

export default {
  key: "ink/load-error",
  style: "ink",
  name: "load-error",
  id: "A25",
  title: "A wheel came loose",
  src: "artwork/load-error-v2.svg",
  format: "compact",
  rung: 1,
  rungWhy: "Rung 1 rolls, hops and leans the drawn loose wheel while its face details turn in perspective, and pitches the drawn cart about its attached hub.",
  means: "A plucky wheel tries to put itself back on the handcart, just misses, and rolls home with its dignity intact.",
  says: "The loose wheel leans away, rolls in, hops at the axle, bumps it, wobbles off and rolls back home as the cart rocks.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and two marks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: the wheel beside the bare axle" },
    { at: 840, label: "The wheel rolls a little away and gathers itself" },
    { at: 1570, label: "It rolls in with conviction while the cart lifts its nose" },
    { at: 1930, label: "Springy hop toward the axle" },
    { at: 2050, label: "The rim nudges the axle and the two marks flick" },
    { at: 2480, label: "A wobble, then a firm landing on the tread" },
    { at: 3540, label: "Rolling home, slightly too far, then correcting" },
    { at: 4200, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [377, 758],
    actors: [
      { name: "wheel", islands: [2, 3, 9, 10, 12], pivot: [1108, 753] },
      { name: "mark-high", islands: [13], pivot: [1252, 705] },
      { name: "mark-low", islands: [16], pivot: [1262, 737] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    const travel = flow([[0, 0], [360, 14], [700, 38], [900, 40], [1570, -40], [1930, -80], [2070, -90], [2200, -80], [2370, -72], [2480, -62], [2700, -40], [3130, 6], [3540, 30], [3860, -8], [4070, 3], [4200, 0]]);
    const hop = flow([[0, 0], [1700, 0], [1730, 6], [1930, -34], [2090, -16], [2200, -20], [2480, 0], [2580, -15], [2670, 0], [4200, 0]]);
    const tip = flow([[0, 0], [360, 7], [700, 9], [1200, -3], [1600, -5], [1930, -7], [2070, -2], [2200, -6], [2370, 2], [2480, 13], [2760, -5], [3130, 2], [3540, 8], [3860, -5], [4070, 2], [4200, 0]]);
    pose("wheel", { x: (ms) => travel(ms) + lean(tip(ms))[0], y: (ms) => hop(ms) + lean(tip(ms))[1], rotate: tip });

    // Rolling: the turn follows the travel over the radius, so the way back restores the phase of the details.
    const face = inkWarp(stage, [3, 9, 10, 12], () => true, (_, x, y, ms) => spin([x, y], (travel(ms) / 130) * (180 / Math.PI)));

    // The cart pitches about the hub that is still on; the handle answers 140 ms late, so pitch settles by 4060 ms for a clean loop seam.
    const pitch = flow([[0, 0], [700, 1.3], [1100, 0.4], [1570, -2], [1930, -2.6], [2070, 1.6], [2250, -3], [2480, 1.4], [2720, -1.1], [3050, 0.8], [3420, -0.5], [3760, 0.2], [4060, 0], [4200, 0]]);
    const cart = inkWarp(stage, [0, 1, 4, 5, 6, 7, 8, 11, 14, 15, 17, 18, 19], (x, y) => ({ handle: Math.min(1, Math.max(0, (420 - y) / 190)) * Math.min(1, Math.max(0, (560 - x) / 120)) }), (w, x, y, ms) => {
      const a = ((pitch(ms) + w.handle * (pitch(Math.max(0, ms - 140)) - pitch(ms)) * 1.3) * Math.PI) / 180;
      const dx = x - HUB[0];
      const dy = y - HUB[1];
      return [HUB[0] + dx * Math.cos(a) - dy * Math.sin(a), HUB[1] + dx * Math.sin(a) + dy * Math.cos(a)];
    });
    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => { face(ms); cart(ms); } });

    [["mark-high", 28, -26, 2040], ["mark-low", 34, -4, 2140]].forEach(([name, dx, dy, at]) => {
      const flick = flow([[0, 0], [360, -0.55], [at - 240, -0.45], [at + 90, 1], [at + 320, 0.25], [at + 520, 0.6], [3300, -0.15], [3800, 0], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * flick(ms) + travel(ms) * 0.55, y: (ms) => dy * flick(ms) + hop(ms) * 0.6 });
    });
  },
};
