/** Adds compiled scenes to the four files that list every scene. It only appends, or updates what it added before. */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { SceneError } from "./errors.mjs";

const STYLE = "styles/ink-illustration";
const MADE = "Compiled from scenes/";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Replace the line of a scene in `src/ink-core.ts`, or add it after the last one. */
function putLine(text, open, close, key, line) {
  const start = text.indexOf(open);
  const end = text.indexOf(close, start);
  if (start < 0 || end < 0) throw new Error(`src/ink-core.ts has no ${open}`);
  const body = text.slice(start, end);
  const own = body.split("\n").find((row) => row.trimStart().startsWith(`${key}:`));
  return text.slice(0, start) + (own === undefined ? `${body}${line}\n` : body.replace(own, line)) + text.slice(end);
}

/** The new text of every shared file, by path from the root. `scenes`: `[{ scene, program, files }]`. */
export async function registerScenes(root, scenes) {
  const read = async (file) => readFile(path.join(root, file), "utf8");
  const json = async (file) => JSON.parse(await read(`${STYLE}/${file}`));
  const [catalog, guide, provenance] = await Promise.all(["catalog.json", "guide.json", "provenance.json"].map(json));
  let core = await read("src/ink-core.ts");
  for (const { scene, program, files } of scenes) {
    const { name, family } = scene;
    const { meta } = program;
    if (catalog[name] && !provenance.assets[name]?.source.startsWith(MADE)) throw new SceneError("CONTACT_CONFLICT", "name", "belongs to a released drawing", { scene: name, hint: "Released scenes never change. Choose another name" });
    for (const field of ["id", "title", "description", "means", "says", "rungWhy", "beats", "references", "guide"]) if (!meta?.[field]) throw new SceneError("UNKNOWN_FIELD", `meta.${field}`, "is missing", { scene: name });
    const taken = Object.entries(catalog).find(([other, { id }]) => other !== name && id === meta.id);
    if (taken) throw new SceneError("UNKNOWN_FIELD", "meta.id", `is ${meta.id}, the id of ${taken[0]}`, { scene: name });
    const [svg, png] = [`artwork/${name}-v1.svg`, `artwork/${name}-v1.png`];
    catalog[name] = { id: meta.id, title: meta.title, description: meta.description, src: svg, rasterSrc: png, width: scene.width, height: scene.height };
    guide.scenes[name] = { ...guide.scenes[name], ...meta.guide };
    provenance.assets[name] = {
      version: 1, sha256: sha256(files.get(svg)), source: `${MADE}${name}.mjs, format 1, seed ${scene.seed}`, referenceNames: meta.references,
      rasterSource: png, rasterSha256: sha256(files.get(png)), review: meta.review ?? "Pending review", svg,
    };
    core = putLine(core, "export const illustrationCatalog", "})", JSON.stringify(name), `  ${JSON.stringify(name)}: { "id": ${JSON.stringify(meta.id)}, "title": ${JSON.stringify(meta.title)}, "description": ${JSON.stringify(meta.description)}, "svg": 1 },`);
    if (family === "micro-spot") {
      const action = name.replace(/-micro$/, "");
      const key = /^[a-z]+$/.test(action) ? action : JSON.stringify(action);
      core = putLine(core, "export const microSpotIllustrations", "} as const", key, `  ${key}: ${JSON.stringify(name)},`);
    }
  }
  const text = (value) => `${JSON.stringify(value, null, 2)}\n`;
  return new Map([[`${STYLE}/catalog.json`, text(catalog)], [`${STYLE}/guide.json`, text(guide)], [`${STYLE}/provenance.json`, text(provenance)], ["src/ink-core.ts", core]]);
}
