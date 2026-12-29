#!/usr/bin/env node
// Build deterministic optimized SVG and responsive transparent PNG/WebP variants
// for all Ink Illustration scenes without modifying original artwork masters.
//
// Usage:
//   node scripts/build-variants.mjs [--approve <scene>[,<scene>]]   # generate/update variants/
//   node scripts/build-variants.mjs --check                         # verify byte-for-byte determinism & zero drift

import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { access, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

import {
  assembleMonochromeIndexedPng4,
  compressMonochromeIndexedPng4Idat,
  decodeIndexedPng4,
  encodeMonochromeIndexedPng4,
} from "./png.mjs";

export { encodeMonochromeIndexedPng4 };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const STYLE_DIR = join(ROOT, "styles/ink-illustration");
export const VARIANTS_DIR = join(STYLE_DIR, "variants");

export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = "1.1.0";
export const LICENSE = "MIT";

export const TONES = {
  ink: "#262c28",
  "light-ink": "#f4ecde",
};

export const TONE_SPECS = [
  { key: "ink", hex: TONES.ink, rgb: [0x26, 0x2c, 0x28], suffix: "", bgRgb: [0xf7, 0xf4, 0xed] },
  { key: "light-ink", hex: TONES["light-ink"], rgb: [0xf4, 0xec, 0xde], suffix: "-dark", bgRgb: [0x20, 0x1e, 0x1a] },
];

export const WIDTHS_BY_FORMAT = {
  canvas: [320, 640, 1040],
  compact: [320, 448, 800],
  "micro-spot": [128, 192],
};

// 16 uniform alpha levels (0, 17, 34, ..., 255) map losslessly onto 4-bit indexed PNG
// (2 pixels/byte) and lossless VP8L WebP with zero RGB edge fringing (max alpha step <= 8/255).
const ALPHA_LEVELS = 16;
const ALPHA_STEP = 255 / (ALPHA_LEVELS - 1); // 17
const SVG_SMOOTH_TOLERANCE_TENTHS = 2; // 0.2 units in 1448x1086 space (~0.06px at 448x336)

export function formatForScene(name) {
  if (name.endsWith("-micro")) return "micro-spot";
  if (name.endsWith("-canvas")) return "canvas";
  return "compact";
}

export function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function roundPct(value, decimals = 3) {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function canonicalizeJson(value) {
  if (Array.isArray(value)) {
    return value.map(canonicalizeJson);
  }
  if (value !== null && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = canonicalizeJson(value[key]);
    }
    return sorted;
  }
  return value;
}

function isFlatPrimitiveObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every((v) => v === null || typeof v !== "object");
}

function isPrimitiveArray(value) {
  return Array.isArray(value) && value.every((v) => v === null || typeof v !== "object");
}

function formatCanonicalJson(value, indent = 0) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  const pad = "  ".repeat(indent);
  const childPad = "  ".repeat(indent + 1);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (isPrimitiveArray(value)) {
      return `[${value.map((v) => JSON.stringify(v)).join(", ")}]`;
    }
    const items = value.map((item) => {
      if (isFlatPrimitiveObject(item)) {
        const keys = Object.keys(item).sort();
        const body = keys.map((k) => `${JSON.stringify(k)}: ${JSON.stringify(item[k])}`).join(", ");
        return `${childPad}{${body}}`;
      }
      return `${childPad}${formatCanonicalJson(item, indent + 1)}`;
    });
    return `[\n${items.join(",\n")}\n${pad}]`;
  }
  const keys = Object.keys(value).sort();
  if (keys.length === 0) return "{}";
  const entries = keys.map(
    (k) => `${childPad}${JSON.stringify(k)}: ${formatCanonicalJson(value[k], indent + 1)}`
  );
  return `{\n${entries.join(",\n")}\n${pad}}`;
}

export function serializeCanonicalJson(value) {
  return formatCanonicalJson(canonicalizeJson(value), 0) + "\n";
}

// --- SVG path optimizer (deterministic, preserves #ink fragment & exact viewBox) ---

function parsePotracePath(d) {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) throw new Error("Empty SVG path data");
  const ops = [];
  let i = 0;
  let cmd = null;
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    }
    if (cmd === "M") {
      ops.push(["M", Number(tokens[i++]), Number(tokens[i++])]);
      cmd = "L";
    } else if (cmd === "L") {
      ops.push(["L", Number(tokens[i++]), Number(tokens[i++])]);
    } else if (cmd === "C") {
      ops.push([
        "C",
        Number(tokens[i++]),
        Number(tokens[i++]),
        Number(tokens[i++]),
        Number(tokens[i++]),
        Number(tokens[i++]),
        Number(tokens[i++]),
      ]);
    } else if (cmd === "Z" || cmd === "z") {
      ops.push(["Z"]);
      cmd = null;
    } else {
      throw new Error(`Unsupported SVG path command: ${cmd}`);
    }
  }
  return ops;
}

function fmtTenths(n) {
  if (n === 0) return "0";
  const neg = n < 0;
  const abs = Math.abs(n);
  const whole = Math.floor(abs / 10);
  const frac = abs % 10;
  let s;
  if (frac === 0) s = String(whole);
  else if (whole === 0) s = "." + frac;
  else s = `${whole}.${frac}`;
  return neg ? `-${s}` : s;
}

function joinPair(aStr, bStr) {
  const omit = bStr.startsWith("-") || (bStr.startsWith(".") && aStr.includes("."));
  return omit ? `${aStr}${bStr}` : `${aStr} ${bStr}`;
}

function appendCoords(parts, strs) {
  for (const s of strs) {
    if (parts.length === 0) {
      parts.push(s);
    } else {
      const prev = parts[parts.length - 1];
      const omit =
        /[A-Za-z]$/.test(prev) ||
        s.startsWith("-") ||
        (s.startsWith(".") && prev.includes("."));
      parts.push(omit ? s : ` ${s}`);
    }
  }
}

export function optimizePathData(d) {
  const ops = parsePotracePath(d);
  const out = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let prevC2x = 0;
  let prevC2y = 0;
  let prevWasCubic = false;
  let lastCmd = "";

  const pushCmd = (cmd, tenthsArr) => {
    const strs = tenthsArr.map(fmtTenths);
    if (cmd !== lastCmd || cmd === "m" || cmd === "M") {
      out.push(cmd);
      lastCmd = cmd === "m" ? "l" : cmd === "M" ? "L" : cmd;
    }
    appendCoords(out, strs);
  };

  for (let i = 0; i < ops.length; i += 1) {
    const op = ops[i];
    const nextIsM = i + 1 === ops.length || ops[i + 1][0] === "M";

    if (op[0] === "M") {
      const tx = Math.round(op[1] * 10);
      const ty = Math.round(op[2] * 10);
      if (i === 0) {
        pushCmd("M", [tx, ty]);
      } else {
        const dx = tx - cx;
        const dy = ty - cy;
        const relStr = joinPair(fmtTenths(dx), fmtTenths(dy));
        const absStr = joinPair(fmtTenths(tx), fmtTenths(ty));
        if (relStr.length <= absStr.length) {
          pushCmd("m", [dx, dy]);
        } else {
          pushCmd("M", [tx, ty]);
        }
      }
      cx = sx = tx;
      cy = sy = ty;
      prevWasCubic = false;
    } else if (op[0] === "L") {
      const tx = Math.round(op[1] * 10);
      const ty = Math.round(op[2] * 10);
      const dx = tx - cx;
      const dy = ty - cy;
      if (dx === 0 && dy === 0) {
        if (nextIsM && tx === sx && ty === sy) {
          out.push("z");
          lastCmd = "z";
        }
        prevWasCubic = false;
        continue;
      }
      if (nextIsM && tx === sx && ty === sy) {
        out.push("z");
        lastCmd = "z";
        cx = tx;
        cy = ty;
        prevWasCubic = false;
        continue;
      }
      if (dy === 0) {
        pushCmd("h", [dx]);
      } else if (dx === 0) {
        pushCmd("v", [dy]);
      } else {
        pushCmd("l", [dx, dy]);
      }
      cx = tx;
      cy = ty;
      prevWasCubic = false;
    } else if (op[0] === "C") {
      const x1 = Math.round(op[1] * 10);
      const y1 = Math.round(op[2] * 10);
      const x2 = Math.round(op[3] * 10);
      const y2 = Math.round(op[4] * 10);
      const tx = Math.round(op[5] * 10);
      const ty = Math.round(op[6] * 10);
      const rx = 2 * cx - prevC2x;
      const ry = 2 * cy - prevC2y;
      if (
        prevWasCubic &&
        Math.abs(x1 - rx) <= SVG_SMOOTH_TOLERANCE_TENTHS &&
        Math.abs(y1 - ry) <= SVG_SMOOTH_TOLERANCE_TENTHS
      ) {
        pushCmd("s", [x2 - cx, y2 - cy, tx - cx, ty - cy]);
      } else {
        pushCmd("c", [x1 - cx, y1 - cy, x2 - cx, y2 - cy, tx - cx, ty - cy]);
      }
      prevC2x = x2;
      prevC2y = y2;
      prevWasCubic = true;
      cx = tx;
      cy = ty;
    } else if (op[0] === "Z") {
      out.push("z");
      lastCmd = "z";
      cx = sx;
      cy = sy;
      prevWasCubic = false;
    }
  }
  return out.join("");
}

export function optimizeSvg(svgText) {
  const match = svgText.match(
    /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="(\d+)" height="(\d+)" viewBox="0 0 (\d+) (\d+)">\s*<g id="ink" fill="currentColor">\s*<path fill-rule="evenodd" d="([^"]+)"\/>\s*<\/g>\s*<\/svg>\s*$/
  );
  if (!match) {
    throw new Error("Unexpected SVG wrapper structure; expected single #ink evenodd path");
  }
  const [, width, height, vbW, vbH, rawD] = match;
  if (width !== vbW || height !== vbH) {
    throw new Error(`SVG width/height (${width}x${height}) differs from viewBox (${vbW}x${vbH})`);
  }
  const optimizedD = optimizePathData(rawD);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${vbW} ${vbH}"><g id="ink" fill="currentColor"><path fill-rule="evenodd" d="${optimizedD}"/></g></svg>\n`;
}

// --- Rasterization & visual diff helpers ---

const QUANT_INDEX_LUT = new Uint8Array(256);
const QUANT_ALPHA_LUT = new Uint8Array(256);
for (let a = 0; a < 256; a += 1) {
  const idx = Math.round(a / ALPHA_STEP);
  QUANT_INDEX_LUT[a] = idx;
  QUANT_ALPHA_LUT[a] = idx * ALPHA_STEP;
}

export async function rasterizeSvgAlpha(svgText, width, height) {
  const sized = svgText
    .replace(/width="\d+" height="\d+"/, `width="${width}" height="${height}"`)
    .replace('fill="currentColor"', 'fill="#000000"');
  const { data, info } = await sharp(Buffer.from(sized))
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== width || info.height !== height || data.length !== width * height) {
    throw new Error(`Expected ${width}x${height} raster, got ${info.width}x${info.height}`);
  }
  return data;
}

export function quantizeAlpha16(alphaBuf) {
  const indices = Buffer.allocUnsafe(alphaBuf.length);
  const quantized = Buffer.allocUnsafe(alphaBuf.length);
  for (let i = 0; i < alphaBuf.length; i += 1) {
    const a = alphaBuf[i];
    indices[i] = QUANT_INDEX_LUT[a];
    quantized[i] = QUANT_ALPHA_LUT[a];
  }
  return { indices, quantized };
}

function buildConstantRgbRgba(alphaBuf, rgb) {
  const rgba = Buffer.allocUnsafe(alphaBuf.length * 4);
  const [r, g, b] = rgb;
  for (let i = 0, j = 0; i < alphaBuf.length; i += 1, j += 4) {
    rgba[j] = r;
    rgba[j + 1] = g;
    rgba[j + 2] = b;
    rgba[j + 3] = alphaBuf[i];
  }
  return rgba;
}

// Unified perceptual visual diff metric: composited RGB RMSE (% of 8-bit dynamic range)
// over the target archival surface (#f7f4ed for dark ink, #201e1a for light ink).
export function computeCompositedRmsePct(alphaRef, testBuf, isRgba, toneRgb, bgRgb) {
  const [tr, tg, tb] = toneRgb;
  const [br, bg, bb] = bgRgb;
  const total = alphaRef.length;
  let sumSq = 0;
  let transparentPixels = 0;

  if (!isRgba) {
    const dr = tr - br;
    const dg = tg - bg;
    const db = tb - bb;
    const scale = (dr * dr + dg * dg + db * db) / (3 * 255 * 255);
    let diffSq = 0;
    for (let i = 0; i < total; i += 1) {
      const a = testBuf[i];
      if (a === 0) transparentPixels += 1;
      const da = a - alphaRef[i];
      if (da !== 0) diffSq += da * da;
    }
    sumSq = diffSq * scale;
    return {
      transparentPct: roundPct((transparentPixels / total) * 100, 2),
      visualDiffPct: roundPct((Math.sqrt(sumSq / total) / 255) * 100, 4),
    };
  }

  for (let i = 0; i < total; i += 1) {
    const ar = alphaRef[i] / 255;
    const refR = tr * ar + br * (1 - ar);
    const refG = tg * ar + bg * (1 - ar);
    const refB = tb * ar + bb * (1 - ar);

    let testR;
    let testG;
    let testB;
    if (isRgba) {
      const j = i * 4;
      const a = testBuf[j + 3];
      if (a === 0) transparentPixels += 1;
      const at = a / 255;
      testR = testBuf[j] * at + br * (1 - at);
      testG = testBuf[j + 1] * at + bg * (1 - at);
      testB = testBuf[j + 2] * at + bb * (1 - at);
    } else {
      const a = testBuf[i];
      if (a === 0) transparentPixels += 1;
      const at = a / 255;
      testR = tr * at + br * (1 - at);
      testG = tg * at + bg * (1 - at);
      testB = tb * at + bb * (1 - at);
    }

    const dr = testR - refR;
    const dg = testG - refG;
    const db = testB - refB;
    sumSq += (dr * dr + dg * dg + db * db) / 3;
  }

  return {
    transparentPct: roundPct((transparentPixels / total) * 100, 2),
    visualDiffPct: roundPct((Math.sqrt(sumSq / total) / 255) * 100, 4),
  };
}

export async function generateSceneVariants(name, entry, styleDir = STYLE_DIR) {
  const sourceSvgAbs = join(styleDir, entry.src);
  const sourcePngAbs = join(styleDir, entry.rasterSrc);
  const [sourceSvgBuf, sourcePngBuf] = await Promise.all([
    readFile(sourceSvgAbs),
    readFile(sourcePngAbs),
  ]);
  const sourceSvgText = sourceSvgBuf.toString("utf8");
  const sourceSvgBytes = sourceSvgBuf.length;
  const sourcePngBytes = sourcePngBuf.length;
  const sourceSvgSha256 = sha256Hex(sourceSvgBuf);
  const sourcePngSha256 = sha256Hex(sourcePngBuf);

  const format = formatForScene(name);
  const widths = WIDTHS_BY_FORMAT[format];
  const files = new Map(); // relPath under styles/ink-illustration/ -> Buffer

  // 1. Optimized delivery SVG
  const optSvgText = optimizeSvg(sourceSvgText);
  const optSvgBuf = Buffer.from(optSvgText, "utf8");
  const svgBasename = basename(entry.src);
  const optSvgRelPath = `variants/svg/${svgBasename}`;
  files.set(optSvgRelPath, optSvgBuf);

  const [origAlpha448, optAlpha448] = await Promise.all([
    rasterizeSvgAlpha(sourceSvgText, 448, 336),
    rasterizeSvgAlpha(optSvgText, 448, 336),
  ]);
  const { visualDiffPct: svgVisualDiffPct } = computeCompositedRmsePct(
    origAlpha448,
    optAlpha448,
    false,
    TONE_SPECS[0].rgb,
    TONE_SPECS[0].bgRgb
  );
  const svgSavingPct = roundPct((1 - optSvgBuf.length / sourceSvgBytes) * 100, 2);

  // 2. Responsive transparent PNG & WebP variants for both tones (parallelized, sorted deterministically)
  const widthResults = await Promise.all(
    widths.map(async (width) => {
      const height = (width * 3) / 4;
      if (!Number.isInteger(height)) {
        throw new Error(`Width ${width} is not an exact 4:3 integer height`);
      }
      const alphaRef =
        width === 448 && height === 336
          ? origAlpha448
          : await rasterizeSvgAlpha(sourceSvgText, width, height);
      const { indices, quantized } = quantizeAlpha16(alphaRef);

      // Scanlines are equal for both tones, so compress PNG IDAT once per width and reuse it.
      const pngIdat = compressMonochromeIndexedPng4Idat(indices, width, height);

      return Promise.all(
        TONE_SPECS.map(async (tone) => {
          const pngBuf = assembleMonochromeIndexedPng4(pngIdat, width, height, tone.rgb);
          const rgba16 = buildConstantRgbRgba(quantized, tone.rgb);
          const webpBuf = await sharp(rgba16, {
            raw: { width, height, channels: 4 },
          })
            .webp({ lossless: true, quality: 100, effort: 6 })
            .toBuffer();

          const { rgba: pngDecoded } = decodeIndexedPng4(pngBuf);
          const { data: webpDecoded } = await sharp(webpBuf)
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });

          const pngMetrics = computeCompositedRmsePct(alphaRef, pngDecoded, true, tone.rgb, tone.bgRgb);
          const webpMetrics = computeCompositedRmsePct(alphaRef, webpDecoded, true, tone.rgb, tone.bgRgb);

          const pngRelPath = `variants/png/${name}-${width}w${tone.suffix}.png`;
          const webpRelPath = `variants/webp/${name}-${width}w${tone.suffix}.webp`;

          return {
            pngRelPath,
            pngBuf,
            webpRelPath,
            webpBuf,
            pngEntry: {
              bytes: pngBuf.length,
              height,
              path: pngRelPath,
              savingVsMasterPngPct: roundPct((1 - pngBuf.length / sourcePngBytes) * 100, 2),
              sha256: sha256Hex(pngBuf),
              tone: tone.key,
              transparentPct: pngMetrics.transparentPct,
              visualDiffPct: pngMetrics.visualDiffPct,
              width,
            },
            webpEntry: {
              bytes: webpBuf.length,
              height,
              path: webpRelPath,
              savingVsMasterPngPct: roundPct((1 - webpBuf.length / sourcePngBytes) * 100, 2),
              sha256: sha256Hex(webpBuf),
              tone: tone.key,
              transparentPct: webpMetrics.transparentPct,
              visualDiffPct: webpMetrics.visualDiffPct,
              width,
            },
          };
        })
      );
    })
  );

  const pngEntries = [];
  const webpEntries = [];
  for (const toneResults of widthResults) {
    for (const item of toneResults) {
      files.set(item.pngRelPath, item.pngBuf);
      files.set(item.webpRelPath, item.webpBuf);
      pngEntries.push(item.pngEntry);
      webpEntries.push(item.webpEntry);
    }
  }

  const assetEntry = {
    format,
    id: entry.id,
    raster: {
      png: pngEntries,
      webp: webpEntries,
    },
    sourcePng: entry.rasterSrc,
    sourcePngBytes,
    sourcePngSha256,
    sourceSvg: entry.src,
    sourceSvgBytes,
    sourceSvgSha256,
    svg: {
      bytes: optSvgBuf.length,
      path: optSvgRelPath,
      savingPct: svgSavingPct,
      sha256: sha256Hex(optSvgBuf),
      visualDiffPct: svgVisualDiffPct,
    },
  };

  return { name, assetEntry, files };
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

export async function generateAllVariants(styleDir = STYLE_DIR, { concurrency = 12 } = {}) {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(`Invalid concurrency: expected a positive integer, got ${String(concurrency)}`);
  }
  const catalog = JSON.parse(await readFile(join(styleDir, "catalog.json"), "utf8"));
  const sceneEntries = Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b));
  const sceneResults = await runPool(sceneEntries, concurrency, ([name, entry]) =>
    generateSceneVariants(name, entry, styleDir)
  );

  const allFiles = new Map();
  const assets = {};
  for (const res of sceneResults) {
    assets[res.name] = res.assetEntry;
    for (const [relPath, buf] of res.files.entries()) {
      allFiles.set(relPath, buf);
    }
  }

  const manifestObj = {
    assets,
    catalogVersion: CATALOG_VERSION,
    license: LICENSE,
    schemaVersion: SCHEMA_VERSION,
    tones: TONES,
    widthsByFormat: WIDTHS_BY_FORMAT,
  };
  const manifestBuf = Buffer.from(serializeCanonicalJson(manifestObj), "utf8");
  allFiles.set("variants/manifest.json", manifestBuf);

  return { manifest: canonicalizeJson(manifestObj), files: allFiles };
}

async function listFilesRecursive(dir, baseDir = dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
  const found = [];
  for (const entry of entries) {
    if (entry.name === ".DS_Store") continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await listFilesRecursive(abs, baseDir)));
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      found.push(relative(baseDir, abs).replaceAll("\\", "/"));
    }
  }
  return found.sort();
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code !== "ESRCH";
  }
}

function isOtherPidAlive(pid) {
  // At startup, a leftover folder tagged with our own PID is from a prior crashed
  // process that reused this PID (common in containers), not an active sibling.
  if (pid === process.pid) return false;
  return isPidAlive(pid);
}

export async function cleanupStaleVariantDirs(styleDir = STYLE_DIR) {
  const variantsDir = join(styleDir, "variants");
  let entries;
  try {
    entries = await readdir(styleDir, { withFileTypes: true });
  } catch (err) {
    if (err.code === "ENOENT") return;
    throw err;
  }

  const staleOld = [];
  const staleNext = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const oldMatch = entry.name.match(/^variants\.old-(\d+)$/);
    if (oldMatch && !isOtherPidAlive(Number(oldMatch[1]))) {
      staleOld.push(entry.name);
      continue;
    }
    const nextMatch = entry.name.match(/^variants\.next-(\d+)$/);
    if (nextMatch && !isOtherPidAlive(Number(nextMatch[1]))) {
      staleNext.push(entry.name);
    }
  }

  // If a prior process died between the two renames, restore its complete variants.old-<pid> first.
  if (!(await exists(variantsDir)) && staleOld.length > 0) {
    const restoreName = staleOld.shift();
    await rename(join(styleDir, restoreName), variantsDir);
  }

  for (const name of [...staleOld, ...staleNext]) {
    await rm(join(styleDir, name), { recursive: true, force: true });
  }
}

async function decodeRasterRgba(buf, ext) {
  if (ext === "png") {
    try {
      const dec = decodeIndexedPng4(buf);
      return { data: dec.rgba, width: dec.width, height: dec.height };
    } catch {
      const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return { data, width: info.width, height: info.height };
    }
  }
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function compareRgbaBuffers(a, b, toneSpec) {
  const totalPixels = a.length / 4;
  if (a.length !== b.length) {
    return { changedPixels: totalPixels, totalPixels, maxAlphaDelta: 255, rmsePct: 100 };
  }
  const [br, bg, bb] = toneSpec.bgRgb;
  let changedPixels = 0;
  let maxAlphaDelta = 0;
  let sumSq = 0;

  for (let i = 0; i < a.length; i += 4) {
    const aa = a[i + 3];
    const ba = b[i + 3];
    const dAlpha = Math.abs(aa - ba);
    const rgbDiff = (aa > 0 || ba > 0) && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]);
    if (dAlpha > 0 || rgbDiff) {
      changedPixels += 1;
      if (dAlpha > maxAlphaDelta) maxAlphaDelta = dAlpha;
    }

    const aFrac = aa / 255;
    const bFrac = ba / 255;
    const ar = a[i] * aFrac + br * (1 - aFrac);
    const ag = a[i + 1] * aFrac + bg * (1 - aFrac);
    const ab = a[i + 2] * aFrac + bb * (1 - aFrac);
    const cr = b[i] * bFrac + br * (1 - bFrac);
    const cg = b[i + 1] * bFrac + bg * (1 - bFrac);
    const cb = b[i + 2] * bFrac + bb * (1 - bFrac);
    const dr = cr - ar;
    const dg = cg - ag;
    const db = cb - ab;
    sumSq += (dr * dr + dg * dg + db * db) / 3;
  }

  return {
    changedPixels,
    totalPixels,
    maxAlphaDelta,
    rmsePct: roundPct((Math.sqrt(sumSq / totalPixels) / 255) * 100, 4),
  };
}

async function compareBuiltVsDiskImage(relPath, builtBuf, diskBuf, sceneName) {
  if (relPath.endsWith(".png") || relPath.endsWith(".webp")) {
    const ext = relPath.endsWith(".png") ? "png" : "webp";
    const toneSpec = relPath.includes("-dark.") ? TONE_SPECS[1] : TONE_SPECS[0];
    let builtDec;
    let diskDec;
    try {
      builtDec = await decodeRasterRgba(builtBuf, ext);
      diskDec = await decodeRasterRgba(diskBuf, ext);
    } catch {
      return { changedPixels: -1, totalPixels: 0, maxAlphaDelta: 255, rmsePct: 100, decodeError: true };
    }
    if (builtDec.width !== diskDec.width || builtDec.height !== diskDec.height) {
      return {
        changedPixels: builtDec.width * builtDec.height,
        totalPixels: builtDec.width * builtDec.height,
        maxAlphaDelta: 255,
        rmsePct: 100,
        dimensionMismatch: `${diskDec.width}x${diskDec.height} vs ${builtDec.width}x${builtDec.height}`,
      };
    }
    return compareRgbaBuffers(builtDec.data, diskDec.data, toneSpec);
  }

  if (relPath.endsWith(".svg")) {
    const format = formatForScene(sceneName);
    const widths = WIDTHS_BY_FORMAT[format];
    const largest = widths[widths.length - 1];
    const checkWidths = largest === 448 ? [448] : [448, largest];
    const builtStr = builtBuf.toString("utf8");
    const diskStr = diskBuf.toString("utf8");
    let worst = { changedPixels: 0, totalPixels: 448 * 336, maxAlphaDelta: 0, rmsePct: 0 };
    for (const w of checkWidths) {
      const h = (w * 3) / 4;
      let aBuilt;
      let aDisk;
      try {
        [aBuilt, aDisk] = await Promise.all([
          rasterizeSvgAlpha(builtStr, w, h),
          rasterizeSvgAlpha(diskStr, w, h),
        ]);
      } catch {
        return { changedPixels: w * h, totalPixels: w * h, maxAlphaDelta: 255, rmsePct: 100, decodeError: true };
      }
      let changedPixels = 0;
      let maxAlphaDelta = 0;
      for (let i = 0; i < aBuilt.length; i += 1) {
        const d = Math.abs(aBuilt[i] - aDisk[i]);
        if (d > 0) {
          changedPixels += 1;
          if (d > maxAlphaDelta) maxAlphaDelta = d;
        }
      }
      const { visualDiffPct } = computeCompositedRmsePct(aBuilt, aDisk, false, TONE_SPECS[0].rgb, TONE_SPECS[0].bgRgb);
      if (changedPixels > worst.changedPixels) {
        worst = { changedPixels, totalPixels: w * h, maxAlphaDelta, rmsePct: visualDiffPct };
      }
    }
    return worst;
  }

  return null;
}

function sceneNameForVariantPath(relPath, catalog) {
  if (relPath.startsWith("variants/svg/")) {
    const base = basename(relPath);
    for (const [name, entry] of Object.entries(catalog)) {
      if (basename(entry.src) === base) return name;
    }
    return null;
  }
  const m = relPath.match(/^variants\/(?:png|webp)\/(.+)-\d+w(?:-dark)?\.(?:png|webp)$/);
  return m ? m[1] : null;
}

export function validateApproveScenes(approve, catalog) {
  const approved = new Set();
  for (const raw of approve) {
    const token = raw.trim();
    if (!token || token === "all" || token === "*") {
      const err = new Error(
        `Invalid --approve value "${raw}": pass explicit scene names only ("all" and "*" are not allowed).`
      );
      err.code = "ERR_USAGE";
      throw err;
    }
    if (!Object.prototype.hasOwnProperty.call(catalog, token)) {
      const err = new Error(`Unknown scene in --approve: "${token}".`);
      err.code = "ERR_USAGE";
      throw err;
    }
    approved.add(token);
  }
  return approved;
}

export async function applyVariantBuild({
  root = ROOT,
  styleDir = join(root, "styles/ink-illustration"),
  files,
  approve = [],
  record = true,
  hooks = {},
} = {}) {
  const catalog = JSON.parse(await readFile(join(styleDir, "catalog.json"), "utf8"));
  const approvedSet = validateApproveScenes(approve, catalog);
  const variantsDir = join(styleDir, "variants");

  await cleanupStaleVariantDirs(styleDir);

  // Determine which scenes already have published files on disk.
  const sceneFiles = new Map();
  for (const relPath of files.keys()) {
    if (relPath === "variants/manifest.json") continue;
    const scene = sceneNameForVariantPath(relPath, catalog);
    if (!scene) continue;
    if (!sceneFiles.has(scene)) sceneFiles.set(scene, []);
    sceneFiles.get(scene).push(relPath);
  }

  const unapprovedPixelChanges = [];
  const approvedPixelChanges = [];
  let bytesOnlyChanged = 0;

  for (const [scene, relPaths] of [...sceneFiles.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const diskBufs = new Map();
    for (const relPath of relPaths) {
      try {
        diskBufs.set(relPath, await readFile(join(styleDir, relPath)));
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
      }
    }
    // A new scene has no published files yet and needs no approval.
    if (diskBufs.size === 0) continue;

    for (const relPath of relPaths.sort()) {
      const diskBuf = diskBufs.get(relPath);
      if (!diskBuf) continue;
      const builtBuf = files.get(relPath);
      if (builtBuf.equals(diskBuf)) continue;

      const diff = await compareBuiltVsDiskImage(relPath, builtBuf, diskBuf, scene);
      if (diff && diff.changedPixels !== 0) {
        const entry = { scene, path: relPath, ...diff };
        if (approvedSet.has(scene)) approvedPixelChanges.push(entry);
        else unapprovedPixelChanges.push(entry);
      } else {
        bytesOnlyChanged += 1;
      }
    }
  }

  if (unapprovedPixelChanges.length > 0) {
    return {
      ok: false,
      written: false,
      bytesOnlyChanged,
      approvedPixelChanges,
      unapprovedPixelChanges,
    };
  }

  // Safe atomic replace: variants.next-<pid>/ -> swap with variants.old-<pid>/ -> remove old.
  const pid = process.pid;
  const nextDir = join(styleDir, `variants.next-${pid}`);
  const oldDir = join(styleDir, `variants.old-${pid}`);

  await rm(nextDir, { recursive: true, force: true });
  await Promise.all([
    mkdir(join(nextDir, "svg"), { recursive: true }),
    mkdir(join(nextDir, "png"), { recursive: true }),
    mkdir(join(nextDir, "webp"), { recursive: true }),
  ]);

  let svgBytes = 0;
  let pngBytes = 0;
  let webpBytes = 0;
  let manifestBytes = 0;

  for (const relPath of [...files.keys()].sort()) {
    const buf = files.get(relPath);
    const subPath = relPath.replace(/^variants\//, "");
    await writeFile(join(nextDir, subPath), buf);
    if (relPath.startsWith("variants/svg/")) svgBytes += buf.length;
    else if (relPath.startsWith("variants/png/")) pngBytes += buf.length;
    else if (relPath.startsWith("variants/webp/")) webpBytes += buf.length;
    else manifestBytes += buf.length;
  }

  const hadExisting = await exists(variantsDir);
  if (hadExisting) {
    await rm(oldDir, { recursive: true, force: true });
    await rename(variantsDir, oldDir);
  }

  try {
    if (typeof hooks.betweenRenames === "function") {
      await hooks.betweenRenames({ variantsDir, oldDir, nextDir });
    }
    await rename(nextDir, variantsDir);
  } catch (err) {
    // Roll back to the complete previous folder if promoting nextDir failed.
    if (hadExisting && (await exists(oldDir)) && !(await exists(variantsDir))) {
      await rename(oldDir, variantsDir);
    }
    await rm(nextDir, { recursive: true, force: true });
    throw err;
  }

  if (hadExisting) {
    await rm(oldDir, { recursive: true, force: true });
  }

  if (record) {
    const { recordAssets } = await import("./assets.mjs");
    await recordAssets({ root });
  }

  return {
    ok: true,
    written: true,
    bytesOnlyChanged,
    approvedPixelChanges,
    unapprovedPixelChanges: [],
    totals: {
      svgBytes,
      pngBytes,
      webpBytes,
      manifestBytes,
      totalBytes: svgBytes + pngBytes + webpBytes + manifestBytes,
    },
  };
}

function parseCliArgs(argv) {
  let checkMode = false;
  const approve = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") {
      checkMode = true;
    } else if (arg === "--approve") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        const err = new Error("Missing scene list after --approve.");
        err.code = "ERR_USAGE";
        throw err;
      }
      approve.push(...next.split(","));
      i += 1;
    } else if (arg.startsWith("--approve=")) {
      const val = arg.slice("--approve=".length);
      if (!val) {
        const err = new Error("Missing scene list after --approve=.");
        err.code = "ERR_USAGE";
        throw err;
      }
      approve.push(...val.split(","));
    } else {
      const err = new Error(
        `Unknown argument: ${arg}. Usage: build-variants.mjs [--check | --approve <scene>[,<scene>]]`
      );
      err.code = "ERR_USAGE";
      throw err;
    }
  }

  if (checkMode && approve.length > 0) {
    const err = new Error("Cannot combine --check with --approve.");
    err.code = "ERR_USAGE";
    throw err;
  }

  return { checkMode, approve };
}

async function runCli() {
  let parsed;
  try {
    parsed = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
    return;
  }

  const { checkMode, approve } = parsed;
  const catalog = JSON.parse(await readFile(join(STYLE_DIR, "catalog.json"), "utf8"));
  if (approve.length > 0) {
    try {
      validateApproveScenes(approve, catalog);
    } catch (err) {
      console.error(err.message);
      process.exitCode = 2;
      return;
    }
  }

  const { files } = await generateAllVariants(STYLE_DIR);

  if (checkMode) {
    const expectedPaths = [...files.keys()].sort();
    const actualPaths = (await listFilesRecursive(VARIANTS_DIR, STYLE_DIR)).sort();
    const driftLines = [];
    let pixelDriftCount = 0;
    let bytesOnlyCount = 0;

    const expectedSet = new Set(expectedPaths);
    for (const actual of actualPaths) {
      if (!expectedSet.has(actual)) {
        driftLines.push(`pixels ${actual}: unexpected extra file on disk`);
        pixelDriftCount += 1;
      }
    }

    let manifestDrift = false;
    for (const relPath of expectedPaths) {
      const expectedBuf = files.get(relPath);
      const absPath = join(STYLE_DIR, relPath);
      let diskBuf;
      try {
        diskBuf = await readFile(absPath);
      } catch (err) {
        driftLines.push(`pixels ${relPath}: missing file (${err.code || err.message})`);
        pixelDriftCount += 1;
        continue;
      }
      if (expectedBuf.equals(diskBuf)) continue;

      if (relPath === "variants/manifest.json") {
        manifestDrift = true;
        continue;
      }

      const scene = sceneNameForVariantPath(relPath, catalog);
      const diff = await compareBuiltVsDiskImage(relPath, expectedBuf, diskBuf, scene);
      if (diff && diff.changedPixels !== 0) {
        pixelDriftCount += 1;
        if (diff.decodeError) {
          driftLines.push(`pixels ${relPath}: file cannot be decoded`);
        } else if (diff.dimensionMismatch) {
          driftLines.push(`pixels ${relPath}: dimensions differ (${diff.dimensionMismatch})`);
        } else {
          driftLines.push(
            `pixels ${relPath}: ${diff.changedPixels} of ${diff.totalPixels} pixels differ (max alpha step ${diff.maxAlphaDelta}, RMSE ${diff.rmsePct}%)`
          );
        }
      } else {
        bytesOnlyCount += 1;
        driftLines.push(
          `encoder-bytes ${relPath}: bytes differ (${diskBuf.length} vs ${expectedBuf.length}), decoded pixels match`
        );
      }
    }

    if (manifestDrift) {
      const kind = pixelDriftCount > 0 ? "pixels" : "encoder-bytes";
      if (kind === "encoder-bytes") bytesOnlyCount += 1;
      else pixelDriftCount += 1;
      driftLines.push(`${kind} variants/manifest.json: recorded digests differ from rebuilt variants`);
    }

    if (driftLines.length > 0) {
      for (const line of driftLines) console.error(line);
      if (pixelDriftCount === 0) {
        console.error(
          `FAIL: ${bytesOnlyCount} file(s) differ by encoder bytes only (0 pixel differences). Run: node scripts/assets.mjs verify to prove pixels, or rebuild with: npm run variants`
        );
      } else {
        console.error(
          `FAIL: ${driftLines.length} file(s) drifted (${pixelDriftCount} pixel error(s), ${bytesOnlyCount} encoder-bytes difference(s)). Restore from git, or approve intentionally with: npm run variants -- --approve <scene>`
        );
      }
      process.exitCode = 1;
      return;
    }

    let totalBytes = 0;
    for (const buf of files.values()) totalBytes += buf.length;
    console.log(
      `PASS: All ${expectedPaths.length} variant files match SHA-256 byte-for-byte (${totalBytes} bytes, ${(totalBytes / 1024 / 1024).toFixed(3)} MiB).`
    );
    return;
  }

  const result = await applyVariantBuild({ root: ROOT, styleDir: STYLE_DIR, files, approve, record: true });

  if (!result.ok) {
    for (const change of result.unapprovedPixelChanges) {
      const detail = change.decodeError
        ? "existing file cannot be decoded"
        : change.dimensionMismatch
          ? `dimensions differ (${change.dimensionMismatch})`
          : `${change.changedPixels} of ${change.totalPixels} pixels differ (max alpha step ${change.maxAlphaDelta}, RMSE ${change.rmsePct}%)`;
      console.error(`PIXELS_CHANGED ${change.path}: ${detail}`);
    }
    const scenes = [...new Set(result.unapprovedPixelChanges.map((c) => c.scene))].sort();
    console.error(
      `REFUSED: ${result.unapprovedPixelChanges.length} file(s) across ${scenes.length} scene(s) changed pixels without approval (${result.bytesOnlyChanged} file(s) changed bytes only). Nothing was written. Re-run with: npm run variants -- --approve ${scenes.join(",")}`
    );
    process.exitCode = 1;
    return;
  }

  const { svgBytes, pngBytes, webpBytes, manifestBytes, totalBytes } = result.totals;
  console.log(
    `Built ${files.size} files into styles/ink-illustration/variants/:\n` +
      `  Changed:  ${result.bytesOnlyChanged} file(s) with new bytes and unchanged pixels, ${result.approvedPixelChanges.length} file(s) with approved pixel changes\n` +
      `  SVG:      ${svgBytes} bytes (${(svgBytes / 1024).toFixed(1)} KB)\n` +
      `  PNG:      ${pngBytes} bytes (${(pngBytes / 1024).toFixed(1)} KB)\n` +
      `  WebP:     ${webpBytes} bytes (${(webpBytes / 1024).toFixed(1)} KB)\n` +
      `  Manifest: ${manifestBytes} bytes (${(manifestBytes / 1024).toFixed(1)} KB)\n` +
      `  TOTAL:    ${totalBytes} bytes (${(totalBytes / 1024 / 1024).toFixed(3)} MiB / ${(totalBytes / 1e6).toFixed(3)} MB)`
  );
}

function isDirectRun(metaUrl) {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(metaUrl));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(metaUrl);
  }
}

if (isDirectRun(import.meta.url)) {
  runCli().catch((err) => {
    console.error(err);
    process.exitCode = err?.code === "ERR_USAGE" ? 2 : 1;
  });
}
