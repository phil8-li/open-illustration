/**
 * Reads `styles/ink-illustration/catalog.json` directly (never imports `src/` or `dist/`)
 * and returns derived scene and variant counts so adding a scene never requires editing
 * hardcoded numbers in tests.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "styles/ink-illustration/catalog.json"), "utf8"));
const released = JSON.parse(fs.readFileSync(path.join(ROOT, "test/fixtures/released-scenes.json"), "utf8"));

export const names = Object.freeze(Object.keys(catalog));
export const total = names.length;
export const micro = names.filter((n) => n.endsWith("-micro")).length;
export const canvas = names.filter((n) => n.endsWith("-canvas")).length;
export const compact = total - micro - canvas;
export const lightRasters = 3 * (compact + canvas) + 2 * micro;
export const pngs = lightRasters * 2;
export const webps = lightRasters * 2;
export const rasters = 12 * (compact + canvas) + 8 * micro;
export const pictures = rasters + total;

export const releasedScenes = released;
export const releasedNames = Object.freeze(released.scenes.map((s) => s.name));
export const releasedSet = new Set(releasedNames);

export function nextSceneId(entries = catalog) {
  return "A" + (Math.max(...Object.values(entries).map(row => Number(row.id.slice(1)))) + 1);
}

export function contributorExample(entries = catalog) {
  return fs.readFileSync(path.join(ROOT, "CONTRIBUTING.md"), "utf8").split("```js\n")[1].split("```")[0]
    .replace(/id: "A\d+"/, `id: "${nextSceneId(entries)}"`);
}
