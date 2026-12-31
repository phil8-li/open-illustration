import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gzip = (file) => gzipSync(fs.readFileSync(path.join(ROOT, file))).length;

/** Every file that `file` loads at once: static imports and re-exports, not `import()`. */
function graph(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const source = fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, spec] of source.matchAll(/^(?:import|export)\b[^;]*?["'](\.[^"']+)["']/gm)) graph(path.posix.join(path.posix.dirname(file), spec), seen);
  return seen;
}
const total = (...files) => [...files.reduce((seen, file) => graph(file, seen), new Set())].reduce((sum, file) => sum + gzip(file), 0);

/** What a host downloads, in gzipped bytes as shipped. Each limit is at most 3% above the size at the last release. */
const LIMITS = {
  "./html": 6675,
  "./email": 7855,
  "./react, without React": 9108,
  "./catalog": 9940,
  "./animation/lazy": 13100,
  "the rig, loaded when a pointer enters": 17750,
};

const sizes = {
  "./html": total("dist/html.js"),
  "./email": total("dist/email.js"),
  "./react, without React": total("dist/ink.js"),
  "./catalog": total("dist/ink-catalog.js"),
  "./animation/lazy": total("animation/lazy.mjs"),
  "the rig, loaded when a pointer enters": total("animation/lazy.mjs", "animation/engine/svg-rig.mjs", "animation/engine/physics.mjs") - total("animation/lazy.mjs"),
};

for (const [what, bytes] of Object.entries(sizes)) {
  test(`${what} stays small`, () => {
    assert.ok(bytes > 1000 && bytes <= LIMITS[what], `${what} is ${bytes} bytes, the limit is ${LIMITS[what]}. If the growth is needed, set a new limit and say why in the commit.`);
  });
}

/** Modules that load only when a story or the `entrance` option asks. Stories and the player's first load do not. */
const ON_DEMAND = {
  "animation/engine/cinema.mjs": 4420,
  "animation/engine/cinema-fx.mjs": 4450,
  "animation/engine/entrance.mjs": 7800,
  "animation/engine/motion-player.mjs": 4000,
  "animation/engine/character.mjs": 2700,
};

for (const [file, limit] of Object.entries(ON_DEMAND)) {
  test(`${file} stays small`, () => {
    const bytes = gzip(file);
    assert.ok(bytes > 1000 && bytes <= limit, `${file} is ${bytes} bytes, the limit is ${limit}. If the growth is needed, set a new limit and say why in the commit.`);
  });
}

test("the player loads none of the on-demand modules at once", () => {
  assert.deepEqual([...graph("animation/lazy.mjs")].filter((file) => /entrance|cinema|svg-rig|motion-player/.test(file)), []);
});

test("no renderer loads the search data", () => {
  for (const entry of ["dist/html.js", "dist/email.js", "dist/ink.js"]) {
    assert.deepEqual([...graph(entry)].filter((file) => /guide|ink-state/.test(file)), [], entry);
  }
});
