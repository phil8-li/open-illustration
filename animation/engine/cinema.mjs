/** Motion kernel for stories: no WAAPI, and each frame is a function of story time, so seek shows what playback shows. */

import { ZERO } from "./timeline.mjs";

const NUM = /-?\d*\.?\d+/g;
const { abs, max, min, round, hypot } = Math;
const to = (v, k) => round(v * k) / k;

/** Speeds: 0 at ends and turns, else the harmonic mean. The last segment is tried first: no search, no allocation. */
const track = (p, curve) => {
  const n = p.length - 1;
  const m = (i) => (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
  const v = p.map((_, i) => (i && i < n && m(i - 1) * m(i) > 0 ? (2 * m(i - 1) * m(i)) / (m(i - 1) + m(i)) : 0));
  let i = 0;
  return (ms) => {
    if (ms <= p[0][0]) return p[0][1];
    if (!(ms < p[n][0])) return p[n][1];
    while (p[i][0] > ms) i--;
    while (p[i + 1][0] <= ms) i++;
    const [at, a] = p[i];
    const h = p[i + 1][0] - at;
    return curve((ms - at) / h, a, p[i + 1][1], h * v[i], h * v[i + 1]);
  };
};

/** `[ms, value]` poses joined by quintic curves. */
export const flow = (poses) =>
  track(poses, (u, a, b, va, vb) => {
    const c = u * u * u;
    return a + (b - a) * c * (u * (u * 6 - 15) + 10) + va * (u - c * (6 - 8 * u + 3 * u * u)) - vb * c * (4 - 7 * u + 3 * u * u);
  });

/** Cubic Hermite, for micro and state scenes: its in-between values differ from `flow`. */
export const flowCubic = (poses) =>
  track(poses, (u, a, b, va, vb) => (a * (1 + 2 * u) + va * u) * (1 - u) ** 2 + u * u * (b * (3 - 2 * u) + vb * (u - 1)));

/** Pose a node by attributes, written only on change. An audit sets `ctx.moves` to check the loop. */
export function move(ctx, target, tracks) {
  ctx.moves?.push([target, tracks]);
  const node = typeof target === "string" ? ctx.actor(target) : target;
  if (!node) return null;
  const { x = ZERO, y = ZERO, rotate = ZERO, skewX = ZERO, scaleX, scaleY, opacity } = tracks;
  const shown = {};
  const put = (name, value) => {
    if (value === (shown[name] ?? "")) return;
    shown[name] = value;
    if (value === "") node.removeAttribute(name);
    else node.setAttribute(name, value);
  };
  return ctx.tween({
    onUpdate(_u, ms) {
      const X = to(x(ms), 100);
      const Y = to(y(ms), 100);
      const R = to(rotate(ms), 1000) % 360;
      const K = to(skewX(ms), 1000);
      const SX = scaleX ? to(scaleX(ms), 1e4) : 1;
      const SY = scaleY ? to(scaleY(ms), 1e4) : 1;
      put(
        "transform",
        (X || Y ? `translate(${X} ${Y})` : "") + (R ? `rotate(${R})` : "") + (K ? `skewX(${K})` : "") + (SX !== 1 || SY !== 1 ? `scale(${SX} ${SY})` : "")
      );
      if (!opacity) return;
      const o = to(max(0, min(1, opacity(ms))), 1e4);
      put("opacity", o === 1 ? "" : o);
    },
  });
}

/** `move`, under the name that rigid parts use. */
export const drive = move;

/** One bend mode: ink goes along with a rigid part, `weight(x, y)` of the way. */
export const carried = (pivot, pose, weight) => [{ pivot, pose, weight }];

/** Show the drawing uncut at both ends of the loop, so no edge of a cut is in the picture at rest. */
export function restUncut(stage, ctx, duration = ctx.story?.duration) {
  const rigged = stage.layers?.base?.parentNode;
  if (!rigged) return;
  const islands = new Map();
  for (const path of rigged.querySelectorAll("path[data-island]")) islands.set(path.getAttribute("data-island"), path.getAttribute("d"));
  const drawing = stage.svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  drawing.setAttribute("fill", "currentColor");
  drawing.setAttribute("fill-rule", "evenodd");
  drawing.setAttribute("d", [...islands.values()].join(" "));
  stage.svg.append(drawing);
  ctx.tween({
    onUpdate(_u, ms) {
      const rest = ms <= 0 || ms >= duration;
      drawing.style.display = rest ? "" : "none";
      rigged.style.display = rest ? "none" : "";
    },
  });
}

const bounds = (v) => {
  const b = [1e9, 1e9, -1e9, -1e9];
  v.forEach((n, i) => {
    b[i & 1] = min(b[i & 1], n);
    b[2 + (i & 1)] = max(b[2 + (i & 1)], n);
  });
  return b;
};

/** What a mode reads each frame: x, y and turn in radians of a pose, the clock of a warp, or an amount. */
const reader = ({ pose, move: warp, amount }, end, holds) =>
  pose
    ? (ms) => [pose.x?.(ms) ?? 0, pose.y?.(ms) ?? 0, ((pose.rotate?.(ms) ?? 0) * Math.PI) / 180]
    : warp
      ? (ms) => [ms <= 0 || (ms >= end && !holds) ? 0 : ms]
      : (ms) => [amount(ms)];

/**
 * Bend the ink of actor `name`, its cut, the holes it left and `extra` nodes. Modes: `{ amount(ms), shape(x, y) }`,
 * `carried(...)`, or `{ prepare(x, y), move(data, x, y, ms) }` (no data: still). Unreached ink, and ink that stays
 * hidden by the clip of its cut, is never rewritten. `ctx._bendSkip` lets playback drop a frame.
 */
export function bend(stage, ctx, name, modes, extra = []) {
  const end = ctx.story?.duration ?? ctx.duration;
  const inner = stage.frames?.get?.(name)?.inner;
  const own = [...(inner?.children ?? [])].filter((node) => !node.hasAttribute("data-actor") && !node.querySelector("[data-actor]"));
  const find = (selector) => (inner ? [...stage.svg.querySelectorAll(selector)] : []);
  const cut = find(`[id="${stage.uid}-cut-${name}"] polygon`);
  const holes = name === "base" ? find(`[id^="${stage.uid}-m-isl-"] polygon`) : [];
  const reads = modes.map((mode) => reader(mode, end, ctx.holds));
  // The largest value of each channel over the loop, and how far one unit of it takes the ink.
  const most = modes.map((mode, m) => {
    const top = [0, 0, 0];
    if (!mode.move) for (let t = 0; t <= end; t += 20) reads[m](t).forEach((v, k) => (top[k] = max(top[k], abs(v))));
    return top;
  });
  const gain = modes.map(() => [0, 0, 0]);
  const clip = cut.length && bounds(cut.flatMap((node) => node.getAttribute("points").match(NUM).map(Number)));
  let polygonReach = 0;
  const parts = [];

  // Polygons first: how far the clip moves decides how much hidden ink has to move too.
  for (const node of new Set([...cut, ...holes, ...extra, ...own.flatMap((e) => (e.tagName === "path" ? [e] : [...e.querySelectorAll("path")]))])) {
    const isPath = node?.tagName === "path";
    const attr = isPath ? "d" : "points";
    const text = node?.getAttribute(attr);
    if (!text) continue;
    const clipped = clip && isPath && node.parentNode?.getAttribute("clip-path");
    const head = [];
    const xy = [];
    const from = [0];
    const hits = [];
    let done = 0;
    let previous = [];
    for (const segment of text.matchAll(isPath ? /([A-Z])([^A-Z]*)/g : /()([\s\S]+)/g)) {
      const found = [...segment[2].matchAll(NUM)];
      const values = found.map(Number);
      const start = segment.index + segment[1].length;
      const points = [];
      let span = 0;
      for (let i = 0; i + 1 < values.length; i += 2) {
        const x = values[i];
        const y = values[i + 1];
        const list = [];
        let bound = 0;
        let reached = false;
        modes.forEach((mode, m) => {
          let w = 0;
          let v = 0;
          let data;
          let g;
          if (mode.pose) {
            w = mode.weight(x, y);
            g = [abs(w), abs(w), abs(w) * hypot(x - mode.pivot[0], y - mode.pivot[1])];
          } else if (mode.move) {
            data = mode.prepare ? mode.prepare(x, y) : true;
            w = data ? 1 : 0;
            g = [w * 1e9];
          } else {
            [w, v] = mode.shape(x, y);
            g = [abs(w) + abs(v)];
          }
          if (!w && !v) return;
          // One mode that reaches the point is enough: then all count, as a small weight on a large amount still shows.
          reached ||= max(...g) >= 0.002;
          list.push([m, w, v, data, g]);
          bound += mode.move ? 1e9 : g.reduce((sum, value, k) => sum + value * most[m][k], 0);
        });
        span = max(span, bound);
        points.push([i, x, y, reached ? list : []]);
      }
      if (!isPath && span < 1e9) polygonReach = max(polygonReach, span);
      let hidden = false;
      if (clipped && values.length) {
        const [x0, y0, x1, y1] = bounds([...previous, ...values]);
        const margin = polygonReach + span + 20;
        hidden = x1 + margin < clip[0] || x0 - margin > clip[2] || y1 + margin < clip[1] || y0 - margin > clip[3];
      }
      previous = values.slice(-2);
      if (hidden) continue;
      for (const [i, x, y, list] of points) {
        if (!list.length) continue;
        for (const hit of list) {
          const [m, , , , g] = hit;
          g.forEach((value, k) => (gain[m][k] = max(gain[m][k], value)));
          hits.push(hit);
        }
        head.push(text.slice(done, start + found[i].index));
        done = start + found[i + 1].index + found[i + 1][0].length;
        xy.push(x, y);
        from.push(hits.length);
      }
    }
    if (head.length) {
      parts.push({
        node,
        attr,
        text,
        head,
        tail: text.slice(done),
        xy: Float32Array.from(xy),
        from: Uint32Array.from(from),
        index: Uint8Array.from(hits, (hit) => hit[0]),
        reach: Float32Array.from(hits.flatMap((hit) => [hit[1], hit[2]])),
        data: hits.map((hit) => hit[3]),
      });
    }
  }

  let last = modes.map(() => [0, 0, 0]);
  let still = true;
  let before = 0;
  return ctx.tween({
    onUpdate(_u, ms) {
      // Seek, both ends and a turn of the loop never depend on an earlier frame.
      const exact = !(ctx.state === "reversing" || (ctx.state === "running" && ms >= before)) || ms <= 0 || ms >= end;
      before = ms;
      const now = reads.map((read) => read(ms));
      let rest = true;
      let moved = 0;
      now.forEach((values, m) =>
        values.forEach((v, k) => {
          if (abs(v) > 1e-6) rest = false;
          moved += abs(v - last[m][k]) * gain[m][k];
        })
      );
      if (rest ? still : !exact && (ctx._bendSkip || moved < 0.35)) return;
      still = rest;
      last = now;
      // A pose as the change that it makes to a point: cos - 1, sin, and where the origin goes.
      const affine = modes.map(({ pose, pivot }, m) => {
        if (!pose) return;
        const [x, y, turn] = now[m];
        const c = Math.cos(turn) - 1;
        const s = Math.sin(turn);
        return [c, s, x - c * pivot[0] + s * pivot[1], y - s * pivot[0] - c * pivot[1]];
      });
      for (const { node, attr, text, head, tail, xy, from, index, reach, data } of parts) {
        let out = "";
        for (let i = 0; !rest && i < head.length; i++) {
          const x0 = xy[2 * i];
          const y0 = xy[2 * i + 1];
          let x = x0;
          let y = y0;
          for (let k = from[i]; k < from[i + 1]; k++) {
            const m = index[k];
            const w = reach[2 * k];
            const a = affine[m];
            if (a) {
              x += w * (a[0] * x0 - a[1] * y0 + a[2]);
              y += w * (a[1] * x0 + a[0] * y0 + a[3]);
            } else if (!modes[m].move) {
              x += now[m][0] * w;
              y += now[m][0] * reach[2 * k + 1];
            } else if (now[m][0]) {
              const [nx, ny] = modes[m].move(data[k], x0, y0, ms);
              x += nx - x0;
              y += ny - y0;
            }
          }
          out += `${head[i]}${round(x * 10) / 10} ${round(y * 10) / 10}`;
        }
        node.setAttribute(attr, rest ? text : out + tail);
      }
    },
  });
}
