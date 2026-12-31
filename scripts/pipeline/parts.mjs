#!/usr/bin/env node
// Split traced SVG paths into atomic parts (by even-odd contour containment or from
// separate part PNGs), resolve named joint pivots, and generate layered motion.json v1.

import { pathBounds, transformPath, wrapCanonicalSvg } from "./trace.mjs";

function sampleSubpath(d) {
  const tokens = d.match(/[MLCZ]|-?\d+(?:\.\d+)?/gi);
  if (!tokens) return [];
  const pts = [];
  let i = 0;
  let cmd = "";
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (/^[MLCZ]$/i.test(tok)) {
      cmd = tok.toUpperCase();
      i += 1;
      if (cmd === "Z") {
        cx = sx;
        cy = sy;
      }
      continue;
    }
    if (cmd === "M") {
      cx = Number(tokens[i++]);
      cy = Number(tokens[i++]);
      sx = cx;
      sy = cy;
      pts.push([cx, cy]);
      cmd = "L";
    } else if (cmd === "L") {
      cx = Number(tokens[i++]);
      cy = Number(tokens[i++]);
      pts.push([cx, cy]);
    } else if (cmd === "C") {
      const x1 = Number(tokens[i++]);
      const y1 = Number(tokens[i++]);
      const x2 = Number(tokens[i++]);
      const y2 = Number(tokens[i++]);
      const x3 = Number(tokens[i++]);
      const y3 = Number(tokens[i++]);
      const x0 = cx;
      const y0 = cy;
      for (let s = 1; s <= 10; s += 1) {
        const t = s / 10;
        const mt = 1 - t;
        pts.push([
          mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
          mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3,
        ]);
      }
      cx = x3;
      cy = y3;
    } else {
      i += 1;
    }
  }
  return pts;
}

function polygonArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function pointInPolygon(pt, poly) {
  const [px, py] = pt;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function ensureClosed(sub) {
  return /Z\s*$/i.test(sub.trim()) ? sub.trim() : `${sub.trim()} Z`;
}

/**
 * Split a compound even-odd SVG path into atomic islands (each outer contour plus
 * its direct interior holes). Sorted deterministically by top, left, then descending area.
 */
export function splitPathByContour(d) {
  const rawSubs = d
    .trim()
    .split(/(?=\bM\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const subs = rawSubs.map((raw, idx) => {
    const pts = sampleSubpath(raw);
    const bounds = pathBounds(raw);
    const area = polygonArea(pts);
    return { idx, raw, closed: ensureClosed(raw), pts, bounds, area };
  });

  // Determine nearest enclosing parent for each subpath.
  const parent = new Array(subs.length).fill(-1);
  for (let i = 0; i < subs.length; i += 1) {
    const a = subs[i];
    if (!a.pts.length || !a.bounds) continue;
    const probe = a.pts[0];
    let bestParent = -1;
    let bestArea = Infinity;
    for (let j = 0; j < subs.length; j += 1) {
      if (i === j) continue;
      const b = subs[j];
      if (!b.bounds || b.area <= a.area) continue;
      if (
        probe[0] < b.bounds.minX ||
        probe[0] > b.bounds.maxX ||
        probe[1] < b.bounds.minY ||
        probe[1] > b.bounds.maxY
      ) {
        continue;
      }
      if (pointInPolygon(probe, b.pts) && b.area < bestArea) {
        bestArea = b.area;
        bestParent = j;
      }
    }
    parent[i] = bestParent;
  }

  const depthOf = (i) => {
    let dpt = 0;
    let cur = parent[i];
    while (cur !== -1) {
      dpt += 1;
      cur = parent[cur];
    }
    return dpt;
  };

  const holesByOuter = new Map();
  const outers = [];
  for (let i = 0; i < subs.length; i += 1) {
    const depth = depthOf(i);
    if (depth % 2 === 0) {
      outers.push(i);
      holesByOuter.set(i, []);
    } else if (parent[i] !== -1) {
      if (!holesByOuter.has(parent[i])) holesByOuter.set(parent[i], []);
      holesByOuter.get(parent[i]).push(i);
    }
  }

  const islands = outers.map((oi) => {
    const o = subs[oi];
    const holeIdxs = holesByOuter.get(oi) ?? [];
    const ink = [o.raw, ...holeIdxs.map((hi) => subs[hi].raw)].join(" ");
    const b = o.bounds;
    const netArea = Math.max(0, o.area - holeIdxs.reduce((s, hi) => s + subs[hi].area, 0));
    return {
      outer: o.closed,
      holes: holeIdxs.map((hi) => subs[hi].closed),
      ink,
      hide: o.closed,
      bounds: b,
      area: netArea,
      pivot: [Math.round((b.minX + b.maxX) / 2), Math.round((b.minY + b.maxY) / 2)],
    };
  });

  islands.sort(
    (a, b) =>
      Math.round(a.bounds.minY) - Math.round(b.bounds.minY) ||
      Math.round(a.bounds.minX) - Math.round(b.bounds.minX) ||
      b.area - a.area
  );

  return islands.map((isl, idx) => ({ id: `part-${idx + 1}`, ...isl }));
}

export function resolveJointPivot(bounds, joint = "center") {
  if (Array.isArray(joint) && joint.length === 2 && joint.every(Number.isFinite)) {
    return [Math.round(joint[0]), Math.round(joint[1])];
  }
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  switch (String(joint).toLowerCase()) {
    case "left":
      return [Math.round(bounds.minX), Math.round(cy)];
    case "right":
      return [Math.round(bounds.maxX), Math.round(cy)];
    case "top":
      return [Math.round(cx), Math.round(bounds.minY)];
    case "bottom":
      return [Math.round(cx), Math.round(bounds.maxY)];
    case "center":
    default:
      return [Math.round(cx), Math.round(cy)];
  }
}

export function outerSilhouette(d) {
  const islands = splitPathByContour(d);
  return islands.length ? islands.map((i) => i.outer).join(" ") : null;
}

/**
 * Transform multiple traced parts with one shared fit transform so registration stays exact.
 */
export function fitPartsTogether(tracedParts, fit, { occlusion = true, decimals = 2 } = {}) {
  const sorted = [...tracedParts].sort((a, b) => (a.depth ?? 0) - (b.depth ?? 0) || a.id.localeCompare(b.id));
  return sorted.map((p, idx) => {
    const ink = transformPath(p.d, fit.scale, fit.scale, fit.tx, fit.ty, decimals);
    const bounds = pathBounds(ink);
    let pivot;
    if (Array.isArray(p.joint) && p.joint.length === 2) {
      pivot = [Math.round(p.joint[0] * fit.scale + fit.tx), Math.round(p.joint[1] * fit.scale + fit.ty)];
    } else {
      pivot = resolveJointPivot(bounds, p.joint ?? "center");
    }
    const hide = occlusion && idx > 0 ? outerSilhouette(ink) : null;
    return {
      id: p.id,
      parent: p.parent ?? null,
      joint: p.joint ?? "center",
      depth: p.depth ?? idx,
      pivot,
      ink,
      hide,
      bounds,
    };
  });
}

export function mergePartsToSvg(parts, viewBox) {
  const combined = parts.map((p) => p.ink).join(" ");
  return wrapCanonicalSvg(combined, viewBox[0], viewBox[1]);
}

/**
 * Build a deterministic, play-once motion.json v1 from fitted parts.
 * Applies a subtle cause-and-effect stagger (60 ms apart) between independently moving
 * parts (never a whole-picture scale/fade/slide), starting and ending on the exact rest still.
 */
export function buildDefaultMotion({ name, idPrefix = "quiet", kind = "page", viewBox = [1448, 1086], parts, durationMs = 3200 }) {
  const format = kind === "spot" ? "micro-spot" : "compact";
  const motionName = `${idPrefix}-${name}`;
  const motionParts = parts.map((p, idx) => {
    const tracks = {};
    if (kind !== "spot") {
      const start = 200 + idx * 60; // 30-90 ms follow-through stagger
      const prep = start + 280;
      const act = start + 760;
      const hold = start + 1240;
      const settle = Math.min(durationMs - 160, 2680 + idx * 60);
      if (idx === 0) {
        // Primary anchor: subtle settle/give downward then return.
        tracks.y = [
          [0, 0],
          [start, 0],
          [prep, -3, 0.4, 0, 0.6, 1],
          [act, 5, 0.2, 0, 0.2, 1],
          [hold, 5],
          [settle, 0, 0.4, 0, 0.2, 1],
          [durationMs, 0],
        ];
      } else if (idx === 1) {
        // Main mover: prepares against direction, acts, rests.
        tracks.y = [
          [0, 0],
          [start, 0],
          [prep, 6, 0.4, 0, 0.6, 1],
          [act, -14, 0.2, 0, 0.2, 1],
          [hold, -14],
          [settle, 0, 0.4, 0, 0.2, 1],
          [durationMs, 0],
        ];
        tracks.rotate = [
          [0, 0],
          [start, 0],
          [prep, -1.2, 0.4, 0, 0.6, 1],
          [act, 2.4, 0.2, 0, 0.2, 1],
          [hold, 2.4],
          [settle, 0, 0.4, 0, 0.2, 1],
          [durationMs, 0],
        ];
      } else {
        // Answering secondary part.
        const sign = idx % 2 === 0 ? 1 : -1;
        tracks.rotate = [
          [0, 0],
          [start, 0],
          [prep, -0.8 * sign, 0.4, 0, 0.6, 1],
          [act, 1.8 * sign, 0.2, 0, 0.2, 1],
          [hold, 1.8 * sign],
          [settle, 0, 0.4, 0, 0.2, 1],
          [durationMs, 0],
        ];
      }
    }
    return {
      id: p.id,
      parent: p.parent ?? null,
      pivot: p.pivot,
      ink: p.ink,
      hide: p.hide ?? null,
      tracks,
    };
  });

  return {
    version: 1,
    name: motionName,
    format,
    width: viewBox[0],
    height: viewBox[1],
    durationMs,
    loop: false,
    parts: motionParts,
  };
}
