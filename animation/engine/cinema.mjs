/** Zero-WAAPI motion kernel: deterministic time-based pose and bend updates. */

import { ZERO } from "./timeline.mjs";

const { abs, max, min, round, hypot } = Math;
const to = (v, k) => round(v * k) / k;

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

export const flow = (poses) =>
  track(poses, (u, a, b, va, vb) => {
    const c = u * u * u;
    return a + (b - a) * c * (u * (u * 6 - 15) + 10) + va * (u - c * (6 - 8 * u + 3 * u * u)) - vb * c * (4 - 7 * u + 3 * u * u);
  });

export const flowCubic = (poses) =>
  track(poses, (u, a, b, va, vb) => (a * (1 + 2 * u) + va * u) * (1 - u) ** 2 + u * u * (b * (3 - 2 * u) + vb * (u - 1)));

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

export const drive = move;

export const carried = (pivot, pose, weight) => [{ pivot, pose, weight }];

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

// Expects absolute pair commands (M/L/C/Q/Z) with whitespace-separated coordinates.
const parsed = new Map();
function parseGeom(text, isPath) {
  if (isPath && parsed.has(text)) return parsed.get(text);
  const subs = [];
  let s0 = 0, xy = [], ofs = [], b = [1e9, 1e9, -1e9, -1e9], px = NaN, ps = 0;
  const flush = (end) => {
    if (!xy.length) return;
    subs.push({ s0, s1: end, b, xy: Float32Array.from(xy), ofs: Int32Array.from(ofs) });
    xy = []; ofs = []; b = [1e9, 1e9, -1e9, -1e9];
  };
  for (let i = 0, n = text.length; i < n; ) {
    const c = text.charCodeAt(i);
    if (isPath && c > 64 && c < 91) {
      if (c === 77 && xy.length) { flush(i); s0 = i; }
      px = NaN; i++;
    } else if (c === 45 || c === 43 || c === 46 || (c > 47 && c < 58)) {
      const a = i++;
      while (i < n) {
        const ch = text.charCodeAt(i);
        if ((ch > 47 && ch < 58) || ch === 46) i++;
        else if ((ch === 101 || ch === 69) && i + 1 < n) { const s = text.charCodeAt(++i); if (s === 43 || s === 45) i++; }
        else break;
      }
      const v = +text.slice(a, i);
      if (px !== px) { px = v; ps = a; }
      else {
        xy.push(px, v); ofs.push(ps, i);
        b[0] = min(b[0], px); b[1] = min(b[1], v); b[2] = max(b[2], px); b[3] = max(b[3], v);
        px = NaN;
      }
    } else i++;
  }
  flush(text.length);
  if (isPath && text.length > 256) {
    if (parsed.size >= 64) parsed.delete(parsed.keys().next().value);
    parsed.set(text, subs);
  }
  return subs;
}

const reader = ({ pose, move: warp, amount }, end, holds) =>
  pose
    ? (ms) => [pose.x?.(ms) ?? 0, pose.y?.(ms) ?? 0, ((pose.rotate?.(ms) ?? 0) * Math.PI) / 180]
    : warp
      ? (ms) => [ms <= 0 || (ms >= end && !holds) ? 0 : ms]
      : (ms) => [amount(ms)];

export function bend(stage, ctx, name, modes, extra = []) {
  const end = ctx.story?.duration ?? ctx.duration;
  const inner = stage.frames?.get?.(name)?.inner;
  const own = [...(inner?.children ?? [])].filter((node) => !node.hasAttribute("data-actor") && !node.querySelector("[data-actor]"));
  const find = (sel) => (inner ? [...stage.svg.querySelectorAll(sel)] : []);
  const cut = find(`[id="${stage.uid}-cut-${name}"] polygon`);
  const holes = name === "base" ? find(`[id^="${stage.uid}-m-isl-"] polygon`) : [];
  const reads = modes.map((m) => reader(m, end, ctx.holds));
  const most = modes.map((mode, m) => {
    const top = [0, 0, 0];
    if (!mode.move) for (let t = 0; t <= end; t += 40) reads[m](t).forEach((v, k) => (top[k] = max(top[k], abs(v))));
    return top;
  });
  const gain = modes.map(() => [0, 0, 0]);
  let clip = null;
  if (cut.length) {
    clip = [1e9, 1e9, -1e9, -1e9];
    for (const node of cut) for (const { b } of parseGeom(node.getAttribute("points"), false)) {
      clip[0] = min(clip[0], b[0]); clip[1] = min(clip[1], b[1]); clip[2] = max(clip[2], b[2]); clip[3] = max(clip[3], b[3]);
    }
  }
  let polyReach = 0, warpClip = false;
  const parts = [], modeCount = modes.length;

  for (const node of new Set([...cut, ...holes, ...extra, ...own.flatMap((e) => (e.tagName === "path" ? [e] : [...e.querySelectorAll("path")]))])) {
    const isPath = node?.tagName === "path", attr = isPath ? "d" : "points", text = node?.getAttribute(attr);
    if (!text) continue;
    const clipped = Boolean(clip && isPath && node.parentNode?.getAttribute("clip-path"));
    const head = [], xyOut = [], from = [0], indexOut = [], reachOut = [], dataOut = [];
    let pending = "", kept = "";

    for (const sp of parseGeom(text, isPath)) {
      const { xy: coords, ofs, b } = sp;
      let spSpan = 0;
      const spHits = [];
      for (let i = 0, nPts = coords.length >> 1; i < nPts; i++) {
        const x = coords[2 * i], y = coords[2 * i + 1];
        let bound = 0, reached = false, ptStart = spHits.length;
        for (let m = 0; m < modeCount; m++) {
          const mode = modes[m];
          let w = 0, v = 0, data, g0 = 0, g1 = 0, g2 = 0;
          if (mode.pose) {
            w = mode.weight(x, y);
            if (!w) continue;
            g0 = g1 = abs(w); g2 = g0 * hypot(x - mode.pivot[0], y - mode.pivot[1]);
            if (g0 >= 0.002 || g2 >= 0.002) reached = true;
            bound += g0 * (most[m][0] + most[m][1]) + g2 * most[m][2];
          } else if (mode.move) {
            data = mode.prepare ? mode.prepare(x, y) : true;
            if (!data) continue;
            w = 1; g0 = 1e9; reached = true; bound = 1e9;
          } else {
            [w, v] = mode.shape(x, y);
            if (!w && !v) continue;
            g0 = abs(w) + abs(v);
            if (g0 >= 0.002) reached = true;
            bound += g0 * most[m][0];
          }
          spHits.push(i, m, w, v, data, g0, g1, g2);
        }
        if (!reached) spHits.length = ptStart;
        if (bound > spSpan) spSpan = bound;
      }

      if (!isPath) {
        if (spSpan >= 1e9) warpClip = true;
        else if (spSpan > polyReach) polyReach = spSpan;
      }
      if (clipped && !warpClip) {
        const margin = polyReach + spSpan + 20;
        if (b[2] + margin < clip[0] || b[0] - margin > clip[2] || b[3] + margin < clip[1] || b[1] - margin > clip[3]) continue;
      }
      const chunk = text.slice(sp.s0, sp.s1);
      if (clipped && !warpClip) kept += chunk;
      if (!spHits.length) { pending += chunk; continue; }

      let subDone = sp.s0, cur = -1;
      for (let h = 0; h < spHits.length; h += 8) {
        const pt = spHits[h], m = spHits[h + 1], gm = gain[m];
        gm[0] = max(gm[0], spHits[h + 5]); gm[1] = max(gm[1], spHits[h + 6]); gm[2] = max(gm[2], spHits[h + 7]);
        if (pt !== cur) {
          if (cur >= 0) from.push(indexOut.length);
          cur = pt;
          head.push(pending + text.slice(subDone, ofs[2 * pt]));
          pending = "";
          subDone = ofs[2 * pt + 1];
          xyOut.push(coords[2 * pt], coords[2 * pt + 1]);
        }
        indexOut.push(m); reachOut.push(spHits[h + 2], spHits[h + 3]); dataOut.push(spHits[h + 4]);
      }
      from.push(indexOut.length);
      pending = text.slice(subDone, sp.s1);
    }

    if (head.length) {
      const restText = clipped && !warpClip ? kept : text;
      if (clipped && !warpClip && restText !== text) node.setAttribute(attr, restText);
      parts.push({
        node, attr, text: restText, head, tail: pending,
        xy: Float32Array.from(xyOut), from: Uint32Array.from(from),
        index: Uint8Array.from(indexOut), reach: Float32Array.from(reachOut), data: dataOut,
      });
    }
  }

  const slot = (ctx._bends = (ctx._bends || 0) + 1);
  let last = modes.map(() => [0, 0, 0]), still = true, before = 0;
  return ctx.tween({
    onUpdate(_u, ms) {
      const exact = !(ctx.state === "reversing" || (ctx.state === "running" && ms >= before)) || ms <= 0 || ms >= end;
      before = ms;
      const now = reads.map((read) => read(ms));
      let rest = true, moved = 0;
      for (let m = 0; m < modeCount; m++) {
        const vals = now[m], prev = last[m], gm = gain[m];
        for (let k = 0; k < vals.length; k++) {
          if (abs(vals[k]) > 1e-6) rest = false;
          moved += abs(vals[k] - prev[k]) * gm[k];
        }
      }
      const skip = ctx._bendStep > 1 ? (slot + (ctx._bendTurn || 0)) % ctx._bendStep !== 0 : ctx._bendSkip;
      if (rest ? still : !exact && (skip || moved < 0.35)) return;
      still = rest;
      last = now;
      const affine = modes.map(({ pose, pivot }, m) => {
        if (!pose) return;
        const [x, y, turn] = now[m], c = Math.cos(turn) - 1, s = Math.sin(turn);
        return [c, s, x - c * pivot[0] + s * pivot[1], y - s * pivot[0] - c * pivot[1]];
      });
      for (const { node, attr, text, head, tail, xy, from, index, reach, data } of parts) {
        if (rest) { node.setAttribute(attr, text); continue; }
        let out = "";
        for (let i = 0; i < head.length; i++) {
          const x0 = xy[2 * i], y0 = xy[2 * i + 1];
          let x = x0, y = y0;
          for (let k = from[i]; k < from[i + 1]; k++) {
            const m = index[k], w = reach[2 * k], a = affine[m];
            if (a) { x += w * (a[0] * x0 - a[1] * y0 + a[2]); y += w * (a[1] * x0 + a[0] * y0 + a[3]); }
            else if (!modes[m].move) { x += now[m][0] * w; y += now[m][0] * reach[2 * k + 1]; }
            else if (now[m][0]) { const [nx, ny] = modes[m].move(data[k], x0, y0, ms); x += nx - x0; y += ny - y0; }
          }
          out += `${head[i]}${round(x * 10) / 10} ${round(y * 10) / 10}`;
        }
        node.setAttribute(attr, out + tail);
      }
    },
  });
}
