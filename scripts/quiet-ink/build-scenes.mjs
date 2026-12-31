#!/usr/bin/env node
/**
 * Build the drawn pictures of the quiet-ink set from their scene programs.
 *
 *   node scripts/quiet-ink/build-scenes.mjs            write every picture
 *   node scripts/quiet-ink/build-scenes.mjs write ask  write only these
 *   node scripts/quiet-ink/build-scenes.mjs --check    exit 1 when a file is out of date
 *
 * A scene module has `kind` ("page", "sheet" or "spot") and a default export that returns a
 * program for the scene compiler. The still goes to `<kind>/<name>.svg`, a story to `motion/<name>.json`.
 *
 * A module may also export `bend`: for a part, a list of functions from a point to a point. The builder moves
 * every point of the compiled outline through them, so a sheet or a tuft of hairs bends along its length.
 * `options` goes to the compiler: the brush (`engine`) and the air around single layers (`breathingGap`).
 * Modules without `kind` belong to another builder and are left alone.
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compile } from "../scene-compiler/compiler.mjs";
import { writeKeys } from "../scene-compiler/motion.mjs";
import { assertValidMotion } from "../scene-compiler/exporters/motion-schema.mjs";

const SET = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../styles/quiet-ink");
/** Width and height of the master. The compiler draws in 1448 × 1086, and a spot uses the left square of it. */
const FRAME = { page: [1448, 1086], sheet: [1448, 1086], spot: [1086, 1086] };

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

export async function buildScene(file) {
  const module = await import(pathToFileURL(file).href);
  const name = path.basename(file, ".mjs");
  const program = module.default();
  const { kind } = module;
  if (!FRAME[kind]) throw new Error(`${name}: kind is ${JSON.stringify(kind)}. Use ${Object.keys(FRAME).join(", ")}`);
  if (program.name !== `quiet-${name}`) throw new Error(`${name}: the program is named "${program.name}". Use "quiet-${name}"`);
  const [width, height] = FRAME[kind];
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

/** The names of the scenes that this file builds. */
export async function sceneNames() {
  const files = (await readdir(path.join(SET, "scenes"))).filter((file) => file.endsWith(".mjs")).sort();
  const own = await Promise.all(files.map(async (file) => (await import(pathToFileURL(path.join(SET, "scenes", file)).href)).kind));
  return files.filter((_, i) => own[i]).map((file) => file.slice(0, -4));
}

async function main(args) {
  const check = args.includes("--check");
  const wanted = args.filter((arg) => !arg.startsWith("--"));
  const all = await sceneNames();
  const missing = wanted.filter((name) => !all.includes(name));
  if (missing.length) throw new Error(`No scene named ${missing.join(", ")}. There are ${all.join(", ")}`);
  let stale = 0;
  for (const name of wanted.length ? wanted : all) {
    const { files } = await buildScene(path.join(SET, "scenes", `${name}.mjs`));
    for (const [file, text] of files) {
      const target = path.join(SET, file);
      const current = await readFile(target, "utf8").catch(() => null);
      if (current === text) continue;
      if (check) { stale++; console.error(`${file} is out of date. Run: node scripts/quiet-ink/build-scenes.mjs ${name}`); continue; }
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, text);
      console.log(`wrote ${file}`);
    }
  }
  if (stale) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
