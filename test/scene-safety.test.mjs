import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { compile } from "../scripts/scene-compiler/compiler.mjs";
import { exportScene } from "../scripts/scene-compiler/export.mjs";
import { validateMotion } from "../scripts/scene-compiler/exporters/motion-schema.mjs";
import { packScenes } from "../scripts/scene-compiler/pack.mjs";
import { registerScenes } from "../scripts/scene-compiler/register.mjs";
import { renderOfflineHtml } from "../styles/ink-illustration/offline/invite-micro.mjs";
import invite from "../styles/ink-illustration/scenes/invite-micro.mjs";
import { illustrationAliases } from "@phil8-li/open-illustration/catalog";
import { contributorExample, nextSceneId, names, releasedSet, pngs, webps } from "./fixtures/scene-counts.mjs";

const style = "styles/ink-illustration";
const read = file => readFile(file, "utf8");
const programs = names.filter(name => !releasedSet.has(name));
async function temporary(t) {
  await mkdir(".local", { recursive: true });
  const dir = await mkdtemp(".local/check-");
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("offline labels preserve replacement tokens", () => {
  for (const animated of [true, false]) {
    const { html } = renderOfflineHtml({ animated, alt: "A $& B $' $$" });
    assert.equal(html.split("<svg").length, 2);
    assert.ok(html.includes('aria-label="A $&amp; B $&#39; $$"'));
  }
});

for (const [name, field] of [["wait-micro", "action"], ["invite-micro", "meta.id"]]) {
  test("registration protects " + field, async () => {
    const program = invite();
    program.name = name;
    program.meta.id = nextSceneId();
    const files = new Map(["svg", "png"].map(ext => [`artwork/${name}-v1.${ext}`, "bytes"]));
    await assert.rejects(registerScenes(".", [{ scene: program, program, files }]), new RegExp(field));
  });
}

test("contributor example uses a free name and ID", async () => {
  const source = contributorExample();
  const catalog = JSON.parse(await read(style + "/catalog.json"));
  assert.ok(!names.includes(source.match(/name: "([^"]+)"/)[1]));
  assert.ok(!Object.values(catalog).some(e => e.id === source.match(/id: "(A\d+)"/)[1]));
});

test("bend keys need targets at compile time", () => {
  const program = invite();
  program.motion.card.bend = [[0,0],[1200,1],[3300,0]];
  assert.throws(() => compile(program), /motion.card.bend/);
});

test("bend targets reach motion and sampled ink and mask", async () => {
  const program = invite();
  const card = compile(program).layers.find(p => p.id === "card");
  const shift = d => d.replace(/\d+(?:\.\d+)?/, x => String(Number(x) + 2));
  const target = { ink: shift(card.ink), hide: shift(card.silhouette) };
  program.parts.card.bend = [target];
  program.motion.card.bend = [[0,0],[1200,1],[3300,0]];
  const scene = compile(program);
  assert.deepEqual(validateMotion(scene.motion).errors, []);
  const files = await exportScene(scene, program.meta);
  assert.ok(files.get("offline/invite-micro.mjs").includes(target.ink));
  assert.deepEqual(scene.motion.parts.find(p => p.id === "card").bend, [target]);
  assert.equal(scene.poseAt(1200).get("card").d, target.ink);
  assert.equal(scene.poseAt(1200).get("card").silhouette, target.hide);
  assert.notEqual(scene.poseAt(600).get("card").d, card.ink);
});

test("bend targets reject incompatible paths before sampling", () => {
  const program = invite();
  program.parts.card.bend = [{ ink: "M0 0L1 1Z" }];
  program.motion.card.bend = [[0,0],[1200,1],[3300,0]];
  assert.throws(() => compile(program), /bend.*template/);
});

test("blind packs balance each family and isolate films", async t => {
  // Two candidates always fit, even when all are micro-spots.
  for (let i = 0; i < programs.length; i += 2) {
    const batch = programs.slice(i, i + 2);
    const out = await temporary(t);
    await packScenes({ root: ".", names: batch, out, seed: 1 });
    const key = JSON.parse(await read(path.join(out, "answer-key.json")));
    for (const family of new Set(key.map(k => k.family))) {
      const group = key.filter(k => k.family === family);
      assert.equal(group.filter(k => k.source === "new").length, group.filter(k => k.source === "reviewed").length);
    }
    assert.deepEqual((await readdir(path.join(out, "blind"))).sort(), ["large","real","sheets"]);
    assert.equal((await readdir(path.join(out, "motion"))).length, batch.length * 2);
  }
});

async function sceneCopy(t) {
  const dir = await temporary(t);
  for (const part of ["scripts", "src", "animation", "package.json", style]) {
    await cp(part, path.join(dir, part), { recursive: true, filter: f => !f.endsWith("/variants") });
  }
  return dir;
}

test("late guide failure leaves shared files and artwork untouched", async t => {
  const dir = await sceneCopy(t);
  const file = path.join(dir, style, "scenes/invite-micro.mjs");
  await writeFile(file, (await read(file)).replace("1207", "1208").replace("Come on in", "Different title"));
  await writeFile(path.join(dir, "scripts/build-guide.mjs"), 'throw Error("guide failure")');
  const files = ["src/ink-core.ts", style + "/catalog.json", style + "/artwork/invite-micro-v1.svg"];
  const snapshot = () => Promise.all(files.map(f => read(path.join(dir, f))));
  const before = await snapshot();
  await assert.rejects(promisify(execFile)(process.execPath, ["scripts/scene-compiler/cli.mjs","build","invite-micro"], { cwd: dir }), /guide failure/);
  assert.equal(JSON.stringify(await snapshot()) === JSON.stringify(before), true);
});

test("isolated builds drop root privileges", async () => {
  const workflow = await read(".github/workflows/test.yml");
  assert.match(workflow, /unshare -n --setgid[ =]"\$\(id -g\)" --setuid[ =]"\$\(id -u\)"/);
  assert.doesNotMatch(workflow, /unshare -n npm/);
});

test("asset counts match deliveries", async () => {
  const text = await read("docs/ASSETS.md");
  for (const phrase of [names.length+" optimized", pngs+" transparent PNG", webps+" lossless"]) assert.ok(text.includes(phrase), phrase);
});
test("generated summary acknowledges Lottie", async () => {
  assert.ok((await read("llms.txt")).includes("Lottie JSON"));
});
test("brush choices await judgement", async () => {
  for (const file of ["scripts/scene-compiler/compiler.mjs","CHANGELOG.md","CONTRIBUTING.md"]) {
    assert.ok(!/winning (?:per-family )?brush|chosen by blind/i.test(await read(file)), file);
  }
});
test("player budget excludes stories", async () => {
  assert.ok((await read("docs/MOTION.md")).includes("`<= 4,000 B` player only"));
});
test("portable formats point to shipped files", async () => {
  const text = await read("docs/MOTION.md");
  for (const file of ["offline/search.mjs","lottie/search.json"]) assert.ok(text.includes(file), file);
});

test("publication restores existing files and removes additions at every failed replacement", async t => {
  const { publishFiles } = await import("../scripts/scene-compiler/cli.mjs");
  const root = await temporary(t);
  const files = new Map(Array.from({ length: 16 }, (_, i) => [`output-${i}`, Buffer.from("new " + i)]));
  const targets = [...files.keys()].map(file => path.join(root, file));
  for (const [i, file] of targets.entries()) if (i % 3 !== 1) await writeFile(file, "old " + i);
  const snapshot = () => Promise.all(targets.map(file => read(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  })));
  const before = await snapshot();
  for (let missing = 0; missing <= files.size; missing++) {
    const stage = await temporary(t);
    for (const [i, [file, bytes]] of [...files].entries()) if (i !== missing) await writeFile(path.join(stage, file), bytes);
    if (missing === files.size) {
      await publishFiles(root, stage, files);
      assert.deepEqual(await snapshot(), [...files.values()].map(String));
    } else {
      await assert.rejects(publishFiles(root, stage, files), {code:"ENOENT"});
      assert.deepEqual(await snapshot(), before, "failure at " + missing);
    }
  }
});

test("blind packs refuse shortages and give each candidate a distinct anchor", async t => {
  const root = await sceneCopy(t);
  const example = contributorExample();
  const name = example.match(/name: "([^"]+)"/)[1];
  const sceneDir = path.join(root, style, "scenes");
  await writeFile(path.join(sceneDir, name + ".mjs"), example);
  const run = (...args) => promisify(execFile)(process.execPath, ["scripts/scene-compiler/cli.mjs", ...args], { cwd: root });
  await run("build", name);
  assert.ok(JSON.parse(await read(path.join(root, style, "catalog.json")))[name]);
  await assert.rejects(run("pack", name, "invite-micro", "add-link-micro", "--out", "oversized"), /missing 1 .*anchor/i);
  const { stdout } = await run("pack", name, "invite-micro", "--out", "round");
  const key = JSON.parse(await read(path.join(root, "round/answer-key.json")));
  const micro = key.filter(k => k.family === "micro-spot");
  assert.ok(micro.some(k => k.name === name && k.source === "new"));
  assert.equal(micro.filter(k => k.source === "reviewed").length, micro.length / 2);
  assert.ok(key[0].seed > 1 && !stdout.includes(String(key[0].seed)));
  assert.equal(new Set(micro.map(k => k.name)).size, micro.length);

  const batch = [];
  for (let i = 0; i < 12; i++) {
    const candidate = `card-${i}-micro`;
    batch.push(candidate);
    await writeFile(path.join(sceneDir, candidate + ".mjs"), example.replace(name, candidate).replace("1207", String(1300+i)));
  }
  const out = await temporary(t);
  for (let count = 3; count <= batch.length; count++) {
    await assert.rejects(packScenes({root, names:batch.slice(0,count), out}), new RegExp(`missing ${count-2} micro-spot anchor`, "i"));
    assert.deepEqual(await readdir(out), []);
  }
  for (const name of batch) {
    const folder = path.join(out, name);
    await packScenes({root, names:[name], out:folder});
    const pair = JSON.parse(await read(path.join(folder, "answer-key.json")));
    assert.deepEqual(pair.filter(k => k.source === "new").map(k => k.name), [name]);
    assert.equal(pair.filter(k => k.source === "reviewed").length, 1);
    assert.equal(new Set(pair.map(k => k.id)).size, 2);
  }
});

test("registration preserves every resolver alias and action across families", async () => {
  for (const [name, owner] of Object.entries(illustrationAliases)) {
    for (const candidate of [name, name + "-micro"]) {
      if (candidate === owner) continue;
      const program = invite();
      program.name = candidate;
      program.family = candidate === name ? "compact" : "micro-spot";
      program.meta.id = nextSceneId();
      const files = new Map(["svg", "png"].map(ext => [`artwork/${candidate}-v1.${ext}`, "bytes"]));
      await assert.rejects(registerScenes(".", [{scene:program, program, files}]), {code:"CONTACT_CONFLICT"}, candidate);
    }
  }
});

test("contributor example follows the next catalog ID after additions", async () => {
  const catalog = JSON.parse(await read(style + "/catalog.json"));
  for (let i = 0; i <= 10; i++) {
    const example = contributorExample(catalog);
    const program = (await import("data:text/javascript," + encodeURIComponent(example))).default();
    assert.equal(program.meta.id, nextSceneId(catalog));
    catalog["extra-" + i] = {id:program.meta.id};
  }
});

test("publication refuses edits, deletions and additions since staging", async t => {
  const { publishFiles } = await import("../scripts/scene-compiler/cli.mjs");
  const files = new Map(Array.from({length:12}, (_, i) => ["file-" + i, Buffer.from("new-" + i)]));
  for (const [i, changed] of [...files.keys()].entries()) {
    const root = await temporary(t);
    const stage = await temporary(t);
    const originals = new Map();
    for (const [file, bytes] of files) {
      await writeFile(path.join(stage, file), bytes);
      if (file === changed && i % 3 === 0) continue;
      const old = file === changed && i % 2 ? bytes : Buffer.from("old-" + file);
      originals.set(file, old);
      await writeFile(path.join(root, file), old);
    }
    if (i % 3 === 1) await rm(path.join(root, changed));
    else await writeFile(path.join(root, changed), "edited-" + i);
    const snapshot = async () => Promise.all((await readdir(root)).sort().map(file => read(path.join(root, file))));
    const before = await snapshot();
    await assert.rejects(publishFiles(root, stage, files, originals), new RegExp(changed + ".*changed"));
    assert.deepEqual(await snapshot(), before);
  }
});

test("scene builds preserve edits made while compiling", async t => {
  const root = await sceneCopy(t);
  const core = path.resolve(root, "src/ink-core.ts");
  const script = path.join(root, "scripts/build-guide.mjs");
  await writeFile(script, (await read(script)) + '\nawait import("node:fs/promises").then(fs => fs.appendFile(' + JSON.stringify(core) + ', "// edit"));\n');
  const before = await read(core);
  await assert.rejects(promisify(execFile)(process.execPath, ["scripts/scene-compiler/cli.mjs","build","invite-micro"], {cwd:root}), /ink-core\.ts.*changed/);
  assert.equal(await read(core), before + "// edit");
});

test("packing reports unknown families with the compiler choices", async t => {
  const root = await temporary(t);
  const dir = path.join(root, style, "scenes");
  await mkdir(dir, {recursive:true});
  await writeFile(path.join(root, style, "catalog.json"), "{}");
  const source = await read(style + "/scenes/invite-micro.mjs");
  for (const [i, family] of ["micro","spot","wide","Canvas","COMPACT","", "small","micro_spot","compact ","print","constructor","__proto__"].entries()) {
    const name = "sample-" + i;
    await writeFile(path.join(dir, name + ".mjs"), source.replace('"micro-spot"', JSON.stringify(family)));
    await assert.rejects(packScenes({root, names:[name], out:root}), {code:"UNKNOWN_FAMILY", message:/micro-spot, compact, canvas/});
  }
});
