const DURATION = 4100;
// The leaning lid. Where it touches the hamper wall, both keep a copy of the shared stroke.
const LID = [[820, 492], [848, 474], [872, 440], [902, 404], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [890, 750], [868, 700], [848, 640], [830, 598], [820, 575]];
const LID_ONLY = [[866, 424], [896, 396], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [885, 750], [848, 660], [798, 640], [798, 505], [842, 455]];
// The hamper wall behind the lid: it shows when the lid rocks away.
const WALL = "M 868 414 C 858 450, 834 476, 832 520 C 832 560, 832 590, 827 620 L 819 672";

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

/** At rest the stage draws plain islands: cut and masked parts have softer edges than the picture. */
function restSheet(stage, ctx) {
  const rig = stage.svg?.querySelector?.(":scope > g");
  if (!rig) return;
  const sheet = rig.cloneNode(false);
  const islands = new Map([...rig.querySelectorAll("path[data-island]")].map((node) => [node.getAttribute("data-island"), node]));
  for (const node of islands.values()) {
    const plain = node.cloneNode(false);
    plain.removeAttribute("mask");
    sheet.append(plain);
  }
  stage.svg.append(sheet);
  ctx.tween({
    duration: DURATION,
    onUpdate: (u, ms) => {
      const still = ms <= 0 || ms >= DURATION;
      sheet.style.display = still ? "" : "none";
      rig.style.display = still ? "none" : "";
    },
  });
}

export default {
  key: "ink/empty",
  style: "ink",
  name: "empty",
  id: "A27",
  title: "Room for the first thing",
  src: "artwork/empty-v2.svg",
  format: "compact",
  rung: 1,
  rungWhy: "Rung 1 rocks the drawn lid on its lower edge, tips the hamper and swings the two drawn handles about their brackets.",
  means: "An eager empty hamper shows its roomy inside while the lid and handles join in the welcome.",
  says: "The hamper gathers, then presents its wide opening as the lid rocks out, the handles jingle and the marks pop; the lid taps home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn hamper, leaning lid, handles and marks stay still and clear.",
  beats: [
    { at: 0, label: "Rest: wide opening and leaning lid" },
    { at: 900, label: "Gathered pose: the lid nestles in and the marks draw back" },
    { at: 1410, label: "The lid rocks outward and the hamper tips to present" },
    { at: 2040, label: "Widest pose as the three marks pop" },
    { at: 2440, label: "A curious checking rock ends the presentation" },
    { at: 3200, label: "Soft contact of the lid with the rim" },
    { at: 3760, label: "A second, softer contact while the handles settle" },
    { at: 4100, label: "Exactly the drawn pose again" },
  ],
  rig: {
    basePivot: [560, 905],
    cuts: [{ name: "lid", fromIsland: 0, polygon: LID, baseExcludePolygon: LID_ONLY, includeIslands: [2, 3, 8, 9, 11, 12, 13], pivot: [1140, 908] }],
    continuations: [{ name: "wall", parent: "base", d: WALL, strokeWidth: 17 }],
    actors: [
      { name: "mark-long", islands: [4], pivot: [262, 276] },
      { name: "mark-low", islands: [6], pivot: [228, 320] },
      { name: "mark-high", islands: [7], pivot: [305, 248] },
    ],
  },
  animate(stage, ctx) {
    const pose = poser(stage, ctx);
    restSheet(stage, ctx);
    const tilt = flow([[0, 0], [380, 0.4], [900, 1.9], [1410, -2], [2150, -2.8], [2440, -2.2], [3000, -0.6], [3320, 1.5], [3650, -0.6], [3970, 0.15], [4100, 0]]);
    pose("base", { rotate: tilt });
    pose("lid", { rotate: flow([[0, 0], [380, -0.4], [900, -3], [1410, 6], [2040, 12.5], [2180, 8.5], [2440, 11.5], [2900, 7], [3200, -1.8], [3420, 2.4], [3760, -1], [3970, 0.2], [4100, 0]]) });

    // Each handle turns about its bracket: the ink moves more the farther it is from the pin.
    const near = flow([[0, 0], [380, 11], [690, -2], [1400, -5], [1660, 17], [1900, 9], [2150, 13], [2440, 10], [3200, 5], [3320, -13], [3520, 8], [3720, -5], [3920, 2], [4100, 0]]);
    const far = flow([[0, 0], [900, -3], [1770, 11], [2000, 5], [2260, 8], [2900, 3], [3200, 1], [3430, -10], [3650, 6], [3860, -3], [4100, 0]]);
    const handles = inkWarp(stage, [0], (x, y) => {
      if (y > 415 && y < 650 && x < 345) return { pin: [345, 530], angle: near, weight: Math.min(1, (345 - x) / 120) };
      const out = (x - 815) * 0.62 - (y - 300) * 0.78;
      if (y < 350 && x > 735 && out > 0) return { pin: [815, 300], angle: far, weight: Math.min(1, out / 75) };
      return null;
    }, ({ pin, angle, weight }, x, y, ms) => {
      const a = (angle(ms) * weight * Math.PI) / 180;
      const dx = x - pin[0];
      const dy = y - pin[1];
      return [pin[0] + dx * Math.cos(a) - dy * Math.sin(a), pin[1] + dx * Math.sin(a) + dy * Math.cos(a)];
    });
    ctx.tween({ duration: DURATION, onUpdate: (u, ms) => handles(ms) });

    [["mark-long", -30, -30, 1930], ["mark-low", -40, -10, 1840], ["mark-high", -10, -40, 2040]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [380, -0.2], [900, -0.65], [at - 220, -0.45], [at + 90, 1.2], [at + 300, 0.55], [2440, 0.8], [3200, -0.15], [3760, 0.08], [DURATION, 0]]);
      pose(name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });
  },
};
