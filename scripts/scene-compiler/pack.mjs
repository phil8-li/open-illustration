/** Blind review pack: the chosen scenes with their real frames, mixed with the GOLD drawings of the same family. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { compile } from "./compiler.mjs";
import { strip } from "./frames.mjs";
import { reviewPack } from "./quality/review-pack.mjs";

const GOLD = {
  "micro-spot": ["add-note-micro", "first-project-micro"],
  canvas: ["welcome-canvas", "chats-canvas", "notifications-canvas", "recents-canvas", "automations-canvas"],
  compact: ["artifacts", "welcome", "sign-in", "notifications", "chats"],
};

export async function packScenes({ root, names, out, seed }) {
  const style = path.join(root, "styles/ink-illustration");
  const catalog = JSON.parse(await readFile(path.join(style, "catalog.json"), "utf8"));
  const items = [];
  for (const name of names) {
    const program = (await import(pathToFileURL(path.join(style, "scenes", `${name}.mjs`)).href)).default();
    const scene = compile(program);
    const frames = strip(scene);
    items.push({ name, source: "new", family: scene.family, svg: frames[0], frames });
  }
  for (const [family, group] of Map.groupBy(items, item => item.family)) {
    for (const name of GOLD[family].slice(0, group.length)) {
      items.push({ name, source: "reviewed", family, svg: await readFile(path.join(style, catalog[name].src), "utf8") });
    }
  }
  await reviewPack({ items, out, seed });
  console.log(`Wrote ${items.length} drawings to ${out}. Send blind/ only to still reviewers and motion/ separately to motion reviewers. Keep answer-key.json private.`);
}
