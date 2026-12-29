import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { releasedSet, total } from "./fixtures/scene-counts.mjs";

import {
  CATALOG_VERSION,
  LICENSE,
  SCHEMA_VERSION,
  STYLE_DIR,
  TONES,
  WIDTHS_BY_FORMAT,
  formatForScene,
  generateSceneVariants,
  serializeCanonicalJson,
} from "../scripts/build-variants.mjs";

const styleUrl = new URL("../styles/ink-illustration/", import.meta.url);
const readStyle = (rel) => readFile(new URL(rel, styleUrl));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

const catalog = JSON.parse(await readStyle("catalog.json"));
const provenance = JSON.parse(await readStyle("provenance.json"));
const manifestRaw = (await readStyle("variants/manifest.json")).toString("utf8");
const manifest = JSON.parse(manifestRaw);

async function listVariantFiles(dir, baseDir = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listVariantFiles(abs, baseDir)));
    } else if (entry.isFile()) {
      files.push(relative(baseDir, abs).replaceAll("\\", "/"));
    }
  }
  return files.sort();
}

function hexToRgb(hex) {
  const clean = hex.replace(/^#/, "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

test("all original artwork files match provenance.json SHA-256 untouched", async () => {
  const names = Object.keys(catalog).sort();
  assert.equal(names.length, total);
  assert.deepEqual(Object.keys(provenance.assets).sort(), names);

  for (const name of names) {
    const catEntry = catalog[name];
    const provEntry = provenance.assets[name];
    assert.equal(catEntry.src, provEntry.svg);
    assert.equal(catEntry.rasterSrc, provEntry.rasterSource);

    const [svgBuf, pngBuf] = await Promise.all([
      readStyle(catEntry.src),
      readStyle(catEntry.rasterSrc),
    ]);
    assert.equal(sha256(svgBuf), provEntry.sha256, `artwork SVG modified: ${name}`);
    assert.equal(sha256(pngBuf), provEntry.rasterSha256, `artwork PNG modified: ${name}`);
  }
});

// Compiled masters already round coordinates. Measured savings 33.56–38.86%,
// SVGs 6,615–13,691 B, added variants 334,068 B (4,387,078 B overall).
const DETAILED_LIMIT = { minSavingPct: 33, svgBytes: 16_000, variantBytes: 340_000 };
const detailedSvgFits = svg => svg.bytes <= DETAILED_LIMIT.svgBytes && svg.savingPct > DETAILED_LIMIT.minSavingPct;

test("detailed SVG savings must exceed 33 percent", () => {
  assert.equal(detailedSvgFits({ bytes: 9609, savingPct: 33 }), false);
  assert.equal(detailedSvgFits({ bytes: 9609, savingPct: 33.56 }), true);
});

test("variants/manifest.json covers all scenes with exact dimensions, hashes, transparency, and fidelity", async () => {
  assert.equal(manifest.schemaVersion, SCHEMA_VERSION);
  assert.equal(manifest.catalogVersion, CATALOG_VERSION);
  assert.equal(manifest.license, LICENSE);
  assert.deepEqual(manifest.tones, TONES);
  assert.deepEqual(manifest.widthsByFormat, WIDTHS_BY_FORMAT);
  assert.equal(manifestRaw, serializeCanonicalJson(manifest), "manifest.json must have deterministic canonical key order");

  const sceneNames = Object.keys(catalog).sort();
  assert.deepEqual(Object.keys(manifest.assets).sort(), sceneNames);

  const referenced = new Set(["variants/manifest.json"]);
  let totalBytes = Buffer.byteLength(manifestRaw, "utf8");
  let releasedBytes = totalBytes;
  const NEW_SCENE_LIMIT = { "micro-spot": 30_000, compact: 140_000, canvas: 200_000 };

  for (const name of sceneNames) {
    let sceneBytes = 0;
    const catEntry = catalog[name];
    const provEntry = provenance.assets[name];
    const entry = manifest.assets[name];
    const expectedFormat = formatForScene(name);
    const expectedWidths = WIDTHS_BY_FORMAT[expectedFormat];

    assert.equal(entry.id, catEntry.id);
    assert.equal(entry.format, expectedFormat);
    assert.equal(entry.sourceSvg, catEntry.src);
    assert.equal(entry.sourceSvgSha256, provEntry.sha256);
    assert.equal(entry.sourcePng, catEntry.rasterSrc);
    assert.equal(entry.sourcePngSha256, provEntry.rasterSha256);

    // Optimized SVG contract
    const expectedSvgPath = `variants/svg/${basename(catEntry.src)}`;
    assert.equal(entry.svg.path, expectedSvgPath);
    referenced.add(entry.svg.path);

    const optSvgBuf = await readStyle(entry.svg.path);
    const optSvgStr = optSvgBuf.toString("utf8");
    assert.equal(optSvgBuf.length, entry.svg.bytes);
    assert.equal(sha256(optSvgBuf), entry.svg.sha256);
    assert.ok(entry.svg.bytes < entry.sourceSvgBytes, `optimized SVG should shrink: ${name}`);
    if (releasedSet.has(name)) {
      assert.ok(entry.svg.savingPct > 40, `expected >40% SVG savings for ${name}, got ${entry.svg.savingPct}%`);
    } else {
      assert.ok(
        detailedSvgFits(entry.svg),
        `expected compiled SVG <= 16,000 B and >${DETAILED_LIMIT.minSavingPct}% savings for ${name}, got ${entry.svg.bytes} B (${entry.svg.savingPct}%)`
      );
    }
    assert.ok(entry.svg.visualDiffPct < 0.5, `SVG visualDiffPct >= 0.5 for ${name}: ${entry.svg.visualDiffPct}`);
    assert.match(
      optSvgStr,
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1448" height="1086" viewBox="0 0 1448 1086"><g id="ink" fill="currentColor"><path fill-rule="evenodd" d="[^"]+"\/><\/g><\/svg>\n$/
    );
    assert.doesNotMatch(optSvgStr, /<(?:image|script|foreignObject)\b/);
    sceneBytes += optSvgBuf.length;

    // Raster PNG and WebP contract
    for (const [ext, list] of [
      ["png", entry.raster.png],
      ["webp", entry.raster.webp],
    ]) {
      assert.equal(list.length, expectedWidths.length * 2, `${name} ${ext} variant count`);
      const seen = new Set();

      for (const item of list) {
        assert.ok(expectedWidths.includes(item.width), `unexpected width ${item.width} for ${name}`);
        assert.equal(item.width * 3, item.height * 4, `non-4:3 dimensions for ${item.path}`);
        assert.ok(item.tone === "ink" || item.tone === "light-ink");
        const suffix = item.tone === "light-ink" ? "-dark" : "";
        assert.equal(item.path, `variants/${ext}/${name}-${item.width}w${suffix}.${ext}`);
        const key = `${item.width}:${item.tone}`;
        assert.ok(!seen.has(key), `duplicate raster variant ${key} for ${name}`);
        seen.add(key);

        referenced.add(item.path);
        const buf = await readStyle(item.path);
        assert.equal(buf.length, item.bytes);
        assert.equal(sha256(buf), item.sha256);
        assert.ok(item.transparentPct >= 65, `transparentPct < 65 for ${item.path}: ${item.transparentPct}`);
        assert.ok(item.visualDiffPct <= 1.5, `visualDiffPct > 1.5 for ${item.path}: ${item.visualDiffPct}`);
        assert.ok(item.savingVsMasterPngPct > 40, `expected strong raster savings for ${item.path}`);
        sceneBytes += buf.length;

        // Decode header dimensions & alpha presence directly from image bytes
        const meta = await sharp(buf).metadata();
        assert.equal(meta.width, item.width, `decoded width mismatch for ${item.path}`);
        assert.equal(meta.height, item.height, `decoded height mismatch for ${item.path}`);
        assert.equal(meta.hasAlpha, true, `missing alpha channel in ${item.path}`);
      }
    }

    totalBytes += sceneBytes;
    if (releasedSet.has(name)) {
      releasedBytes += sceneBytes;
    } else {
      const limit = NEW_SCENE_LIMIT[expectedFormat];
      assert.ok(
        sceneBytes <= limit,
        `added ${expectedFormat} scene "${name}" variants (${sceneBytes} B) exceeded per-scene limit (${limit} B)`
      );
    }
  }

  // Verify no extraneous/stale files exist under variants/ and total footprint stays compact (<= 4.1 MiB)
  const diskFiles = await listVariantFiles(
    fileURLToPath(new URL("variants/", styleUrl)),
    fileURLToPath(styleUrl)
  );
  assert.deepEqual(diskFiles, [...referenced].sort());
  assert.ok(totalBytes - releasedBytes <= DETAILED_LIMIT.variantBytes,
    `detailed variants exceeded ${DETAILED_LIMIT.variantBytes} B: ${totalBytes - releasedBytes}`);
  assert.ok(
    releasedBytes <= 4.1 * 1024 * 1024,
    `released variants/ + manifest exceeded 4.1 MiB: ${releasedBytes} bytes`
  );
  assert.ok(
    totalBytes <= 4.6 * 1024 * 1024,
    `variants/ unpacked footprint exceeded 4.6 MiB: ${totalBytes} bytes`
  );
});

test("decoded raster variants preserve exact monochrome tone RGB with zero edge fringing", async () => {
  const samplePaths = [
    { path: "variants/png/add-note-micro-128w.png", tone: "ink" },
    { path: "variants/png/add-note-micro-128w-dark.png", tone: "light-ink" },
    { path: "variants/webp/welcome-448w.webp", tone: "ink" },
    { path: "variants/webp/welcome-448w-dark.webp", tone: "light-ink" },
    { path: "variants/png/welcome-canvas-640w.png", tone: "ink" },
    { path: "variants/webp/welcome-canvas-640w-dark.webp", tone: "light-ink" },
  ];

  for (const sample of samplePaths) {
    const [tr, tg, tb] = hexToRgb(TONES[sample.tone]);
    const buf = await readStyle(sample.path);
    const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let transparent = 0;
    let nonTransparent = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) {
        transparent += 1;
      } else {
        nonTransparent += 1;
        assert.equal(data[i], tr, `R channel fringe in ${sample.path}`);
        assert.equal(data[i + 1], tg, `G channel fringe in ${sample.path}`);
        assert.equal(data[i + 2], tb, `B channel fringe in ${sample.path}`);
      }
    }
    assert.ok(nonTransparent > 0, `empty raster in ${sample.path}`);
    assert.ok((transparent / (info.width * info.height)) * 100 >= 65);
  }
});

test("variant generation is 100% deterministic across repeated runs (SVG, PNG, and WebP)", async () => {
  const sampleScene = "add-note-micro";
  const [runA, runB] = await Promise.all([
    generateSceneVariants(sampleScene, catalog[sampleScene], STYLE_DIR),
    generateSceneVariants(sampleScene, catalog[sampleScene], STYLE_DIR),
  ]);

  assert.deepEqual(runA.assetEntry, runB.assetEntry);
  assert.deepEqual(runA.assetEntry, manifest.assets[sampleScene]);

  const keysA = [...runA.files.keys()].sort();
  const keysB = [...runB.files.keys()].sort();
  assert.deepEqual(keysA, keysB);

  for (const relPath of keysA) {
    const hashA = sha256(runA.files.get(relPath));
    const hashB = sha256(runB.files.get(relPath));
    const diskHash = sha256(await readStyle(relPath));
    assert.equal(hashA, hashB, `non-deterministic output for ${relPath}`);
    assert.equal(hashA, diskHash, `disk drift for ${relPath}`);
  }
});
