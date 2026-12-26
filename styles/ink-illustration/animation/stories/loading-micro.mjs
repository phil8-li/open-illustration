const DURATION = 3000;
// Lower cap contact of the timer, where it rocks; the neck and the top of the mound.
const PIVOT = [700, 915];
const NECK_X = 722;
const NECK_Y = 542;
const CREST_Y = 712;
const FLIGHT = 420;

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

function turn([x, y], [cx, cy], deg) {
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
}

/** One drawn drop that plays several falls. Each fall starts at the neck, speeds up and ends in the mound. */
function fall(rest, releases, angle) {
  const [rx, ry] = rest;
  const at = (ms) => {
    for (const [start, size = 1] of releases) {
      const t = (((ms - start) % DURATION) + DURATION) % DURATION;
      if (t >= FLIGHT) continue;
      const s = t / FLIGHT;
      const y = NECK_Y + (CREST_Y - NECK_Y) * s * s;
      const [wx, wy] = turn([rx + (1 - s) * (NECK_X - rx) * 0.4, y], PIVOT, angle(ms));
      const big = 1 + (size - 1) * Math.min(1, (1 - s) * 2.5);
      const born = Math.min(1, 0.4 + t / 140);
      return { x: wx - rx, y: wy - ry, scale: big * born, opacity: s > 0.96 ? 0 : 1 };
    }
    return { x: 0, y: CREST_Y - ry, scale: 0.4, opacity: 0 };
  };
  const still = (ms) => ms <= 0 || ms >= DURATION;
  return {
    x: (ms) => at(still(ms) ? 0 : ms).x,
    y: (ms) => at(still(ms) ? 0 : ms).y,
    scaleX: (ms) => at(still(ms) ? 0 : ms).scale,
    scaleY: (ms) => at(still(ms) ? 0 : ms).scale,
    opacity: (ms) => at(still(ms) ? 0 : ms).opacity,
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
  key: "ink/loading-micro",
  style: "ink",
  name: "loading-micro",
  id: "A28",
  title: "A moment to wait",
  src: "artwork/loading-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Rung 1 rocks the drawn timer and reuses its one drawn drop for every fall, so the tiny size keeps open white gaps.",
  means: "A little sand timer gathers, drops and settles while it waits.",
  says: "The timer dips into its lean, rocks upright while full drops fall and the ticks flick, then settles back.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, drop and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Rest, with the large drop already in flight" },
    { at: 130, label: "The drop merges with the mound" },
    { at: 650, label: "Anticipation dip into the lean" },
    { at: 1100, label: "A clean landing lifts the mound" },
    { at: 1420, label: "Near upright: the two ticks flick" },
    { at: 2100, label: "Second landing with a smaller answer" },
    { at: 2710, label: "The drop of the next cycle leaves the neck" },
    { at: 3000, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [700, 915],
    actors: [
      { name: "timer", islands: [0, 6, 7, 8, 9], pivot: [700, 915] },
      { name: "sand-top", parent: "timer", islands: [2], pivot: [745, 440] },
      { name: "mound", parent: "timer", islands: [1], pivot: [690, 850] },
      { name: "drop", islands: [3], pivot: [712, 628] },
      { name: "tick-long", parent: "timer", islands: [4, 10], pivot: [512, 242] },
      { name: "tick-short", parent: "timer", islands: [5], pivot: [508, 290] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    // Negative is toward upright: the drawing leans to the right.
    const angle = flow([[0, 0], [300, 1], [650, 2.8], [1000, -2.5], [1400, -7.4], [1860, -6.4], [2280, 0.3], [2480, 1.5], [2750, -0.5], [3000, 0]]);
    pose("timer", { rotate: angle });

    const slosh = (ms) => angle(Math.max(0, ms - 110)) - angle(ms) * 0.3;
    const neck = flow([[0, 0], [600, 20], [760, -12], [1100, 4], [1550, 22], [1760, -12], [2200, 5], [2600, 16], [3000, 0]]);
    const upper = inkWarp(stage, [2], (x, y) => ({ side: (x - 748) / 112, top: Math.max(0, 1 - (y - 357) / 80), tip: Math.max(0, (y - 440) / 95) }), (w, x, y, ms) => [
      x,
      y - w.top * slosh(ms) * 5 * w.side + w.tip * neck(ms),
    ]);
    const crest = flow([[0, 0], [130, 8], [300, -16], [520, 4], [700, 0], [1100, 8], [1260, -40], [1480, 10], [1700, -6], [2100, 6], [2250, -30], [2450, 8], [2650, -4], [3000, 0]]);
    const lower = inkWarp(stage, [1], (x, y) => {
      const height = Math.min(1, Math.max(0, (850 - y) / 120));
      return height ? { height, peak: Math.exp(-(((x - 690) / 62) ** 2)) } : null;
    }, (w, x, y, ms) => [x + crest(ms) * 0.25 * w.height, y + crest(ms) * w.peak * w.height]);
    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => { upper(ms); lower(ms); } });

    pose("drop", fall([712, 628], [[2710], [700, 1.2], [1700, 1.1]], angle));

    [["tick-long", -42, -20, 1420], ["tick-short", -38, -4, 1520]].forEach(([name, dx, dy, at]) => {
      const flick = flow([[0, 0], [350, -0.4], [800, -0.5], [at - 180, -0.3], [at + 80, 1], [at + 260, 0.2], [at + 440, 0.8], [2700, 0], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * flick(ms), y: (ms) => dy * flick(ms) });
    });
  },
};
