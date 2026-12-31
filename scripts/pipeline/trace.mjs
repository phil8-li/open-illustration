#!/usr/bin/env node
// Deterministic raster-to-vector tracer and recipe fitter for quiet-ink.
//
// Default pipeline:
//   enlarge 2x -> Gaussian blur 1.8 px -> threshold 132 -> drop speckles < 24 px -> Potrace -> rescale -> strip metadata
// Same input bytes and options always yield byte-identical SVG output.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { getSharp } from "../set/check-set.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(join(REPO_ROOT, "package.json"));
const { Potrace } = require(process.env.POTRACE_MODULE || "potrace");

export const DEFAULT_TRACE_OPTIONS = Object.freeze({
  scale: 2,
  blur: 1.8,
  threshold: 132,
  turdSize: 24,
  closeRadius: 0,
  alphaMax: 0.9,
  optCurve: true,
  optTolerance: 0.2,
  decimals: 2,
});

function morphCloseBinary(mask, w, h, radius) {
  if (radius <= 0) return mask;
  const dilate = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let hit = 0;
      for (let dy = -radius; dy <= radius && !hit; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        const row = ny * w;
        for (let dx = -radius; dx <= radius; dx += 1) {
          const nx = x + dx;
          if (nx >= 0 && nx < w && mask[row + nx]) {
            hit = 1;
            break;
          }
        }
      }
      dilate[y * w + x] = hit;
    }
  }
  const erode = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let all = 1;
      for (let dy = -radius; dy <= radius && all; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) {
          all = 0;
          break;
        }
        const row = ny * w;
        for (let dx = -radius; dx <= radius; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= w || !dilate[row + nx]) {
            all = 0;
            break;
          }
        }
      }
      erode[y * w + x] = all;
    }
  }
  return erode;
}

function fmtCoord(v, decimals = 2) {
  const factor = 10 ** decimals;
  const r = Math.round(v * factor) / factor;
  return Object.is(r, -0) ? "0" : String(r);
}

/**
 * Apply an affine scale + translate to a Potrace absolute SVG path (M, L, C, Z).
 */
export function transformPath(d, sx, sy, tx, ty, decimals = 2) {
  const tokens = d.match(/[MLCZ]|-?\d+(?:\.\d+)?/gi);
  if (!tokens) return "";
  const out = [];
  let i = 0;
  let cmd = "";
  while (i < tokens.length) {
    const tok = tokens[i];
    if (/^[MLCZ]$/i.test(tok)) {
      cmd = tok.toUpperCase();
      out.push(cmd);
      i += 1;
      continue;
    }
    const pairCount = cmd === "C" ? 3 : 1;
    for (let p = 0; p < pairCount && i + 1 < tokens.length; p += 1) {
      const x = Number(tokens[i++]) * sx + tx;
      const y = Number(tokens[i++]) * sy + ty;
      out.push(fmtCoord(x, decimals), fmtCoord(y, decimals));
    }
  }
  return out.join(" ");
}

/**
 * Compute axis-aligned bounding box of a Potrace absolute path (sampling cubic Beziers).
 */
export function pathBounds(d) {
  const tokens = d.match(/[MLCZ]|-?\d+(?:\.\d+)?/gi);
  if (!tokens) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const touch = (x, y) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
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
      touch(cx, cy);
      cmd = "L";
    } else if (cmd === "L") {
      cx = Number(tokens[i++]);
      cy = Number(tokens[i++]);
      touch(cx, cy);
    } else if (cmd === "C") {
      const x1 = Number(tokens[i++]);
      const y1 = Number(tokens[i++]);
      const x2 = Number(tokens[i++]);
      const y2 = Number(tokens[i++]);
      const x3 = Number(tokens[i++]);
      const y3 = Number(tokens[i++]);
      const x0 = cx;
      const y0 = cy;
      for (let s = 1; s <= 12; s += 1) {
        const t = s / 12;
        const mt = 1 - t;
        const px = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
        const py = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
        touch(px, py);
      }
      cx = x3;
      cy = y3;
    } else {
      i += 1;
    }
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY } : null;
}

export function wrapCanonicalSvg(d, width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n  <g id="ink" fill="currentColor">\n    <path fill-rule="evenodd" d="${d}"/>\n  </g>\n</svg>\n`;
}

export async function tracePng(inputPathOrBuffer, options = {}) {
  const opts = { ...DEFAULT_TRACE_OPTIONS, ...options };
  const sharp = getSharp();
  const source = Buffer.isBuffer(inputPathOrBuffer) ? inputPathOrBuffer : readFileSync(inputPathOrBuffer);
  const meta = await sharp(source, { limitInputPixels: false }).metadata();
  if (!meta.width || !meta.height) throw new Error("Could not read PNG dimensions.");
  const upW = Math.max(1, Math.round(meta.width * opts.scale));
  const upH = Math.max(1, Math.round(meta.height * opts.scale));

  let pipe = sharp(source, { limitInputPixels: false })
    .flatten({ background: "#ffffff" })
    .greyscale()
    .resize(upW, upH, { kernel: "mitchell" });
  if (opts.blur > 0) pipe = pipe.blur(opts.blur);
  const { data: grey } = await pipe.raw().toBuffer({ resolveWithObject: true });

  let mask = new Uint8Array(upW * upH);
  for (let i = 0; i < grey.length; i += 1) {
    if (grey[i] < opts.threshold) mask[i] = 1;
  }
  if (opts.closeRadius > 0) {
    mask = morphCloseBinary(mask, upW, upH, opts.closeRadius);
  }

  const binBuf = Buffer.allocUnsafe(upW * upH);
  for (let i = 0; i < mask.length; i += 1) binBuf[i] = mask[i] ? 0 : 255;

  const pngForPotrace = await sharp(binBuf, { raw: { width: upW, height: upH, channels: 1 } }).png({ compressionLevel: 0 }).toBuffer();

  const tracer = new Potrace({
    threshold: 128,
    blackOnWhite: true,
    turdSize: opts.turdSize,
    turnPolicy: Potrace.TURNPOLICY_MINORITY,
    alphaMax: opts.alphaMax,
    optCurve: opts.optCurve,
    optTolerance: opts.optTolerance,
  });
  await new Promise((done, fail) => {
    tracer.loadImage(pngForPotrace, (err) => (err ? fail(err) : done()));
  });
  const rawD = tracer.getPathTag().match(/\bd="([^"]+)"/)?.[1] ?? "";
  if (!rawD || !/^M/i.test(rawD)) {
    throw new Error(`No ink contours remained after tracing (threshold=${opts.threshold}, turdSize=${opts.turdSize}).`);
  }

  const d = transformPath(rawD, 1 / opts.scale, 1 / opts.scale, 0, 0, opts.decimals);
  const bounds = pathBounds(d);
  const svg = wrapCanonicalSvg(d, meta.width, meta.height);
  return {
    d,
    svg,
    width: meta.width,
    height: meta.height,
    bounds,
    contours: (d.match(/\bM\b/g) || []).length,
    options: opts,
  };
}

/**
 * Compute a uniform scale + translate that places `bounds` inside the kind's canonical
 * viewBox with ink height at the midpoint of `inkHeight`, bottom at the midpoint of
 * `groundGap`, and bounding box horizontally centred.
 */
export function computeRecipeFit(bounds, kindSpec, { heightRatio = 0.5, groundRatio = 0.5 } = {}) {
  if (!bounds || bounds.height <= 0 || bounds.width <= 0) {
    throw new Error("Cannot fit empty bounds to recipe.");
  }
  const [fw, fh] = kindSpec.frame;
  const [vbW, vbH] = kindSpec.viewBox ?? [fw, fh];
  const uPerPtX = vbW / fw;
  const uPerPtY = vbH / fh;
  const targetHPt = kindSpec.inkHeight[0] + (kindSpec.inkHeight[1] - kindSpec.inkHeight[0]) * heightRatio;
  const targetGroundPt = kindSpec.groundGap[0] + (kindSpec.groundGap[1] - kindSpec.groundGap[0]) * groundRatio;
  const targetHU = targetHPt * uPerPtY;
  const targetGroundU = targetGroundPt * uPerPtY;

  let scale = targetHU / bounds.height;
  // Respect horizontal edge margin if artwork is exceptionally wide.
  const marginU = (kindSpec.edgeMargin ?? 0.5) * uPerPtX;
  const maxWU = vbW - marginU * 2;
  if (bounds.width * scale > maxWU) {
    scale = maxWU / bounds.width;
  }

  const scaledW = bounds.width * scale;
  const scaledH = bounds.height * scale;
  const tx = (vbW - scaledW) / 2 - bounds.minX * scale;
  const ty = vbH - targetGroundU - scaledH - bounds.minY * scale;
  return { scale, tx, ty, viewBox: [vbW, vbH] };
}

export function fitPathToRecipe(d, kindSpec, options = {}) {
  const bounds = pathBounds(d);
  const fit = computeRecipeFit(bounds, kindSpec, options);
  const fittedD = transformPath(d, fit.scale, fit.scale, fit.tx, fit.ty, options.decimals ?? 2);
  const svg = wrapCanonicalSvg(fittedD, fit.viewBox[0], fit.viewBox[1]);
  return { d: fittedD, svg, fit, bounds: pathBounds(fittedD) };
}
