#!/usr/bin/env node
// Build deterministic optimized SVG and responsive transparent PNG/WebP variants
// for all Command Space Ink scenes without modifying original artwork masters.
//
// Usage:
//   node scripts/build-variants.mjs          # generate/update variants/
//   node scripts/build-variants.mjs --check  # verify byte-for-byte determinism & zero drift

import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, constants as zlibConstants } from "node:zlib";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const STYLE_DIR = join(ROOT, "styles/command-space-ink");
export const VARIANTS_DIR = join(STYLE_DIR, "variants");

export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = "1.1.0";
export const LICENSE = "MIT";

export const TONES = {
  ink: "#262c28",
  "light-ink": "#f4ecde",
};

const TONE_SPECS = [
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

// --- Deterministic pure-Node RFC 2083 4-bit indexed PNG encoder ---

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function encodeMonochromeIndexedPng4(alphaIndices, width, height, rgb) {
  const rowBytes = Math.ceil(width / 2);
  const filteredNone = Buffer.alloc(height * (rowBytes + 1));
  const filteredUp = Buffer.alloc(height * (rowBytes + 1));

  let prevOff = -1;
  for (let y = 0; y < height; y += 1) {
    const off = y * (rowBytes + 1);
    filteredNone[off] = 0; // Filter: None
    filteredUp[off] = 2; // Filter: Up
    for (let x = 0; x < width; x += 1) {
      const idx = alphaIndices[y * width + x] & 0x0f;
      const bytePos = off + 1 + (x >> 1);
      if ((x & 1) === 0) {
        filteredNone[bytePos] |= idx << 4;
      } else {
        filteredNone[bytePos] |= idx;
      }
    }
    for (let i = 0; i < rowBytes; i += 1) {
      const cur = filteredNone[off + 1 + i];
      const up = prevOff >= 0 ? filteredNone[prevOff + 1 + i] : 0;
      filteredUp[off + 1 + i] = (cur - up) & 0xff;
    }
    prevOff = off;
  }

  // Deterministic choice across filter (None vs Up) x zlib strategy (DEFAULT vs FILTERED)
  let bestIdat = null;
  for (const scanlines of [filteredNone, filteredUp]) {
    for (const strategy of [zlibConstants.Z_DEFAULT_STRATEGY, zlibConstants.Z_FILTERED]) {
      const compressed = deflateSync(scanlines, { level: 9, strategy });
      if (!bestIdat || compressed.length < bestIdat.length) {
        bestIdat = compressed;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 4; // bit depth = 4 (16 palette entries)
  ihdr[9] = 3; // color type = 3 (indexed palette)
  ihdr[10] = 0; // compression = deflate
  ihdr[11] = 0; // filter method = standard
  ihdr[12] = 0; // interlace = none

  const plte = Buffer.alloc(ALPHA_LEVELS * 3);
  const trns = Buffer.alloc(ALPHA_LEVELS);
  for (let i = 0; i < ALPHA_LEVELS; i += 1) {
    plte[i * 3] = rgb[0];
    plte[i * 3 + 1] = rgb[1];
    plte[i * 3 + 2] = rgb[2];
    trns[i] = Math.round(i * ALPHA_STEP);
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    makePngChunk("IHDR", ihdr),
    makePngChunk("PLTE", plte),
    makePngChunk("tRNS", trns),
    makePngChunk("IDAT", bestIdat),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- Rasterization & visual diff helpers ---

async function rasterizeSvgAlpha(svgText, width, height) {
  const sized = svgText
    .replace(/width="\d+" height="\d+"/, `width="${width}" height="${height}"`)
    .replace('fill="currentColor"', 'fill="#000000"');
  const { data, info } = await sharp(Buffer.from(sized))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== width || info.height !== height) {
    throw new Error(`Expected ${width}x${height} raster, got ${info.width}x${info.height}`);
  }
  const alpha = Buffer.allocUnsafe(width * height);
  for (let i = 0, j = 3; i < alpha.length; i += 1, j += 4) {
    alpha[i] = data[j];
  }
  return alpha;
}

function quantizeAlpha16(alphaBuf) {
  const indices = Buffer.allocUnsafe(alphaBuf.length);
  const quantized = Buffer.allocUnsafe(alphaBuf.length);
  for (let i = 0; i < alphaBuf.length; i += 1) {
    const idx = Math.round(alphaBuf[i] / ALPHA_STEP);
    indices[i] = idx;
    quantized[i] = idx * ALPHA_STEP;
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
function computeCompositedRmsePct(alphaRef, testBuf, isRgba, toneRgb, bgRgb) {
  const [tr, tg, tb] = toneRgb;
  const [br, bg, bb] = bgRgb;
  const total = alphaRef.length;
  let sumSq = 0;
  let transparentPixels = 0;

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
  const files = new Map(); // relPath under styles/command-space-ink/ -> Buffer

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

      return Promise.all(
        TONE_SPECS.map(async (tone) => {
          const pngBuf = encodeMonochromeIndexedPng4(indices, width, height, tone.rgb);
          const rgba16 = buildConstantRgbRgba(quantized, tone.rgb);
          const webpBuf = await sharp(rgba16, {
            raw: { width, height, channels: 4 },
          })
            .webp({ lossless: true, quality: 100, effort: 6 })
            .toBuffer();

          const [{ data: pngDecoded }, { data: webpDecoded }] = await Promise.all([
            sharp(pngBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
            sharp(webpBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
          ]);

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
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await listFilesRecursive(abs, baseDir)));
    } else if (entry.isFile()) {
      found.push(relative(baseDir, abs).replaceAll("\\", "/"));
    }
  }
  return found.sort();
}

async function runCli() {
  const args = process.argv.slice(2);
  const checkMode = args.includes("--check");
  const unknownArgs = args.filter((a) => a !== "--check");
  if (unknownArgs.length > 0) {
    throw new Error(`Unknown argument(s): ${unknownArgs.join(", ")}. Usage: build-variants.mjs [--check]`);
  }

  const { files } = await generateAllVariants(STYLE_DIR);

  if (checkMode) {
    const expectedPaths = [...files.keys()].sort();
    const actualPaths = (await listFilesRecursive(VARIANTS_DIR, STYLE_DIR)).sort();
    const errors = [];

    const expectedSet = new Set(expectedPaths);
    for (const actual of actualPaths) {
      if (!expectedSet.has(actual)) {
        errors.push(`Unexpected extra file: ${actual}`);
      }
    }

    for (const relPath of expectedPaths) {
      const expectedBuf = files.get(relPath);
      const absPath = join(STYLE_DIR, relPath);
      let diskBuf;
      try {
        diskBuf = await readFile(absPath);
      } catch (err) {
        errors.push(`Missing file: ${relPath} (${err.code || err.message})`);
        continue;
      }
      const expectedHash = sha256Hex(expectedBuf);
      const diskHash = sha256Hex(diskBuf);
      if (expectedHash !== diskHash) {
        errors.push(`SHA-256 drift in ${relPath}: expected ${expectedHash}, found ${diskHash}`);
      }
    }

    if (errors.length > 0) {
      for (const err of errors) console.error(`DRIFT: ${err}`);
      console.error(`FAIL: ${errors.length} variant drift error(s) detected.`);
      process.exit(1);
    }

    let totalBytes = 0;
    for (const buf of files.values()) totalBytes += buf.length;
    console.log(
      `PASS: All ${expectedPaths.length} variant files match SHA-256 byte-for-byte (${totalBytes} bytes, ${(totalBytes / 1024 / 1024).toFixed(3)} MiB).`
    );
    return;
  }

  // Write mode: cleanly replace variants/ so stale files cannot linger
  await rm(VARIANTS_DIR, { recursive: true, force: true });
  await Promise.all([
    mkdir(join(VARIANTS_DIR, "svg"), { recursive: true }),
    mkdir(join(VARIANTS_DIR, "png"), { recursive: true }),
    mkdir(join(VARIANTS_DIR, "webp"), { recursive: true }),
  ]);

  let svgBytes = 0;
  let pngBytes = 0;
  let webpBytes = 0;
  let manifestBytes = 0;

  for (const relPath of [...files.keys()].sort()) {
    const buf = files.get(relPath);
    await writeFile(join(STYLE_DIR, relPath), buf);
    if (relPath.startsWith("variants/svg/")) svgBytes += buf.length;
    else if (relPath.startsWith("variants/png/")) pngBytes += buf.length;
    else if (relPath.startsWith("variants/webp/")) webpBytes += buf.length;
    else manifestBytes += buf.length;
  }

  const totalBytes = svgBytes + pngBytes + webpBytes + manifestBytes;
  console.log(
    `Built ${files.size} files into styles/command-space-ink/variants/:\n` +
      `  SVG:      ${svgBytes} bytes (${(svgBytes / 1024).toFixed(1)} KB)\n` +
      `  PNG:      ${pngBytes} bytes (${(pngBytes / 1024).toFixed(1)} KB)\n` +
      `  WebP:     ${webpBytes} bytes (${(webpBytes / 1024).toFixed(1)} KB)\n` +
      `  Manifest: ${manifestBytes} bytes (${(manifestBytes / 1024).toFixed(1)} KB)\n` +
      `  TOTAL:    ${totalBytes} bytes (${(totalBytes / 1024 / 1024).toFixed(3)} MiB / ${(totalBytes / 1e6).toFixed(3)} MB)`
  );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
