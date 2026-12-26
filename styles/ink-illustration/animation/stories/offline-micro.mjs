const DURATION = 3200;
// The two cords, each from its can to its free end.
const LEFT = [[505, 488], [528, 540], [515, 590], [465, 665], [446, 720], [462, 768], [510, 786], [560, 750], [585, 680], [605, 620], [640, 585], [685, 568]];
const RIGHT = [[962, 622], [928, 665], [920, 710], [932, 775], [920, 830], [875, 872], [820, 862], [786, 815], [786, 750], [815, 672], [808, 620], [768, 582]];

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

/**
 * A cord as a polyline from its can to its free end. A point near it gets `s`, its place along the cord from 0 to 1,
 * and `hold`, which fades out beside the stroke so that the can keeps its shape.
 */
function cord(line, reach = 46) {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  return (x, y) => {
    let best = null;
    let walked = 0;
    lengths.forEach((length, i) => {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (length * length)));
      const off = Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k);
      if (!best || off < best.off) best = { off, s: (walked + length * k) / total };
      walked += length;
    });
    const hold = Math.min(1, Math.max(0, (reach * 1.7 - best.off) / (reach * 0.7)));
    return hold ? { s: best.s, hold } : null;
  };
}

/** Swings the cord about its anchor, later toward the free end, then carries the end and bows the belly. */
function swingCord(anchor, { swing, endX, endY, belly, sag }, lag) {
  return ({ s, hold }, x, y, ms) => {
    const late = Math.max(0, ms - lag * s);
    const a = (swing(late) * s * s * (3 - 2 * s) * Math.PI) / 180;
    const dx = x - anchor[0];
    const dy = y - anchor[1];
    const tail = s * s * s;
    const bow = Math.sin(Math.PI * s);
    const mx = anchor[0] + dx * Math.cos(a) - dy * Math.sin(a) + endX(late) * tail + belly(late) * bow - x;
    const my = anchor[1] + dx * Math.sin(a) + dy * Math.cos(a) + endY(late) * tail + sag(late) * bow - y;
    return [x + mx * hold, y + my * hold];
  };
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
  key: "ink/offline-micro",
  style: "ink",
  name: "offline-micro",
  id: "A30",
  title: "A loose line",
  src: "artwork/offline-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Rung 1 nods both drawn cans and bends their two drawn cords, so the free ends can reach and just miss without ever joining.",
  means: "Two little tin cans try to bring their broken strings together, miss by a little and answer with a double bounce.",
  says: "Both cans tilt apart, then nod in; the loose ends reach past each other, the break ticks pop, and the cords swing home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, two cords and break ticks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: two cords and the break between them" },
    { at: 720, label: "Both cans tilt out and the gap opens" },
    { at: 1030, label: "Left can nods in, right can answers" },
    { at: 1630, label: "The free ends reach, one just above the other" },
    { at: 1860, label: "The break ticks pop over the near miss" },
    { at: 2270, label: "Both loops swing out and down" },
    { at: 2800, label: "A small hopeful bob" },
    { at: 3200, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      { name: "can-left", islands: [0, 2], pivot: [330, 390] },
      { name: "can-right", islands: [1, 3], pivot: [1120, 560] },
      { name: "tick-left", islands: [5], pivot: [710, 514] },
      { name: "tick-right", islands: [4], pivot: [762, 520] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    const nod = (lag) => flow([[0, 0], [300 + lag, -4], [720 + lag, -7], [1150 + lag, 5], [1500 + lag, 6.5], [1960 + lag, 3], [2350 + lag, -3.5], [2800 + lag, 1.5], [DURATION, 0]]);
    const reach = (lag, way) => flow([[0, 0], [720 + lag, -20 * way], [1500 + lag, 18 * way], [1900 + lag, 12 * way], [2450 + lag, -8 * way], [2850 + lag, 4 * way], [DURATION, 0]]);
    const rightNod = nod(110);
    pose("can-left", { x: reach(0, 1), rotate: nod(0) });
    pose("can-right", { x: reach(110, -1), rotate: (ms) => -rightNod(ms) });

    // Settle cord drivers by DURATION - lag (3070 ms left, 3050 ms right) so lagging free ends reach exact rest before loop wrap.
    const left = inkWarp(stage, [0], cord(LEFT), swingCord(LEFT[0], {
      swing: flow([[0, 0], [610, 9], [1030, 2], [1500, -12], [1630, -12], [1960, -2], [2270, 11], [2540, 3], [2740, -3.5], [2920, 0.8], [3070, 0], [3200, 0]]),
      endX: flow([[0, 0], [720, -46], [1270, 6], [1630, 24], [1960, -16], [2270, -34], [2740, 10], [3070, 0], [3200, 0]]),
      endY: flow([[0, 0], [720, 34], [1270, -4], [1500, -46], [1860, -36], [2270, 30], [2740, -9], [3070, 0], [3200, 0]]),
      belly: flow([[0, 0], [720, -26], [1270, 30], [1960, -6], [2300, -22], [2740, 9], [3070, 0], [3200, 0]]),
      sag: flow([[0, 0], [720, 36], [1270, -20], [1700, -26], [2270, 34], [2740, -7], [3070, 0], [3200, 0]]),
    }, 130));
    const right = inkWarp(stage, [1], cord(RIGHT), swingCord(RIGHT[0], {
      swing: flow([[0, 0], [700, -8], [1100, -2], [1600, 8], [1750, 8], [2080, 1], [2400, -10], [2660, -2.5], [2840, 2.5], [3050, 0], [3200, 0]]),
      endX: flow([[0, 0], [760, 46], [1350, -6], [1700, -22], [2060, 16], [2380, 34], [2780, -8], [3050, 0], [3200, 0]]),
      endY: flow([[0, 0], [760, 30], [1350, 14], [1630, 22], [1960, -2], [2380, 36], [2780, -7], [3050, 0], [3200, 0]]),
      belly: flow([[0, 0], [760, 28], [1350, -30], [2000, 6], [2400, 24], [2780, -8], [3050, 0], [3200, 0]]),
      sag: flow([[0, 0], [760, 32], [1350, -18], [1800, -22], [2400, 40], [2800, -6], [3050, 0], [3200, 0]]),
    }, 150));
    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => { left(ms); right(ms); } });

    [["tick-left", -18, -48, 1690], ["tick-right", 22, -46, 1770]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [270, -0.35], [at - 300, -0.45], [at + 90, 1], [at + 300, 0.3], [at + 460, 0.7], [2850, 0], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });
  },
};
