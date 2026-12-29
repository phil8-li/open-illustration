/**
 * Compiles `motion.json` v1 scenes into Lottie JSON (see `animation/motion.schema.json`).
 *
 * Required Lottie player features (see LOTTIE_REQUIRED_FEATURES):
 *   - Shape layers (ty: 4), cubic Bezier paths (sh), even-odd compound fill (fl, r: 2)
 *   - Split position (p.s: true) for independent x/y keyframes and cubic-bezier handles (i/o)
 *   - Layer parenting (parent, carrying position/rotation without opacity)
 *   - Precompositions (ty: 0) with Alpha Inverted Matte (tt: 2) for `hide` transparent occlusion
 *   - Alpha Matte (tt: 1) + stroked Trim Paths (tm) with round caps for `drawOn` reveals
 *   - Animated Bezier shape morph keyframes (ks.a: 1) for `bend`
 *
 * Intentionally does NOT import `animation/engine/motion-player.mjs`.
 */

import { gzipSync } from "node:zlib";
import { assertValidMotion, validateSvgPath } from "./motion-schema.mjs";

export const LOTTIE_MAX_GZIP_BYTES = 20000;
export const LOTTIE_VERSION = "5.7.4";
export const LOTTIE_TONES = Object.freeze({
  ink: "#262c28",
  "light-ink": "#f4ecde",
});
export const LOTTIE_REQUIRED_FEATURES = Object.freeze([
  "shape-layers",
  "bezier-paths",
  "evenodd-fill",
  "split-position",
  "cubic-bezier-easing",
  "layer-parenting",
  "precompositions",
  "alpha-matte",
  "alpha-inverted-matte",
  "trim-paths",
  "animated-path-morph",
]);

const TOK_RE = /([MmLlHhVvCcSsQqTtZz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;

const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;

function hexToRgba01(hex) {
  const clean = String(hex).replace(/^#/, "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`Invalid hex color: ${hex}`);
  return [
    r3(parseInt(full.slice(0, 2), 16) / 255),
    r3(parseInt(full.slice(2, 4), 16) / 255),
    r3(parseInt(full.slice(4, 6), 16) / 255),
    1,
  ];
}

/**
 * Parse an SVG path `d` into an array of raw subpaths `[{ v, i, o, c }]`.
 * Tangents `i` and `o` are stored relative to each vertex `v[k]`.
 * Preserves exact vertex count across identical SVG command templates (for `bend` morphing).
 */
export function svgPathToLottieSubpaths(d) {
  const err = validateSvgPath(d, { allowEmpty: true });
  if (err) throw new Error(`Invalid SVG path (${err})`);
  if (!d || !d.trim()) return [];
  const tokens = [];
  for (const m of d.matchAll(TOK_RE)) tokens.push(m[1] ?? Number(m[2]));
  const subpaths = [];
  let cur = null;
  let cmd = "";
  let prevUpper = "";
  let idx = 0;
  let cx = 0, cy = 0, sx = 0, sy = 0, lx = 0, ly = 0;
  const next = () => tokens[idx++];

  const start = (x, y) => {
    cur = { v: [[r1(x), r1(y)]], i: [[0, 0]], o: [[0, 0]], c: false };
    subpaths.push(cur);
    cx = sx = lx = x;
    cy = sy = ly = y;
  };
  const lineTo = (x, y) => {
    if (!cur) return start(x, y);
    cur.o[cur.o.length - 1] = [0, 0];
    cur.v.push([r1(x), r1(y)]);
    cur.i.push([0, 0]);
    cur.o.push([0, 0]);
    cx = lx = x;
    cy = ly = y;
  };
  const cubicTo = (x1, y1, x2, y2, x, y) => {
    if (!cur) start(cx, cy);
    cur.o[cur.o.length - 1] = [r1(x1 - cx), r1(y1 - cy)];
    cur.v.push([r1(x), r1(y)]);
    cur.i.push([r1(x2 - x), r1(y2 - y)]);
    cur.o.push([0, 0]);
    lx = x2;
    ly = y2;
    cx = x;
    cy = y;
  };

  while (idx < tokens.length) {
    if (typeof tokens[idx] === "string") cmd = tokens[idx++];
    const rel = cmd >= "a";
    const ox = rel ? cx : 0;
    const oy = rel ? cy : 0;
    const C = cmd.toUpperCase();
    if (C === "M") {
      start(next() + ox, next() + oy);
      cmd = rel ? "l" : "L";
    } else if (C === "L") {
      lineTo(next() + ox, next() + oy);
    } else if (C === "H") {
      lineTo(next() + ox, cy);
    } else if (C === "V") {
      lineTo(cx, next() + oy);
    } else if (C === "C") {
      cubicTo(next() + ox, next() + oy, next() + ox, next() + oy, next() + ox, next() + oy);
    } else if (C === "S") {
      const rx = prevUpper === "C" || prevUpper === "S" ? 2 * cx - lx : cx;
      const ry = prevUpper === "C" || prevUpper === "S" ? 2 * cy - ly : cy;
      cubicTo(rx, ry, next() + ox, next() + oy, next() + ox, next() + oy);
    } else if (C === "Q") {
      const qx = next() + ox, qy = next() + oy, x = next() + ox, y = next() + oy;
      cubicTo(cx + (2 * (qx - cx)) / 3, cy + (2 * (qy - cy)) / 3, x + (2 * (qx - x)) / 3, y + (2 * (qy - y)) / 3, x, y);
      lx = qx; ly = qy;
    } else if (C === "T") {
      const qx = prevUpper === "Q" || prevUpper === "T" ? 2 * cx - lx : cx;
      const qy = prevUpper === "Q" || prevUpper === "T" ? 2 * cy - ly : cy;
      const x = next() + ox, y = next() + oy;
      cubicTo(cx + (2 * (qx - cx)) / 3, cy + (2 * (qy - cy)) / 3, x + (2 * (qx - x)) / 3, y + (2 * (qy - y)) / 3, x, y);
      lx = qx; ly = qy;
    } else if (C === "Z") {
      if (cur) cur.c = true;
      cx = lx = sx;
      cy = ly = sy;
    } else {
      break;
    }
    prevUpper = C;
  }
  return subpaths;
}

/** Drop trailing vertex identical to v[0] only when every morph variant shares it, keeping c: true. */
function compactClosedVariants(variants) {
  if (!variants.length) return variants;
  const subCount = variants[0].length;
  for (let s = 0; s < subCount; s++) {
    const canDrop = variants.every((vs) => {
      const sp = vs[s];
      if (!sp.c || sp.v.length < 2) return false;
      const first = sp.v[0];
      const last = sp.v[sp.v.length - 1];
      return Math.abs(first[0] - last[0]) <= 0.05 && Math.abs(first[1] - last[1]) <= 0.05;
    });
    if (canDrop) {
      for (const vs of variants) {
        const sp = vs[s];
        sp.i[0] = sp.i.pop();
        sp.v.pop();
        sp.o.pop();
      }
    }
  }
  return variants;
}

function isConstant(track) {
  if (!track || track.length < 2) return true;
  const v0 = track[0][1];
  return track.every((kf) => Math.abs(kf[1] - v0) <= 1e-6);
}

const msToFrame = (ms, fps) => r3((ms / 1000) * fps);

/** Convert a scalar motion.json track (arriving bezier handles at kf[i]) to a Lottie 1D animated property. */
function scalarProp(track, fps, { offset = 0, scale = 1, defaultValue = 0 } = {}) {
  const mapV = (v) => r3(offset + v * scale);
  if (!track || !track.length) return { a: 0, k: mapV(defaultValue) };
  if (isConstant(track)) return { a: 0, k: mapV(track[0][1]) };
  const keys = [];
  for (let i = 0; i < track.length; i++) {
    const kf = track[i];
    const t = msToFrame(kf[0], fps);
    const val = mapV(kf[1]);
    if (i === track.length - 1) {
      keys.push({ t, s: [val] });
    } else {
      const next = track[i + 1];
      const [x1, y1, x2, y2] = next.length === 6 ? [next[2], next[3], next[4], next[5]] : [0, 0, 1, 1];
      keys.push({
        t,
        s: [val],
        o: { x: [r3(x1)], y: [r3(y1)] },
        i: { x: [r3(x2)], y: [r3(y2)] },
      });
    }
  }
  return { a: 1, k: keys };
}

/** Build a Lottie opacity property that stays 0 when `drawOn <= 1e-4` (prevents round-cap dot). */
function drawOnOpacityProp(drawTrack, fps) {
  if (!drawTrack || !drawTrack.some((kf) => kf[1] <= 1e-4)) return { a: 0, k: 100 };
  const keys = [];
  const pushHold = (t, v) => {
    if (keys.length && Math.abs(keys[keys.length - 1].t - t) < 1e-4) {
      keys[keys.length - 1].s = [v];
    } else {
      keys.push({ t, s: [v], h: 1 });
    }
  };
  for (let i = 0; i < drawTrack.length; i++) {
    const t = msToFrame(drawTrack[i][0], fps);
    const hidden = drawTrack[i][1] <= 1e-4;
    pushHold(t, hidden ? 0 : 100);
    if (i + 1 < drawTrack.length && hidden && drawTrack[i + 1][1] > 1e-4) {
      const nt = msToFrame(drawTrack[i + 1][0], fps);
      const step = Math.min(nt, r3(t + 0.01));
      if (step < nt) pushHold(step, 100);
    }
  }
  if (keys.length) delete keys[keys.length - 1].h;
  return { a: 1, k: keys };
}

/** Build a Lottie opacity property (0 or 100) for a full-canvas white matte rect bypassing draw.width at drawOn >= 0.9999. */
function drawOnFullBypassProp(drawTrack, fps) {
  if (!drawTrack || !drawTrack.some((kf) => kf[1] >= 0.9999)) return null;
  const keys = [];
  const pushHold = (t, v) => {
    if (keys.length && Math.abs(keys[keys.length - 1].t - t) < 1e-4) keys[keys.length - 1].s = [v];
    else keys.push({ t, s: [v], h: 1 });
  };
  for (let i = 0; i < drawTrack.length; i++) {
    const t = msToFrame(drawTrack[i][0], fps);
    const full = drawTrack[i][1] >= 0.9999;
    pushHold(t, full ? 100 : 0);
    if (i + 1 < drawTrack.length && full && drawTrack[i + 1][1] < 0.9999) {
      const nt = msToFrame(drawTrack[i + 1][0], fps);
      const step = Math.min(nt, r3(t + 0.01));
      if (step < nt) pushHold(step, 0);
    }
  }
  if (keys.length) delete keys[keys.length - 1].h;
  return { a: 1, k: keys };
}

function makeTransform(part, fps, includeOpacity = true) {
  const tr = part.tracks;
  const [px, py] = part.pivot;
  return {
    o: includeOpacity ? scalarProp(tr.opacity, fps, { scale: 100, defaultValue: 1 }) : { a: 0, k: 100 },
    r: scalarProp(tr.rotate, fps, { defaultValue: 0 }),
    p: {
      s: true,
      x: scalarProp(tr.x, fps, { offset: px, defaultValue: 0 }),
      y: scalarProp(tr.y, fps, { offset: py, defaultValue: 0 }),
    },
    a: { a: 0, k: [r1(px), r1(py), 0] },
    s: { a: 0, k: [100, 100, 100] },
  };
}

function identityTransform() {
  return {
    o: { a: 0, k: 100 },
    r: { a: 0, k: 0 },
    p: { a: 0, k: [0, 0, 0] },
    a: { a: 0, k: [0, 0, 0] },
    s: { a: 0, k: [100, 100, 100] },
  };
}

function buildShapeItems(restD, bendDs, bendTrack, fps) {
  const allDs = [restD, ...(bendDs ?? [])];
  const hasDistinct = allDs.some((d) => d !== restD);
  const animated = !isConstant(bendTrack) && hasDistinct;
  const variants = compactClosedVariants((animated ? allDs : [restD]).map((d) => svgPathToLottieSubpaths(d)));
  const subCount = variants[0]?.length ?? 0;
  const items = [];
  for (let s = 0; s < subCount; s++) {
    if (!animated) {
      items.push({ ty: "sh", d: 1, ks: { a: 0, k: variants[0][s] }, nm: `p${s}` });
    } else {
      const keys = [];
      for (let i = 0; i < bendTrack.length; i++) {
        const kf = bendTrack[i];
        const t = msToFrame(kf[0], fps);
        const shape = variants[kf[1]][s];
        if (i === bendTrack.length - 1) {
          keys.push({ t, s: [shape] });
        } else {
          const next = bendTrack[i + 1];
          const [x1, y1, x2, y2] = next.length === 6 ? [next[2], next[3], next[4], next[5]] : [0, 0, 1, 1];
          keys.push({
            t,
            s: [shape],
            o: { x: r3(x1), y: r3(y1) },
            i: { x: r3(x2), y: r3(y2) },
          });
        }
      }
      items.push({ ty: "sh", d: 1, ks: { a: 1, k: keys }, nm: `p${s}` });
    }
  }
  return items;
}

/** Return ancestor chain `[root, ..., parent]` (excluding `part` itself). */
function ancestorsOf(part, byId) {
  const list = [];
  let cur = part.parent ? byId.get(part.parent) : null;
  while (cur) {
    list.push(cur);
    cur = cur.parent ? byId.get(cur.parent) : null;
  }
  list.reverse();
  return list;
}

/** Compile a `motion.json` v1 scene to Lottie JSON (`<= 20,000 B` gzipped when `checkBudget: true`). */
export function compileLottie(motion, { tone = "ink", color, fps = 60, checkBudget = false } = {}) {
  assertValidMotion(motion);
  if (!Number.isFinite(fps) || fps <= 0) throw new RangeError("fps must be finite and positive");
  const hex = color ?? LOTTIE_TONES[tone];
  if (!hex) throw new Error(`Unknown Lottie tone "${tone}". Use "ink" or "light-ink", or pass color.`);
  const rgba = hexToRgba01(hex);
  const { width: W, height: H, durationMs, name, parts } = motion;
  const op = msToFrame(durationMs, fps);
  // Lottie layer out-points are exclusive (frame < op); extend layers by +1 frame so seeking to `op` renders the end frame.
  const layerOp = op + 1;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const bypassSpan = Math.max(W, H) * 4;

  const assets = [];
  let compSeq = 0;

  // Scope tracks layers & local parent null-layer indices inside the active comp.
  function newScope() {
    return { nextInd: 1, layers: [], nullInd: new Map() };
  }
  function ensureParentNulls(scope, part) {
    let parentInd;
    for (const anc of ancestorsOf(part, byId)) {
      if (!scope.nullInd.has(anc.id)) {
        const ind = scope.nextInd++;
        const layer = {
          ddd: 0,
          ind,
          ty: 3, // Null layer
          nm: `n:${anc.id}`,
          sr: 1,
          ks: makeTransform(anc, fps, false),
          ip: 0,
          op: layerOp,
          st: 0,
        };
        if (parentInd !== undefined) layer.parent = parentInd;
        scope.nullInd.set(anc.id, ind);
        // Put nulls at the bottom of `layers` so they never break matte adjacency.
        scope.layers.push(layer);
      }
      parentInd = scope.nullInd.get(anc.id);
    }
    return parentInd;
  }

  let scope = newScope();
  let hasVisual = false;

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const tr = p.tracks;

    if (p.hide && hasVisual) {
      const compId = `c${compSeq++}`;
      // Pin each precomp's objectBoundingBox to [0, 0, W, H] with a transparent rect above null layers so
      // SVG renderers using default maskUnits="objectBoundingBox" do not subpixel-blur non-integer bboxes.
      const boundsLayer = {
        ddd: 0,
        ind: scope.nextInd++,
        ty: 4,
        nm: "bounds",
        sr: 1,
        ks: identityTransform(),
        shapes: [
          {
            ty: "gr",
            nm: "g",
            it: [
              { ty: "rc", p: { a: 0, k: [r1(W / 2), r1(H / 2)] }, s: { a: 0, k: [W, H] }, r: { a: 0, k: 0 }, nm: "r" },
              { ty: "fl", c: { a: 0, k: [0, 0, 0, 1] }, o: { a: 0, k: 0 }, r: 1, nm: "b" },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: layerOp,
        st: 0,
      };
      const firstNull = scope.layers.findIndex((l) => l.ty === 3);
      scope.layers.splice(firstNull < 0 ? scope.layers.length : firstNull, 0, boundsLayer);
      assets.push({ id: compId, w: W, h: H, layers: scope.layers });
      scope = newScope();
      const parentInd = ensureParentNulls(scope, p);
      // Allocate hideInd BEFORE preInd so hideInd === preInd - 1 (canvas renderer fallback) and also set `tp`.
      const hideInd = scope.nextInd++;
      const preInd = scope.nextInd++;
      const hideShapeItems = buildShapeItems(p.hide, p.bend?.map((b) => b.hide ?? p.hide), tr.bend, fps);
      const hideLayer = {
        ddd: 0,
        ind: hideInd,
        ty: 4,
        nm: `h:${p.id}`,
        td: 1,
        sr: 1,
        ks: makeTransform(p, fps, true),
        shapes: [
          {
            ty: "gr",
            nm: "g",
            it: [
              ...hideShapeItems,
              { ty: "fl", c: { a: 0, k: [0, 0, 0, 1] }, o: { a: 0, k: 100 }, r: 2, nm: "f" },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: layerOp,
        st: 0,
      };
      if (parentInd !== undefined) hideLayer.parent = parentInd;
      const preLayer = {
        ddd: 0,
        ind: preInd,
        ty: 0,
        nm: compId,
        refId: compId,
        tt: 2, // Alpha Inverted Matte (uses hideLayer immediately above)
        tp: hideInd,
        w: W,
        h: H,
        sr: 1,
        ks: identityTransform(),
        ip: 0,
        op: layerOp,
        st: 0,
      };
      scope.layers.unshift(hideLayer, preLayer);
    }

    if (p.ink) {
      const parentInd = ensureParentNulls(scope, p);
      const inkItems = buildShapeItems(p.ink, p.bend?.map((b) => b.ink), tr.bend, fps);
      const hasDraw = Boolean(p.draw && !isConstant(tr.drawOn));
      // Allocate matteInd BEFORE inkInd so matteInd === inkInd - 1 (canvas renderer fallback) and also set `tp`.
      const matteInd = hasDraw ? scope.nextInd++ : undefined;
      const inkInd = scope.nextInd++;
      const inkLayer = {
        ddd: 0,
        ind: inkInd,
        ty: 4,
        nm: p.id,
        sr: 1,
        ks: makeTransform(p, fps, true),
        shapes: [
          {
            ty: "gr",
            nm: "g",
            it: [
              ...inkItems,
              { ty: "fl", c: { a: 0, k: rgba }, o: { a: 0, k: 100 }, r: 2, nm: "ink" },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: layerOp,
        st: 0,
      };
      if (parentInd !== undefined) inkLayer.parent = parentInd;

      if (hasDraw) {
        const drawSubs = svgPathToLottieSubpaths(p.draw.d).map((sp, s) => ({
          ty: "sh",
          d: 1,
          ks: { a: 0, k: sp },
          nm: `d${s}`,
        }));
        const bypassOp = drawOnFullBypassProp(tr.drawOn, fps);
        const matteKs = makeTransform(p, fps, false);
        const matteShapes = [
          {
            ty: "gr",
            nm: "g",
            it: [
              ...drawSubs,
              {
                ty: "st",
                c: { a: 0, k: [1, 1, 1, 1] },
                o: drawOnOpacityProp(tr.drawOn, fps),
                w: { a: 0, k: p.draw.width },
                lc: 2,
                lj: 2,
                nm: "s",
              },
              {
                ty: "tm",
                s: { a: 0, k: 0 },
                e: scalarProp(tr.drawOn, fps, { scale: 100, defaultValue: 1 }),
                o: { a: 0, k: 0 },
                m: 1,
                nm: "t",
              },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ];
        if (bypassOp) {
          matteShapes.push({
            ty: "gr",
            nm: "full",
            it: [
              { ty: "rc", p: { a: 0, k: [W / 2, H / 2] }, s: { a: 0, k: [bypassSpan, bypassSpan] }, r: { a: 0, k: 0 }, nm: "r" },
              { ty: "fl", c: { a: 0, k: [1, 1, 1, 1] }, o: bypassOp, r: 1, nm: "f" },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          });
        }
        const matteLayer = {
          ddd: 0,
          ind: matteInd,
          ty: 4,
          nm: `d:${p.id}`,
          td: 1,
          sr: 1,
          ks: matteKs,
          shapes: matteShapes,
          ip: 0,
          op: layerOp,
          st: 0,
        };
        if (parentInd !== undefined) matteLayer.parent = parentInd;
        inkLayer.tt = 1; // Alpha Matte (uses matteLayer immediately above)
        inkLayer.tp = matteInd;
        scope.layers.unshift(matteLayer, inkLayer);
      } else {
        scope.layers.unshift(inkLayer);
      }
      hasVisual = true;
    }
  }

  const lottie = {
    v: LOTTIE_VERSION,
    fr: fps,
    ip: 0,
    op,
    w: W,
    h: H,
    nm: name,
    ddd: 0,
    assets,
    layers: scope.layers,
    markers: [],
  };

  if (checkBudget) {
    const gz = gzipSync(Buffer.from(JSON.stringify(lottie), "utf8"), { level: 9 }).length;
    if (gz > LOTTIE_MAX_GZIP_BYTES) {
      throw new Error(`Lottie JSON for "${name}" is ${gz} B gz (limit ${LOTTIE_MAX_GZIP_BYTES} B)`);
    }
  }
  return lottie;
}

/** Return a deep copy of a compiled Lottie object with every `nm: "ink"` fill recolored to `hex`. */
export function recolorLottie(lottie, hex) {
  if (!lottie || typeof lottie !== "object") throw new TypeError("lottie must be an object");
  const rgba = hexToRgba01(hex);
  const copy = structuredClone(lottie);
  const walk = (layers) => {
    for (const layer of layers || []) {
      for (const sh of layer.shapes || []) {
        for (const it of sh.it || []) {
          if (it.ty === "fl" && it.nm === "ink") it.c = { a: 0, k: rgba };
        }
      }
    }
  };
  walk(copy.layers);
  for (const a of copy.assets || []) walk(a.layers);
  return copy;
}
