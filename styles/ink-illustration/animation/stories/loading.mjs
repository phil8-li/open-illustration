const DURATION = 4000;
// Lower rim contact of the timer, where it rocks; the neck and the top of the mound.
const PIVOT = [745, 945];
const NECK_X = 724;
const NECK_Y = 545;
const CREST_Y = 728;
const FLIGHT = 400;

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
  key: "ink/loading",
  style: "ink",
  name: "loading",
  id: "A24",
  title: "Give it a moment",
  src: "artwork/loading-v2.svg",
  format: "compact",
  rung: 1,
  rungWhy: "Rung 1 rocks the drawn timer on its lower rim and reuses the two drawn drops for the whole cascade; the sand masses only bend inside the glass.",
  means: "A patient hourglass finds its balance just in time to deliver one satisfying cascade of sand.",
  says: "The timer leans in, rocks upright while a fat drop gathers and falls, then rolls back with a small overshoot as the mound settles.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn timer, sand, two drops and ticks stay still and clear.",
  beats: [
    { at: 0, label: "Rest, with two drops already in flight" },
    { at: 880, label: "The timer gathers into its lean and the upper sand draws to a point" },
    { at: 2020, label: "Near upright: the plump hero drop pinches free" },
    { at: 2300, label: "The hero drop lands, the mound peaks and the ticks flourish" },
    { at: 3380, label: "Small angular overshoot while the sand follows late" },
    { at: 3780, label: "The drops of the next cycle leave the neck" },
    { at: 4000, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [745, 945],
    actors: [
      { name: "timer", islands: [0, 3, 9, 10], pivot: [745, 945] },
      { name: "sand-top", parent: "timer", islands: [1], pivot: [690, 430] },
      { name: "mound", parent: "timer", islands: [2], pivot: [751, 840] },
      { name: "drop", islands: [5], pivot: [727, 608] },
      { name: "bead", islands: [8], pivot: [735, 682] },
      { name: "tick-high", parent: "timer", islands: [4], pivot: [976, 240] },
      { name: "tick-mid", parent: "timer", islands: [6], pivot: [990, 272] },
      { name: "tick-low", parent: "timer", islands: [7], pivot: [988, 320] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    // Positive is toward upright: the drawing leans to the left.
    const angle = flow([[0, 0], [420, -1.4], [880, -2.6], [1500, 1.5], [2150, 6.2], [2540, 5.4], [3050, -0.4], [3380, -1.7], [3700, 0.6], [4000, 0]]);
    pose("timer", { rotate: angle });

    // The upper surface trails the glass, and the point at the neck fills before the big drop.
    const slosh = (ms) => angle(Math.max(0, ms - 130)) - angle(ms) * 0.35;
    const neck = flow([[0, 0], [880, 16], [1300, 4], [1800, 34], [2000, -8], [2500, 6], [3300, -4], [4000, 0]]);
    const dip = flow([[0, 0], [700, 10], [1600, -6], [2000, 16], [2500, 9], [3300, -5], [4000, 0]]);
    const upper = inkWarp(stage, [1], (x, y) => ({ side: (x - 690) / 130, top: Math.max(0, 1 - (y - 366) / 80), tip: Math.max(0, (y - 440) / 105) }), (w, x, y, ms) => [
      x,
      y + w.top * (slosh(ms) * 5.5 * w.side + dip(ms) * Math.max(0, 1 - w.side * w.side)) + w.tip * neck(ms),
    ]);

    // Each landing lifts the crest, which then slides down both shoulders.
    const crest = flow([[0, 0], [60, 8], [220, -10], [520, 0], [760, 0], [860, 9], [1100, -5], [1500, 0], [2040, -2], [2160, 6], [2310, -36], [2480, 10], [2680, -12], [2920, 4], [3240, -14], [3460, 6], [3700, -6], [4000, 0]]);
    const spread = flow([[0, 0], [2250, 0], [2550, 22], [3100, 10], [3600, -5], [4000, 0]]);
    const lower = inkWarp(stage, [2, 9], (x, y) => {
      const height = Math.min(1, Math.max(0, (835 - y) / 105));
      return height ? { height, peak: Math.exp(-(((x - 736) / 55) ** 2)), side: Math.max(-1, Math.min(1, (x - 751) / 90)) } : null;
    }, (w, x, y, ms) => [x + spread(ms) * w.side * w.height, y + crest(ms) * w.peak * w.height]);

    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => { upper(ms); lower(ms); } });

    // Little, little, BIG, little: the drawn teardrop and bead take turns.
    pose("drop", fall([727, 608], [[3777], [700], [1900, 1.55], [2860]], angle));
    pose("bead", fall([735, 682], [[3652], [350], [1180], [1640], [2320], [2480, 0.85], [3220]], angle));

    [["tick-high", 26, -24, 2060], ["tick-mid", 34, -9, 2150], ["tick-low", 28, 8, 2240]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [620, -0.3], [900, -0.45], [at - 320, -0.25], [at + 120, 1], [at + 420, 0.35], [at + 700, 0.55], [3500, 0], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });
  },
};
