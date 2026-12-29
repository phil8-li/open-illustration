/** On-demand player and pure evaluator for `motion.json` v1 scenes (zero imports). */

const NS = "http://www.w3.org/2000/svg", NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
const TOK = /([MmLlHhVvCcSsQqTtZz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g, ID = [1, 0, 0, 1, 0, 0];
const { abs, cos, hypot, max, min, round, sin, floor, ceil } = Math;

const poly = (t, a, b) => (((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t + 3 * a) * t;
const bez = (u, x1, y1, x2, y2) => {
  if (u <= 0 || u >= 1 || (x1 === y1 && x2 === y2)) return max(0, min(1, u));
  let lo = 0, hi = 1, t = u;
  for (let i = 0; i < 6; i++) {
    const e = poly(t, x1, x2) - u, d = (3 * (1 - 3 * x2 + 3 * x1) * t + 6 * x2 - 12 * x1) * t + 3 * x1;
    if (abs(e) < 1e-6) return poly(t, y1, y2);
    if (abs(d) < 1e-6) break;
    t -= e / d;
  }
  if (t < 0 || t > 1) t = u;
  for (let i = 0; i < 18; i++) {
    const x = poly(t, x1, x2);
    if (abs(x - u) < 1e-6) break;
    x < u ? (lo = t) : (hi = t);
    t = (lo + hi) * 0.5;
  }
  return poly(t, y1, y2);
};

const sample = (tr, ms, def) => {
  if (!tr?.length) return def;
  const n = tr.length - 1;
  if (ms <= tr[0][0]) return tr[0][1];
  if (ms >= tr[n][0]) return tr[n][1];
  let i = 0;
  while (i < n - 1 && tr[i + 1][0] <= ms) i++;
  const a = tr[i], b = tr[i + 1], u = (ms - a[0]) / (b[0] - a[0]);
  return a[1] + (b[1] - a[1]) * (b.length === 6 ? bez(u, b[2], b[3], b[4], b[5]) : u);
};

const mul = (p, l) => p === ID ? l : l === ID ? p : [
  p[0] * l[0] + p[2] * l[1], p[1] * l[0] + p[3] * l[1],
  p[0] * l[2] + p[2] * l[3], p[1] * l[2] + p[3] * l[3],
  p[0] * l[4] + p[2] * l[5] + p[4], p[1] * l[4] + p[3] * l[5] + p[5],
];

/** Pure world-space pose evaluator (no DOM). Parent carries position and rotation, not opacity. */
export function poseAt(motion, ms) {
  const t = max(0, min(motion.durationMs, ms || 0));
  const byId = new Map(motion.parts.map((p) => [p.id, p])), mats = new Map(), out = new Map();
  const wm = (p) => {
    let m = mats.get(p.id);
    if (m) return m;
    const tr = p.tracks || {}, [px, py] = p.pivot;
    const tx = sample(tr.x, t, 0), ty = sample(tr.y, t, 0), deg = sample(tr.rotate, t, 0);
    let lm = ID;
    if (deg) {
      const r = deg * Math.PI / 180, c = cos(r), s = sin(r);
      lm = [c, s, -s, c, px + tx - c * px + s * py, py + ty - s * px - c * py];
    } else if (tx || ty) lm = [1, 0, 0, 1, tx, ty];
    m = p.parent ? mul(wm(byId.get(p.parent)), lm) : lm;
    return mats.set(p.id, m), m;
  };
  for (const p of motion.parts) {
    const tr = p.tracks || {};
    out.set(p.id, {
      matrix: wm(p),
      opacity: max(0, min(1, sample(tr.opacity, t, 1))),
      draw: max(0, min(1, sample(tr.drawOn, t, 1))),
      bend: max(0, sample(tr.bend, t, 0)),
    });
  }
  return out;
}

const fmt = (v, k = 100) => { const r = round(v * k) / k; return r ? `${r}` : "0"; };
const fmtMat = (m) => {
  if (m === ID) return "";
  const e = fmt(m[4]), f = fmt(m[5]);
  return abs(m[0] - 1) < 1e-6 && abs(m[1]) < 1e-6 ? (e === "0" && f === "0" ? "" : `translate(${e} ${f})`)
    : `matrix(${fmt(m[0], 1e5)} ${fmt(m[1], 1e5)} ${fmt(m[2], 1e5)} ${fmt(m[3], 1e5)} ${e} ${f})`;
};

const pathLen = (d) => {
  const tk = [...d.matchAll(TOK)].map((m) => m[1] ?? +m[2]);
  let i = 0, cmd = "", cx = 0, cy = 0, sx = 0, sy = 0, lx = 0, ly = 0, len = 0;
  const g = (o) => tk[i++] + o;
  const cub = (x1, y1, x2, y2, x, y) => {
    let px = cx, py = cy;
    for (let s = 1; s <= 10; s++) {
      const t = s / 10, a = 1 - t, b = a * a, c = t * t;
      const nx = b * a * cx + 3 * b * t * x1 + 3 * a * c * x2 + c * t * x;
      const ny = b * a * cy + 3 * b * t * y1 + 3 * a * c * y2 + c * t * y;
      len += hypot(nx - px, ny - py); px = nx; py = ny;
    }
    lx = x2; ly = y2; cx = x; cy = y;
  };
  while (i < tk.length) {
    if (typeof tk[i] === "string") cmd = tk[i++];
    const r = cmd >= "a", ox = r ? cx : 0, oy = r ? cy : 0, C = cmd.toUpperCase();
    if (C === "M") { cx = sx = lx = g(ox); cy = sy = ly = g(oy); cmd = r ? "l" : "L"; }
    else if (C === "L") { const x = g(ox), y = g(oy); len += hypot(x - cx, y - cy); cx = lx = x; cy = ly = y; }
    else if (C === "H") { const x = g(ox); len += abs(x - cx); cx = lx = x; ly = cy; }
    else if (C === "V") { const y = g(oy); len += abs(y - cy); cy = ly = y; lx = cx; }
    else if (C === "C" || C === "S") cub(C === "S" ? 2 * cx - lx : g(ox), C === "S" ? 2 * cy - ly : g(oy), g(ox), g(oy), g(ox), g(oy));
    else if (C === "Q" || C === "T") {
      const x1 = C === "T" ? 2 * cx - lx : g(ox), y1 = C === "T" ? 2 * cy - ly : g(oy), x = g(ox), y = g(oy);
      cub(cx + 2 * (x1 - cx) / 3, cy + 2 * (y1 - cy) / 3, x + 2 * (x1 - x) / 3, y + 2 * (y1 - y) / 3, x, y);
      lx = x1; ly = y1;
    } else if (C === "Z") { len += hypot(sx - cx, sy - cy); cx = lx = sx; cy = ly = sy; }
    else break;
  }
  return max(0.01, len);
};

const prepBend = (rest, list) => {
  if (!rest || !list?.some(Boolean)) return null;
  const shapes = [rest, ...list.map((s) => s ?? rest)], chunks = [];
  let last = 0;
  for (const m of rest.matchAll(NUM)) { chunks.push(rest.slice(last, m.index)); last = m.index + m[0].length; }
  chunks.push(rest.slice(last));
  return { shapes, chunks, nums: shapes.map((s) => Float64Array.from(s.match(NUM) || [], Number)) };
};

const mixBend = (pb, v) => {
  if (v <= 0) return pb.shapes[0];
  const last = pb.shapes.length - 1;
  if (v >= last) return pb.shapes[last];
  const i = floor(v), k = v - i;
  if (k < 1e-4) return pb.shapes[i];
  const a = pb.nums[i], b = pb.nums[ceil(v)];
  let s = pb.chunks[0];
  for (let j = 0; j < a.length; j++) s += fmt(a[j] + (b[j] - a[j]) * k, 10) + pb.chunks[j + 1];
  return s;
};

const readers = (tr) => ({
  x: (ms) => sample(tr?.x, ms, 0),
  y: (ms) => sample(tr?.y, ms, 0),
  rotate: (ms) => sample(tr?.rotate, ms, 0),
});

/** Drive a `motion.json` v1 scene on an `svg-rig` stage using one zero-WAAPI `ctx.tween`. */
export function playMotion(stage, ctx, motion) {
  const { width: W, height: H, name, durationMs: dur, parts } = motion;
  const doc = stage?.svg?.ownerDocument;
  if (!doc) {
    for (const p of parts) ctx.moves?.push([{ getAttribute: (k) => (k === "data-mover" ? p.id : null) }, readers(p.tracks)]);
    return ctx.tween({ duration: dur, onUpdate() {} });
  }

  const el = (tag, attrs) => {
    const n = doc.createElementNS(NS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null && v !== "") n.setAttribute(k, `${v}`);
    return n;
  };
  const uid = stage.uid || "m0", defs = stage.defs ?? stage.svg.querySelector?.("defs"), base = stage.layers?.base;
  const mkMask = (id, bg) => {
    const m = el("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H });
    return m.append(el("rect", { width: W, height: H, fill: bg })), defs.append(m), m;
  };

  const layerRoot = el("g", { fill: "currentColor", "data-motion-layers": name });
  let stack = el("g"), below = false;
  const items = [];

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    let hideGroup = null, hidePath = null, inkPath = null, drawId = "", drawPath = null, drawLen = 0;
    if (p.hide && below && defs) {
      const mid = `${uid}-mh${i}`, mask = mkMask(mid, "#fff");
      hideGroup = el("g", { fill: "#000" });
      hidePath = el("path", { d: p.hide, "fill-rule": "evenodd" });
      hideGroup.append(hidePath);
      mask.append(hideGroup);
      const wrap = el("g", { mask: `url(#${mid})` });
      wrap.append(stack);
      stack = el("g");
      stack.append(wrap);
    }
    const mover = el("g", { "data-mover": p.id });
    if (p.ink) {
      inkPath = el("path", { d: p.ink, "fill-rule": "evenodd" });
      if (p.draw && p.tracks?.drawOn && defs) {
        drawId = `${uid}-md${i}`;
        drawLen = pathLen(p.draw.d);
        drawPath = el("path", { d: p.draw.d, fill: "none", stroke: "#fff", "stroke-width": p.draw.width, "stroke-linecap": "round", "stroke-linejoin": "round" });
        mkMask(drawId, "#000").append(drawPath);
      }
      mover.append(inkPath);
      below = true;
    }
    stack.append(mover);
    ctx.moves?.push([mover, readers(p.tracks)]);
    items.push({
      id: p.id, mover, inkPath, hideGroup, hidePath, drawId, drawPath, drawLen,
      bi: prepBend(p.ink, p.bend?.map((b) => b.ink)),
      bh: prepBend(p.hide, p.bend?.map((b) => b.hide)),
      pv: {},
    });
  }

  layerRoot.append(stack);
  layerRoot.style.display = "none";
  (base?.parentNode ?? stage.svg).append(layerRoot);

  const put = (n, pv, k, a, v) => { if (pv[k] !== v) { pv[k] = v; v === "" ? n.removeAttribute(a) : n.setAttribute(a, v); } };
  let wasRest = null;

  return ctx.tween({
    duration: dur,
    onUpdate(_u, ms) {
      const rest = ms <= 0 || ms >= dur;
      if (rest && wasRest) return;
      if (rest !== wasRest) { wasRest = rest; if (base) base.style.display = rest ? "" : "none"; layerRoot.style.display = rest ? "none" : ""; }
      const poses = poseAt(motion, rest ? 0 : ms);
      for (const it of items) {
        const s = poses.get(it.id), tf = fmtMat(s.matrix), op = s.opacity >= 0.9999 ? "" : fmt(s.opacity, 1e4), pv = it.pv;
        put(it.mover, pv, "t", "transform", tf);
        put(it.mover, pv, "o", "opacity", op);
        if (it.hideGroup) { put(it.hideGroup, pv, "ht", "transform", tf); put(it.hideGroup, pv, "ho", "opacity", op); }
        if (it.bi && it.inkPath) put(it.inkPath, pv, "di", "d", mixBend(it.bi, s.bend));
        if (it.bh && it.hidePath) put(it.hidePath, pv, "dh", "d", mixBend(it.bh, s.bend));
        if (it.drawPath && it.inkPath) {
          if (s.draw >= 0.9999) { put(it.inkPath, pv, "v", "visibility", ""); put(it.inkPath, pv, "dm", "mask", ""); }
          else if (s.draw <= 1e-4) put(it.inkPath, pv, "v", "visibility", "hidden");
          else {
            put(it.inkPath, pv, "v", "visibility", "");
            put(it.inkPath, pv, "dm", "mask", `url(#${it.drawId})`);
            put(it.drawPath, pv, "da", "stroke-dasharray", `${fmt(it.drawLen)} ${fmt(it.drawLen + 4)}`);
            put(it.drawPath, pv, "do", "stroke-dashoffset", fmt(it.drawLen * (1 - s.draw)));
          }
        }
      }
    },
  });
}
