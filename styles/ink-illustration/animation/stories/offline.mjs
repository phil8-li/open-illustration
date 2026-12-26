const DURATION = 4400;
// The one cord: from the right end of the left can, down the hanging U, up to the frayed knot.
const LINE = [[552, 478], [598, 520], [594, 585], [540, 665], [512, 725], [520, 775], [575, 812], [640, 798], [688, 735], [692, 650], [700, 585], [735, 565], [778, 545]];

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
  key: "ink/offline",
  style: "ink",
  name: "offline",
  id: "A26",
  title: "The line came loose",
  src: "artwork/offline-v2.svg",
  format: "compact",
  rung: 1,
  rungWhy: "Rung 1 turns both drawn cans and bends the drawn cord about its anchor, so the knot can reach for the eyelet and miss.",
  means: "Two tin-can friends lean toward each other for one hopeful reconnection, and the knot swings just past its mark.",
  says: "The left can draws back and flings the cord; the knot passes under the eyelet, the marks pop, and it swings home with a smaller echo.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn cans, loose cord, eyelet and marks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: the loose cord and the empty eyelet" },
    { at: 1000, label: "Full backswing with a deep belly" },
    { at: 1580, label: "The knot crosses the bottom of its swing" },
    { at: 2110, label: "Closest approach, just under the eyelet" },
    { at: 2320, label: "A comic pause while the marks pop" },
    { at: 3040, label: "The cord drops into its recovery swing" },
    { at: 3680, label: "One smaller hopeful echo" },
    { at: 4400, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [
      { name: "can-left", islands: [0, 8, 11, 13, 17, 18, 19], pivot: [350, 430] },
      { name: "can-right", islands: [1, 3, 5, 6, 7, 9, 10, 12, 14, 15, 16, 20, 21], pivot: [1065, 640] },
      { name: "mark-tall", islands: [2], pivot: [846, 472] },
      { name: "mark-small", islands: [4], pivot: [798, 472] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    const turnLeft = flow([[0, 0], [420, -4], [1000, -7], [1420, 3], [1900, 7.5], [2320, 5.5], [2900, -3], [3370, -1.5], [3680, 2], [4010, -0.6], [4400, 0]]);
    const slideLeft = flow([[0, 0], [1000, -28], [1900, 30], [2350, 22], [3200, -12], [3700, 8], [4400, 0]]);
    pose("can-left", { x: slideLeft, rotate: turnLeft });
    const turnRight = flow([[0, 0], [780, -3], [1100, -3.5], [1900, 4], [2200, 5], [2600, 1], [3040, -4], [3600, 2], [4100, -0.6], [4400, 0]]);
    const slideRight = flow([[0, 0], [900, 8], [2100, -16], [2500, -12], [3300, 12], [4000, -3], [4400, 0]]);
    pose("can-right", { x: slideRight, rotate: turnRight });

    // Negative swing is up and to the right. Settle all drivers by DURATION - lag (4250 ms) so the lagging free end reaches exact rest before loop wrap.
    const bend = swingCord(LINE[0], {
      swing: flow([[0, 0], [420, 4], [1000, 12], [1580, -1], [2110, -10], [2320, -8], [2620, 3], [3040, 10], [3370, 8], [3680, -4], [3980, 1.5], [4250, 0], [4400, 0]]),
      endX: flow([[0, 0], [620, -34], [1000, -60], [1580, 10], [2110, 16], [2350, 12], [2700, -20], [3200, -46], [3680, 16], [3990, -5], [4250, 0], [4400, 0]]),
      endY: flow([[0, 0], [1000, 46], [1580, 62], [2110, 46], [2320, 52], [2620, 56], [3040, 34], [3370, 8], [3680, -16], [3980, 5], [4250, 0], [4400, 0]]),
      belly: flow([[0, 0], [1000, -30], [1500, 42], [2110, 20], [2700, -26], [3300, 14], [3760, -7], [4250, 0], [4400, 0]]),
      sag: flow([[0, 0], [780, 34], [1000, 40], [1580, -8], [2110, -34], [2700, 28], [3100, 36], [3580, -10], [3980, 4], [4250, 0], [4400, 0]]),
    }, 150);
    const line = inkWarp(stage, [0, 8, 11, 19], cord(LINE), bend);
    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => line(ms) });

    [["mark-tall", 16, -38, 2160], ["mark-small", -14, -34, 2250]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [780, -0.45], [at - 300, -0.35], [at + 90, 1], [at + 330, 0.35], [at + 520, 0.75], [3400, -0.1], [4000, 0], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });
  },
};
