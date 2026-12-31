import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { assertValidMotion } from "../scripts/scene-compiler/exporters/motion-schema.mjs";
import { evalReferencePose } from "../scripts/scene-compiler/exporters/reference.mjs";
import { flatten } from "../scripts/scene-compiler/geometry.mjs";
import { checkQuietMotion } from "../scripts/scene-compiler/quality/quiet-motion-check.mjs";
import { apply } from "../scripts/scene-compiler/transform.mjs";
import { buildScene, sceneNames, warp } from "../scripts/quiet-ink/build-scenes.mjs";

const SET = path.join(path.dirname(fileURLToPath(import.meta.url)), "../styles/quiet-ink");
const recipe = JSON.parse(await readFile(path.join(SET, "recipe.json"), "utf8"));
const names = await sceneNames();

for (const name of names) {
  test(`quiet-ink ${name}: the files are what the program draws`, async () => {
    const { files } = await buildScene(path.join(SET, "scenes", `${name}.mjs`));
    for (const [file, text] of files) assert.equal(await readFile(path.join(SET, file), "utf8"), text, `${file} is out of date. Run: node scripts/quiet-ink/build-scenes.mjs ${name}`);
  });

  test(`quiet-ink ${name}: a page or sheet moves inside the picture and plays once, a spot is still`, async () => {
    const { kind, scene, files } = await buildScene(path.join(SET, "scenes", `${name}.mjs`));
    const story = files.get(`motion/${name}.json`);
    if (kind === "spot") return assert.equal(story, undefined);
    const motion = JSON.parse(story);
    assert.equal(motion.loop, false);
    const movers = motion.parts.filter((part) => Object.keys(part.tracks).length);
    assert.ok(movers.length >= 2 && movers.length <= 3, `${movers.length} parts move`);
    assert.ok(new Set(movers.map((part) => JSON.stringify(part.tracks))).size > 1, "every part moves alike, so this is an entrance and not a story");
    const { default: program } = await import(`../styles/quiet-ink/scenes/${name}.mjs`);
    const meta = program().meta ?? {};
    if (meta.motionProfile) {
      const profile = recipe.motionProfiles[meta.motionProfile];
      assert.ok(profile, `unknown motionProfile "${meta.motionProfile}"`);
      assert.ok(profile.allowedIds.includes(`quiet/${name}`), `quiet/${name} is not allowed to use motionProfile "${meta.motionProfile}"`);
    }
    const [shortest, longest] = (meta.motionProfile ? recipe.motionProfiles[meta.motionProfile] : recipe.kinds[kind]).seconds;
    assert.ok(scene.duration >= shortest * 1000 && scene.duration <= longest * 1000, `${scene.duration} ms is outside ${shortest} to ${longest} s`);
    const deliveryWidth = recipe.kinds[kind].frame[0];
    const check = checkQuietMotion(motion, { deliveryWidth, ...(meta.links ? { links: meta.links } : {}) });
    assert.equal(check.ok, true, check.issues.map((item) => `${item.code}: ${item.message}`).join("; "));
  });

  test(`quiet-ink ${name}: what touches stays together within 1 pt`, async () => {
    const { bend = {}, contacts, kind } = await import(`../styles/quiet-ink/scenes/${name}.mjs`);
    if (kind === "spot") return;
    assert.ok(contacts?.length, 'export the contacts of the story: [{ part, at, on?, along?, axis?, from?, to? }]');
    const motion = JSON.parse(await readFile(path.join(SET, `motion/${name}.json`), "utf8"));
    const unit = 1448 / recipe.kinds[kind].frame[0];
    const where = (pose, id, at) => {
      const { matrix, bend: share } = pose.get(id);
      const bent = share ? bend[id][0](at) : at;
      return apply(matrix, at.map((n, i) => n + (bent[i] - n) * share));
    };
    for (const { part, at, on, along, axis, from = 0, to = motion.durationMs } of contacts) {
      const line = along && flatten(along, 0.05)[0];
      const height = ([x]) => line.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a))[1];
      for (let ms = from; ms <= to; ms += 1000 / 60) {
        const pose = evalReferencePose(motion, ms);
        const here = where(pose, part, at);
        const there = along ? [here[0], height(here) + at[1] - height(at)] : on ? where(pose, on, at) : at;
        const slip = Math.hypot(axis === "y" ? 0 : here[0] - there[0], here[1] - there[1]) / unit;
        assert.ok(slip <= 1, `${part} slips ${slip.toFixed(2)} pt from ${on ?? (along ? "its line" : "its place")} at ${Math.round(ms)} ms`);
      }
    }
  });

  test(`quiet-ink ${name}: has a brief`, async () => {
    const brief = await readFile(path.join(SET, "briefs", `${name}.md`), "utf8");
    for (const line of ["Message", "Next step", "Action", "Weight", "Solid shape", "Left out"]) assert.match(brief, new RegExp(`^- \\*\\*${line}:\\*\\*`, "m"));
  });
}

test("create-folder and create-note match in kind, frame, and invite duration", async () => {
  const folder = JSON.parse(await readFile(path.join(SET, "motion/create-folder.json"), "utf8"));
  const note = JSON.parse(await readFile(path.join(SET, "motion/create-note.json"), "utf8"));
  assert.equal(folder.width, note.width);
  assert.equal(folder.height, note.height);
  assert.equal(folder.durationMs, note.durationMs);
  assert.equal(folder.loop, false);
  assert.equal(note.loop, false);
});

test("a bend moves the points of a path and keeps its commands", () => {
  assert.equal(warp("M 0 0 L 10 5 C 1 2 3 4 5 6 Z", ([x, y]) => [x + 1, y * 2]), "M 1 0 L 11 10 C 2 4 4 8 6 12 Z");
});

test("quiet-ink catalog and provenance stay in lockstep and every master matches its recorded hash", async () => {
  const catalog = JSON.parse(await readFile(path.join(SET, "catalog.json"), "utf8"));
  const provenance = JSON.parse(await readFile(path.join(SET, "provenance.json"), "utf8"));
  const sha = (buf) => createHash("sha256").update(buf).digest("hex");

  const catNames = Object.keys(catalog).sort();
  const provNames = Object.keys(provenance.assets).sort();
  assert.deepEqual(catNames, provNames, "catalog.json and provenance.json must list the exact same entries");
  assert.equal(catNames.length, 38, "quiet-ink set should contain 16 pages + 6 sheets + 2 create cards + 12 spots + 2 remakes");

  for (const name of catNames) {
    const entry = catalog[name];
    const prov = provenance.assets[name];
    const svgBuf = await readFile(path.join(SET, entry.src));
    const expectedSvgHash = prov.outputs?.[entry.src] ?? prov.outputSha256;
    assert.ok(expectedSvgHash, `${name}: missing recorded SVG SHA-256 in provenance.json`);
    assert.equal(sha(svgBuf), expectedSvgHash, `${name}: ${entry.src} hash changed without updating provenance.json`);

    if (entry.motion) {
      const motBuf = await readFile(path.join(SET, entry.motion));
      const motion = JSON.parse(motBuf.toString("utf8"));
      assertValidMotion(motion);
      assert.equal(motion.loop, false, `${name}: quiet-ink motion must play once (loop: false)`);
      const expectedMotHash = prov.outputs?.[entry.motion] ?? prov.motionSha256;
      if (expectedMotHash) {
        assert.equal(sha(motBuf), expectedMotHash, `${name}: ${entry.motion} hash mismatch`);
      }
      if (!name.startsWith("quiet-") && !names.includes(name)) {
        const deliveryWidth = recipe.kinds[entry.kind].frame[0];
        const check = checkQuietMotion(motion, { deliveryWidth });
        assert.equal(check.ok, true, `${name}: ${check.issues.map((i) => `${i.code}: ${i.message}`).join("; ")}`);
      }
    } else {
      assert.equal(entry.kind, "spot", `${name}: pages and sheets must include a play-once motion story`);
    }
  }
});
