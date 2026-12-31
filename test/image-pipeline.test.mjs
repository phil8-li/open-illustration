import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkSet, getSharp } from "../scripts/set/check-set.mjs";
import { createFolderAdapter, loadAdapter } from "../scripts/pipeline/adapter.mjs";
import { buildBrief } from "../scripts/pipeline/brief.mjs";
import { splitPathByContour } from "../scripts/pipeline/parts.mjs";
import { sha256File, stripSvgMetadata } from "../scripts/pipeline/provenance.mjs";
import { runImagePipeline } from "../scripts/pipeline/run-pipeline.mjs";
import { DEFAULT_TRACE_OPTIONS, tracePng } from "../scripts/pipeline/trace.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BRIEF_CLI = path.join(REPO_ROOT, "scripts/pipeline/brief.mjs");
const PIPELINE_CLI = path.join(REPO_ROOT, "scripts/pipeline/run-pipeline.mjs");
const RECIPE_PATH = path.join(REPO_ROOT, "styles/quiet-ink/recipe.json");

function makeTmpDir(prefix = "oi-pipe-test-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function svgToPng(svg, outPath, width = 724, height = 543) {
  const sharp = getSharp();
  await sharp(Buffer.from(svg, "utf8"), { density: 72 })
    .resize(width, height, { fit: "fill" })
    .flatten({ background: "#ffffff" })
    .png()
    .toFile(outPath);
}

function snapshotTreeHashes(dir, base = dir, out = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = path.join(dir, entry.name);
    const rel = path.relative(base, abs).replaceAll("\\", "/");
    if (entry.isDirectory()) snapshotTreeHashes(abs, base, out);
    else if (entry.isFile()) out[rel] = sha256File(abs);
  }
  return out;
}

test("brief builder reads recipe numbers, attaches 2 reviewed refs, supports --part/--joint and spot", () => {
  const page = buildBrief({ sentence: "an empty notifications page", kind: "page" });
  assert.equal(page.brief.id, "quiet/empty-notifications");
  assert.equal(page.references.length, 2);
  assert.match(page.prompt, /220 × 165 pt/);
  assert.match(page.prompt, /138–148 pt/);
  assert.match(page.prompt, /10–28%/);
  assert.match(page.prompt, /2\.2–8 pt/);
  assert.match(page.markdown, /https:\/\/github\.com\/phil8-li\/open-illustration\/blob\/main\//);
  assert.doesNotMatch(page.markdown, /(?:Users|home)\/[A-Za-z0-9_.-]+/);

  const part = buildBrief({ sentence: "an empty bell", kind: "page", part: "clapper", joint: "top" });
  assert.match(part.prompt, /Only the clapper, complete also where it was hidden, with the joint at the top end/);
  assert.deepEqual(part.part, { name: "clapper", joint: "top" });

  const spot = buildBrief({ sentence: "write a note", kind: "spot", name: "write" });
  assert.match(spot.prompt, /40 × 40/);
  assert.match(spot.prompt, /at most 5 strokes/);
  assert.equal(spot.brief.icon, "pencil");

  const cli = spawnSync(process.execPath, [BRIEF_CLI, "empty inbox and settings", "--kind", "page", "--json"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(cli.status, 0, cli.stderr);
  const parsed = JSON.parse(cli.stdout);
  assert.ok(parsed.warnings.some((w) => w.includes('"and"')));
});

test("tracePng defaults match 2x / blur 1.8 / threshold 132 / turdSize 24, drops speckles, and is byte-identical", async () => {
  assert.equal(DEFAULT_TRACE_OPTIONS.scale, 2);
  assert.equal(DEFAULT_TRACE_OPTIONS.blur, 1.8);
  assert.equal(DEFAULT_TRACE_OPTIONS.threshold, 132);
  assert.equal(DEFAULT_TRACE_OPTIONS.turdSize, 24);

  const tmp = makeTmpDir("oi-trace-test-");
  try {
    const pngPath = path.join(tmp, "sample.png");
    // One large square + one tiny 1x1 speckle that should disappear under blur/turdSize 24.
    await svgToPng(
      `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
        <rect x="40" y="40" width="120" height="120" fill="#000000"/>
        <rect x="10" y="10" width="1" height="1" fill="#000000"/>
      </svg>`,
      pngPath,
      200,
      200
    );
    const run1 = await tracePng(pngPath);
    const run2 = await tracePng(pngPath);
    assert.equal(run1.svg, run2.svg, "Tracing the same PNG must produce byte-identical SVG");
    assert.equal(run1.contours, 1, "Tiny 1px speckle should be dropped");
    assert.match(run1.svg, /fill="currentColor"/);
    assert.match(run1.svg, /fill-rule="evenodd"/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("splitPathByContour pairs outer contours with direct interior holes", () => {
  const d =
    "M 0 0 L 100 0 L 100 100 L 0 100 Z " +
    "M 20 20 L 80 20 L 80 80 L 20 80 Z " +
    "M 150 0 L 200 0 L 200 50 L 150 50 Z";
  const parts = splitPathByContour(d);
  assert.equal(parts.length, 2);
  assert.equal(parts[0].holes.length, 1);
  assert.equal(parts[1].holes.length, 0);
});

test("folder adapter reads PNGs offline and rejects unknown paid adapters", async () => {
  const tmp = makeTmpDir("oi-adapter-test-");
  try {
    await svgToPng('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" fill="#000"/></svg>', path.join(tmp, "b.png"), 20, 20);
    await svgToPng('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" fill="#000"/></svg>', path.join(tmp, "a.png"), 20, 20);
    const adapter = createFolderAdapter(tmp);
    assert.equal(adapter.paid, false);
    const out = await adapter.generate({});
    assert.deepEqual(out.candidates.map((f) => path.basename(f)), ["a.png", "b.png"]);
    await assert.rejects(() => loadAdapter("paid-cloud-model"), /Unknown image adapter/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("stripSvgMetadata removes comments, editor attributes, scripts, metadata, and event handlers", () => {
  const dirty = `<?xml version="1.0"?>
  <!-- secret comment -->
  <svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://example.org" inkscape:version="1.3" onload="alert(1)" viewBox="0 0 10 10">
    <metadata>private</metadata><title>t</title><desc>d</desc><script>x()</script>
    <g id="ink" fill="currentColor"><path d="M0 0L10 10Z"/></g>
  </svg>`;
  const clean = stripSvgMetadata(dirty);
  assert.doesNotMatch(clean, /<!--|<metadata|<title|<desc|<script|inkscape|onload|<\?xml/i);
  assert.match(clean, /<path d="M0 0L10 10Z"\/>/);
});

test("acceptance: three PNGs become a registered moving scene with one review step, and a second run changes nothing", async () => {
  const tmp = makeTmpDir("oi-e2e-pipe-");
  try {
    const setDir = path.join(tmp, "set");
    const rawDir = path.join(tmp, "raw");
    const workDir = path.join(tmp, "work");
    fs.mkdirSync(setDir, { recursive: true });
    fs.mkdirSync(rawDir, { recursive: true });
    fs.copyFileSync(RECIPE_PATH, path.join(setDir, "recipe.json"));
    fs.writeFileSync(path.join(setDir, "catalog.json"), "{}\n");
    fs.writeFileSync(path.join(setDir, "provenance.json"), JSON.stringify({ version: 1, set: "quiet-ink", assets: {} }, null, 2) + "\n");

    // Create 3 separate part PNGs (724x543, half of 1448x1086) representing a balanced 3-part scene.
    await svgToPng(
      `<svg xmlns="http://www.w3.org/2000/svg" width="724" height="543" viewBox="0 0 724 543">
        <path fill="#000000" fill-rule="evenodd" d="M212 47H512V517H212ZM228 63V501H496V63Z"/>
      </svg>`,
      path.join(rawDir, "frame.png")
    );
    await svgToPng(
      `<svg xmlns="http://www.w3.org/2000/svg" width="724" height="543" viewBox="0 0 724 543">
        <rect x="243" y="78" width="238" height="120" fill="#000000"/>
      </svg>`,
      path.join(rawDir, "header.png")
    );
    await svgToPng(
      `<svg xmlns="http://www.w3.org/2000/svg" width="724" height="543" viewBox="0 0 724 543">
        <rect x="262" y="260" width="200" height="20" fill="#000000"/>
      </svg>`,
      path.join(rawDir, "bar.png")
    );

    const commonArgs = {
      sentence: "a calm sample card",
      kind: "page",
      name: "sample-card",
      setInput: setDir,
      from: rawDir,
      parts: ["frame.png", "header.png", "bar.png"],
      joints: ["bottom", "top", "left"],
      workDir,
      date: "2026-12-31",
    };

    // Step 1: Review step (no --approve) does NOT modify catalog.json or provenance.json.
    const review = await runImagePipeline({ ...commonArgs, approve: false });
    assert.equal(review.status, "awaiting-review");
    assert.equal(review.parts.length, 3);
    assert.equal(fs.readFileSync(path.join(setDir, "catalog.json"), "utf8"), "{}\n");
    assert.ok(fs.existsSync(path.join(workDir, "brief.md")));
    assert.ok(fs.existsSync(path.join(workDir, "prompt.txt")));

    // Step 2: Approve & register in one command via CLI.
    const cli1 = spawnSync(
      process.execPath,
      [
        PIPELINE_CLI,
        commonArgs.sentence,
        "--kind",
        "page",
        "--name",
        "sample-card",
        "--set",
        setDir,
        "--from",
        rawDir,
        "--parts",
        "frame.png,header.png,bar.png",
        "--joints",
        "bottom,top,left",
        "--work",
        workDir,
        "--reviewer",
        "reviewer-test",
        "--date",
        "2026-12-31",
        "--approve",
        "--json",
      ],
      { cwd: REPO_ROOT, encoding: "utf8" }
    );
    assert.equal(cli1.status, 0, cli1.stderr || cli1.stdout);
    const out1 = JSON.parse(cli1.stdout);
    assert.equal(out1.status, "registered");
    assert.equal(out1.changed, true);
    assert.equal(out1.parts, 3);
    assert.equal(out1.svg, "page/sample-card.svg");
    assert.equal(out1.motion, "motion/sample-card.json");

    // Verify registered SVG passes set:check cleanly.
    const check = await checkSet(setDir, { strictViewBox: true });
    assert.equal(check.source, "catalog.json");
    assert.equal(check.ok, true, JSON.stringify(check.results.map((r) => r.findings)));

    // Verify motion.json v1 shape & staggered moving parts ending on rest.
    const motion = JSON.parse(fs.readFileSync(path.join(setDir, "motion/sample-card.json"), "utf8"));
    assert.equal(motion.version, 1);
    assert.equal(motion.name, "quiet-sample-card");
    assert.equal(motion.format, "compact");
    assert.equal(motion.loop, false);
    assert.equal(motion.width, 1448);
    assert.equal(motion.height, 1086);
    assert.equal(motion.parts.length, 3);
    for (const p of motion.parts) {
      assert.ok(p.ink.startsWith("M"));
      assert.equal(p.pivot.length, 2);
      const trackVals = Object.values(p.tracks);
      assert.ok(trackVals.length >= 1);
      for (const kf of trackVals) {
        assert.equal(kf[0][0], 0);
        assert.equal(kf[0][1], 0);
        assert.equal(kf.at(-1)[0], motion.durationMs);
        assert.equal(kf.at(-1)[1], 0);
        assert.ok(kf.every((k) => k.length === 2 || k.length === 6));
      }
    }

    // Verify provenance has tool, prompt, date, reviewer, hashes, and ZERO local paths.
    const provRaw = fs.readFileSync(path.join(setDir, "provenance.json"), "utf8");
    assert.doesNotMatch(provRaw, /(?:Users|home)\/[A-Za-z0-9_.-]+/);
    const prov = JSON.parse(provRaw);
    const rec = prov.assets["sample-card"];
    assert.equal(rec.tool, "local-folder");
    assert.equal(rec.reviewer, "reviewer-test");
    assert.equal(rec.date, "2026-12-31");
    assert.equal(rec.inputs.length, 3);
    assert.equal(rec.sha256.length, 64);
    assert.ok(rec.prompt.length > 50);

    // Step 3: Second run changes nothing (byte-for-byte identical).
    const before = snapshotTreeHashes(setDir);
    const out2 = await runImagePipeline({ ...commonArgs, approve: true, reviewer: "reviewer-test" });
    assert.equal(out2.changed, false);
    assert.deepEqual(out2.changedFiles, []);
    const after = snapshotTreeHashes(setDir);
    assert.deepEqual(after, before);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
