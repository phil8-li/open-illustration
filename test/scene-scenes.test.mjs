import assert from "node:assert/strict";
import { contributorExample, names, releasedSet } from "./fixtures/scene-counts.mjs";
import { measureScene } from "../scripts/scene-compiler/cli.mjs";
import { exportScene } from "../scripts/scene-compiler/export.mjs";
import { registerScenes } from "../scripts/scene-compiler/register.mjs";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compile } from "../scripts/scene-compiler/compiler.mjs";
import { measureMotionGzipBytes, validateMotion } from "../scripts/scene-compiler/exporters/motion-schema.mjs";
import { checkGeometry } from "../scripts/scene-compiler/quality/geometry-check.mjs";
import { checkMotion } from "../scripts/scene-compiler/quality/motion-check.mjs";
import { styleMeter } from "../scripts/scene-compiler/quality/style-meter.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SCENES_DIR = path.join(ROOT, "styles/ink-illustration/scenes");
const REBUILDS_DIR = path.join(SCENES_DIR, "rebuilds");

function checkPrograms(files, catalog) {
  assert.deepEqual(files, catalog.filter(name => !releasedSet.has(name)).map(name => name + ".mjs").sort());
}

test("scene coverage accepts an additional registered program", async () => {
  const files = (await readdir(SCENES_DIR)).filter(f => f.endsWith(".mjs"));
  checkPrograms([...files, "travel.mjs"].sort(), [...names, "travel"]);
});

test("every scene program has no imports, <=40 lines, >=4 ranges, compiles, passes checks and exports within 20s", async t => {
  const out = await mkdtemp(path.join(tmpdir(), "scene-delivery-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const files = (await readdir(SCENES_DIR)).filter((f) => f.endsWith(".mjs")).sort();
  checkPrograms(files, names);
  for (const file of files) {
    const full = path.join(SCENES_DIR, file);
    const source = await readFile(full, "utf8");
    assert.doesNotMatch(source, /^\s*import\b/m, `${file} must have zero imports`);
    const lines = source.trimEnd().split("\n").length;
    assert.ok(lines <= 40, `${file} has ${lines} lines (target <= 40)`);

    const mod = await import(pathToFileURL(full).href);
    assert.ok(mod.ranges && Object.keys(mod.ranges).length >= 4, `${file} needs >= 4 parametric ranges`);

    const program = mod.default();
    const { scene: compiled, files: exports, elapsed } = await measureScene(program);
    assert.ok(elapsed <= 20_000, `${file} took ${Math.round(elapsed)}ms (limit 20000ms)`);
    assert.ok(exports.has(`offline/${program.name}.mjs`));
    const shared = await registerScenes(ROOT, [{ scene: compiled, program, files: exports }]);
    for (const [name, bytes] of [...shared, ...exports]) {
      const target = path.join(out, name);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, bytes);
    }
    const sc = validateMotion(compiled.motion, { checkBudget: true });
    assert.equal(sc.ok, true, `${file} schema: ${JSON.stringify(sc.errors)}`);
    assert.ok(measureMotionGzipBytes(compiled.motion) <= 20000);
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

test("the contributor program meets the same scene requirements", async () => {
  const example = contributorExample();
  assert.doesNotMatch(example, /^\s*import\b/m);
  assert.ok(example.trimEnd().split("\n").length <= 40, example.trimEnd().split("\n").length + " lines");
  const mod = await import("data:text/javascript," + encodeURIComponent(example));
  assert.ok(Object.keys(mod.ranges).length >= 4);
  for (let seed = 1; seed <= 10; seed++) {
    const program = mod.default({seed});
    assert.equal(compile(program).seed, seed);
  }
  const program = mod.default();
  const scene = compile(program);
  assert.equal(checkGeometry(scene).ok, true);
  assert.equal(styleMeter({d:scene.still, family:scene.family}).ok, true);
  assert.equal(checkMotion(scene).ok, true);
  await registerScenes(ROOT, [{scene, program, files:await exportScene(scene, program.meta)}]);
});

test("the benchmark measures compilation, inspection and every export together", async () => {
  for (const name of names.filter(n => !releasedSet.has(n))) {
    const mod = await import(pathToFileURL(path.join(SCENES_DIR, name + ".mjs")));
    for (const seed of [41, 73]) {
      const program = mod.default({seed});
      // Bound the measured interval from inside format validation and story export.
      const {version, meta: {beats}} = program;
      let compiling, exporting;
      Object.defineProperty(program, "version", {get() { compiling ??= performance.now(); return version; }});
      Object.defineProperty(program.meta, "beats", {get() { exporting = performance.now(); return beats; }});
      const start = performance.now();
      const {scene, files, elapsed} = await measureScene(program);
      assert.ok(elapsed >= exporting - compiling, "timer must include compilation through story export");
      assert.equal(scene.seed, seed);
      assert.ok(elapsed > 0 && elapsed <= performance.now() - start);
      assert.equal(files.size, 7);
      assert.ok(files.has(`offline/${name}.mjs`));
    }
  }
});
