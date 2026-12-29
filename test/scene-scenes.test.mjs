import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compile } from "../scripts/scene-compiler/compiler.mjs";
import { measureMotionGzipBytes, validateMotion } from "../scripts/scene-compiler/exporters/motion-schema.mjs";
import { offlineSvg } from "../scripts/scene-compiler/exporters/offline-svg.mjs";
import { checkGeometry } from "../scripts/scene-compiler/quality/geometry-check.mjs";
import { checkMotion } from "../scripts/scene-compiler/quality/motion-check.mjs";
import { styleMeter } from "../scripts/scene-compiler/quality/style-meter.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SCENES_DIR = path.join(ROOT, "styles/ink-illustration/scenes");
const REBUILDS_DIR = path.join(SCENES_DIR, "rebuilds");

test("every scene program has no imports, <=40 lines, >=4 ranges, and passes all checks in <=2s", async () => {
  const files = (await readdir(SCENES_DIR)).filter((f) => f.endsWith(".mjs")).sort();
  assert.deepEqual(files, ["add-link-micro.mjs", "all-done.mjs", "invite-micro.mjs", "missing-page.mjs", "search.mjs"]);
  for (const file of files) {
    const full = path.join(SCENES_DIR, file);
    const source = await readFile(full, "utf8");
    assert.doesNotMatch(source, /^\s*import\b/m, `${file} must have zero imports`);
    const lines = source.trimEnd().split("\n").length;
    assert.ok(lines <= 40, `${file} has ${lines} lines (target <= 40)`);

    const mod = await import(pathToFileURL(full).href);
    assert.ok(mod.ranges && Object.keys(mod.ranges).length >= 4, `${file} needs >= 4 parametric ranges`);

    const started = performance.now();
    const compiled = compile(mod.default());
    const elapsed = performance.now() - started;
    assert.ok(elapsed <= 2000, `${file} compiled in ${Math.round(elapsed)}ms (limit 2000ms)`);

    const g = checkGeometry(compiled);
    assert.equal(g.ok, true, `${file} geometry: ${JSON.stringify(g.issues)}`);
    const st = styleMeter({ d: compiled.still, family: compiled.family });
    assert.equal(st.ok, true, `${file} style: ${JSON.stringify(st.issues)}`);
    const m = checkMotion(compiled);
    assert.equal(m.ok, true, `${file} motion: ${JSON.stringify(m.issues.slice(0, 3))}`);
    const sc = validateMotion(compiled.motion, { checkBudget: true });
    assert.equal(sc.ok, true, `${file} schema: ${JSON.stringify(sc.errors)}`);
    assert.ok(measureMotionGzipBytes(compiled.motion) <= 20000);
    offlineSvg(compiled.motion, compiled.still, { checkBudget: true });
  }
});

test("all 3 rebuild reference proofs pass geometry, style, and motion and are not registered", async () => {
  const catalog = JSON.parse(await readFile(path.join(ROOT, "styles/ink-illustration/catalog.json"), "utf8"));
  const files = (await readdir(REBUILDS_DIR)).filter((f) => f.endsWith(".mjs")).sort();
  assert.deepEqual(files, ["add-note-micro.mjs", "chats.mjs", "notifications.mjs"]);
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(REBUILDS_DIR, file)).href);
    const program = mod.default();
    assert.equal(Object.hasOwn(catalog, program.name), false, `rebuild ${program.name} must never be registered`);
    const compiled = compile(program);
    assert.equal(checkGeometry(compiled).ok, true, `${file} geometry`);
    assert.equal(styleMeter({ d: compiled.still, family: compiled.family }).ok, true, `${file} style`);
    assert.equal(checkMotion(compiled).ok, true, `${file} motion`);
  }
});
