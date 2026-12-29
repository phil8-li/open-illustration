import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildSpecimens, SPECIMENS } from "../scripts/scene-compiler/build-specimens.mjs";
import { compile } from "../scripts/scene-compiler/compiler.mjs";
import { bounds, crossings, flatten } from "../scripts/scene-compiler/geometry.mjs";
import { PARTS } from "../scripts/scene-compiler/parts/index.mjs";

const REQUIRED_PARTS = [
  "sheet", "card", "envelope", "folder", "tray", "clipboard", "checkbox", "pencil",
  "signpost", "flashlight", "chainLink", "padlock", "calendar", "cord", "tickCluster", "speechBubble", "prose",
];

test("all 17 required parametric parts exist and compile without self-crossings", () => {
  for (const name of REQUIRED_PARTS) {
    assert.ok(Object.hasOwn(PARTS, name), `missing required part ${name}`);
  }
  for (const spec of SPECIMENS) {
    if (!spec.families.includes("compact")) continue;
    const compiled = compile({ version: 1, name: "part-check", family: "compact", seed: 12, parts: { p: spec.part } });
    assert.equal(crossings(flatten(compiled.still, 0.05)).length, 0, `${spec.label} has self-crossings`);
  }
});

test("mirroring flips silhouettes while keeping noFlip marks (ticks and prose) facing left-to-right", () => {
  const normal = compile({ version: 1, name: "m", family: "compact", seed: 7, parts: { t: { use: "tick", at: [724, 543], size: [120, 120], depth: 1 } } });
  const mirrored = compile({ version: 1, name: "m", family: "compact", seed: 7, parts: { t: { use: "tick", at: [724, 543], size: [120, 120], mirror: true, depth: 1 } } });
  assert.equal(normal.still, mirrored.still, "tick must not flip when mirrored");

  const sheetNormal = compile({ version: 1, name: "s", family: "compact", seed: 7, parts: { s: { use: "sheet", at: [724, 543], size: [360, 460], fold: "tr", lines: 2, depth: 1 } } });
  const sheetMirrored = compile({ version: 1, name: "s", family: "compact", seed: 7, parts: { s: { use: "sheet", at: [724, 543], size: [360, 460], fold: "tr", lines: 2, mirror: true, depth: 1 } } });
  assert.notEqual(sheetNormal.still, sheetMirrored.still, "sheet outline with fold must flip when mirrored");
});

test("flashlight beam is airy (no silhouette mask) and chainLink weaves over and under", () => {
  const torch = compile({
    version: 1, name: "torch", family: "compact", seed: 7,
    parts: { t: { use: "flashlight", at: [600, 500], size: [360, 84], depth: 2, front: 1, beam: { reach: 420 } } },
  });
  const beam = torch.layers.find((l) => l.id === "t:beam");
  assert.ok(beam, "flashlight with beam produces a beam layer");
  assert.equal(beam.silhouette, null, "light beam must have no opaque silhouette");

  const linked = compile({
    version: 1, name: "links", family: "micro-spot", seed: 7,
    parts: {
      a: { use: "chainLink", at: [600, 560], size: [360, 210], tilt: 10, depth: 2, gauge: 52 },
      b: { use: "chainLink", at: [810, 530], size: [360, 210], tilt: -14, depth: 1, front: 3, gauge: 52, weave: { with: "a", over: 0 } },
    },
  });
  assert.deepEqual(linked.layers.map((l) => l.id), ["b", "a", "b:front"]);
  const [l, , r] = bounds(flatten(linked.layers[2].ink));
  assert.ok(r - l > 40, "woven front overlap patch has real ink");
});

test("buildSpecimens generates light and dark specimen sheets for every supported optical size", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "oi-specimens-"));
  try {
    const sheets = await buildSpecimens({ out: dir, families: ["micro-spot", "compact"] });
    assert.ok(sheets.some((s) => s.family === "micro-spot" && s.width === 64 && s.tone === "light"));
    assert.ok(sheets.some((s) => s.family === "micro-spot" && s.width === 64 && s.tone === "dark"));
    assert.ok(sheets.some((s) => s.family === "compact" && s.width === 160 && s.tone === "light"));
    assert.ok(sheets.some((s) => s.family === "compact" && s.width === 224 && s.tone === "dark"));
    const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
    assert.equal(manifest.sheets.length, sheets.length);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
