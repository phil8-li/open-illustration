import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { total } from "./fixtures/scene-counts.mjs";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(REPO_ROOT, "scripts/eval-motion-metrics.mjs");

function assertFiniteTree(value, trail = "root") {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `Expected finite number at ${trail}, got ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertFiniteTree(item, `${trail}[${i}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value)) {
      assertFiniteTree(val, `${trail}.${key}`);
    }
  }
}

test("eval-motion-metrics measures bend()-only story (team) with real vertex displacement", () => {
  const stdout = execFileSync(process.execPath, [SCRIPT, "--story", "team", "--strict"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  const data = JSON.parse(stdout);
  assert.equal(data.count, 1);
  assert.equal(data.restExactCount, 1);
  assert.equal(data.hardCraftPassCount, 1);
  assert.equal(data.stories.length, 1);

  const team = data.stories[0];
  assert.equal(team.name, "team");
  assert.equal(team.markers.bend, true);
  assert.ok(team.movingActors >= 1, `expected movingActors >= 1, got ${team.movingActors}`);
  assert.ok(team.peakDisp > 0, `expected peakDisp > 0, got ${team.peakDisp}`);
  assert.ok(team.maxHeroDispU > 0, `expected maxHeroDispU > 0, got ${team.maxHeroDispU}`);
  assert.ok(team.heroCssPx >= 2.0, `expected heroCssPx >= 2.0, got ${team.heroCssPx}`);
  assert.ok(team.maHoldMs > 0, `expected maHoldMs > 0, got ${team.maHoldMs}`);
  assert.equal(team.restExact, true);
  assert.equal(team.hardCraftPass, true);
  assertFiniteTree(data);
});

test("eval-motion-metrics evaluates recents-canvas with eye lead, blink, overlap, and readability", () => {
  const stdout = execFileSync(process.execPath, [SCRIPT, "--story", "recents-canvas", "--strict"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  const data = JSON.parse(stdout);
  assert.equal(data.count, 1);
  const rc = data.stories[0];
  assert.equal(rc.name, "recents-canvas");
  assert.equal(rc.format, "canvas");
  assert.ok(rc.movingActors >= 3, `expected movingActors >= 3, got ${rc.movingActors}`);
  assert.ok(rc.distinctPeakBuckets >= 2, `expected distinctPeakBuckets >= 2, got ${rc.distinctPeakBuckets}`);
  assert.equal(rc.readableAtDelivery, true);
  assert.equal(rc.markers.eyeLead, true);
  assert.equal(rc.markers.blink, true);
  assert.equal(rc.markers.bend, true);
  assert.equal(rc.restExact, true);
  assert.equal(rc.hardCraftPass, true);
  assertFiniteTree(data);
});

test("eval-motion-metrics runs across all stories cleanly with strict craft & rest checks", () => {
  const expectedCount = total;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "oi-eval-metrics-"));
  const outPath = path.join(tmpDir, "metrics.json");
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, "--out", outPath, "--strict"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
    const summary = JSON.parse(stdout);
    const full = JSON.parse(fs.readFileSync(outPath, "utf8"));

    assert.equal(summary.count, expectedCount);
    assert.equal(summary.restExactCount, expectedCount);
    assert.equal(summary.hardCraftPassCount, expectedCount);
    assert.equal(full.stories.length, expectedCount);

    // Backwards-compatible keys + new rollups
    for (const key of [
      "count",
      "avgKinematicIndex",
      "avgMaHoldMs",
      "zeroMaCount",
      "lowOverlapCount",
      "avgTimingContrast",
      "avgTailRatio",
      "unreadableCount",
      "doubleBobCount",
      "deadPlateauCount",
      "hairlineFxCount",
      "lateShadowCount",
      "restExactCount",
      "hardCraftPassCount",
      "weakestByKinematics",
    ]) {
      assert.ok(key in summary, `Missing summary key: ${key}`);
    }

    // All three bend-only scenes get real kinematic telemetry.
    for (const bendOnly of ["team", "share", "collaboration"]) {
      const entry = full.stories.find((s) => s.name === bendOnly);
      assert.ok(entry, `Missing ${bendOnly} in full output`);
      assert.ok(entry.movingActors >= 1, `${bendOnly} movingActors=${entry.movingActors}`);
      assert.ok(entry.peakDisp > 0, `${bendOnly} peakDisp=${entry.peakDisp}`);
      assert.ok(entry.maHoldMs > 0, `${bendOnly} maHoldMs=${entry.maHoldMs}`);
      assert.ok(entry.kinematicIndex >= 70, `${bendOnly} kinematicIndex=${entry.kinematicIndex}`);
    }

    // Verify zero NaN or Infinity anywhere in the serialized output or numeric fields.
    const raw = fs.readFileSync(outPath, "utf8");
    assert.doesNotMatch(raw, /\b(NaN|Infinity)\b/);
    assertFiniteTree(full);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("eval-motion-metrics fails cleanly on an unknown --story name", () => {
  assert.throws(
    () =>
      execFileSync(process.execPath, [SCRIPT, "--story", "does-not-exist"], {
        cwd: REPO_ROOT,
        encoding: "utf8",
        stdio: "pipe",
      }),
    /Unknown story name/
  );
});
