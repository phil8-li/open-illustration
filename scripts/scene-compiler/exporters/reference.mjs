/**
 * Independent reference evaluator and SVG frame renderer for `motion.json` v1.
 * Intentionally does NOT import `animation/engine/motion-player.mjs` so export
 * parity checks cannot mask a shared evaluator bug.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const NUMBER_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

// De Casteljau cubic-bezier bisection (independent of motion-player's Newton-Raphson solver).
function cubicBezierY(targetX, p1x, p1y, p2x, p2y) {
  if (targetX <= 0) return 0;
  if (targetX >= 1) return 1;
  const evalX = (t) => 3 * (1 - t) * (1 - t) * t * p1x + 3 * (1 - t) * t * t * p2x + t * t * t;
  const evalY = (t) => 3 * (1 - t) * (1 - t) * t * p1y + 3 * (1 - t) * t * t * p2y + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let iter = 0; iter < 40; iter++) {
    const mid = 0.5 * (lo + hi);
    if (evalX(mid) < targetX) lo = mid;
    else hi = mid;
  }
  return evalY(0.5 * (lo + hi));
}

export function evalTrack(keyframes, ms, defaultValue) {
  if (!keyframes || keyframes.length === 0) return defaultValue;
  if (ms <= keyframes[0][0]) return keyframes[0][1];
  const last = keyframes[keyframes.length - 1];
  if (ms >= last[0]) return last[1];
  for (let i = 1; i < keyframes.length; i++) {
    const k0 = keyframes[i - 1];
    const k1 = keyframes[i];
    if (ms <= k1[0]) {
      const span = k1[0] - k0[0];
      if (span <= 0) return k1[1];
      const u = (ms - k0[0]) / span;
      const eased = k1.length === 6 ? cubicBezierY(u, k1[2], k1[3], k1[4], k1[5]) : u;
      return k0[1] + (k1[1] - k0[1]) * eased;
    }
  }
  return last[1];
}

function composeAffine(a, b) {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function transformFromPose(pivot, tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  // translate(tx, ty) * translate(px, py) * rotate(deg) * translate(-px, -py)
  const toOrigin = [1, 0, 0, 1, -pivot[0], -pivot[1]];
  const rot = [c, s, -s, c, 0, 0];
  const back = [1, 0, 0, 1, pivot[0] + tx, pivot[1] + ty];
  return composeAffine(back, composeAffine(rot, toOrigin));
}

export function evalReferencePose(motion, ms) {
  const clamped = Math.max(0, Math.min(motion.durationMs, ms || 0));
  const map = new Map(motion.parts.map((p) => [p.id, p]));
  const worldCache = new Map();
  const getWorld = (id) => {
    if (worldCache.has(id)) return worldCache.get(id);
    const p = map.get(id);
    const tx = evalTrack(p.tracks.x, clamped, 0);
    const ty = evalTrack(p.tracks.y, clamped, 0);
    const rot = evalTrack(p.tracks.rotate, clamped, 0);
    const local = transformFromPose(p.pivot, tx, ty, rot);
    const world = p.parent ? composeAffine(getWorld(p.parent), local) : local;
    worldCache.set(id, world);
    return world;
  };
  const result = new Map();
  for (const p of motion.parts) {
    result.set(p.id, {
      matrix: getWorld(p.id),
      opacity: Math.max(0, Math.min(1, evalTrack(p.tracks.opacity, clamped, 1))),
      draw: Math.max(0, Math.min(1, evalTrack(p.tracks.drawOn, clamped, 1))),
      bend: Math.max(0, evalTrack(p.tracks.bend, clamped, 0)),
    });
  }
  return result;
}

function interpolateD(dA, dB, alpha) {
  if (alpha <= 0 || dA === dB) return dA;
  if (alpha >= 1) return dB;
  const numsB = [...dB.matchAll(NUMBER_RE)].map((m) => Number(m[0]));
  let k = 0;
  return dA.replace(NUMBER_RE, (tok) => {
    const v = Number(tok) + (numsB[k++] - Number(tok)) * alpha;
    return String(Math.round(v * 100) / 100);
  });
}

export function bendPath(rest, targets, value) {
  if (!rest || !targets?.length || value <= 0) return rest;
  const shapes = [rest, ...targets];
  const idx = Math.min(shapes.length - 1, Math.floor(value));
  const frac = value - idx;
  if (idx === shapes.length - 1 || frac <= 1e-6) return shapes[idx];
  return interpolateD(shapes[idx], shapes[idx + 1], frac);
}

// Dense adaptive-free 32-step subdivision arc length for reference drawOn strokes.
function arcLength(d) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  let i = 0;
  let cmd = "";
  let x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, total = 0;
  const next = () => Number(tokens[i++]);
  const addCubic = (x0, y0, x1, y1, x2, y2, x3, y3) => {
    let px = x0, py = y0;
    for (let s = 1; s <= 32; s++) {
      const t = s / 32;
      const mt = 1 - t;
      const nx = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
      const ny = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
      total += Math.hypot(nx - px, ny - py);
      px = nx; py = ny;
    }
  };
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "M") {
      x = sx = cx = next() + (rel ? x : 0);
      y = sy = cy = next() + (rel ? y : 0);
      cmd = rel ? "l" : "L";
    } else if (C === "L") {
      const nx = next() + (rel ? x : 0), ny = next() + (rel ? y : 0);
      total += Math.hypot(nx - x, ny - y);
      x = cx = nx; y = cy = ny;
    } else if (C === "H") {
      const nx = next() + (rel ? x : 0);
      total += Math.abs(nx - x);
      x = cx = nx; cy = y;
    } else if (C === "V") {
      const ny = next() + (rel ? y : 0);
      total += Math.abs(ny - y);
      y = cy = ny; cx = x;
    } else if (C === "C" || C === "S") {
      const x1 = C === "S" ? 2 * x - cx : next() + (rel ? x : 0);
      const y1 = C === "S" ? 2 * y - cy : next() + (rel ? y : 0);
      const x2 = next() + (rel ? x : 0), y2 = next() + (rel ? y : 0);
      const nx = next() + (rel ? x : 0), ny = next() + (rel ? y : 0);
      addCubic(x, y, x1, y1, x2, y2, nx, ny);
      cx = x2; cy = y2; x = nx; y = ny;
    } else if (C === "Q" || C === "T") {
      const x1 = C === "T" ? 2 * x - cx : next() + (rel ? x : 0);
      const y1 = C === "T" ? 2 * y - cy : next() + (rel ? y : 0);
      const nx = next() + (rel ? x : 0), ny = next() + (rel ? y : 0);
      addCubic(x, y, x + (2 / 3) * (x1 - x), y + (2 / 3) * (y1 - y), nx + (2 / 3) * (x1 - nx), ny + (2 / 3) * (y1 - ny), nx, ny);
      cx = x1; cy = y1; x = nx; y = ny;
    } else if (C === "Z") {
      total += Math.hypot(sx - x, sy - y);
      x = cx = sx; y = cy = sy;
    } else {
      break;
    }
  }
  return Math.max(0.01, total);
}

/** Render one standalone reference SVG frame at `ms`. At 0 and durationMs renders exact `stillD`. */
export function renderReferenceSvg(motion, ms, stillD, { idPrefix = `ref-${motion.name}` } = {}) {
  const { width: W, height: H, durationMs, parts } = motion;
  const t = Math.max(0, Math.min(durationMs, ms || 0));
  if (stillD && (t <= 0 || t >= durationMs)) {
    return `<svg xmlns="${SVG_NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g fill="currentColor"><path fill-rule="evenodd" d="${stillD}"/></g></svg>`;
  }

  const poses = evalReferencePose(motion, t);
  const defs = [];
  let stack = "";

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const pose = poses.get(p.id);
    if (pose.opacity <= 1e-5) continue;
    const m = pose.matrix;
    const tf = `matrix(${m.map((v) => Number(v.toFixed(6))).join(" ")})`;
    const opAttr = pose.opacity < 0.9999 ? ` opacity="${pose.opacity.toFixed(5)}"` : "";

    if (p.hide && stack) {
      const hid = `${idPrefix}-h${i}`;
      const hd = bendPath(p.hide, p.bend?.map((b) => b.hide ?? p.hide), pose.bend);
      defs.push(`<mask id="${hid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><g fill="#000"${opAttr} transform="${tf}"><path d="${hd}" fill-rule="evenodd"/></g></mask>`);
      stack = `<g mask="url(#${hid})">${stack}</g>`;
    }

    if (p.ink && pose.draw > 1e-4) {
      const id = bendPath(p.ink, p.bend?.map((b) => b.ink), pose.bend);
      let maskAttr = "";
      if (p.draw && pose.draw < 0.9999) {
        const did = `${idPrefix}-d${i}`;
        const len = arcLength(p.draw.d);
        defs.push(`<mask id="${did}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/><path d="${p.draw.d}" fill="none" stroke="#fff" stroke-width="${p.draw.width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${len.toFixed(2)} ${(len + 4).toFixed(2)}" stroke-dashoffset="${(len * (1 - pose.draw)).toFixed(2)}"/></mask>`);
        maskAttr = ` mask="url(#${did})"`;
      }
      stack += `<g transform="${tf}"${opAttr}><path d="${id}" fill-rule="evenodd"${maskAttr}/></g>`;
    }
  }

  const defsXml = defs.length ? `<defs>${defs.join("")}</defs>` : "";
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defsXml}<g fill="currentColor">${stack}</g></svg>`;
}
