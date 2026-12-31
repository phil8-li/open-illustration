import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildScene, warp } from "../scripts/quiet-ink/build-scenes.mjs";

const SET = path.join(path.dirname(fileURLToPath(import.meta.url)), "../styles/quiet-ink");
const names = (await readdir(path.join(SET, "scenes"))).filter((file) => file.endsWith(".mjs")).map((file) => file.slice(0, -4));

for (const name of names) {
  test(`quiet-ink ${name}: the files are what the program draws`, async () => {
    const { files } = await buildScene(path.join(SET, "scenes", `${name}.mjs`));
    for (const [file, text] of files) assert.equal(await readFile(path.join(SET, file), "utf8"), text, `${file} is out of date. Run: node scripts/quiet-ink/build-scenes.mjs ${name}`);
  });

  test(`quiet-ink ${name}: a page moves inside the picture and plays once, a spot is still`, async () => {
    const { kind, scene, files } = await buildScene(path.join(SET, "scenes", `${name}.mjs`));
    const story = files.get(`motion/${name}.json`);
    if (kind === "spot") return assert.equal(story, undefined);
    const motion = JSON.parse(story);
    assert.equal(motion.loop, false);
    const movers = motion.parts.filter((part) => Object.keys(part.tracks).length);
    assert.ok(movers.length >= 2 && movers.length <= 3, `${movers.length} parts move`);
    assert.ok(movers.length < motion.parts.length, "every part moves, so this is an entrance and not a story");
    assert.ok(scene.duration >= 2500 && scene.duration <= 8000);
  });

  test(`quiet-ink ${name}: has a brief`, async () => {
    const brief = await readFile(path.join(SET, "briefs", `${name}.md`), "utf8");
    for (const line of ["Message", "Next step", "Action", "Weight", "Solid shape", "Left out"]) assert.match(brief, new RegExp(`^- \\*\\*${line}:\\*\\*`, "m"));
  });
}

test("a bend moves the points of a path and keeps its commands", () => {
  assert.equal(warp("M 0 0 L 10 5 C 1 2 3 4 5 6 Z", ([x, y]) => [x + 1, y * 2]), "M 1 0 L 11 10 C 2 4 4 8 6 12 Z");
});
