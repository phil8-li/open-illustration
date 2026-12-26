const DURATION = 3200;
// Face of the loose wheel, its floor contact, and the hub of the wheel that is still on.
const FACE = { cx: 1158, cy: 796, rx: 92, ry: 135, tilt: 47 };
const CONTACT = [1125, 908];
const HUB = [470, 778];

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
  key: "ink/load-error-micro",
  style: "ink",
  name: "load-error-micro",
  id: "A29",
  title: "One wheel off",
  src: "artwork/load-error-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Rung 1 scoots, hops and wobbles the drawn loose wheel with its highlights turning in perspective, and rocks the drawn cart about its attached hub.",
  means: "A tiny wheel makes one determined hop for the axle, misses by a whisker and rolls back with a wobble.",
  says: "The loose wheel gathers, scoots, hops short of the axle, wobbles from edge to edge and rolls home as the cart bobs.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cart, loose wheel and two ticks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: the dark wheel lies beside the cart" },
    { at: 700, label: "It leans away, rolls out a hair and gathers" },
    { at: 1230, label: "It rights itself and scoots left" },
    { at: 1500, label: "A neat little hop" },
    { at: 1820, label: "Short of the axle: a big sideways wobble and both ticks" },
    { at: 2530, label: "Rolling home" },
    { at: 3200, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [470, 778],
    actors: [
      { name: "wheel", islands: [2, 6, 8, 9], pivot: [1158, 796] },
      { name: "tick-long", islands: [4], pivot: [1070, 702] },
      { name: "tick-short", islands: [7], pivot: [1077, 660] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    const travel = flow([[0, 0], [310, 12], [560, 32], [720, 30], [1230, -46], [1500, -82], [1640, -96], [1830, -84], [2090, -74], [2530, -16], [2770, 24], [2980, -6], [3200, 0]]);
    const hop = flow([[0, 0], [1300, 0], [1370, 7], [1500, -40], [1640, 0], [1730, -18], [1830, 0], [3200, 0]]);
    const tip = flow([[0, 0], [310, 9], [700, 12], [1000, -7], [1230, -10], [1500, -13], [1640, -5], [1800, 17], [1990, -14], [2160, 8], [2530, -5], [2770, 6], [2980, -4], [3200, 0]]);
    pose("wheel", { x: (ms) => travel(ms) + lean(tip(ms))[0], y: (ms) => hop(ms) + lean(tip(ms))[1], rotate: tip });

    const face = inkWarp(stage, [2, 6, 8, 9], () => true, (_, x, y, ms) => spin([x, y], (travel(ms) / 110) * (180 / Math.PI)));
    const pitch = flow([[0, 0], [560, 2], [900, 0.2], [1370, -1.8], [1640, 1.4], [1760, -2.8], [2000, 1.6], [2300, -0.9], [2650, 0.5], [3200, 0]]);
    const cart = inkWarp(stage, [0, 1, 3, 5], () => true, (_, x, y, ms) => {
      const a = (pitch(ms) * Math.PI) / 180;
      const dx = x - HUB[0];
      const dy = y - HUB[1];
      return [HUB[0] + dx * Math.cos(a) - dy * Math.sin(a), HUB[1] + dx * Math.sin(a) + dy * Math.cos(a)];
    });
    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => { face(ms); cart(ms); } });

    [["tick-long", 34, -40, 1720], ["tick-short", 14, -48, 1820]].forEach(([name, dx, dy, at]) => {
      const spring = flow([[0, 0], [310, -0.45], [at - 260, -0.35], [at + 90, 1], [at + 300, 0.3], [at + 480, 0.7], [2900, 0], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * spring(ms) + travel(ms) * 0.3, y: (ms) => dy * spring(ms) + hop(ms) * 0.5 });
    });
  },
};
