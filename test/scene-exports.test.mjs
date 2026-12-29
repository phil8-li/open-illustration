import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import sharp from "sharp";

import {
  MOTION_MAX_GZIP_BYTES,
  assertValidMotion,
  validateMotion,
} from "../scripts/scene-compiler/exporters/motion-schema.mjs";
import {
  OFFLINE_SVG_MAX_GZIP_BYTES,
  offlineModule,
  offlineSvg,
} from "../scripts/scene-compiler/exporters/offline-svg.mjs";
import { renderReferenceSvg } from "../scripts/scene-compiler/exporters/reference.mjs";
import { computeInkError, sampleTimestamps, verifyMotionExports } from "../scripts/scene-compiler/exporters/verify-exports.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function validMotion(overrides = {}) {
  return {
    version: 1,
    name: "export-sample",
    format: "compact",
    width: 1448,
    height: 1086,
    durationMs: 4000,
    loop: true,
    parts: [
      {
        id: "board",
        pivot: [700, 900],
        ink: "M 500 200 L 900 200 L 900 900 L 500 900 Z",
        hide: "M 520 220 L 880 220 L 880 880 L 520 880 Z",
        tracks: {},
      },
      {
        id: "tick",
        parent: "board",
        pivot: [600, 500],
        ink: "M 550 500 L 650 500 L 650 540 L 550 540 Z",
        draw: { d: "M 540 520 L 660 520", width: 64 },
        tracks: {
          drawOn: [[0, 1], [1000, 0], [2500, 1, 0.3, 0, 0.2, 1], [4000, 1]],
        },
      },
      {
        id: "sheet",
        pivot: [600, 400],
        ink: "M 400 300 L 800 300 L 800 600 L 400 600 Z M 440 340 L 760 340 L 760 560 L 440 560 Z",
        hide: "M 420 320 L 780 320 L 780 580 L 420 580 Z",
        bend: [
          {
            ink: "M 400 280 L 800 280 L 800 580 L 400 580 Z M 440 320 L 760 320 L 760 540 L 440 540 Z",
            hide: "M 420 300 L 780 300 L 780 560 L 420 560 Z",
          },
        ],
        tracks: {
          x: [[0, 0], [1500, 40, 0.2, 0, 0.2, 1], [4000, 0, 0.4, 0, 0.6, 1]],
          rotate: [[0, 0], [1500, -6], [4000, 0]],
          opacity: [[0, 1], [1500, 0.8], [4000, 1]],
          bend: [[0, 0], [1500, 1], [3000, 0], [4000, 0]],
        },
      },
    ],
    ...overrides,
  };
}

test("animation/motion.schema.json follows Draft 2020-12 contract", () => {
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, "animation/motion.schema.json"), "utf8"));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.properties.version.const, 1);
  assert.deepEqual(schema.required, ["version", "name", "format", "width", "height", "durationMs", "loop", "parts"]);
  assert.equal(MOTION_MAX_GZIP_BYTES, 20000);
  assert.equal(OFFLINE_SVG_MAX_GZIP_BYTES, 35000);
});

test("validateMotion accepts valid scene and rejects invalid motion.json fields", () => {
  assert.deepEqual(validateMotion(validMotion()), { ok: true, errors: [] });
  assert.doesNotThrow(() => assertValidMotion(validMotion(), { checkBudget: true }));

  const cases = [
    ["version 2", validMotion({ version: 2 }), /version/],
    ["extra root key", validMotion({ fps: 60 }), /unknown/i],
    ["depth key on part", (() => { const m = validMotion(); m.parts[0].depth = 1; return m; })(), /unknown/i],
    ["duplicate id", validMotion({ parts: [{ id: "a", pivot: [0, 0], ink: "M 0 0 Z", tracks: {} }, { id: "a", pivot: [0, 0], ink: "M 0 0 Z", tracks: {} }] }), /duplicate/i],
    ["missing parent", validMotion({ parts: [{ id: "a", parent: "nope", pivot: [0, 0], ink: "M 0 0 Z", tracks: {} }] }), /parent/],
    ["cyclic parent", validMotion({ parts: [{ id: "a", parent: "b", pivot: [0, 0], ink: "M 0 0 Z", tracks: {} }, { id: "b", parent: "a", pivot: [0, 0], ink: "M 0 0 Z", tracks: {} }] }), /cycle/i],
    ["handle outside 0..1", (() => { const m = validMotion(); m.parts[0].tracks.x = [[0, 0], [4000, 0, 0, 1.2, 1, 1]]; return m; })(), /0\.\.1/],
    ["non-integer ms", (() => { const m = validMotion(); m.parts[0].tracks.x = [[0, 0], [100.5, 0], [4000, 0]]; return m; })(), /integer|whole/i],
    ["first key not 0", (() => { const m = validMotion(); m.parts[0].tracks.x = [[100, 0], [4000, 0]]; return m; })(), /start at 0/i],
    ["last key not durationMs", (() => { const m = validMotion(); m.parts[0].tracks.x = [[0, 0], [3000, 0]]; return m; })(), /end at durationMs/i],
    ["not strictly increasing", (() => { const m = validMotion(); m.parts[0].tracks.x = [[0, 0], [100, 1], [100, 2], [4000, 0]]; return m; })(), /increasing/i],
    ["non-zero rest x", (() => { const m = validMotion(); m.parts[0].tracks.x = [[0, 5], [4000, 5]]; return m; })(), /rest/i],
    ["mismatched opacity loop", (() => { const m = validMotion(); m.parts[0].tracks.opacity = [[0, 0], [4000, 1]]; return m; })(), /same value/i],
    ["drawOn without draw", (() => { const m = validMotion(); m.parts[0].tracks.drawOn = [[0, 1], [2000, 0], [4000, 1]]; return m; })(), /draw/i],
    ["bend jumps by 2", (() => { const m = validMotion(); m.parts[2].bend.push({ ink: m.parts[2].ink }); m.parts[2].tracks.bend = [[0, 0], [2000, 2], [4000, 0]]; return m; })(), /at most 1/i],
    ["bend template mismatch", (() => { const m = validMotion(); m.parts[2].bend[0].ink = "M 0 0 C 1 1 2 2 3 3 Z"; return m; })(), /command/i],
  ];
  for (const [label, scene, re] of cases) {
    const res = validateMotion(scene);
    assert.equal(res.ok, false, `expected failure for ${label}`);
    assert.ok(res.errors.some((e) => re.test(e)), `${label}: ${JSON.stringify(res.errors)} !~ ${re}`);
  }
});

test("validateMotion allows weave ids with colons and opacity 0 at rest", () => {
  const m = validMotion();
  m.parts[0].id = "ring:back";
  m.parts[1].parent = "ring:back";
  m.parts[0].tracks.opacity = [[0, 0], [2000, 1], [4000, 0]];
  assert.deepEqual(validateMotion(m), { ok: true, errors: [] });
});

test("offlineSvg emits self-contained still + animated SVG under 35,000 B gz with reduced-motion fallback", async () => {
  const motion = validMotion();
  const stillD = "M 400 200 L 900 200 L 900 900 L 400 900 Z";
  const { stillSvg, animatedSvg } = offlineSvg(motion, stillD);

  const gz = gzipSync(Buffer.from(animatedSvg, "utf8"), { level: 9 }).length;
  assert.ok(gz > 100 && gz <= OFFLINE_SVG_MAX_GZIP_BYTES, `animatedSvg ${gz} B gz`);

  for (const svg of [stillSvg, animatedSvg]) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
    assert.doesNotMatch(svg, /\burl\((?!#)/i);
    assert.doesNotMatch(svg, /\bhref=/i);
  }
  assert.match(animatedSvg, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(animatedSvg, /<animateTransform\b/);
  assert.match(animatedSvg, /calcMode="spline"/);
  assert.match(animatedSvg, /keySplines=/);
  assert.match(animatedSvg, /<mask\b/);

  const ref0 = renderReferenceSvg(motion, 0, stillD);
  const [a, b] = await Promise.all([
    sharp(Buffer.from(stillSvg)).resize(320, 240).ensureAlpha().raw().toBuffer(),
    sharp(Buffer.from(ref0)).resize(320, 240).ensureAlpha().raw().toBuffer(),
  ]);
  assert.ok(a.equals(b), "stillSvg must match reference t=0 frame pixel-for-pixel");
});

test("offlineModule produces a zero-import ESM + .d.mts module with idPrefix scoping", async () => {
  const motion = validMotion();
  const stillD = "M 400 200 L 900 200 L 900 900 L 400 900 Z";
  const { mjs, dts } = offlineModule(motion, stillD);
  assert.doesNotMatch(mjs, /^\s*import\b/m, "offline module must have zero imports");
  assert.match(dts, /export declare function renderOfflineHtml/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "oi-offmod-"));
  try {
    const file = path.join(tmp, `${motion.name}.mjs`);
    fs.writeFileSync(file, mjs, "utf8");
    const mod = await import(pathToFileURL(file).href);
    assert.equal(mod.name, "export-sample");
    assert.equal(mod.width, 1448);
    assert.equal(mod.height, 1086);
    assert.equal(typeof mod.stillSvg, "string");
    assert.equal(typeof mod.animatedSvg, "string");

    const r = mod.renderOfflineHtml({ targetWidth: 224, alt: "Check", idPrefix: "inst2" });
    assert.equal(r.width, 224);
    assert.equal(r.height, 168);
    assert.match(r.html, /role="img" aria-label="Check"/);
    assert.match(r.html, /id="inst2-/);
    assert.doesNotMatch(r.html, /id="oi-export-sample-/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("reference.mjs and offline-svg.mjs do not import motion-player.mjs", () => {
  for (const rel of ["scripts/scene-compiler/exporters/reference.mjs", "scripts/scene-compiler/exporters/offline-svg.mjs"]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
    assert.doesNotMatch(src, /motion-player/, rel);
  }
});

test("validateMotion and offlineSvg reject malformed or unsupported SVG paths and invalid idPrefix", () => {
  const m = validMotion();
  for (const bad of ["M 10", "L 10 20", "M 0 0 C 1 2 3 4", "M 0 0 A 10 10 0 0 1 20 20", "M 1.2.3 4", "M 0 1e999", 'M 0 0" x="1', "M + 0"]) {
    const copy = structuredClone(m);
    copy.parts[0].ink = bad;
    assert.equal(validateMotion(copy).ok, false, `expected motion reject for path: ${bad}`);
    assert.throws(() => offlineSvg(m, bad), /path|SVG/i, `expected stillD reject for: ${bad}`);
  }
  for (const badPrefix of ["", "1abc", "0-test", "-1bad", "a b", "a}b{color:red", "x.y"]) {
    assert.throws(() => offlineSvg(m, m.parts[0].ink, { idPrefix: badPrefix }), /idPrefix/i, `offlineSvg prefix: ${badPrefix}`);
  }
});

test("offlineModule renderOfflineHtml enforces family/size/targetWidth and idPrefix constraints", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "oi-off-bounds-"));
  try {
    const compact = validMotion({ format: "compact" });
    const micro = {
      version: 1, name: "micro-sample", format: "micro-spot", width: 1448, height: 1086, durationMs: 1000, loop: true,
      parts: [{ id: "a", pivot: [0, 0], ink: "M 10 10 L 50 10 L 50 50 Z", tracks: {} }],
    };
    fs.writeFileSync(path.join(tmp, "c.mjs"), offlineModule(compact, compact.parts[0].ink).mjs);
    fs.writeFileSync(path.join(tmp, "m.mjs"), offlineModule(micro, micro.parts[0].ink).mjs);
    const cMod = await import(pathToFileURL(path.join(tmp, "c.mjs")).href);
    const mMod = await import(pathToFileURL(path.join(tmp, "m.mjs")).href);

    for (const opts of [{ size: "micro-spot" }, { size: "huge" }, { targetWidth: 64 }, { targetWidth: 72 }, { targetWidth: 0 }, { targetWidth: -5 }, { targetWidth: NaN }, { targetWidth: "160" }, { targetWidth: null }, { idPrefix: "1bad" }, { idPrefix: "a{b" }]) {
      assert.throws(() => cMod.renderOfflineHtml(opts), `compact should reject ${JSON.stringify(opts)}`);
    }
    assert.equal(cMod.renderOfflineHtml({ targetWidth: 72.5 }).width, 73);

    for (const opts of [{ size: "spot" }, { size: "inline" }, { targetWidth: 97 }, { targetWidth: 96.5 }, { targetWidth: 0 }]) {
      assert.throws(() => mMod.renderOfflineHtml(opts), `micro should reject ${JSON.stringify(opts)}`);
    }
    assert.equal(mMod.renderOfflineHtml({ targetWidth: 96.4 }).width, 96);
    assert.equal(mMod.renderOfflineHtml({ size: "micro-spot" }).width, 64);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("offlineSvg bypasses narrow draw.width clip during drawOn=1 hold", () => {
  const wide = {
    version: 1, name: "wide-draw", format: "micro-spot", width: 200, height: 150, durationMs: 1000, loop: true,
    parts: [{
      id: "bar", pivot: [100, 75],
      ink: "M 10 10 L 190 10 L 190 140 L 10 140 Z",
      draw: { d: "M 10 75 L 190 75", width: 10 },
      tracks: { drawOn: [[0, 1], [300, 0], [600, 1], [1000, 1]] },
    }],
  };
  const { animatedSvg } = offlineSvg(wide, wide.parts[0].ink);
  // Expect a full-canvas white flood rect inside the reveal mask toggled via visibility during full drawOn=1.
  assert.match(animatedSvg, /<mask id="oi-wide-draw-d0"[^>]*>[\s\S]*<rect width="200" height="150" fill="#fff"/);
});

test("offlineSvg uses 3-item discrete keyTimes so [0.9999, 1) renders stillD on non-binary loop durations", () => {
  for (const durationMs of [3300, 4800, 5200]) {
    const m = {
      version: 1, name: `smil-${durationMs}`, format: "micro-spot", width: 200, height: 150, durationMs, loop: true,
      parts: [{
        id: "p", pivot: [100, 75], ink: "M 10 10 L 50 10 L 50 50 Z",
        tracks: { x: [[0, 0], [1000, 10], [durationMs, 0]] },
      }],
    };
    const { animatedSvg } = offlineSvg(m, "M 10 10 L 50 10 L 50 50 Z");
    assert.match(animatedSvg, /calcMode="discrete" keyTimes="0;0\.0001;0\.9999" values="none;inline;none"/);
    assert.match(animatedSvg, /calcMode="discrete" keyTimes="0;0\.0001;0\.9999" values="inline;none;inline"/);
    assert.doesNotMatch(animatedSvg, /keyTimes="0;0\.0001;0\.9999;1"/);
  }
});

test("verify-exports fails closed on bad targets, missing lottieJson, mismatched alpha, and uses exact timestamps", async () => {
  const m = validMotion();
  for (const args of [
    { motion: m, stillD: m.parts[0].ink, targets: [] },
    { motion: m, stillD: m.parts[0].ink, targets: ["gif"] },
    { motion: m, stillD: m.parts[0].ink, targets: ["lottie-svg"] },
  ]) {
    await assert.rejects(() => verifyMotionExports(args), /target|lottieJson/i);
  }
  assert.throws(() => computeInkError(new Uint8Array([255]), new Uint8Array([255, 255])), /length/i);
  assert.throws(() => computeInkError([], []), /empty/i);
  assert.throws(() => computeInkError([NaN], [255]), /finite/i);
  assert.throws(() => computeInkError([0], [0]), /empty/i);

  const ts = sampleTimestamps(m, 60);
  assert.ok(ts.includes(4000 / 8), "expected exact duration/8");
  assert.ok(ts.includes(1000 / 60), "expected exact 1000/60 timestamp");
});

test("exporters and M2 tests have no internal plan/section references or --no-sandbox / brand browser paths", () => {
  const files = [
    "scripts/scene-compiler/exporters/motion-schema.mjs",
    "scripts/scene-compiler/exporters/offline-svg.mjs",
    "scripts/scene-compiler/exporters/lottie.mjs",
    "scripts/scene-compiler/exporters/reference.mjs",
    "scripts/scene-compiler/exporters/verify-exports.mjs",
    "animation/engine/motion-player.mjs",
    "animation/engine/motion-player.d.mts",
  ];
  for (const rel of files) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.doesNotMatch(text, /architecture-plan|§\d|Section \d/, `${rel} mentions internal plan/section`);
  }
  const verifier = fs.readFileSync(path.join(ROOT, "scripts/scene-compiler/exporters/verify-exports.mjs"), "utf8");
  assert.doesNotMatch(verifier, /--no-sandbox|google-chrome|\/Applications\//, "verify-exports.mjs must stay sandboxed and avoid hardcoded brand paths");
});

test("aeo-gen rejects drifted derived counts and unknown entity.json tokens", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "oi-aeo-drift-"));
  try {
    for (const rel of ["tools/aeo-gen.mjs", "tools/entity.json", "index.html", "styles/ink-illustration/catalog.json", "animation/manifest.json", "animation/lab.html"]) {
      const dst = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(ROOT, rel), dst);
    }
    const ep = path.join(tmp, "tools/entity.json");
    const orig = fs.readFileSync(ep, "utf8");

    const drifted = JSON.parse(orig);
    drifted.counts.timelineBeats = 999999;
    fs.writeFileSync(ep, JSON.stringify(drifted, null, 2));
    const r1 = spawnSync(process.execPath, ["tools/aeo-gen.mjs", "--check"], { cwd: tmp, encoding: "utf8" });
    assert.notEqual(r1.status, 0);
    assert.match(r1.stderr, /timelineBeats: repo has \d+, entity\.json has 999999/);

    const badTok = JSON.parse(orig);
    badTok.title = "Open Illustration {{noSuchCount}}";
    fs.writeFileSync(ep, JSON.stringify(badTok, null, 2));
    const r2 = spawnSync(process.execPath, ["tools/aeo-gen.mjs"], { cwd: tmp, encoding: "utf8" });
    assert.notEqual(r2.status, 0);
    assert.match(r2.stderr, /Unknown entity\.json count token: \{\{noSuchCount\}\}/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
