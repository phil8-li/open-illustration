#!/usr/bin/env node
/**
 * Build the drawn pictures of a set from their scene programs.
 *
 *   node scripts/quiet-ink/build-scenes.mjs                       write every quiet-ink picture
 *   node scripts/quiet-ink/build-scenes.mjs write ask             write only these
 *   node scripts/quiet-ink/build-scenes.mjs --check               exit 1 when a file is out of date
 *   node scripts/quiet-ink/build-scenes.mjs --set styles/my-set   build another set
 *
 * A scene module has `kind` ("page", "sheet" or "spot") and a default export that returns a
 * program for the scene compiler. The still goes to `<kind>/<name>.svg`, a story to `motion/<name>.json`.
 *
 * A module may also export `bend`: for a part, a list of functions from a point to a point. The builder moves
 * every point of the compiled outline through them, so a sheet or a tuft of hairs bends along its length.
 * `options` goes to the compiler: the brush (`engine`) and the air around single layers (`breathingGap`).
 * Modules without `kind` belong to another builder and are left alone.
 *
 * The builder also keeps the entries of its pictures in `catalog.json` and `provenance.json`. The words come
 * from `briefs/<name>.md`. Entries of other pictures stay as they are.
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compile } from "../scene-compiler/compiler.mjs";
import { writeKeys } from "../scene-compiler/motion.mjs";
import { assertValidMotion } from "../scene-compiler/exporters/motion-schema.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DEFAULT_SET = path.join(REPO, "styles/quiet-ink");
/** Default master viewBoxes when a recipe does not declare viewBox per kind. */
const DEFAULT_FRAME = { page: [1448, 1086], sheet: [1448, 1086], spot: [1086, 1086] };

export function resolveSetDir(setArg) {
  if (!setArg) return DEFAULT_SET;
  if (setArg.includes("/") || setArg.includes("\\") || setArg.startsWith(".")) return path.resolve(setArg);
  return path.join(REPO, "styles", setArg);
}

async function readSetConfig(setDir = DEFAULT_SET) {
  const recipe = JSON.parse(await readFile(path.join(setDir, "recipe.json"), "utf8").catch(() => "{}"));
  const idPrefix = recipe.idPrefix ?? recipe.name ?? "quiet";
  const frame = Object.fromEntries(
    Object.entries(DEFAULT_FRAME).map(([k, fallback]) => [k, recipe.kinds?.[k]?.viewBox ?? fallback])
  );
  return { setDir, name: recipe.name ?? path.basename(setDir), idPrefix, frame };
}

/** The same path with every point moved. The commands stay, which is what a bend needs. */
export function warp(d, move) {
  return d.replace(/([MLC])([^MLCZ]*)/g, (_, command, list) => {
    const numbers = list.trim().split(/[\s,]+/).map(Number);
    const moved = [];
    for (let i = 0; i < numbers.length; i += 2) moved.push(...move([numbers[i], numbers[i + 1]]).map((n) => Math.round(n * 10) / 10));
    return `${command} ${moved.join(" ")} `;
  }).trim();
}

/** Compile. The bent outlines need the finished ink and its mask, so they are added after that. */
export function compileScene({ default: program, bend = {}, options = {} }) {
  const draft = program();
  const motion = Object.fromEntries(Object.entries(draft.motion ?? {}).map(([id, { bend: keys, ...tracks }]) => {
    if (keys && !bend[id]) throw new Error(`${draft.name}: "${id}" has a bend track. Export its shapes in "bend"`);
    return [id, tracks];
  }));
  const scene = compile({ ...draft, ...(draft.motion ? { motion } : {}) }, options);
  for (const [id, moves] of Object.entries(bend)) {
    const part = scene.motion.parts.find((item) => item.id === id);
    part.bend = moves.map((move) => ({ ink: warp(part.ink, move), ...(part.hide ? { hide: warp(part.hide, move) } : {}) }));
    part.tracks.bend = writeKeys(draft.motion[id].bend);
  }
  return scene;
}

export async function buildScene(file, config) {
  const cfg = config ?? await readSetConfig(path.resolve(path.dirname(file), ".."));
  const module = await import(pathToFileURL(file).href);
  const name = path.basename(file, ".mjs");
  const program = module.default();
  const { kind } = module;
  if (!cfg.frame[kind]) throw new Error(`${name}: kind is ${JSON.stringify(kind)}. Use ${Object.keys(cfg.frame).join(", ")}`);
  const expected = `${cfg.idPrefix}-${name}`;
  if (program.name !== expected) throw new Error(`${name}: the program is named "${program.name}". Use "${expected}"`);
  const [width, height] = cfg.frame[kind];
  const scene = compileScene(module);
  const files = new Map();
  files.set(`${kind}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n  <g id="ink" fill="currentColor">\n    <path fill-rule="evenodd" d="${scene.still}"/>\n  </g>\n</svg>\n`);
  if (scene.motion) {
    // The story plays once and ends on the still. The compiler writes loops for the ink-illustration set.
    const motion = { ...scene.motion, loop: false };
    assertValidMotion(motion);
    files.set(`motion/${name}.json`, `${JSON.stringify(motion)}\n`);
  }
  return { name, kind, scene, files };
}

const sorted = (value) => (value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])])) : value);

/** The catalog entry and the provenance record of a picture, with the words of its brief. */
async function entries({ name, kind, files }, cfg) {
  const brief = await readFile(path.join(cfg.setDir, `briefs/${name}.md`), "utf8");
  const line = (label) => brief.match(new RegExp(`^- \\*\\*${label}:\\*\\* (.*)$`, "m"))?.[1] ?? "";
  const still = `${kind}/${name}.svg`;
  const story = `motion/${name}.json`;
  const [width, height] = cfg.frame[kind];
  const id = `${cfg.idPrefix}/${name}`;
  return {
    catalog: {
      id, kind, src: still, width, height, title: brief.match(/^# (.*)$/m)[1], description: line("Message"),
      icon: line("Icon").match(/^`([a-z0-9-]+)`/)?.[1] ?? null, ...(files.has(story) ? { motion: story } : {}), status: "pending-review",
    },
    provenance: {
      id, kind, tool: "program", source: `scenes/${name}.mjs`, brief: `briefs/${name}.md`, reviewer: null, traced: false,
      outputs: Object.fromEntries([...files].map(([file, text]) => [file, createHash("sha256").update(text).digest("hex")])),
    },
  };
}

/** The names of the scenes that this file builds. */
export async function sceneNames(setDir = DEFAULT_SET) {
  const files = (await readdir(path.join(setDir, "scenes"))).filter((file) => file.endsWith(".mjs")).sort();
  const own = await Promise.all(files.map(async (file) => (await import(pathToFileURL(path.join(setDir, "scenes", file)).href)).kind));
  return files.filter((_, i) => own[i]).map((file) => file.slice(0, -4));
}

async function main(args) {
  let check = false;
  let setArg = null;
  const wanted = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--check") check = true;
    else if (arg === "--set") { setArg = args[++i]; if (!setArg) throw new Error("--set needs a set name or folder"); }
    else if (arg.startsWith("--set=")) setArg = arg.slice(6);
    else if (arg.startsWith("--")) throw new Error(`Unknown option: ${arg}`);
    else wanted.push(arg);
  }
  const cfg = await readSetConfig(resolveSetDir(setArg));
  const all = await sceneNames(cfg.setDir);
  const missing = wanted.filter((name) => !all.includes(name));
  if (missing.length) throw new Error(`No scene named ${missing.join(", ")}. There are ${all.join(", ")}`);
  let stale = 0;
  const put = async (file, text, hint = "") => {
    const target = path.join(cfg.setDir, file);
    if ((await readFile(target, "utf8").catch(() => null)) === text) return;
    if (check) { stale++; console.error(`${file} is out of date. Run: node scripts/quiet-ink/build-scenes.mjs ${setArg ? `--set ${setArg} ` : ""}${hint}`); return; }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, text);
    console.log(`wrote ${file}`);
  };
  const catalog = JSON.parse(await readFile(path.join(cfg.setDir, "catalog.json"), "utf8").catch(() => "{}"));
  const provenance = JSON.parse(await readFile(path.join(cfg.setDir, "provenance.json"), "utf8").catch(() => JSON.stringify({ version: 1, set: cfg.name, assets: {} })));
  for (const name of wanted.length ? wanted : all) {
    const built = await buildScene(path.join(cfg.setDir, "scenes", `${name}.mjs`), cfg);
    for (const [file, text] of built.files) await put(file, text, name);
    const entry = await entries(built, cfg);
    // A review changes only the status and the reviewer. Both stay while the picture stays the same.
    const known = provenance.assets[name];
    const same = known && JSON.stringify(sorted(known.outputs)) === JSON.stringify(sorted(entry.provenance.outputs));
    if (same) { entry.catalog.status = catalog[name]?.status ?? entry.catalog.status; entry.provenance.reviewer = known.reviewer; }
    catalog[name] = entry.catalog;
    provenance.assets[name] = entry.provenance;
  }
  await put("catalog.json", `${JSON.stringify(sorted(catalog), null, 2)}\n`);
  await put("provenance.json", `${JSON.stringify(sorted(provenance), null, 2)}\n`);
  if (stale) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
