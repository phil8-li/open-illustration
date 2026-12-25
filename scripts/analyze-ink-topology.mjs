#!/usr/bin/env node
/**
 * Deterministic topological analyzer for Command Space Ink SVGs.
 *
 * Splits each Potrace compound `<path fill-rule="evenodd" d="..."/>` into exact
 * atomic ink islands (outer contour + its direct interior holes), verifies 100%
 * subpath preservation and pixel parity via sharp, writes compact index-only
 * topology manifests, with the `mark` of the path that they belong to, to `styles/command-space-ink/animation/topology/<name>.json`,
 * and renders labeled coordinate-grid rig maps to `.local/rig-maps/<name>-map.png`
 * so animation directors can identify exact island IDs and joint pivots visually.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

import { markOf } from "../animation/engine/svg-rig.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INK_DIR = path.join(ROOT, "styles/command-space-ink");
const TOPO_DIR = path.join(INK_DIR, "animation/topology");
const MAP_DIR = path.join(ROOT, ".local/rig-maps");

const PALETTE = [
  "#d93829", "#1d6fd6", "#16884a", "#c96a00", "#7b3ec9",
  "#0e8a8a", "#c42d78", "#556b00", "#2f4bd4", "#a84a1e",
  "#0078b5", "#8c2d9c", "#3a7d2c", "#b5334a", "#4e59c4",
];

/** Sample an absolute M/L/C subpath into a dense polygon for exact containment & bbox. */
function sampleSubpath(d) {
  const tokens = d.match(/[MLC]|-?\d+(?:\.\d+)?/g);
  if (!tokens) return [];
  const pts = [];
  let i = 0;
  let cmd = "";
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;

  while (i < tokens.length) {
    if (/^[MLC]$/.test(tokens[i])) {
      cmd = tokens[i++];
      continue;
    }
    if (cmd === "M") {
      cx = parseFloat(tokens[i++]);
      cy = parseFloat(tokens[i++]);
      sx = cx;
      sy = cy;
      pts.push([cx, cy]);
      cmd = "L"; // SVG spec: subsequent coordinate pairs after M are implicit L
    } else if (cmd === "L") {
      cx = parseFloat(tokens[i++]);
      cy = parseFloat(tokens[i++]);
      pts.push([cx, cy]);
    } else if (cmd === "C") {
      const x1 = parseFloat(tokens[i++]);
      const y1 = parseFloat(tokens[i++]);
      const x2 = parseFloat(tokens[i++]);
      const y2 = parseFloat(tokens[i++]);
      const x3 = parseFloat(tokens[i++]);
      const y3 = parseFloat(tokens[i++]);
      const x0 = cx;
      const y0 = cy;
      const steps = 12;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        const mt2 = mt * mt;
        const t2 = t * t;
        const px = mt2 * mt * x0 + 3 * mt2 * t * x1 + 3 * mt * t2 * x2 + t2 * t * x3;
        const py = mt2 * mt * y0 + 3 * mt2 * t * y1 + 3 * mt * t2 * y2 + t2 * t * y3;
        pts.push([px, py]);
      }
      cx = x3;
      cy = y3;
    } else {
      i++;
    }
  }
  if (pts.length > 1 && (pts[pts.length - 1][0] !== sx || pts[pts.length - 1][1] !== sy)) {
    pts.push([sx, sy]);
  }
  return pts;
}

function polygonStats(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let signed2 = 0;
  let cxAcc = 0;
  let cyAcc = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (i + 1 < pts.length) {
      const [nx, ny] = pts[i + 1];
      const cross = x * ny - nx * y;
      signed2 += cross;
      cxAcc += (x + nx) * cross;
      cyAcc += (y + ny) * cross;
    }
  }
  const area = Math.abs(signed2) / 2;
  const cx = Math.abs(signed2) > 1e-3 ? cxAcc / (3 * signed2) : (minX + maxX) / 2;
  const cy = Math.abs(signed2) > 1e-3 ? cyAcc / (3 * signed2) : (minY + maxY) / 2;
  return {
    bbox: [Math.round(minX), Math.round(minY), Math.round(maxX), Math.round(maxY)],
    area,
    centroid: [Math.round(cx), Math.round(cy)],
  };
}

function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function bboxContains(outer, inner) {
  return outer[0] <= inner[0] + 1 && outer[1] <= inner[1] + 1 && outer[2] >= inner[2] - 1 && outer[3] >= inner[3] - 1;
}

function containsPolygon(outer, inner) {
  if (outer.area <= inner.area) return false;
  if (!bboxContains(outer.bbox, inner.bbox)) return false;
  const n = inner.pts.length;
  if (n === 0) return false;
  // Majority vote over 3 well-spaced points handles any single tangent point cleanly.
  const idxs = [0, Math.floor(n / 3), Math.floor((2 * n) / 3)];
  let hits = 0;
  for (const idx of idxs) {
    const [x, y] = inner.pts[idx];
    if (pointInPolygon(x, y, outer.pts)) hits++;
  }
  return hits >= 2;
}

function decomposeSvg(svgText) {
  const match = svgText.match(/\bd="([^"]+)"/);
  if (!match) throw new Error("Missing path d attribute");
  const rawParts = match[1].trim().split(/(?=M\s)/).map((s) => s.trim()).filter(Boolean);
  const subs = rawParts.map((d, index) => {
    const pts = sampleSubpath(d);
    const stats = polygonStats(pts);
    return { index, d, pts, ...stats };
  });

  // Compute immediate parent and nesting depth for each subpath
  const parent = new Array(subs.length).fill(-1);
  const depth = new Array(subs.length).fill(0);
  for (let i = 0; i < subs.length; i++) {
    let ancCount = 0;
    let bestParent = -1;
    let bestArea = Infinity;
    for (let j = 0; j < subs.length; j++) {
      if (i === j) continue;
      if (containsPolygon(subs[j], subs[i])) {
        ancCount++;
        if (subs[j].area < bestArea) {
          bestArea = subs[j].area;
          bestParent = j;
        }
      }
    }
    depth[i] = ancCount;
    parent[i] = bestParent;
  }

  // Group even-depth outer contours with their direct odd-depth holes
  const rawIslands = [];
  const subToIslandRaw = new Map();
  for (let i = 0; i < subs.length; i++) {
    if (depth[i] % 2 === 0) {
      const island = {
        outerIndex: i,
        depth: depth[i],
        parentSubIndex: parent[i],
        subpaths: [i],
        bbox: subs[i].bbox,
        centroid: subs[i].centroid,
        area: subs[i].area,
        holeArea: 0,
      };
      subToIslandRaw.set(i, island);
      rawIslands.push(island);
    }
  }
  for (let i = 0; i < subs.length; i++) {
    if (depth[i] % 2 === 1) {
      const p = parent[i];
      const host = subToIslandRaw.get(p);
      if (host) {
        host.subpaths.push(i);
        host.holeArea += subs[i].area;
      } else {
        // Fallback if an odd-depth orphan ever occurred: attach as own island so zero ink is lost
        const orphan = {
          outerIndex: i,
          depth: depth[i],
          parentSubIndex: p,
          subpaths: [i],
          bbox: subs[i].bbox,
          centroid: subs[i].centroid,
          area: subs[i].area,
          holeArea: 0,
        };
        subToIslandRaw.set(i, orphan);
        rawIslands.push(orphan);
      }
    }
  }

  // Sort islands largest-first by outer bbox area (breaks ties by ink area)
  rawIslands.sort((a, b) => {
    const ba = (a.bbox[2] - a.bbox[0]) * (a.bbox[3] - a.bbox[1]);
    const bb = (b.bbox[2] - b.bbox[0]) * (b.bbox[3] - b.bbox[1]);
    return bb - ba || b.area - a.area;
  });

  const outerToId = new Map();
  rawIslands.forEach((isl, id) => {
    isl.id = id;
    outerToId.set(isl.outerIndex, id);
  });

  const islands = rawIslands.map((isl) => {
    // Walk up 2 levels (hole -> enclosing outer island) to find enclosing island ID
    let enclosing = null;
    if (isl.parentSubIndex >= 0) {
      const holeParent = parent[isl.parentSubIndex];
      if (holeParent >= 0 && outerToId.has(holeParent)) {
        enclosing = outerToId.get(holeParent);
      }
    }
    return {
      id: isl.id,
      depth: isl.depth,
      enclosingIsland: enclosing,
      bbox: isl.bbox,
      centroid: isl.centroid,
      inkArea: Math.max(1, Math.round(isl.area - isl.holeArea)),
      bboxArea: Math.round((isl.bbox[2] - isl.bbox[0]) * (isl.bbox[3] - isl.bbox[1])),
      subpaths: isl.subpaths,
    };
  });

  return { d: match[1], rawParts, islands };
}

function buildReconstructedSvg(width, height, rawParts, islands) {
  const paths = islands
    .map((isl) => {
      const d = isl.subpaths.map((idx) => rawParts[idx]).join(" ");
      return `    <path data-island="${isl.id}" fill-rule="evenodd" d="${d}"/>`;
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n  <g id="ink" fill="#000000">\n${paths}\n  </g>\n</svg>\n`;
}

function buildRigMapSvg(name, entry, rawParts, islands) {
  const W = entry.width;
  const H = entry.height;
  // Coordinate grid every 100 units
  const gridLines = [];
  for (let x = 100; x < W; x += 100) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#d0d7de" stroke-width="1.5" stroke-dasharray="6 6"/>`);
    gridLines.push(`<text x="${x + 4}" y="22" font-family="monospace" font-size="18" fill="#57606a">${x}</text>`);
    gridLines.push(`<text x="${x + 4}" y="${H - 8}" font-family="monospace" font-size="18" fill="#57606a">${x}</text>`);
  }
  for (let y = 100; y < H; y += 100) {
    gridLines.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#d0d7de" stroke-width="1.5" stroke-dasharray="6 6"/>`);
    gridLines.push(`<text x="6" y="${y - 6}" font-family="monospace" font-size="18" fill="#57606a">${y}</text>`);
    gridLines.push(`<text x="${W - 48}" y="${y - 6}" font-family="monospace" font-size="18" fill="#57606a">${y}</text>`);
  }

  // Color-tint the top islands (>= 250 ink area or top 28) while keeping tiny dry-brush flecks neutral gray
  const significant = new Set(
    islands
      .filter((isl, idx) => idx < 28 && (isl.bboxArea >= 500 || isl.inkArea >= 250))
      .map((isl) => isl.id)
  );

  const inkPaths = islands
    .map((isl) => {
      const d = isl.subpaths.map((idx) => rawParts[idx]).join(" ");
      const color = significant.has(isl.id) ? PALETTE[isl.id % PALETTE.length] : "#888888";
      const opacity = significant.has(isl.id) ? "0.78" : "0.45";
      return `<path fill="${color}" fill-opacity="${opacity}" fill-rule="evenodd" d="${d}"/>`;
    })
    .join("\n");

  const overlays = islands
    .filter((isl) => significant.has(isl.id))
    .map((isl) => {
      const [x0, y0, x1, y1] = isl.bbox;
      const color = PALETTE[isl.id % PALETTE.length];
      // Place badge near top-left of bbox (clamped inside canvas), nudged for #0
      const bx = Math.min(W - 60, Math.max(8, isl.id === 0 ? x0 + 8 : isl.centroid[0] - 24));
      const by = Math.min(H - 28, Math.max(30, isl.id === 0 ? y0 + 28 : isl.centroid[1] + 8));
      const label = `#${isl.id}`;
      const rw = label.length * 14 + 14;
      return [
        `<rect x="${x0}" y="${y0}" width="${Math.max(2, x1 - x0)}" height="${Math.max(2, y1 - y0)}" fill="none" stroke="${color}" stroke-width="2" stroke-opacity="0.55" stroke-dasharray="8 5"/>`,
        `<rect x="${bx - 4}" y="${by - 20}" width="${rw}" height="26" rx="5" fill="${color}"/>`,
        `<text x="${bx + 3}" y="${by - 1}" font-family="monospace" font-weight="bold" font-size="20" fill="#ffffff">${label}</text>`,
      ].join("\n");
    })
    .join("\n");

  const header = `<rect x="0" y="0" width="${W}" height="38" fill="#ffffff" fill-opacity="0.88"/>
  <text x="58" y="26" font-family="sans-serif" font-weight="bold" font-size="22" fill="#111111">${name} (${entry.id}) — ${entry.title} — ${islands.length} islands (${significant.size} labeled)</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  ${gridLines.join("\n  ")}
  ${inkPaths}
  ${overlays}
  ${header}
</svg>`;
}

async function verifyPixelParity(origSvg, reconSvg) {
  const origFixed = origSvg.replace(/fill="currentColor"/g, 'fill="#000000"');
  const [a, b] = await Promise.all([
    sharp(Buffer.from(origFixed))
      .resize(724, 543)
      .flatten({ background: "#ffffff" })
      .grayscale()
      .raw()
      .toBuffer(),
    sharp(Buffer.from(reconSvg))
      .resize(724, 543)
      .flatten({ background: "#ffffff" })
      .grayscale()
      .raw()
      .toBuffer(),
  ]);
  let diffPixels = 0;
  let maxDiff = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d > maxDiff) maxDiff = d;
    if (d > 8) diffPixels++;
  }
  return {
    totalPixels: a.length,
    diffPixels,
    diffRatio: diffPixels / a.length,
    maxDiff,
  };
}

async function main() {
  await mkdir(TOPO_DIR, { recursive: true });
  await mkdir(MAP_DIR, { recursive: true });

  const catalog = JSON.parse(await readFile(path.join(INK_DIR, "catalog.json"), "utf8"));
  const summary = [];
  let failures = 0;

  for (const [name, entry] of Object.entries(catalog)) {
    const svgPath = path.join(INK_DIR, entry.src);
    const svgText = await readFile(svgPath, "utf8");
    const { d, rawParts, islands } = decomposeSvg(svgText);

    // Subpath conservation assertion
    const totalMapped = islands.reduce((acc, isl) => acc + isl.subpaths.length, 0);
    if (totalMapped !== rawParts.length) {
      throw new Error(`${name}: subpath count mismatch (${totalMapped} vs ${rawParts.length})`);
    }

    const reconSvg = buildReconstructedSvg(entry.width, entry.height, rawParts, islands);
    const parity = await verifyPixelParity(svgText, reconSvg);
    if (parity.diffRatio > 0.002) {
      failures++;
      console.error(`PARITY FAIL ${name}: diffPixels=${parity.diffPixels} (${(parity.diffRatio * 100).toFixed(4)}%) maxDiff=${parity.maxDiff}`);
    }

    const topology = {
      name,
      id: entry.id,
      title: entry.title,
      description: entry.description,
      src: entry.src,
      width: entry.width,
      height: entry.height,
      mark: markOf(d),
      subpathCount: rawParts.length,
      islandCount: islands.length,
      islands,
    };
    await writeFile(path.join(TOPO_DIR, `${name}.json`), JSON.stringify(topology) + "\n");

    const mapSvg = buildRigMapSvg(name, entry, rawParts, islands);
    await sharp(Buffer.from(mapSvg)).png({ compressionLevel: 7 }).toFile(path.join(MAP_DIR, `${name}-map.png`));

    summary.push({
      name,
      id: entry.id,
      subpaths: rawParts.length,
      islands: islands.length,
      labeled: islands.filter((isl, idx) => idx < 28 && (isl.bboxArea >= 500 || isl.inkArea >= 250)).length,
      diffPixels: parity.diffPixels,
      diffPct: Number((parity.diffRatio * 100).toFixed(4)),
    });
  }

  await writeFile(path.join(MAP_DIR, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify({ ok: failures === 0, count: summary.length, failures, summary }, null, 2));
  if (failures > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
