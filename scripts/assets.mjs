#!/usr/bin/env node
// Verify and record integrity for every file under styles/.
// Proves every published picture directly against its master SVG without running encoders.
//
// Usage:
//   node scripts/assets.mjs [verify] [--json] [--scenes a,b]
//   node scripts/assets.mjs record [--check] [--json]

import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

import {
  CATALOG_VERSION,
  LICENSE,
  SCHEMA_VERSION,
  TONES,
  TONE_SPECS,
  WIDTHS_BY_FORMAT,
  computeCompositedRmsePct,
  formatForScene,
  quantizeAlpha16,
  rasterizeSvgAlpha,
  serializeCanonicalJson,
  sha256Hex,
} from "./build-variants.mjs";
import { decodeIndexedPng4, pngChunks, webpChunks } from "./png.mjs";

const require = createRequire(import.meta.url);
const PAKO_VERSION = require("pako/package.json").version;

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const LEDGER_SCHEMA_VERSION = 1;
export const PIXEL_HASH_SPEC = "sha256(width u32be, height u32be, RGBA8 rows; RGB is 0 where alpha is 0)";
export const SVG_MAX_RMSE_PCT = 0.5;
export const RENDERER_DIFF_MAX_RMSE_PCT = 1.5;

const PNG_FORBIDDEN_PROFILE_CHUNKS = new Set(["iCCP", "cHRM", "gAMA", "cICP", "mDCV", "cLLI"]);
const PNG_ALLOWED_CHUNKS = new Set(["IHDR", "sRGB", "PLTE", "tRNS", "IDAT", "IEND"]);
const TONE_BY_KEY = new Map(TONE_SPECS.map((t) => [t.key, t]));

export function getCurrentBuilder() {
  return {
    librsvg: sharp.versions.rsvg,
    libvips: sharp.versions.vips,
    libwebp: sharp.versions.webp,
    pako: PAKO_VERSION,
    sharp: sharp.versions.sharp,
  };
}

export function computePixelSha256(rgba, width, height) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  const normalized = Buffer.allocUnsafe(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a === 0) {
      normalized[i] = 0;
      normalized[i + 1] = 0;
      normalized[i + 2] = 0;
      normalized[i + 3] = 0;
    } else {
      normalized[i] = rgba[i];
      normalized[i + 1] = rgba[i + 1];
      normalized[i + 2] = rgba[i + 2];
      normalized[i + 3] = a;
    }
  }
  return createHash("sha256").update(header).update(normalized).digest("hex");
}

function computePixelSha256FromAlpha(alpha, width, height, rgb) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  const normalized = Buffer.allocUnsafe(alpha.length * 4);
  const [r, g, b] = rgb;
  for (let i = 0, j = 0; i < alpha.length; i += 1, j += 4) {
    const a = alpha[i];
    if (a === 0) {
      normalized[j] = 0;
      normalized[j + 1] = 0;
      normalized[j + 2] = 0;
      normalized[j + 3] = 0;
    } else {
      normalized[j] = r;
      normalized[j + 1] = g;
      normalized[j + 2] = b;
      normalized[j + 3] = a;
    }
  }
  return createHash("sha256").update(header).update(normalized).digest("hex");
}

function makeFinding(code, severity, path, detail, fix, measured = null) {
  return { code, severity, path, detail, measured, fix };
}

function parseSvgDimensions(svgText) {
  const tagMatch = svgText.match(/<svg\b[^>]*>/);
  if (!tagMatch) return null;
  const tag = tagMatch[0];
  const widthMatch = tag.match(/\bwidth="(\d+(?:\.\d+)?)"/);
  const heightMatch = tag.match(/\bheight="(\d+(?:\.\d+)?)"/);
  const vbMatch = tag.match(/\bviewBox="([^"]+)"/);
  let width = widthMatch ? Number(widthMatch[1]) : null;
  let height = heightMatch ? Number(heightMatch[1]) : null;
  let vbW = null;
  let vbH = null;
  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      vbW = parts[2];
      vbH = parts[3];
    }
  }
  if (width === null) width = vbW;
  if (height === null) height = vbH;
  return { width, height, vbW, vbH };
}

function readPngHeaderDimensions(buf) {
  if (buf.length < 24 || buf[0] !== 137 || buf[1] !== 80 || buf[2] !== 78 || buf[3] !== 71) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function formatNumber(n) {
  return n.toLocaleString("en-US");
}

function compareRasterPixels(rgba, expectedAlpha, toneSpec, width, height, { path, sourcePath, record, builderDiffers }) {
  const totalPixels = width * height;
  const [tr, tg, tb] = toneSpec.rgb;
  let changedPixels = 0;
  let maxAlphaDelta = 0;

  for (let i = 0, j = 0; i < totalPixels; i += 1, j += 4) {
    const aActual = rgba[j + 3];
    const aExpected = expectedAlpha[i];
    const dAlpha = Math.abs(aActual - aExpected);
    const rgbMismatch = aActual > 0 && (rgba[j] !== tr || rgba[j + 1] !== tg || rgba[j + 2] !== tb);
    if (dAlpha > 0 || rgbMismatch) {
      changedPixels += 1;
      if (dAlpha > maxAlphaDelta) maxAlphaDelta = dAlpha;
    }
  }

  if (changedPixels === 0) return null;

  const { visualDiffPct: rmsePct } = computeCompositedRmsePct(
    expectedAlpha,
    rgba,
    true,
    toneSpec.rgb,
    toneSpec.bgRgb
  );
  const measured = { changedPixels, maxAlphaDelta, rmsePct };
  const fromLabel = sourcePath ? ` from ${sourcePath}` : "";

  if (
    builderDiffers &&
    record?.pixelSha256 &&
    computePixelSha256(rgba, width, height) === record.pixelSha256 &&
    rmsePct <= RENDERER_DIFF_MAX_RMSE_PCT
  ) {
    return makeFinding(
      "RENDERER_DIFFERS",
      "warning",
      path,
      `published file matches its recorded pixelSha256, but local SVG renderer differs on ${formatNumber(changedPixels)} of ${formatNumber(totalPixels)} pixels (largest alpha step ${maxAlphaDelta}, RMSE ${rmsePct}%)`,
      "No file change needed if CI on the canonical librsvg version passes",
      measured
    );
  }

  return makeFinding(
    "PIXELS_CHANGED",
    "error",
    path,
    `${formatNumber(changedPixels)} of ${formatNumber(totalPixels)} pixels differ${fromLabel} (largest alpha step ${maxAlphaDelta}, RMSE ${rmsePct}%)`,
    "Restore the file, or run: npm run variants",
    measured
  );
}

export async function checkRaster({
  bytes,
  type,
  tone = "ink",
  width,
  height,
  alpha,
  path = "",
  sourcePath = "",
  record = null,
  builderDiffers = false,
  render = rasterizeSvgAlpha,
  svgWidth = 1448,
  svgHeight = 1086,
}) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const normType =
    type === "png" ? "image/png" : type === "webp" ? "image/webp" : type === "svg" ? "image/svg+xml" : type;

  if (normType === "image/png") {
    const toneSpec = TONE_BY_KEY.get(tone);
    if (!toneSpec) throw new Error(`Unknown tone: ${tone}`);

    let chunks;
    try {
      chunks = pngChunks(buf);
    } catch (err) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `corrupt or truncated PNG (${err.message})`,
        "Restore the file, or run: npm run variants"
      );
    }

    const badCrc = chunks.find((c) => !c.crcOk);
    if (badCrc) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `PNG CRC mismatch in ${badCrc.type} chunk`,
        "Restore the file, or run: npm run variants"
      );
    }

    const ihdr = chunks[0];
    if (!ihdr || ihdr.type !== "IHDR" || ihdr.length !== 13) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        "PNG missing valid IHDR chunk",
        "Restore the file, or run: npm run variants"
      );
    }
    const actualW = ihdr.data.readUInt32BE(0);
    const actualH = ihdr.data.readUInt32BE(4);
    if (actualW !== width || actualH !== height) {
      return makeFinding(
        "DIMENSIONS_CHANGED",
        "error",
        path,
        `PNG dimensions are ${actualW}x${actualH}, expected ${width}x${height}`,
        "Restore the file, or run: npm run variants"
      );
    }

    const forbiddenProfile = chunks.find((c) => PNG_FORBIDDEN_PROFILE_CHUNKS.has(c.type));
    if (forbiddenProfile) {
      return makeFinding(
        "PROFILE_CHANGED",
        "error",
        path,
        `unexpected PNG colour profile chunk ${forbiddenProfile.type} (expected sRGB intent 0 only)`,
        "Rebuild variants with: npm run variants"
      );
    }

    const extraChunk = chunks.find((c) => !PNG_ALLOWED_CHUNKS.has(c.type));
    if (extraChunk) {
      return makeFinding(
        "METADATA_FOUND",
        "error",
        path,
        `unexpected PNG metadata chunk ${extraChunk.type} (${extraChunk.length} bytes)`,
        "Strip metadata and rebuild with: npm run variants"
      );
    }

    const srgbChunks = chunks.filter((c) => c.type === "sRGB");
    const srgbIdx = chunks.findIndex((c) => c.type === "sRGB");
    const plteIdx = chunks.findIndex((c) => c.type === "PLTE");
    if (
      srgbChunks.length !== 1 ||
      srgbChunks[0].length !== 1 ||
      srgbChunks[0].data[0] !== 0 ||
      srgbIdx !== 1 ||
      plteIdx !== 2
    ) {
      return makeFinding(
        "PROFILE_CHANGED",
        "error",
        path,
        "PNG missing canonical sRGB(0) chunk between IHDR and PLTE",
        "Rebuild variants with: npm run variants"
      );
    }

    const types = chunks.map((c) => c.type);
    if (
      types.length < 6 ||
      types[0] !== "IHDR" ||
      types[1] !== "sRGB" ||
      types[2] !== "PLTE" ||
      types[3] !== "tRNS" ||
      types[types.length - 1] !== "IEND" ||
      !types.slice(4, -1).every((t) => t === "IDAT")
    ) {
      return makeFinding(
        "METADATA_FOUND",
        "error",
        path,
        `unexpected PNG chunk sequence [${types.join(", ")}]`,
        "Rebuild variants with: npm run variants"
      );
    }

    let decoded;
    try {
      decoded = decodeIndexedPng4(buf);
    } catch (err) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `PNG decode failed (${err.message})`,
        "Restore the file, or run: npm run variants"
      );
    }

    return compareRasterPixels(decoded.rgba, alpha, toneSpec, width, height, {
      path,
      sourcePath,
      record,
      builderDiffers,
    });
  }

  if (normType === "image/webp") {
    const toneSpec = TONE_BY_KEY.get(tone);
    if (!toneSpec) throw new Error(`Unknown tone: ${tone}`);

    let chunks;
    try {
      chunks = webpChunks(buf);
    } catch (err) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `corrupt or truncated WebP (${err.message})`,
        "Restore the file, or run: npm run variants"
      );
    }

    if (chunks.some((c) => c.type === "ICCP")) {
      return makeFinding(
        "PROFILE_CHANGED",
        "error",
        path,
        "unexpected WebP ICCP colour profile chunk (sRGB default requires no profile chunk)",
        "Rebuild variants with: npm run variants"
      );
    }

    const metaChunk = chunks.find((c) => c.type === "EXIF" || c.type === "XMP ");
    if (metaChunk) {
      return makeFinding(
        "METADATA_FOUND",
        "error",
        path,
        `unexpected WebP metadata chunk ${metaChunk.type.trim()} (${metaChunk.length} bytes)`,
        "Strip metadata and rebuild with: npm run variants"
      );
    }

    if (chunks.length !== 1 || chunks[0].type !== "VP8L") {
      return makeFinding(
        "METADATA_FOUND",
        "error",
        path,
        `unexpected WebP chunk sequence [${chunks.map((c) => c.type.trim()).join(", ")}] (expected single VP8L chunk)`,
        "Rebuild variants with: npm run variants"
      );
    }

    let decoded;
    try {
      decoded = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    } catch (err) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `WebP decode failed (${err.message})`,
        "Restore the file, or run: npm run variants"
      );
    }

    if (decoded.info.width !== width || decoded.info.height !== height) {
      return makeFinding(
        "DIMENSIONS_CHANGED",
        "error",
        path,
        `WebP dimensions are ${decoded.info.width}x${decoded.info.height}, expected ${width}x${height}`,
        "Restore the file, or run: npm run variants"
      );
    }

    return compareRasterPixels(decoded.data, alpha, toneSpec, width, height, {
      path,
      sourcePath,
      record,
      builderDiffers,
    });
  }

  if (normType === "image/svg+xml") {
    const svgText = buf.toString("utf8");
    const forbiddenTag = svgText.match(/<(image|script|foreignObject|metadata)\b/i);
    if (forbiddenTag) {
      return makeFinding(
        "METADATA_FOUND",
        "error",
        path,
        `unexpected <${forbiddenTag[1]}> element in delivery SVG`,
        "Rebuild variants with: npm run variants"
      );
    }

    const dims = parseSvgDimensions(svgText);
    if (!dims || dims.width !== svgWidth || dims.height !== svgHeight || dims.vbW !== svgWidth || dims.vbH !== svgHeight) {
      return makeFinding(
        "DIMENSIONS_CHANGED",
        "error",
        path,
        `delivery SVG dimensions are ${dims ? `${dims.width}x${dims.height} (viewBox ${dims.vbW}x${dims.vbH})` : "unreadable"}, expected ${svgWidth}x${svgHeight}`,
        "Restore the file, or run: npm run variants"
      );
    }

    let deliveryAlpha;
    try {
      deliveryAlpha = await render(svgText, width, height);
    } catch (err) {
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `delivery SVG rasterization failed (${err.message})`,
        "Restore the file, or run: npm run variants"
      );
    }

    let changedPixels = 0;
    let maxAlphaDelta = 0;
    for (let i = 0; i < alpha.length; i += 1) {
      const d = Math.abs(deliveryAlpha[i] - alpha[i]);
      if (d > 0) {
        changedPixels += 1;
        if (d > maxAlphaDelta) maxAlphaDelta = d;
      }
    }

    const { visualDiffPct: rmsePct } = computeCompositedRmsePct(
      alpha,
      deliveryAlpha,
      false,
      TONE_SPECS[0].rgb,
      TONE_SPECS[0].bgRgb
    );

    if (rmsePct > SVG_MAX_RMSE_PCT) {
      const fromLabel = sourcePath ? ` from ${sourcePath}` : "";
      return makeFinding(
        "PIXELS_CHANGED",
        "error",
        path,
        `delivery SVG differs${fromLabel} at ${width}x${height} (RMSE ${rmsePct}% > ${SVG_MAX_RMSE_PCT}%, ${formatNumber(changedPixels)} of ${formatNumber(alpha.length)} pixels, largest alpha step ${maxAlphaDelta})`,
        "Restore the file, or run: npm run variants",
        { changedPixels, maxAlphaDelta, rmsePct }
      );
    }

    return null;
  }

  throw new Error(`Unsupported raster type: ${type}`);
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

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
    }
  };
  const workers = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: workers }, worker));
  return results;
}

function mimeForStylePath(relPath) {
  if (relPath.endsWith(".svg")) return "image/svg+xml";
  if (relPath.endsWith(".png")) return "image/png";
  if (relPath.endsWith(".webp")) return "image/webp";
  if (relPath.endsWith(".json")) return "application/json";
  if (relPath.endsWith(".mjs") || relPath.endsWith(".js")) return "text/javascript";
  if (relPath.endsWith(".ts") || relPath.endsWith(".tsx")) return "text/typescript";
  if (relPath.endsWith(".md")) return "text/markdown";
  return "application/octet-stream";
}

function roleForStylePath(relPath) {
  if (relPath.startsWith("command-space-ink/artwork/")) return "master";
  if (relPath.startsWith("command-space-filled/archive/") && relPath.endsWith(".svg")) return "master";
  if (relPath.startsWith("interface-studies/") && relPath.endsWith(".svg")) return "master";
  if (relPath.startsWith("command-space-ink/variants/manifest.json")) return "record";
  if (relPath.startsWith("command-space-ink/variants/")) return "variant";
  if (relPath.includes("/animation/topology/")) return "topology";
  if (relPath.includes("/animation/stories/")) return "story";
  if (relPath.endsWith(".md")) return "doc";
  if (relPath.endsWith(".json")) return "record";
  return "source";
}

function sortFindings(findings) {
  return findings.sort((a, b) => a.path.localeCompare(b.path) || a.code.localeCompare(b.code));
}

function makeUsageError(message) {
  const err = new Error(message);
  err.code = "ERR_USAGE";
  return err;
}

export async function verifyAssets({
  root = REPO_ROOT,
  scenes = null,
  render = rasterizeSvgAlpha,
  builder = getCurrentBuilder(),
  concurrency = 4,
} = {}) {
  const stylesDir = join(root, "styles");
  const inkDir = join(stylesDir, "command-space-ink");
  const ledgerPath = join(stylesDir, "integrity.json");
  const findings = [];
  let checkedFiles = 0;
  let checkedPictures = 0;
  let checkedPixels = 0;

  const catalog = JSON.parse(await readFile(join(inkDir, "catalog.json"), "utf8"));
  const provenance = JSON.parse(await readFile(join(inkDir, "provenance.json"), "utf8"));
  const allSceneNames = Object.keys(catalog).sort();

  let targetScenes = allSceneNames;
  if (scenes !== null) {
    const requested = Array.isArray(scenes) ? scenes : [scenes];
    if (requested.length === 0) throw makeUsageError("Empty scene list.");
    for (const s of requested) {
      if (!Object.prototype.hasOwnProperty.call(catalog, s)) {
        throw makeUsageError(`Unknown scene: "${s}". Allowed scenes: ${allSceneNames.join(", ")}`);
      }
    }
    targetScenes = [...new Set(requested)].sort();
  }

  // 1. Load and validate styles/integrity.json
  let ledger = null;
  let ledgerRaw = null;
  try {
    ledgerRaw = await readFile(ledgerPath, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") {
      findings.push(
        makeFinding(
          "MISSING_FILE",
          "error",
          "integrity.json",
          "styles/integrity.json does not exist",
          "Generate the ledger with: node scripts/assets.mjs record"
        )
      );
    } else {
      throw err;
    }
  }
  if (ledgerRaw !== null) {
    try {
      ledger = JSON.parse(ledgerRaw);
      if (ledger?.schemaVersion !== LEDGER_SCHEMA_VERSION || !ledger?.files || typeof ledger.files !== "object") {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            "integrity.json",
            "styles/integrity.json has an invalid schema",
            "Regenerate the ledger with: node scripts/assets.mjs record"
          )
        );
      } else if (ledgerRaw !== serializeCanonicalJson(ledger)) {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            "integrity.json",
            "styles/integrity.json is not in canonical key order",
            "Regenerate the ledger with: node scripts/assets.mjs record"
          )
        );
      }
    } catch (err) {
      findings.push(
        makeFinding(
          "MANIFEST_DRIFT",
          "error",
          "integrity.json",
          `styles/integrity.json is not valid JSON (${err.message})`,
          "Regenerate the ledger with: node scripts/assets.mjs record"
        )
      );
    }
  }

  const ledgerFiles = ledger?.files && typeof ledger.files === "object" ? ledger.files : {};
  const builderDiffers = Boolean(ledger?.builder?.librsvg && ledger.builder.librsvg !== builder.librsvg);

  // 2. Load and validate variants/manifest.json
  let manifest = null;
  const manifestRelStyle = "command-space-ink/variants/manifest.json";
  try {
    const manifestRaw = await readFile(join(stylesDir, manifestRelStyle), "utf8");
    manifest = JSON.parse(manifestRaw);
    if (manifestRaw !== serializeCanonicalJson(manifest)) {
      findings.push(
        makeFinding(
          "MANIFEST_DRIFT",
          "error",
          manifestRelStyle,
          "variants/manifest.json is not in canonical key order",
          "Rebuild variants with: npm run variants"
        )
      );
    }
    if (
      manifest.schemaVersion !== SCHEMA_VERSION ||
      manifest.catalogVersion !== CATALOG_VERSION ||
      manifest.license !== LICENSE
    ) {
      findings.push(
        makeFinding(
          "MANIFEST_DRIFT",
          "error",
          manifestRelStyle,
          "variants/manifest.json header metadata disagrees with build-variants constants",
          "Rebuild variants with: npm run variants"
        )
      );
    }
  } catch (err) {
    findings.push(
      makeFinding(
        err.code === "ENOENT" ? "MISSING_FILE" : "MANIFEST_DRIFT",
        "error",
        manifestRelStyle,
        `variants/manifest.json could not be read (${err.message})`,
        "Rebuild variants with: npm run variants"
      )
    );
  }

  // 3. Check full disk vs ledger file list (when not filtering to a scene subset)
  const diskStyleFiles = (await listFilesRecursive(stylesDir, stylesDir)).filter((f) => f !== "integrity.json");
  const diskSet = new Set(diskStyleFiles);
  const ledgerKeySet = new Set(Object.keys(ledgerFiles));

  if (scenes === null) {
    for (const rel of diskStyleFiles) {
      if (ledger && !ledgerKeySet.has(rel)) {
        findings.push(
          makeFinding(
            "NOT_RECORDED",
            "error",
            rel,
            "file exists under styles/ but has no record in styles/integrity.json",
            "Remove the unexpected file, or run: node scripts/assets.mjs record"
          )
        );
      }
    }
    for (const rel of [...ledgerKeySet].sort()) {
      if (!diskSet.has(rel)) {
        findings.push(
          makeFinding(
            "MISSING_FILE",
            "error",
            rel,
            "file is recorded in styles/integrity.json but is missing from disk",
            "Restore the file from git, or run: npm run variants"
          )
        );
      }
    }

    if (manifest?.assets) {
      const manifestScenes = Object.keys(manifest.assets).sort();
      if (JSON.stringify(manifestScenes) !== JSON.stringify(allSceneNames)) {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            manifestRelStyle,
            "variants/manifest.json scene list disagrees with catalog.json",
            "Rebuild variants with: npm run variants"
          )
        );
      }
    }
    const provScenes = Object.keys(provenance.assets || {}).sort();
    if (JSON.stringify(provScenes) !== JSON.stringify(allSceneNames)) {
      findings.push(
        makeFinding(
          "SOURCE_CHANGED",
          "error",
          "command-space-ink/provenance.json",
          "provenance.json scene list disagrees with catalog.json",
          "Restore catalog.json or provenance.json"
        )
      );
    }
  }

  // Track files verified during scene verification so the non-scene pass does not double-check them.
  const handledFiles = new Set();

  // 4. Verify each scene (bounded concurrency <= 4, sequential one decoded image at a time per scene)
  const boundedConcurrency = Math.max(1, Math.min(4, concurrency));
  await runPool(targetScenes, boundedConcurrency, async (name) => {
    const catEntry = catalog[name];
    const provEntry = provenance.assets?.[name];
    const manEntry = manifest?.assets?.[name];
    const format = formatForScene(name);
    const widths = WIDTHS_BY_FORMAT[format];
    const largestWidth = widths[widths.length - 1];

    const masterSvgRel = `command-space-ink/${catEntry.src}`;
    const masterPngRel = `command-space-ink/${catEntry.rasterSrc}`;
    handledFiles.add(masterSvgRel);
    handledFiles.add(masterPngRel);

    if (!provEntry || provEntry.svg !== catEntry.src || provEntry.rasterSource !== catEntry.rasterSrc) {
      findings.push(
        makeFinding(
          "SOURCE_CHANGED",
          "error",
          masterSvgRel,
          `catalog.json and provenance.json disagree on master paths for scene "${name}"`,
          "Restore catalog.json and provenance.json"
        )
      );
    }

    // Master SVG
    let masterSvgBuf = null;
    let masterSvgSha = null;
    try {
      masterSvgBuf = await readFile(join(stylesDir, masterSvgRel));
      checkedFiles += 1;
      masterSvgSha = sha256Hex(masterSvgBuf);
    } catch (err) {
      if (err.code === "ENOENT") {
        if (scenes !== null || !ledgerKeySet.has(masterSvgRel)) {
          findings.push(
            makeFinding("MISSING_FILE", "error", masterSvgRel, "master SVG is missing", "Restore the file from git")
          );
        }
      } else {
        throw err;
      }
    }

    if (masterSvgBuf) {
      const ledgerMasterSvg = ledgerFiles[masterSvgRel];
      const provMismatch = provEntry && masterSvgSha !== provEntry.sha256;
      const ledgerMismatch =
        ledgerMasterSvg && (masterSvgSha !== ledgerMasterSvg.sha256 || masterSvgBuf.length !== ledgerMasterSvg.bytes);
      if (provMismatch || ledgerMismatch) {
        findings.push(
          makeFinding(
            "SOURCE_CHANGED",
            "error",
            masterSvgRel,
            provMismatch
              ? `master SVG SHA-256 differs from provenance.json (expected ${provEntry.sha256.slice(0, 12)}, got ${masterSvgSha.slice(0, 12)})`
              : `master SVG differs from styles/integrity.json (expected ${ledgerMasterSvg.sha256.slice(0, 12)}, got ${masterSvgSha.slice(0, 12)})`,
            "Restore the untouched master SVG from git"
          )
        );
      }
      const dims = parseSvgDimensions(masterSvgBuf.toString("utf8"));
      if (!dims || dims.width !== catEntry.width || dims.height !== catEntry.height) {
        findings.push(
          makeFinding(
            "DIMENSIONS_CHANGED",
            "error",
            masterSvgRel,
            `master SVG dimensions differ from catalog (${catEntry.width}x${catEntry.height})`,
            "Restore the untouched master SVG from git"
          )
        );
      }
      if (manEntry && (manEntry.sourceSvgSha256 !== masterSvgSha || manEntry.sourceSvgBytes !== masterSvgBuf.length)) {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            manifestRelStyle,
            `variants/manifest.json sourceSvg record for "${name}" disagrees with master SVG`,
            "Rebuild variants with: npm run variants"
          )
        );
      }
    }

    // Master PNG
    let masterPngBuf = null;
    try {
      masterPngBuf = await readFile(join(stylesDir, masterPngRel));
      checkedFiles += 1;
      const masterPngSha = sha256Hex(masterPngBuf);
      const ledgerMasterPng = ledgerFiles[masterPngRel];
      const provMismatch = provEntry && masterPngSha !== provEntry.rasterSha256;
      const ledgerMismatch =
        ledgerMasterPng && (masterPngSha !== ledgerMasterPng.sha256 || masterPngBuf.length !== ledgerMasterPng.bytes);
      if (provMismatch || ledgerMismatch) {
        findings.push(
          makeFinding(
            "SOURCE_CHANGED",
            "error",
            masterPngRel,
            provMismatch
              ? `master PNG SHA-256 differs from provenance.json (expected ${provEntry.rasterSha256.slice(0, 12)}, got ${masterPngSha.slice(0, 12)})`
              : `master PNG differs from styles/integrity.json (expected ${ledgerMasterPng.sha256.slice(0, 12)}, got ${masterPngSha.slice(0, 12)})`,
            "Restore the untouched master PNG from git"
          )
        );
      }
      const pngDims = readPngHeaderDimensions(masterPngBuf);
      if (!pngDims || pngDims.width !== catEntry.width || pngDims.height !== catEntry.height) {
        findings.push(
          makeFinding(
            "DIMENSIONS_CHANGED",
            "error",
            masterPngRel,
            `master PNG dimensions differ from catalog (${catEntry.width}x${catEntry.height})`,
            "Restore the untouched master PNG from git"
          )
        );
      }
      if (manEntry && (manEntry.sourcePngSha256 !== masterPngSha || manEntry.sourcePngBytes !== masterPngBuf.length)) {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            manifestRelStyle,
            `variants/manifest.json sourcePng record for "${name}" disagrees with master PNG`,
            "Rebuild variants with: npm run variants"
          )
        );
      }
    } catch (err) {
      if (err.code === "ENOENT") {
        if (scenes !== null || !ledgerKeySet.has(masterPngRel)) {
          findings.push(
            makeFinding("MISSING_FILE", "error", masterPngRel, "master PNG is missing", "Restore the file from git")
          );
        }
      } else {
        throw err;
      }
    }

    // Topology file
    const topologyRel = `command-space-ink/animation/topology/${name}.json`;
    handledFiles.add(topologyRel);
    try {
      const topoBuf = await readFile(join(stylesDir, topologyRel));
      checkedFiles += 1;
      const topoSha = sha256Hex(topoBuf);
      const ledgerTopo = ledgerFiles[topologyRel];
      if (ledgerTopo) {
        if (topoSha !== ledgerTopo.sha256 || topoBuf.length !== ledgerTopo.bytes) {
          findings.push(
            makeFinding(
              "BYTES_CHANGED",
              "error",
              topologyRel,
              `topology file differs from styles/integrity.json (expected ${ledgerTopo.sha256.slice(0, 12)}, got ${topoSha.slice(0, 12)})`,
              "Restore the topology file, or re-analyze and run: node scripts/assets.mjs record"
            )
          );
        }
        if (masterSvgSha && (ledgerTopo.from !== masterSvgRel || ledgerTopo.fromSha256 !== masterSvgSha)) {
          findings.push(
            makeFinding(
              "MANIFEST_DRIFT",
              "error",
              topologyRel,
              `topology ledger fromSha256 does not match master SVG ${masterSvgRel}`,
              "Re-analyze topology from the current master SVG and run: node scripts/assets.mjs record"
            )
          );
        }
      }
      const topoJson = JSON.parse(topoBuf.toString("utf8"));
      if (topoJson.src !== catEntry.src) {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            topologyRel,
            `topology src "${topoJson.src}" disagrees with catalog "${catEntry.src}"`,
            "Re-analyze topology from the current master SVG"
          )
        );
      }
    } catch (err) {
      if (err.code === "ENOENT") {
        if (scenes !== null || !ledgerKeySet.has(topologyRel)) {
          findings.push(
            makeFinding("MISSING_FILE", "error", topologyRel, "topology file is missing", "Restore the file from git")
          );
        }
      } else {
        findings.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            topologyRel,
            `topology file could not be parsed (${err.message})`,
            "Restore the topology file from git"
          )
        );
      }
    }

    // Story file (only needed when running with --scenes filter; otherwise handled in non-scene pass)
    const storyRel = `command-space-ink/animation/stories/${name}.mjs`;
    if (scenes !== null) {
      handledFiles.add(storyRel);
      try {
        const storyBuf = await readFile(join(stylesDir, storyRel));
        checkedFiles += 1;
        const ledgerStory = ledgerFiles[storyRel];
        if (ledgerStory && (sha256Hex(storyBuf) !== ledgerStory.sha256 || storyBuf.length !== ledgerStory.bytes)) {
          findings.push(
            makeFinding(
              "BYTES_CHANGED",
              "error",
              storyRel,
              "story module differs from styles/integrity.json",
              "Restore the file, or run: node scripts/assets.mjs record"
            )
          );
        }
      } catch (err) {
        if (err.code === "ENOENT") {
          findings.push(
            makeFinding("MISSING_FILE", "error", storyRel, "story module is missing", "Restore the file from git")
          );
        } else {
          throw err;
        }
      }
    }

    if (!masterSvgBuf) return;
    const masterSvgText = masterSvgBuf.toString("utf8");

    // Rasterize master SVG once per needed width; keep raw alpha for delivery SVG checks
    const masterRawAlphaByWidth = new Map();

    // 4a. Check all PNG and WebP variants per width (sequentially: one decoded image per task)
    for (const width of widths) {
      const height = (width * 3) / 4;
      const rawAlpha = await render(masterSvgText, width, height);
      masterRawAlphaByWidth.set(width, rawAlpha);
      const { quantized } = quantizeAlpha16(rawAlpha);

      for (const ext of ["png", "webp"]) {
        const mime = ext === "png" ? "image/png" : "image/webp";
        for (const toneSpec of TONE_SPECS) {
          const relInStyle = `variants/${ext}/${name}-${width}w${toneSpec.suffix}.${ext}`;
          const styleRel = `command-space-ink/${relInStyle}`;
          handledFiles.add(styleRel);

          let buf;
          try {
            buf = await readFile(join(stylesDir, styleRel));
            checkedFiles += 1;
          } catch (err) {
            if (err.code === "ENOENT") {
              if (scenes !== null || !ledgerKeySet.has(styleRel)) {
                findings.push(
                  makeFinding(
                    "MISSING_FILE",
                    "error",
                    styleRel,
                    "published variant file is missing",
                    "Restore the file, or run: npm run variants"
                  )
                );
              }
              continue;
            }
            throw err;
          }

          const ledgerRow = ledgerFiles[styleRel];
          const manRow = manEntry?.raster?.[ext]?.find((r) => r.path === relInStyle);

          const rasterFinding = await checkRaster({
            bytes: buf,
            type: mime,
            tone: toneSpec.key,
            width,
            height,
            alpha: quantized,
            path: styleRel,
            sourcePath: catEntry.src,
            record: ledgerRow,
            builderDiffers,
          });
          checkedPictures += 1;
          checkedPixels += width * height;

          if (rasterFinding) {
            findings.push(rasterFinding);
          }

          if (!rasterFinding || rasterFinding.severity === "warning") {
            const actualSha = sha256Hex(buf);
            if (ledgerRow && (actualSha !== ledgerRow.sha256 || buf.length !== ledgerRow.bytes)) {
              findings.push(
                makeFinding(
                  "BYTES_CHANGED",
                  "error",
                  styleRel,
                  `encoded bytes differ from styles/integrity.json (${buf.length} vs ${ledgerRow.bytes} bytes), decoded pixels match`,
                  "Restore the file, or run: npm run variants"
                )
              );
            }
            if (ledgerRow && (ledgerRow.from !== masterSvgRel || ledgerRow.fromSha256 !== masterSvgSha)) {
              findings.push(
                makeFinding(
                  "MANIFEST_DRIFT",
                  "error",
                  styleRel,
                  `styles/integrity.json source link disagrees with master SVG ${masterSvgRel}`,
                  "Run: node scripts/assets.mjs record"
                )
              );
            }
            if (!rasterFinding && ledgerRow?.pixelSha256) {
              const expectedPixelSha = computePixelSha256FromAlpha(quantized, width, height, toneSpec.rgb);
              if (expectedPixelSha !== ledgerRow.pixelSha256) {
                findings.push(
                  makeFinding(
                    "MANIFEST_DRIFT",
                    "error",
                    styleRel,
                    "styles/integrity.json pixelSha256 disagrees with verified pixels",
                    "Run: node scripts/assets.mjs record"
                  )
                );
              }
            }
            if (!manRow || manRow.sha256 !== actualSha || manRow.bytes !== buf.length || manRow.width !== width || manRow.height !== height || manRow.tone !== toneSpec.key) {
              findings.push(
                makeFinding(
                  "MANIFEST_DRIFT",
                  "error",
                  manifestRelStyle,
                  `variants/manifest.json entry for ${relInStyle} disagrees with disk`,
                  "Rebuild variants with: npm run variants"
                )
              );
            }
          }
        }
      }
    }

    // 4b. Check delivery SVG at 448 px and at the largest published width
    const deliveryRelInStyle = `variants/svg/${basename(catEntry.src)}`;
    const deliveryStyleRel = `command-space-ink/${deliveryRelInStyle}`;
    handledFiles.add(deliveryStyleRel);
    let deliveryBuf = null;
    try {
      deliveryBuf = await readFile(join(stylesDir, deliveryStyleRel));
      checkedFiles += 1;
    } catch (err) {
      if (err.code === "ENOENT") {
        if (scenes !== null || !ledgerKeySet.has(deliveryStyleRel)) {
          findings.push(
            makeFinding(
              "MISSING_FILE",
              "error",
              deliveryStyleRel,
              "delivery SVG is missing",
              "Restore the file, or run: npm run variants"
            )
          );
        }
      } else {
        throw err;
      }
    }

    if (deliveryBuf) {
      const svgCheckWidths = largestWidth === 448 ? [448] : [448, largestWidth];
      let svgError = null;
      for (const w of svgCheckWidths) {
        const h = (w * 3) / 4;
        let masterAlpha = masterRawAlphaByWidth.get(w);
        if (!masterAlpha) {
          masterAlpha = await render(masterSvgText, w, h);
          masterRawAlphaByWidth.set(w, masterAlpha);
        }
        const f = await checkRaster({
          bytes: deliveryBuf,
          type: "image/svg+xml",
          width: w,
          height: h,
          alpha: masterAlpha,
          path: deliveryStyleRel,
          sourcePath: catEntry.src,
          render,
          svgWidth: catEntry.width,
          svgHeight: catEntry.height,
        });
        checkedPixels += w * h;
        if (f) {
          svgError = f;
          break;
        }
      }
      checkedPictures += 1;

      if (svgError) {
        findings.push(svgError);
      } else {
        const actualSha = sha256Hex(deliveryBuf);
        const ledgerRow = ledgerFiles[deliveryStyleRel];
        if (ledgerRow && (actualSha !== ledgerRow.sha256 || deliveryBuf.length !== ledgerRow.bytes)) {
          findings.push(
            makeFinding(
              "BYTES_CHANGED",
              "error",
              deliveryStyleRel,
              `encoded bytes differ from styles/integrity.json (${deliveryBuf.length} vs ${ledgerRow.bytes} bytes), rendered pixels match`,
              "Restore the file, or run: npm run variants"
            )
          );
        }
        if (ledgerRow && (ledgerRow.from !== masterSvgRel || ledgerRow.fromSha256 !== masterSvgSha)) {
          findings.push(
            makeFinding(
              "MANIFEST_DRIFT",
              "error",
              deliveryStyleRel,
              `styles/integrity.json source link disagrees with master SVG ${masterSvgRel}`,
              "Run: node scripts/assets.mjs record"
            )
          );
        }
        const manSvg = manEntry?.svg;
        if (!manSvg || manSvg.path !== deliveryRelInStyle || manSvg.sha256 !== actualSha || manSvg.bytes !== deliveryBuf.length) {
          findings.push(
            makeFinding(
              "MANIFEST_DRIFT",
              "error",
              manifestRelStyle,
              `variants/manifest.json SVG entry for "${name}" disagrees with disk`,
              "Rebuild variants with: npm run variants"
            )
          );
        }
      }
    }
  });

  // 5. Verify all remaining files under styles/ (when not filtering by scenes)
  if (scenes === null) {
    for (const rel of diskStyleFiles) {
      if (handledFiles.has(rel)) continue;
      const buf = await readFile(join(stylesDir, rel));
      checkedFiles += 1;
      const ledgerRow = ledgerFiles[rel];
      if (!ledgerRow) continue; // Already reported as NOT_RECORDED above
      const actualSha = sha256Hex(buf);
      const role = roleForStylePath(rel);

      if (actualSha !== ledgerRow.sha256 || buf.length !== ledgerRow.bytes) {
        findings.push(
          makeFinding(
            role === "master" ? "SOURCE_CHANGED" : "BYTES_CHANGED",
            "error",
            rel,
            `${role} file differs from styles/integrity.json (expected ${ledgerRow.sha256.slice(0, 12)}, got ${actualSha.slice(0, 12)})`,
            role === "master"
              ? "Restore the untouched master file from git"
              : "Restore the file, or run: node scripts/assets.mjs record"
          )
        );
      }

      if (rel.endsWith(".svg") && ledgerRow.width && ledgerRow.height) {
        const dims = parseSvgDimensions(buf.toString("utf8"));
        if (!dims || dims.width !== ledgerRow.width || dims.height !== ledgerRow.height) {
          findings.push(
            makeFinding(
              "DIMENSIONS_CHANGED",
              "error",
              rel,
              `SVG dimensions differ from ledger (${ledgerRow.width}x${ledgerRow.height})`,
              "Restore the file from git"
            )
          );
        }
      }
    }
  }

  sortFindings(findings);
  const ok = findings.every((f) => f.severity !== "error");

  return {
    ok,
    builder,
    checked: {
      files: checkedFiles,
      pictures: checkedPictures,
      pixels: checkedPixels,
    },
    findings,
  };
}

export async function recordAssets({
  root = REPO_ROOT,
  check = false,
  render = rasterizeSvgAlpha,
  builder = getCurrentBuilder(),
  concurrency = 4,
} = {}) {
  const stylesDir = join(root, "styles");
  const inkDir = join(stylesDir, "command-space-ink");
  const ledgerPath = join(stylesDir, "integrity.json");

  const catalog = JSON.parse(await readFile(join(inkDir, "catalog.json"), "utf8"));
  const provenance = JSON.parse(await readFile(join(inkDir, "provenance.json"), "utf8"));
  const manifestRaw = await readFile(join(inkDir, "variants/manifest.json"), "utf8");
  const manifest = JSON.parse(manifestRaw);

  if (manifestRaw !== serializeCanonicalJson(manifest)) {
    throw new Error("Refusing to record: variants/manifest.json is not canonical. Run: npm run variants");
  }

  const sceneNames = Object.keys(catalog).sort();
  if (JSON.stringify(Object.keys(provenance.assets || {}).sort()) !== JSON.stringify(sceneNames)) {
    throw new Error("Refusing to record: provenance.json scene list disagrees with catalog.json");
  }

  // Run pixel & source proof before recording; never write a ledger over broken masters or pictures.
  const precheckErrors = [];
  const masterSvgShaByScene = new Map();
  const masterSvgRelByScene = new Map();
  const pixelShaByVariant = new Map();
  const variantMetaByPath = new Map();

  const boundedConcurrency = Math.max(1, Math.min(4, concurrency));
  await runPool(sceneNames, boundedConcurrency, async (name) => {
    const catEntry = catalog[name];
    const provEntry = provenance.assets[name];
    const manEntry = manifest.assets?.[name];
    const format = formatForScene(name);
    const widths = WIDTHS_BY_FORMAT[format];
    const largestWidth = widths[widths.length - 1];

    const masterSvgRel = `command-space-ink/${catEntry.src}`;
    const masterPngRel = `command-space-ink/${catEntry.rasterSrc}`;
    masterSvgRelByScene.set(name, masterSvgRel);

    const [masterSvgBuf, masterPngBuf] = await Promise.all([
      readFile(join(stylesDir, masterSvgRel)),
      readFile(join(stylesDir, masterPngRel)),
    ]);
    const masterSvgSha = sha256Hex(masterSvgBuf);
    const masterPngSha = sha256Hex(masterPngBuf);
    masterSvgShaByScene.set(name, masterSvgSha);

    if (catEntry.src !== provEntry.svg || masterSvgSha !== provEntry.sha256) {
      precheckErrors.push(
        makeFinding(
          "SOURCE_CHANGED",
          "error",
          masterSvgRel,
          "master SVG differs from provenance.json",
          "Restore the untouched master SVG from git"
        )
      );
      return;
    }
    if (catEntry.rasterSrc !== provEntry.rasterSource || masterPngSha !== provEntry.rasterSha256) {
      precheckErrors.push(
        makeFinding(
          "SOURCE_CHANGED",
          "error",
          masterPngRel,
          "master PNG differs from provenance.json",
          "Restore the untouched master PNG from git"
        )
      );
      return;
    }

    const topoRel = `command-space-ink/animation/topology/${name}.json`;
    const topoJson = JSON.parse(await readFile(join(stylesDir, topoRel), "utf8"));
    if (topoJson.src !== catEntry.src) {
      precheckErrors.push(
        makeFinding(
          "MANIFEST_DRIFT",
          "error",
          topoRel,
          `topology src "${topoJson.src}" disagrees with catalog "${catEntry.src}"`,
          "Re-analyze topology from the current master SVG"
        )
      );
    }

    const masterSvgText = masterSvgBuf.toString("utf8");
    const masterRawAlphaByWidth = new Map();

    for (const width of widths) {
      const height = (width * 3) / 4;
      const rawAlpha = await render(masterSvgText, width, height);
      masterRawAlphaByWidth.set(width, rawAlpha);
      const { quantized } = quantizeAlpha16(rawAlpha);

      for (const ext of ["png", "webp"]) {
        const mime = ext === "png" ? "image/png" : "image/webp";
        for (const toneSpec of TONE_SPECS) {
          const relInStyle = `variants/${ext}/${name}-${width}w${toneSpec.suffix}.${ext}`;
          const styleRel = `command-space-ink/${relInStyle}`;
          let buf;
          try {
            buf = await readFile(join(stylesDir, styleRel));
          } catch (err) {
            if (err.code === "ENOENT") {
              precheckErrors.push(
                makeFinding(
                  "MISSING_FILE",
                  "error",
                  styleRel,
                  "published variant file is missing",
                  "Restore the file, or run: npm run variants"
                )
              );
              continue;
            }
            throw err;
          }
          const f = await checkRaster({
            bytes: buf,
            type: mime,
            tone: toneSpec.key,
            width,
            height,
            alpha: quantized,
            path: styleRel,
            sourcePath: catEntry.src,
          });
          if (f) {
            precheckErrors.push(f);
            continue;
          }
          const actualSha = sha256Hex(buf);
          const manRow = manEntry?.raster?.[ext]?.find((r) => r.path === relInStyle);
          if (!manRow || manRow.sha256 !== actualSha || manRow.bytes !== buf.length) {
            precheckErrors.push(
              makeFinding(
                "MANIFEST_DRIFT",
                "error",
                "command-space-ink/variants/manifest.json",
                `manifest entry for ${relInStyle} disagrees with disk`,
                "Rebuild variants with: npm run variants"
              )
            );
            continue;
          }
          pixelShaByVariant.set(styleRel, computePixelSha256FromAlpha(quantized, width, height, toneSpec.rgb));
          variantMetaByPath.set(styleRel, {
            width,
            height,
            color: "srgb",
            from: masterSvgRel,
            fromSha256: masterSvgSha,
          });
        }
      }
    }

    // Delivery SVG
    const deliveryRelInStyle = `variants/svg/${basename(catEntry.src)}`;
    const deliveryStyleRel = `command-space-ink/${deliveryRelInStyle}`;
    let deliveryBuf;
    try {
      deliveryBuf = await readFile(join(stylesDir, deliveryStyleRel));
    } catch (err) {
      if (err.code === "ENOENT") {
        precheckErrors.push(
          makeFinding(
            "MISSING_FILE",
            "error",
            deliveryStyleRel,
            "delivery SVG is missing",
            "Restore the file, or run: npm run variants"
          )
        );
        return;
      }
      throw err;
    }
    const svgCheckWidths = largestWidth === 448 ? [448] : [448, largestWidth];
    let svgBad = false;
    for (const w of svgCheckWidths) {
      const h = (w * 3) / 4;
      let masterAlpha = masterRawAlphaByWidth.get(w);
      if (!masterAlpha) {
        masterAlpha = await render(masterSvgText, w, h);
        masterRawAlphaByWidth.set(w, masterAlpha);
      }
      const f = await checkRaster({
        bytes: deliveryBuf,
        type: "image/svg+xml",
        width: w,
        height: h,
        alpha: masterAlpha,
        path: deliveryStyleRel,
        sourcePath: catEntry.src,
        render,
        svgWidth: catEntry.width,
        svgHeight: catEntry.height,
      });
      if (f) {
        precheckErrors.push(f);
        svgBad = true;
        break;
      }
    }
    if (!svgBad) {
      const actualSha = sha256Hex(deliveryBuf);
      if (!manEntry?.svg || manEntry.svg.sha256 !== actualSha || manEntry.svg.bytes !== deliveryBuf.length) {
        precheckErrors.push(
          makeFinding(
            "MANIFEST_DRIFT",
            "error",
            "command-space-ink/variants/manifest.json",
            `manifest SVG entry for "${name}" disagrees with disk`,
            "Rebuild variants with: npm run variants"
          )
        );
      } else {
        variantMetaByPath.set(deliveryStyleRel, {
          width: catEntry.width,
          height: catEntry.height,
          color: "currentColor",
          from: masterSvgRel,
          fromSha256: masterSvgSha,
        });
      }
    }
  });

  if (precheckErrors.length > 0) {
    sortFindings(precheckErrors);
    const first = precheckErrors[0];
    const err = new Error(
      `Refusing to write styles/integrity.json: ${precheckErrors.length} verification error(s), starting with ${first.code} ${first.path}: ${first.detail}`
    );
    err.findings = precheckErrors;
    throw err;
  }

  // Build reverse lookup for ink masters -> scene name
  const inkMasterSceneByRel = new Map();
  for (const name of sceneNames) {
    inkMasterSceneByRel.set(`command-space-ink/${catalog[name].src}`, name);
    inkMasterSceneByRel.set(`command-space-ink/${catalog[name].rasterSrc}`, name);
  }

  const allStyleFiles = (await listFilesRecursive(stylesDir, stylesDir)).filter(
    (f) => f !== "integrity.json" && !f.startsWith(".integrity.json.tmp-")
  );
  const filesObj = {};

  for (const rel of allStyleFiles) {
    const buf = await readFile(join(stylesDir, rel));
    const role = roleForStylePath(rel);
    const type = mimeForStylePath(rel);
    const entry = {
      bytes: buf.length,
      role,
      sha256: sha256Hex(buf),
      type,
    };

    if (inkMasterSceneByRel.has(rel)) {
      const scene = inkMasterSceneByRel.get(rel);
      const catEntry = catalog[scene];
      entry.width = catEntry.width;
      entry.height = catEntry.height;
      entry.color = type === "image/svg+xml" ? "currentColor" : "srgb";
      entry.origin = `command-space-ink/provenance.json#/assets/${scene}`;
    } else if (variantMetaByPath.has(rel)) {
      const meta = variantMetaByPath.get(rel);
      entry.width = meta.width;
      entry.height = meta.height;
      entry.color = meta.color;
      entry.from = meta.from;
      entry.fromSha256 = meta.fromSha256;
      if (pixelShaByVariant.has(rel)) {
        entry.pixelSha256 = pixelShaByVariant.get(rel);
      }
    } else if (role === "topology") {
      const scene = basename(rel, ".json");
      if (masterSvgRelByScene.has(scene)) {
        entry.from = masterSvgRelByScene.get(scene);
        entry.fromSha256 = masterSvgShaByScene.get(scene);
      }
    } else if (role === "master" && type === "image/svg+xml") {
      const dims = parseSvgDimensions(buf.toString("utf8"));
      if (dims?.width && dims?.height) {
        entry.width = dims.width;
        entry.height = dims.height;
      }
      entry.color = "srgb";
      if (rel.startsWith("command-space-filled/")) {
        entry.origin = "command-space-filled/README.md";
      } else if (rel.startsWith("interface-studies/")) {
        entry.origin = "interface-studies/README.md";
      }
    }

    filesObj[rel] = entry;
  }

  const nextLedger = {
    builder,
    files: filesObj,
    hash: "sha256",
    license: LICENSE,
    pixelHash: PIXEL_HASH_SPEC,
    schemaVersion: LEDGER_SCHEMA_VERSION,
  };
  const nextRaw = serializeCanonicalJson(nextLedger);

  let prevLedger = null;
  let prevRaw = null;
  try {
    prevRaw = await readFile(ledgerPath, "utf8");
    prevLedger = JSON.parse(prevRaw);
  } catch (err) {
    if (err.code !== "ENOENT") {
      prevLedger = null;
    }
  }

  const changed = [];
  if (prevRaw !== nextRaw) {
    const prevFiles = prevLedger?.files && typeof prevLedger.files === "object" ? prevLedger.files : {};
    const keys = new Set([...Object.keys(prevFiles), ...Object.keys(filesObj)]);
    for (const key of [...keys].sort()) {
      const before = prevFiles[key] ? serializeCanonicalJson(prevFiles[key]) : null;
      const after = filesObj[key] ? serializeCanonicalJson(filesObj[key]) : null;
      if (before !== after) changed.push(key);
    }
    if (changed.length === 0) {
      changed.push("integrity.json");
    }
  }

  if (!check && prevRaw !== nextRaw) {
    const tmpPath = join(stylesDir, `.integrity.json.tmp-${process.pid}`);
    await writeFile(tmpPath, nextRaw, "utf8");
    try {
      await rename(tmpPath, ledgerPath);
    } catch (err) {
      await rm(tmpPath, { force: true });
      throw err;
    }
  }

  return { changed, fileCount: allStyleFiles.length };
}

function formatFindingLine(f) {
  return `${f.code} ${f.path}: ${f.detail}. ${f.fix}`;
}

function parseCliArgs(argv) {
  let command = "verify";
  let json = false;
  let check = false;
  let scenes = null;
  let sawCommand = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--") && !sawCommand && (arg === "verify" || arg === "record")) {
      command = arg;
      sawCommand = true;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--check") {
      check = true;
    } else if (arg === "--scenes") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw makeUsageError("Missing scene list after --scenes.");
      }
      scenes = next.split(",").map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (arg.startsWith("--scenes=")) {
      const val = arg.slice("--scenes=".length);
      scenes = val.split(",").map((s) => s.trim()).filter(Boolean);
      if (scenes.length === 0) throw makeUsageError("Empty scene list after --scenes=.");
    } else {
      throw makeUsageError(
        `Unknown argument: ${arg}. Usage: assets.mjs [verify|record] [--json] [--scenes a,b] [--check]`
      );
    }
  }

  if (command === "record" && scenes !== null) {
    throw makeUsageError("Cannot combine record with --scenes.");
  }
  if (command === "verify" && check) {
    throw makeUsageError("--check is only valid with the record subcommand.");
  }

  return { command, json, check, scenes };
}

async function runCli() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }

  if (opts.command === "record") {
    const res = await recordAssets({ root: REPO_ROOT, check: opts.check });
    if (opts.json) {
      console.log(JSON.stringify({ ok: !opts.check || res.changed.length === 0, ...res }, null, 2));
    } else if (opts.check) {
      if (res.changed.length > 0) {
        for (const p of res.changed) console.error(`DRIFT ${p}`);
        console.error(`FAIL: styles/integrity.json has ${res.changed.length} drifted entry(s). Run: node scripts/assets.mjs record`);
        process.exit(1);
      }
      console.log(`PASS: styles/integrity.json is up to date (${res.fileCount} files).`);
    } else {
      console.log(`Recorded ${res.fileCount} files in styles/integrity.json (${res.changed.length} changed).`);
    }
    if (opts.check && res.changed.length > 0) process.exit(1);
    return;
  }

  let report;
  try {
    report = await verifyAssets({ root: REPO_ROOT, scenes: opts.scenes });
  } catch (err) {
    if (err.code === "ERR_USAGE") {
      console.error(err.message);
      process.exit(2);
    }
    throw err;
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const f of report.findings) {
      const line = formatFindingLine(f);
      if (f.severity === "error") console.error(line);
      else console.warn(line);
    }
    const errors = report.findings.filter((f) => f.severity === "error").length;
    const warnings = report.findings.filter((f) => f.severity === "warning").length;
    if (report.ok) {
      console.log(
        `PASS: Proved ${report.checked.pictures} pictures across ${report.checked.files} files (${formatNumber(report.checked.pixels)} pixels; ${errors} errors, ${warnings} warnings).`
      );
    } else {
      console.error(
        `FAIL: ${errors} error(s), ${warnings} warning(s) across ${report.checked.files} files (${report.checked.pictures} pictures checked).`
      );
    }
  }

  if (!report.ok) process.exit(1);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error(err.message || err);
    process.exit(err?.code === "ERR_USAGE" ? 2 : 1);
  });
}
