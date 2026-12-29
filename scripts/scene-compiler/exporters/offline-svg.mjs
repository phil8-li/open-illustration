/**
 * Self-contained, zero-network offline SVG compiler for `motion.json` v1 (see `animation/motion.schema.json`).
 * Uses SMIL for synchronized motion (including masks and bent path data) and a single
 * `@media (prefers-reduced-motion: reduce)` rule to switch to the exact still path.
 *
 * Intentionally does NOT import `animation/engine/motion-player.mjs`.
 */

import { gzipSync } from "node:zlib";
import { assertValidMotion, validateSvgPath } from "./motion-schema.mjs";

export const OFFLINE_SVG_MAX_GZIP_BYTES = 35000;
export const CSS_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const SVG_NS = "http://www.w3.org/2000/svg";

const fmt = (v, k = 100) => {
  const r = Math.round(v * k) / k;
  return r === 0 ? "0" : String(r);
};

const fmtKt = (u) => (u <= 0 ? "0" : u >= 1 ? "1" : fmt(u, 1e5));
const fmtDur = (ms) => `${fmt(ms / 1000, 1000)}s`;

function isConstant(track) {
  if (!track || track.length < 2) return true;
  const v0 = track[0][1];
  return track.every((kf) => Math.abs(kf[1] - v0) <= 1e-6);
}

/** Build SMIL keyTimes/values/keySplines where kf[i]'s [x1,y1,x2,y2] arrives at kf[i]. */
function smilTrack(track, durationMs, mapValue) {
  const times = track.map((kf) => fmtKt(kf[0] / durationMs)).join(";");
  const values = track.map((kf) => mapValue(kf[1])).join(";");
  const splines = [];
  let hasSpline = false;
  for (let i = 1; i < track.length; i++) {
    const kf = track[i];
    if (kf.length === 6 && !(kf[2] === 0 && kf[3] === 0 && kf[4] === 1 && kf[5] === 1)) {
      hasSpline = true;
      splines.push(`${fmt(kf[2], 1000)} ${fmt(kf[3], 1000)} ${fmt(kf[4], 1000)} ${fmt(kf[5], 1000)}`);
    } else {
      splines.push("0 0 1 1");
    }
  }
  const mode = hasSpline ? ` calcMode="spline" keySplines="${splines.join(";")}"` : "";
  return `keyTimes="${times}" values="${values}"${mode}`;
}

function measureLength(d) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, total = 0;
  const g = () => Number(tokens[i++]);
  const cub = (x0, y0, x1, y1, x2, y2, x3, y3) => {
    let px = x0, py = y0;
    for (let s = 1; s <= 16; s++) {
      const t = s / 16, mt = 1 - t;
      const nx = mt ** 3 * x0 + 3 * mt ** 2 * t * x1 + 3 * mt * t ** 2 * x2 + t ** 3 * x3;
      const ny = mt ** 3 * y0 + 3 * mt ** 2 * t * y1 + 3 * mt * t ** 2 * y2 + t ** 3 * y3;
      total += Math.hypot(nx - px, ny - py); px = nx; py = ny;
    }
  };
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd >= "a", C = cmd.toUpperCase();
    if (C === "M") { x = sx = cx = g() + (rel ? x : 0); y = sy = cy = g() + (rel ? y : 0); cmd = rel ? "l" : "L"; }
    else if (C === "L") { const nx = g() + (rel ? x : 0), ny = g() + (rel ? y : 0); total += Math.hypot(nx - x, ny - y); x = cx = nx; y = cy = ny; }
    else if (C === "H") { const nx = g() + (rel ? x : 0); total += Math.abs(nx - x); x = cx = nx; cy = y; }
    else if (C === "V") { const ny = g() + (rel ? y : 0); total += Math.abs(ny - y); y = cy = ny; cx = x; }
    else if (C === "C" || C === "S") {
      const x1 = C === "S" ? 2 * x - cx : g() + (rel ? x : 0), y1 = C === "S" ? 2 * y - cy : g() + (rel ? y : 0);
      const x2 = g() + (rel ? x : 0), y2 = g() + (rel ? y : 0), nx = g() + (rel ? x : 0), ny = g() + (rel ? y : 0);
      cub(x, y, x1, y1, x2, y2, nx, ny); cx = x2; cy = y2; x = nx; y = ny;
    } else if (C === "Q" || C === "T") {
      const x1 = C === "T" ? 2 * x - cx : g() + (rel ? x : 0), y1 = C === "T" ? 2 * y - cy : g() + (rel ? y : 0);
      const nx = g() + (rel ? x : 0), ny = g() + (rel ? y : 0);
      cub(x, y, x + (2 / 3) * (x1 - x), y + (2 / 3) * (y1 - y), nx + (2 / 3) * (x1 - nx), ny + (2 / 3) * (y1 - ny), nx, ny);
      cx = x1; cy = y1; x = nx; y = ny;
    } else if (C === "Z") { total += Math.hypot(sx - x, sy - y); x = cx = sx; y = cy = sy; }
    else break;
  }
  return Math.max(0.01, total);
}

function chainOf(part, byId) {
  const chain = [];
  let cur = part;
  while (cur) {
    chain.push(cur);
    cur = cur.parent ? byId.get(cur.parent) : null;
  }
  chain.reverse();
  return chain;
}

/** Wrap `inner` in nested position/rotation SMIL groups for `chain` (parent does NOT carry opacity). */
function wrapTransformChain(chain, inner, durationMs, dur, repeat) {
  let out = inner;
  for (let i = chain.length - 1; i >= 0; i--) {
    const p = chain[i];
    const tr = p.tracks;
    const [px, py] = p.pivot;
    const hasX = !isConstant(tr.x);
    const hasY = !isConstant(tr.y);
    const hasR = !isConstant(tr.rotate);
    if (!hasX && !hasY && !hasR) continue;
    if (hasR && (px || py)) out = `<g transform="translate(${fmt(-px)} ${fmt(-py)})">${out}</g>`;
    if (hasR) out = `<g><animateTransform attributeName="transform" type="rotate" dur="${dur}" repeatCount="${repeat}" ${smilTrack(tr.rotate, durationMs, (v) => fmt(v, 100))}/>${out}</g>`;
    if (hasY) out = `<g><animateTransform attributeName="transform" type="translate" dur="${dur}" repeatCount="${repeat}" ${smilTrack(tr.y, durationMs, (v) => `0 ${fmt(v)}`)}/>${out}</g>`;
    if (hasX) out = `<g><animateTransform attributeName="transform" type="translate" dur="${dur}" repeatCount="${repeat}" ${smilTrack(tr.x, durationMs, (v) => `${fmt(v)} 0`)}/>${out}</g>`;
    if (hasR && (px || py)) out = `<g transform="translate(${fmt(px)} ${fmt(py)})">${out}</g>`;
  }
  return out;
}

function wrapOwnOpacity(track, inner, durationMs, dur, repeat) {
  if (!track || !track.length) return inner;
  const op0 = track[0][1];
  if (isConstant(track)) {
    return Math.abs(op0 - 1) <= 1e-5 ? inner : `<g opacity="${fmt(op0, 1e4)}">${inner}</g>`;
  }
  const init = Math.abs(op0 - 1) <= 1e-5 ? "" : ` opacity="${fmt(op0, 1e4)}"`;
  return `<g${init}><animate attributeName="opacity" dur="${dur}" repeatCount="${repeat}" ${smilTrack(track, durationMs, (v) => fmt(v, 1e4))}/>${inner}</g>`;
}

function drawOnVisibilityAnim(track, durationMs, dur, repeat) {
  if (!track.some((kf) => kf[1] <= 1e-4)) return "";
  const times = [];
  const vals = [];
  for (let i = 0; i < track.length; i++) {
    const u = track[i][0] / durationMs;
    const hidden = track[i][1] <= 1e-4;
    times.push(fmtKt(u));
    vals.push(hidden ? "hidden" : "visible");
    if (i + 1 < track.length && hidden && track[i + 1][1] > 1e-4) {
      const nextU = Math.min(1, u + 0.0001);
      if (nextU < track[i + 1][0] / durationMs) {
        times.push(fmtKt(nextU));
        vals.push("visible");
      }
    }
  }
  return `<animate attributeName="visibility" dur="${dur}" repeatCount="${repeat}" calcMode="discrete" keyTimes="${times.join(";")}" values="${vals.join(";")}"/>`;
}

/** Discrete visibility toggling a full-canvas white mask flood rect whenever drawOn >= 0.9999 (bypasses narrow draw.width clip). */
function drawOnFullBypassAnim(track, durationMs, dur, repeat) {
  const times = [];
  const vals = [];
  for (let i = 0; i < track.length; i++) {
    const u = track[i][0] / durationMs;
    const full = track[i][1] >= 0.9999;
    times.push(fmtKt(u));
    vals.push(full ? "visible" : "hidden");
    if (i + 1 < track.length && full && track[i + 1][1] < 0.9999) {
      const nextU = Math.min(1, u + 0.0001);
      if (nextU < track[i + 1][0] / durationMs) {
        times.push(fmtKt(nextU));
        vals.push("hidden");
      }
    }
  }
  return `<animate attributeName="visibility" dur="${dur}" repeatCount="${repeat}" calcMode="discrete" keyTimes="${times.join(";")}" values="${vals.join(";")}"/>`;
}

function hasMotion(motion) {
  return motion.parts.some((p) =>
    ["x", "y", "rotate", "opacity", "drawOn", "bend"].some((k) => !isConstant(p.tracks[k]))
  );
}

/** Compile a `motion.json` v1 scene + master `stillD` into `{ stillSvg, animatedSvg }`. */
export function offlineSvg(motion, stillD, { idPrefix = `oi-${motion?.name ?? "scene"}`, checkBudget = false } = {}) {
  assertValidMotion(motion);
  const stillErr = validateSvgPath(stillD, { allowEmpty: false });
  if (stillErr) throw new Error(`offlineSvg invalid stillD SVG path (${stillErr})`);
  if (typeof idPrefix !== "string" || !CSS_IDENT_RE.test(idPrefix)) {
    throw new Error(`offlineSvg idPrefix "${String(idPrefix)}" must be a valid CSS identifier matching ${CSS_IDENT_RE}`);
  }
  const { width: W, height: H, durationMs, parts } = motion;
  const stillSvg = `<svg xmlns="${SVG_NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g fill="currentColor"><path fill-rule="evenodd" d="${stillD}"/></g></svg>`;

  if (!hasMotion(motion)) {
    if (checkBudget) {
      const gz = gzipSync(Buffer.from(stillSvg, "utf8"), { level: 9 }).length;
      if (gz > OFFLINE_SVG_MAX_GZIP_BYTES) throw new Error(`Offline SVG for "${motion.name}" is ${gz} B gz (limit ${OFFLINE_SVG_MAX_GZIP_BYTES} B)`);
    }
    return { stillSvg, animatedSvg: stillSvg };
  }

  const byId = new Map(parts.map((p) => [p.id, p]));
  const dur = fmtDur(durationMs);
  const repeat = motion.loop ? "indefinite" : "1";
  const defs = [];
  let stack = "";

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const tr = p.tracks;
    const chain = chainOf(p, byId);
    const hasBend = !isConstant(tr.bend) && p.bend?.length;

    if (p.hide && stack) {
      const mid = `${idPrefix}-h${i}`;
      let hideEl;
      if (hasBend && p.bend.some((b) => b.hide)) {
        const shapes = [p.hide, ...p.bend.map((b) => b.hide ?? p.hide)];
        hideEl = `<path d="${p.hide}" fill-rule="evenodd"><animate attributeName="d" dur="${dur}" repeatCount="${repeat}" ${smilTrack(tr.bend, durationMs, (v) => shapes[v])}/></path>`;
      } else {
        hideEl = `<path d="${p.hide}" fill-rule="evenodd"/>`;
      }
      const wrapped = wrapOwnOpacity(tr.opacity, wrapTransformChain(chain, `<g fill="#000">${hideEl}</g>`, durationMs, dur, repeat), durationMs, dur, repeat);
      defs.push(`<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${wrapped}</mask>`);
      stack = `<g mask="url(#${mid})">${stack}</g>`;
    }

    if (p.ink) {
      let maskAttr = "";
      if (p.draw && !isConstant(tr.drawOn)) {
        const did = `${idPrefix}-d${i}`;
        const len = measureLength(p.draw.d);
        const vis = drawOnVisibilityAnim(tr.drawOn, durationMs, dur, repeat);
        const bypass = drawOnFullBypassAnim(tr.drawOn, durationMs, dur, repeat);
        defs.push(`<mask id="${did}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/><path d="${p.draw.d}" fill="none" stroke="#fff" stroke-width="${p.draw.width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${fmt(len)} ${fmt(len + 4)}" stroke-dashoffset="0"><animate attributeName="stroke-dashoffset" dur="${dur}" repeatCount="${repeat}" ${smilTrack(tr.drawOn, durationMs, (v) => fmt(len * (1 - v)))}/>${vis}</path><rect width="${W}" height="${H}" fill="#fff" visibility="visible">${bypass}</rect></mask>`);
        maskAttr = ` mask="url(#${did})"`;
      }
      let inkEl;
      if (hasBend) {
        const shapes = [p.ink, ...p.bend.map((b) => b.ink)];
        inkEl = `<path d="${p.ink}" fill-rule="evenodd"${maskAttr}><animate attributeName="d" dur="${dur}" repeatCount="${repeat}" ${smilTrack(tr.bend, durationMs, (v) => shapes[v])}/></path>`;
      } else {
        inkEl = `<path d="${p.ink}" fill-rule="evenodd"${maskAttr}/>`;
      }
      stack += wrapOwnOpacity(tr.opacity, wrapTransformChain(chain, inkEl, durationMs, dur, repeat), durationMs, dur, repeat);
    }
  }

  // Exact still is visible before SMIL starts, at both loop ends, and under prefers-reduced-motion: reduce.
  const style = `<style>@media(prefers-reduced-motion:reduce){.${idPrefix}-a{display:none!important}.${idPrefix}-s{display:inline!important}}</style>`;
  const defsXml = defs.length ? `<defs>${defs.join("")}</defs>` : "";
  // SMIL discrete mode holds the last value across [0.9999, 1], keeping stillD on non-binary durations (e.g. 3.3s, 5.2s).
  const showAnim = `<animate attributeName="display" dur="${dur}" repeatCount="${repeat}" calcMode="discrete" keyTimes="0;0.0001;0.9999" values="none;inline;none"/>`;
  const showStill = `<animate attributeName="display" dur="${dur}" repeatCount="${repeat}" calcMode="discrete" keyTimes="0;0.0001;0.9999" values="inline;none;inline"/>`;
  const animatedSvg = `<svg xmlns="${SVG_NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${style}${defsXml}<g class="${idPrefix}-a" fill="currentColor" display="none">${showAnim}${stack}</g><g class="${idPrefix}-s" fill="currentColor" display="inline">${showStill}<path fill-rule="evenodd" d="${stillD}"/></g></svg>`;

  if (checkBudget) {
    const gz = gzipSync(Buffer.from(animatedSvg, "utf8"), { level: 9 }).length;
    if (gz > OFFLINE_SVG_MAX_GZIP_BYTES) {
      throw new Error(`Offline animated SVG for "${motion.name}" is ${gz} B gz (limit ${OFFLINE_SVG_MAX_GZIP_BYTES} B)`);
    }
  }
  return { stillSvg, animatedSvg };
}

/** Generate zero-import per-scene ES module `{ mjs, dts }` exporting name, width, height, stillSvg, animatedSvg, renderOfflineHtml. */
export function offlineModule(motion, stillD, opts = {}) {
  const basePrefix = `oi-${motion.name}`;
  const { stillSvg, animatedSvg } = offlineSvg(motion, stillD, { ...opts, idPrefix: basePrefix });
  const defaultWidth = motion.format === "micro-spot" ? 64 : motion.format === "canvas" ? 520 : 224;
  const mjs = `// Generated by scripts/scene-compiler/exporters/offline-svg.mjs — do not edit by hand.
export const name = ${JSON.stringify(motion.name)};
export const width = ${motion.width};
export const height = ${motion.height};
export const stillSvg = ${JSON.stringify(stillSvg)};
export const animatedSvg = ${JSON.stringify(animatedSvg)};

const WIDTHS = { "micro-spot": 64, inline: 112, compact: 160, spot: 224, hero: 400, canvas: 520 };
const MICRO = ${JSON.stringify(motion.format === "micro-spot")};
const BASE = ${JSON.stringify(basePrefix)};
const IDENT = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#39;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function renderOfflineHtml(options = {}) {
  const { animated = true, size, targetWidth, alt: rawAlt, decorative: rawDec = false, className, id, idPrefix, tone } = options;
  let resolvedSize = MICRO ? "micro-spot" : "spot";
  if (size !== undefined) {
    if (!Object.hasOwn(WIDTHS, size)) throw new Error(\`Unknown illustration size "\${String(size)}". Use one of: \${Object.keys(WIDTHS).join(", ")}\`);
    resolvedSize = size;
  }
  if (MICRO !== (resolvedSize === "micro-spot")) {
    throw new Error(\`Illustration \${name} cannot use \${resolvedSize}: micro-spots require a dedicated micro master and frame\`);
  }
  let w = WIDTHS[resolvedSize];
  if (targetWidth !== undefined) {
    if (typeof targetWidth !== "number" || !Number.isFinite(targetWidth) || targetWidth <= 0) {
      throw new RangeError("targetWidth must be finite and positive");
    }
    w = Math.max(1, Math.round(targetWidth));
    if (MICRO ? w > 96 : w <= 72) {
      throw new RangeError(\`Illustration \${name} cannot use targetWidth \${targetWidth} (rounds to \${w}px): micro-spots require <= 96px and full scenes > 72px\`);
    }
  }
  const h = Math.round(w * (height / width));
  const alt = rawDec ? "" : (rawAlt ?? "").trim();
  const decorative = !alt;
  const aria = decorative ? 'aria-hidden="true"' : \`role="img" aria-label="\${esc(alt)}"\`;
  const color = tone === "light-ink" ? ";color:#f4ecde" : "";
  const extra = (id ? \` id="\${esc(id)}"\` : "") + (className ? \` class="\${esc(className)}"\` : "");
  const frame = \`display:block;width:100%;max-width:min(100%,\${w}px);height:auto;aspect-ratio:\${width}/\${height};min-width:0;border:0;margin:0\${color}\`;
  let svg = animated ? animatedSvg : stillSvg;
  if (idPrefix !== undefined) {
    if (typeof idPrefix !== "string" || !IDENT.test(idPrefix)) {
      throw new Error(\`idPrefix "\${String(idPrefix)}" must be a valid CSS identifier\`);
    }
    if (idPrefix !== BASE) svg = svg.replaceAll(BASE, idPrefix);
  }
  const html = svg.replace(/^<svg\\b[^>]*>/, () => \`<svg xmlns="${SVG_NS}" viewBox="0 0 \${width} \${height}" width="\${w}" height="\${h}" style="\${frame}" focusable="false" \${aria}\${extra}>\`);
  return { html, width: w, height: h, decorative, alt };
}
`;
  const dts = `export declare const name: ${JSON.stringify(motion.name)};
export declare const width: number;
export declare const height: number;
export declare const stillSvg: string;
export declare const animatedSvg: string;

export interface OfflineIllustrationOptions {
  animated?: boolean;
  size?: "micro-spot" | "inline" | "compact" | "spot" | "hero" | "canvas";
  targetWidth?: number;
  alt?: string;
  decorative?: boolean;
  className?: string;
  id?: string;
  idPrefix?: string;
  tone?: "ink" | "light-ink";
}

export interface OfflineIllustrationResult {
  html: string;
  width: number;
  height: number;
  decorative: boolean;
  alt: string;
}

export declare function renderOfflineHtml(options?: OfflineIllustrationOptions): OfflineIllustrationResult;
`;
  return { mjs, dts };
}
