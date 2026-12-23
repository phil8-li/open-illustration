import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { deflate, deflateSync, constants as zlibConstants } from "node:zlib";
import sharp from "sharp";

const deflateAsync = promisify(deflate);

import {
  REPO_ROOT,
  checkRaster,
  computePixelSha256,
  getCurrentBuilder,
  recordAssets,
  verifyAssets,
} from "../scripts/assets.mjs";
import {
  STYLE_DIR,
  TONE_SPECS,
  WIDTHS_BY_FORMAT,
  applyVariantBuild,
  cleanupStaleVariantDirs,
  formatForScene,
  generateSceneVariants,
  quantizeAlpha16,
  rasterizeSvgAlpha,
  serializeCanonicalJson,
  sha256Hex,
  validateApproveScenes,
} from "../scripts/build-variants.mjs";
import {
  PNG_SIGNATURE,
  decodeIndexedPng4,
  encodeMonochromeIndexedPng4,
  makePngChunk,
  pngChunks,
  webpChunks,
} from "../scripts/png.mjs";

const STYLES_ROOT = join(REPO_ROOT, "styles");
const catalog = JSON.parse(await readFile(join(STYLE_DIR, "catalog.json"), "utf8"));
const ledgerRaw = await readFile(join(STYLES_ROOT, "integrity.json"), "utf8");
const ledger = JSON.parse(ledgerRaw);
const sceneNames = Object.keys(catalog).sort();

function createPrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Legacy host-zlib PNG encoder preserved as a test-only differential oracle against pako 2.1.0.
async function compressLegacyZlibIdat(alphaIndices, width, height) {
  const rowBytes = Math.ceil(width / 2);
  const filteredNone = Buffer.alloc(height * (rowBytes + 1));
  const filteredUp = Buffer.alloc(height * (rowBytes + 1));

  let prevOff = -1;
  for (let y = 0; y < height; y += 1) {
    const off = y * (rowBytes + 1);
    filteredNone[off] = 0;
    filteredUp[off] = 2;
    for (let x = 0; x < width; x += 1) {
      const idx = alphaIndices[y * width + x] & 0x0f;
      const bytePos = off + 1 + (x >> 1);
      if ((x & 1) === 0) filteredNone[bytePos] |= idx << 4;
      else filteredNone[bytePos] |= idx;
    }
    for (let i = 0; i < rowBytes; i += 1) {
      const cur = filteredNone[off + 1 + i];
      const up = prevOff >= 0 ? filteredNone[prevOff + 1 + i] : 0;
      filteredUp[off + 1 + i] = (cur - up) & 0xff;
    }
    prevOff = off;
  }

  const candidates = await Promise.all([
    deflateAsync(filteredNone, { level: 9, strategy: zlibConstants.Z_DEFAULT_STRATEGY }),
    deflateAsync(filteredNone, { level: 9, strategy: zlibConstants.Z_FILTERED }),
    deflateAsync(filteredUp, { level: 9, strategy: zlibConstants.Z_DEFAULT_STRATEGY }),
    deflateAsync(filteredUp, { level: 9, strategy: zlibConstants.Z_FILTERED }),
  ]);
  let bestIdat = candidates[0];
  for (let i = 1; i < candidates.length; i += 1) {
    if (candidates[i].length < bestIdat.length) bestIdat = candidates[i];
  }
  return bestIdat;
}

function assembleLegacyPng4(bestIdat, width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 4;
  ihdr[9] = 3;
  const plte = Buffer.alloc(16 * 3);
  const trns = Buffer.alloc(16);
  for (let i = 0; i < 16; i += 1) {
    plte[i * 3] = rgb[0];
    plte[i * 3 + 1] = rgb[1];
    plte[i * 3 + 2] = rgb[2];
    trns[i] = i * 17;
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

function insertPngChunk(pngBuf, beforeType, newChunk) {
  const chunks = pngChunks(pngBuf);
  const out = [PNG_SIGNATURE];
  let inserted = false;
  for (const c of chunks) {
    if (!inserted && c.type === beforeType) {
      out.push(newChunk);
      inserted = true;
    }
    out.push(makePngChunk(c.type, c.data));
  }
  assert.ok(inserted, `Chunk ${beforeType} not found`);
  return Buffer.concat(out);
}

function wrapWebpWithChunk(webpBuf, extraType, extraPayload, flagBit) {
  const chunks = webpChunks(webpBuf);
  const vp8l = chunks.find((c) => c.type === "VP8L");
  assert.ok(vp8l, "Expected VP8L chunk");

  // Parse dimensions from VP8L header (signature 0x2f, then 14-bit width-1, 14-bit height-1).
  const bits = vp8l.data.readUInt32LE(1);
  const widthMinus1 = bits & 0x3fff;
  const heightMinus1 = (bits >>> 14) & 0x3fff;

  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x10 | flagBit; // alpha flag (0x10) + EXIF (0x08) or ICCP (0x20)
  vp8x.writeUIntLE(widthMinus1, 4, 3);
  vp8x.writeUIntLE(heightMinus1, 7, 3);

  const makeRiffChunk = (type, payload) => {
    const header = Buffer.alloc(8);
    header.write(type, 0, 4, "ascii");
    header.writeUInt32LE(payload.length, 4);
    const pad = payload.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0);
    return Buffer.concat([header, payload, pad]);
  };

  const body = Buffer.concat([
    Buffer.from("WEBP", "ascii"),
    makeRiffChunk("VP8X", vp8x),
    makeRiffChunk("VP8L", vp8l.data),
    makeRiffChunk(extraType, extraPayload),
  ]);
  const riff = Buffer.alloc(8);
  riff.write("RIFF", 0, 4, "ascii");
  riff.writeUInt32LE(body.length, 4);
  return Buffer.concat([riff, body]);
}

async function copyStylesToTemp() {
  const dir = await mkdtemp(join(tmpdir(), "open-illustration-assets-"));
  await cp(STYLES_ROOT, join(dir, "styles"), { recursive: true });
  return dir;
}

test("committed tree proves all 291 pictures with 0 findings and a canonical up-to-date ledger", async () => {
  assert.equal(ledgerRaw, serializeCanonicalJson(ledger), "styles/integrity.json must be canonical");
  assert.equal(ledger.schemaVersion, 1);
  assert.equal(ledger.license, "MIT");
  assert.equal(ledger.hash, "sha256");

  // Ensure origin pointers reference provenance.json without copying tool or model names.
  for (const [rel, row] of Object.entries(ledger.files)) {
    if (rel.startsWith("command-space-ink/artwork/")) {
      assert.match(row.origin, /^command-space-ink\/provenance\.json#\/assets\/[a-z0-9-]+$/);
    }
    if (row.role === "topology") {
      assert.ok(row.from && row.fromSha256, `topology missing source link: ${rel}`);
    }
  }

  const report = await verifyAssets({ root: REPO_ROOT });
  assert.equal(report.ok, true, `Expected 0 errors, got: ${JSON.stringify(report.findings, null, 2)}`);
  assert.deepEqual(report.findings, []);
  assert.equal(report.checked.pictures, 291);
  assert.equal(report.checked.files, Object.keys(ledger.files).length);

  const checkRec = await recordAssets({ root: REPO_ROOT, check: true });
  assert.deepEqual(checkRec.changed, [], "styles/integrity.json must be up to date");
});

test("all 291 swapped pictures (134 PNG, 134 WebP, 23 SVG) are caught as PIXELS_CHANGED", async () => {
  const rng = createPrng(1);

  // Group raster paths by (ext, width, tone) so every swap uses the exact same dimensions, format, and tone.
  const buckets = new Map();
  for (const name of sceneNames) {
    const widths = WIDTHS_BY_FORMAT[formatForScene(name)];
    for (const ext of ["png", "webp"]) {
      for (const width of widths) {
        for (const toneSpec of TONE_SPECS) {
          const key = `${ext}:${width}:${toneSpec.key}`;
          const styleRel = `command-space-ink/variants/${ext}/${name}-${width}w${toneSpec.suffix}.${ext}`;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push({ name, styleRel, ext, width, height: (width * 3) / 4, tone: toneSpec.key });
        }
      }
    }
  }

  let caughtRasters = 0;
  let caughtSvgs = 0;

  for (const name of sceneNames) {
    const catEntry = catalog[name];
    const masterSvgText = await readFile(join(STYLE_DIR, catEntry.src), "utf8");
    const widths = WIDTHS_BY_FORMAT[formatForScene(name)];

    // Check all PNG & WebP swaps for this scene
    for (const width of widths) {
      const height = (width * 3) / 4;
      const rawAlpha = await rasterizeSvgAlpha(masterSvgText, width, height);
      const { quantized } = quantizeAlpha16(rawAlpha);

      for (const ext of ["png", "webp"]) {
        const mime = ext === "png" ? "image/png" : "image/webp";
        for (const toneSpec of TONE_SPECS) {
          const key = `${ext}:${width}:${toneSpec.key}`;
          const others = buckets.get(key).filter((item) => item.name !== name);
          assert.ok(others.length >= 1, `No swap candidate for ${key}`);
          const donor = others[Math.floor(rng() * others.length)];
          const donorBytes = await readFile(join(STYLES_ROOT, donor.styleRel));

          // Refresh digests in memory to prove verification does not trust stored digests.
          const targetRel = `command-space-ink/variants/${ext}/${name}-${width}w${toneSpec.suffix}.${ext}`;
          const donorRecord = ledger.files[donor.styleRel];
          const refreshedRecord = {
            ...ledger.files[targetRel],
            bytes: donorBytes.length,
            sha256: sha256Hex(donorBytes),
            pixelSha256: donorRecord.pixelSha256,
          };

          const finding = await checkRaster({
            bytes: donorBytes,
            type: mime,
            tone: toneSpec.key,
            width,
            height,
            alpha: quantized,
            path: targetRel,
            sourcePath: catEntry.src,
            record: refreshedRecord,
          });
          assert.ok(finding, `Swap not caught: ${donor.styleRel} -> ${targetRel}`);
          assert.equal(finding.code, "PIXELS_CHANGED", `Wrong code for swap ${donor.styleRel} -> ${targetRel}`);
          assert.equal(finding.severity, "error");
          assert.ok(finding.measured && finding.measured.changedPixels > 0);
          caughtRasters += 1;
        }
      }
    }

    // Check delivery SVG swap for this scene
    const otherScenes = sceneNames.filter((s) => s !== name);
    const donorScene = otherScenes[Math.floor(rng() * otherScenes.length)];
    const donorSvgRel = `command-space-ink/variants/svg/${basename(catalog[donorScene].src)}`;
    const donorSvgBytes = await readFile(join(STYLES_ROOT, donorSvgRel));
    const targetSvgRel = `command-space-ink/variants/svg/${basename(catEntry.src)}`;
    const masterAlpha448 = await rasterizeSvgAlpha(masterSvgText, 448, 336);

    const svgFinding = await checkRaster({
      bytes: donorSvgBytes,
      type: "image/svg+xml",
      width: 448,
      height: 336,
      alpha: masterAlpha448,
      path: targetSvgRel,
      sourcePath: catEntry.src,
    });
    assert.ok(svgFinding, `SVG swap not caught: ${donorSvgRel} -> ${targetSvgRel}`);
    assert.equal(svgFinding.code, "PIXELS_CHANGED");
    assert.equal(svgFinding.severity, "error");
    caughtSvgs += 1;
  }

  assert.equal(caughtRasters, 268);
  assert.equal(caughtSvgs, 23);
  assert.equal(caughtRasters + caughtSvgs, 291);
});

test("fault injection produces the specific finding code for every failure mode", async () => {
  const targetScene = "add-note-micro";
  const pngRel = "command-space-ink/variants/png/add-note-micro-128w.png";
  const png192Rel = "command-space-ink/variants/png/add-note-micro-192w.png";
  const webpRel = "command-space-ink/variants/webp/add-note-micro-128w.webp";
  const webp192Rel = "command-space-ink/variants/webp/add-note-micro-192w.webp";
  const masterRel = "command-space-ink/artwork/add-note-micro-v2.svg";
  const topoRel = "command-space-ink/animation/topology/add-note-micro.json";

  const tmp = await copyStylesToTemp();
  try {
    const sDir = join(tmp, "styles");
    const runFault = async (relPaths, mutate, { full = false } = {}) => {
      const backups = new Map();
      for (const rel of relPaths) {
        const abs = join(sDir, rel);
        try {
          backups.set(rel, await readFile(abs));
        } catch (err) {
          if (err.code !== "ENOENT") throw err;
          backups.set(rel, null);
        }
      }
      try {
        await mutate(sDir);
        return await verifyAssets({ root: tmp, scenes: full ? null : [targetScene] });
      } finally {
        for (const [rel, orig] of backups.entries()) {
          const abs = join(sDir, rel);
          if (orig === null) await rm(abs, { force: true });
          else await writeFile(abs, orig);
        }
      }
    };

    // 1. Flipped byte in IDAT
    {
      const res = await runFault([pngRel], async (dir) => {
        const p = join(dir, pngRel);
        const buf = Buffer.from(await readFile(p));
        const idat = pngChunks(buf).find((c) => c.type === "IDAT");
        buf[idat.offset + 8 + Math.floor(idat.length / 2)] ^= 0xff;
        await writeFile(p, buf);
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === pngRel && f.code === "PIXELS_CHANGED"));
    }

    // 2. Truncated file (PNG and WebP)
    {
      const res = await runFault([pngRel, webpRel], async (dir) => {
        const pPng = join(dir, pngRel);
        const pWebp = join(dir, webpRel);
        await writeFile(pPng, (await readFile(pPng)).subarray(0, 48));
        await writeFile(pWebp, (await readFile(pWebp)).subarray(0, 32));
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === pngRel && f.code === "PIXELS_CHANGED"));
      assert.ok(res.findings.some((f) => f.path === webpRel && f.code === "PIXELS_CHANGED"));
    }

    // 3. tEXt chunk in PNG -> METADATA_FOUND
    {
      const res = await runFault([pngRel], async (dir) => {
        const p = join(dir, pngRel);
        const buf = await readFile(p);
        const withText = insertPngChunk(buf, "IEND", makePngChunk("tEXt", Buffer.from("Comment\0test", "latin1")));
        await writeFile(p, withText);
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === pngRel && f.code === "METADATA_FOUND"));
    }

    // 4. iCCP chunk in PNG -> PROFILE_CHANGED
    {
      const res = await runFault([pngRel], async (dir) => {
        const p = join(dir, pngRel);
        const buf = await readFile(p);
        const iccpPayload = Buffer.concat([Buffer.from("sRGB\0", "latin1"), Buffer.from([0]), deflateSync(Buffer.from("fake"))]);
        const withIccp = insertPngChunk(buf, "PLTE", makePngChunk("iCCP", iccpPayload));
        await writeFile(p, withIccp);
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === pngRel && f.code === "PROFILE_CHANGED"));
    }

    // 5. WebP with EXIF chunk -> METADATA_FOUND
    {
      const res = await runFault([webpRel], async (dir) => {
        const p = join(dir, webpRel);
        const buf = await readFile(p);
        const withExif = wrapWebpWithChunk(buf, "EXIF", Buffer.from("Exif\0\0MM\0*", "latin1"), 0x08);
        await writeFile(p, withExif);
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === webpRel && f.code === "METADATA_FOUND"));
    }

    // 6. Wrong size (PNG and WebP) -> DIMENSIONS_CHANGED
    {
      const res = await runFault([png192Rel, webp192Rel], async (dir) => {
        await writeFile(join(dir, png192Rel), await readFile(join(dir, pngRel)));
        await writeFile(join(dir, webp192Rel), await readFile(join(dir, webpRel)));
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === png192Rel && f.code === "DIMENSIONS_CHANGED"));
      assert.ok(res.findings.some((f) => f.path === webp192Rel && f.code === "DIMENSIONS_CHANGED"));
    }

    // 7. Missing file -> MISSING_FILE
    {
      const res = await runFault([pngRel], async (dir) => {
        await rm(join(dir, pngRel));
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === pngRel && f.code === "MISSING_FILE"));
    }

    // 8. Extra unrecorded file -> NOT_RECORDED
    {
      const extraRel = "command-space-ink/variants/png/stray-file.png";
      const res = await runFault(
        [extraRel],
        async (dir) => {
          await writeFile(join(dir, extraRel), Buffer.from("stray"));
        },
        { full: true }
      );
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === extraRel && f.code === "NOT_RECORDED"));
    }

    // 9. Edited master -> SOURCE_CHANGED
    {
      const res = await runFault([masterRel], async (dir) => {
        const p = join(dir, masterRel);
        await writeFile(p, (await readFile(p, "utf8")) + " ");
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === masterRel && f.code === "SOURCE_CHANGED"));
    }

    // 10. Edited topology -> BYTES_CHANGED
    {
      const res = await runFault([topoRel], async (dir) => {
        const p = join(dir, topoRel);
        await writeFile(p, (await readFile(p, "utf8")) + "\n");
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === topoRel && f.code === "BYTES_CHANGED"));
    }

    // 11. Re-compressed PNG with same pixels and valid chunks -> BYTES_CHANGED only (no PIXELS_CHANGED)
    {
      const res = await runFault([pngRel], async (dir) => {
        const p = join(dir, pngRel);
        const chunks = pngChunks(await readFile(p));
        const idat = chunks.find((c) => c.type === "IDAT");
        const rawScanlines = (await import("node:zlib")).inflateSync(idat.data);
        const altIdat = deflateSync(rawScanlines, { level: 1 });
        const rebuilt = Buffer.concat([
          PNG_SIGNATURE,
          ...chunks.map((c) => makePngChunk(c.type, c.type === "IDAT" ? altIdat : c.data)),
        ]);
        await writeFile(p, rebuilt);
      });
      assert.equal(res.ok, false);
      assert.ok(res.findings.some((f) => f.path === pngRel && f.code === "BYTES_CHANGED"));
      assert.equal(
        res.findings.some((f) => f.path === pngRel && f.code === "PIXELS_CHANGED"),
        false
      );
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("cross-renderer policy distinguishes small librsvg shifts from real errors", async () => {
  const targetScene = "add-note-micro";
  const current = getCurrentBuilder();
  const differentBuilder = { ...current, librsvg: "2.99.0" };

  // Adds 1 quantized alpha level (+17) on anti-aliased edge pixels (0 < a < 255).
  const edgePlusOneRender = async (svgText, width, height) => {
    const base = await rasterizeSvgAlpha(svgText, width, height);
    const out = Buffer.from(base);
    for (let i = 0; i < out.length; i += 1) {
      if (out[i] > 0 && out[i] < 255) {
        out[i] = Math.min(255, out[i] + 17);
      }
    }
    return out;
  };

  // Shifts the entire drawing right by 3 pixels.
  const shift3PxRender = async (svgText, width, height) => {
    const base = await rasterizeSvgAlpha(svgText, width, height);
    const out = Buffer.alloc(base.length);
    for (let y = 0; y < height; y += 1) {
      for (let x = 3; x < width; x += 1) {
        out[y * width + x] = base[y * width + (x - 3)];
      }
    }
    return out;
  };

  // Different renderer + 1 alpha level on edges -> warning only, ok === true.
  const warnRes = await verifyAssets({
    root: REPO_ROOT,
    scenes: [targetScene],
    render: edgePlusOneRender,
    builder: differentBuilder,
  });
  assert.equal(warnRes.ok, true, `Expected warning-only pass, got: ${JSON.stringify(warnRes.findings)}`);
  assert.ok(warnRes.findings.length > 0);
  assert.ok(warnRes.findings.every((f) => f.code === "RENDERER_DIFFERS" && f.severity === "warning"));

  // Different renderer + 3 px shift -> RMSE > 1.5%, PIXELS_CHANGED error.
  const shiftRes = await verifyAssets({
    root: REPO_ROOT,
    scenes: [targetScene],
    render: shift3PxRender,
    builder: differentBuilder,
  });
  assert.equal(shiftRes.ok, false);
  assert.ok(shiftRes.findings.some((f) => f.code === "PIXELS_CHANGED" && f.severity === "error"));

  // Same renderer + 1 alpha level on edges -> PIXELS_CHANGED error.
  const sameRes = await verifyAssets({
    root: REPO_ROOT,
    scenes: [targetScene],
    render: edgePlusOneRender,
    builder: current,
  });
  assert.equal(sameRes.ok, false);
  assert.ok(sameRes.findings.some((f) => f.code === "PIXELS_CHANGED" && f.severity === "error"));
});

test("PNG encoder matches legacy zlib oracle across all 134 committed PNGs and 200 random images", async () => {
  // 1. Verify chunk contracts and RGBA parity against legacy zlib encoder across all 134 committed PNGs
  const pngDir = join(STYLE_DIR, "variants/png");
  const webpDir = join(STYLE_DIR, "variants/webp");
  const pngFiles = (await readdir(pngDir)).filter((f) => f.endsWith(".png")).sort();
  const webpFiles = (await readdir(webpDir)).filter((f) => f.endsWith(".webp")).sort();
  assert.equal(pngFiles.length, 134);
  assert.equal(webpFiles.length, 134);

  for (const file of webpFiles) {
    const chunks = webpChunks(await readFile(join(webpDir, file)));
    assert.deepEqual(
      chunks.map((c) => c.type),
      ["VP8L"],
      `Unexpected WebP chunks in ${file}`
    );
  }

  const lightPngFiles = pngFiles.filter((f) => !f.includes("-dark.png"));
  assert.equal(lightPngFiles.length, 67);

  let cursor = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (cursor < lightPngFiles.length) {
        const lightFile = lightPngFiles[cursor++];
        const darkFile = lightFile.replace(/\.png$/, "-dark.png");
        const [lightBuf, darkBuf] = await Promise.all([
          readFile(join(pngDir, lightFile)),
          readFile(join(pngDir, darkFile)),
        ]);

        let legacyIdat = null;
        for (const [file, buf, toneRgb] of [
          [lightFile, lightBuf, TONE_SPECS[0].rgb],
          [darkFile, darkBuf, TONE_SPECS[1].rgb],
        ]) {
          const chunks = pngChunks(buf);
          assert.deepEqual(
            chunks.map((c) => c.type),
            ["IHDR", "sRGB", "PLTE", "tRNS", "IDAT", "IEND"],
            `Unexpected PNG chunks in ${file}`
          );
          assert.equal(chunks[1].length, 1);
          assert.equal(chunks[1].data[0], 0);

          const decoded = decodeIndexedPng4(buf);
          const indices = Buffer.allocUnsafe(decoded.alpha.length);
          for (let i = 0; i < decoded.alpha.length; i += 1) {
            assert.equal(decoded.alpha[i] % 17, 0, `Non-quantized alpha in ${file}`);
            indices[i] = decoded.alpha[i] / 17;
          }

          if (!legacyIdat) {
            legacyIdat = await compressLegacyZlibIdat(indices, decoded.width, decoded.height);
          }
          const legacyBuf = assembleLegacyPng4(legacyIdat, decoded.width, decoded.height, toneRgb);
          const [{ data: sharpNew }, { data: sharpLegacy }] = await Promise.all([
            sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
            sharp(legacyBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
          ]);

          assert.ok(decoded.rgba.equals(sharpNew), `decodeIndexedPng4 disagrees with sharp on ${file}`);
          assert.ok(sharpNew.equals(sharpLegacy), `pako PNG disagrees with legacy zlib PNG on ${file}`);
        }
      }
    })
  );

  // 2. Property test: 200 seeded random images (seed 7), including odd widths, all-empty, and all-full
  const rng = createPrng(7);
  const edgeCases = [
    { width: 1, height: 1, mode: "empty" },
    { width: 1, height: 1, mode: "full" },
    { width: 3, height: 5, mode: "empty" },
    { width: 7, height: 9, mode: "full" },
    { width: 13, height: 11, mode: "random" },
    { width: 31, height: 19, mode: "random" },
    { width: 63, height: 37, mode: "random" },
    { width: 127, height: 43, mode: "random" },
  ];

  for (let i = 0; i < 200; i += 1) {
    const spec = edgeCases[i] || {
      width: 1 + Math.floor(rng() * 129), // includes odd and even widths 1..129
      height: 1 + Math.floor(rng() * 65),
      mode: "random",
    };
    const { width, height, mode } = spec;
    const indices = Buffer.allocUnsafe(width * height);
    const expectedAlpha = Buffer.allocUnsafe(width * height);
    for (let p = 0; p < indices.length; p += 1) {
      const idx = mode === "empty" ? 0 : mode === "full" ? 15 : Math.floor(rng() * 16);
      indices[p] = idx;
      expectedAlpha[p] = idx * 17;
    }
    const rgb = i % 2 === 0 ? TONE_SPECS[0].rgb : TONE_SPECS[1].rgb;
    const encoded = encodeMonochromeIndexedPng4(indices, width, height, rgb);
    const decoded = decodeIndexedPng4(encoded);
    assert.equal(decoded.width, width);
    assert.equal(decoded.height, height);
    assert.ok(decoded.alpha.equals(expectedAlpha), `Alpha round-trip mismatch on random image #${i} (${width}x${height})`);

    const { data: sharpRgba, info } = await sharp(encoded).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, width);
    assert.equal(info.height, height);
    assert.ok(decoded.rgba.equals(sharpRgba), `sharp RGBA mismatch on random image #${i} (${width}x${height})`);
  }
});

test("write guard blocks unapproved pixel changes, atomic replace recovers on crash, and record refuses broken trees", async () => {
  // Invalid --approve arguments must be rejected
  assert.throws(() => validateApproveScenes(["all"], catalog), (e) => e.code === "ERR_USAGE");
  assert.throws(() => validateApproveScenes(["*"], catalog), (e) => e.code === "ERR_USAGE");
  assert.throws(() => validateApproveScenes(["does-not-exist"], catalog), (e) => e.code === "ERR_USAGE");

  const tmp = await copyStylesToTemp();
  try {
    const tmpStyleDir = join(tmp, "styles/command-space-ink");
    const tmpVariantsDir = join(tmpStyleDir, "variants");

    // Mutate one published PNG to have wrong pixels (another scene's image)
    const targetPng = join(tmpVariantsDir, "png/add-note-micro-128w.png");
    const wrongPng = await readFile(join(tmpVariantsDir, "png/first-project-micro-128w.png"));
    await writeFile(targetPng, wrongPng);

    // recordAssets must refuse to write over a wrong picture
    await assert.rejects(() => recordAssets({ root: tmp }), /Refusing to write styles\/integrity\.json/);

    // Build real variants for add-note-micro (plus unchanged manifest) and pass to applyVariantBuild without --approve
    const built = await generateSceneVariants("add-note-micro", catalog["add-note-micro"], tmpStyleDir);
    const guardRes = await applyVariantBuild({
      root: tmp,
      styleDir: tmpStyleDir,
      files: built.files,
      approve: [],
      record: false,
    });
    assert.equal(guardRes.ok, false);
    assert.equal(guardRes.written, false);
    assert.ok(guardRes.unapprovedPixelChanges.some((c) => c.scene === "add-note-micro" && c.changedPixels > 0));
    // Disk must remain untouched
    assert.ok((await readFile(targetPng)).equals(wrongPng), "Write guard must not touch disk on refusal");

    // Force a failure between the two renames: rollback must leave variants/ complete with no temp dirs left
    await assert.rejects(
      () =>
        applyVariantBuild({
          root: tmp,
          styleDir: tmpStyleDir,
          files: built.files,
          approve: ["add-note-micro"],
          record: false,
          hooks: {
            async betweenRenames() {
              throw new Error("forced failure between renames");
            },
          },
        }),
      /forced failure between renames/
    );
    assert.ok((await readFile(targetPng)).equals(wrongPng), "Rollback must restore previous variants/ intact");
    const remainingDirs = (await readdir(tmpStyleDir)).filter((d) => d.startsWith("variants."));
    assert.deepEqual(remainingDirs, [], "No temporary variants.* directories should remain after rollback");

    // Simulate a hard crash (SIGKILL) between renames: variants/ missing, dead PID variants.old-999999 present
    await rename(tmpVariantsDir, join(tmpStyleDir, "variants.old-999999"));
    await mkdir(join(tmpStyleDir, "variants.next-999999"), { recursive: true });
    await cleanupStaleVariantDirs(tmpStyleDir);
    assert.ok((await readFile(targetPng)).equals(wrongPng), "Startup recovery must restore variants.old-<deadpid>");
    const afterCleanup = (await readdir(tmpStyleDir)).filter((d) => d.startsWith("variants."));
    assert.deepEqual(afterCleanup, []);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("CLI exit codes and --json output follow the documented contract", () => {
  const okRun = spawnSync(
    process.execPath,
    ["scripts/assets.mjs", "verify", "--scenes", "add-note-micro", "--json"],
    { cwd: REPO_ROOT, encoding: "utf8" }
  );
  assert.equal(okRun.status, 0, okRun.stderr);
  const parsed = JSON.parse(okRun.stdout);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.findings, []);
  assert.equal(parsed.checked.pictures, 9);

  const badAssetsFlag = spawnSync(process.execPath, ["scripts/assets.mjs", "--unknown-flag"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(badAssetsFlag.status, 2);

  const badApprove = spawnSync(process.execPath, ["scripts/build-variants.mjs", "--approve", "all"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(badApprove.status, 2);

  const badTraceFlag = spawnSync(process.execPath, ["scripts/vectorize-ink.mjs", "--unknown"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(badTraceFlag.status, 2);
});
