#!/usr/bin/env node
/**
 *   cli.mjs build [name…] [--check] [--out <dir>]   compile, check, export and register
 *   cli.mjs pack [name…] --out <dir> [--seed <n>]   blind review pack with real frames
 *   cli.mjs dev <name>                              live preview
 */
import { execFile } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { compile } from "./compiler.mjs";
import { SceneError } from "./errors.mjs";
import { exportScene } from "./export.mjs";
import { checkGeometry } from "./quality/geometry-check.mjs";
import { checkMotion } from "./quality/motion-check.mjs";
import { styleMeter } from "./quality/style-meter.mjs";
import { registerScenes } from "./register.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const STYLE = "styles/ink-illustration";
const run = promisify(execFile);

/** Read a program again, also when it was imported before. */
export async function loadProgram(file, version = "") {
  const module = await import(`${pathToFileURL(file).href}${version && `?${version}`}`);
  if (typeof module.default !== "function") throw new SceneError("UNKNOWN_FIELD", "default", "must be a function that returns the scene", { scene: path.basename(file, ".mjs") });
  return module;
}

/** All complaints of the three checkers, one line each, with the place in the picture. */
export function inspect(scene) {
  const issues = [
    ...checkGeometry(scene).issues,
    ...styleMeter({ d: scene.still, family: scene.family }).issues,
    ...(scene.poseAt ? checkMotion(scene).issues : []),
  ];
  const seen = new Map();
  for (const { code, message, at, ms } of issues) {
    const key = `${code} ${message}`;
    if (!seen.has(key)) seen.set(key, { code, text: `${message}${at ? ` at [${at.map((n) => Math.round(n)).join(", ")}]` : ""}${ms === undefined ? "" : ` from ${Math.round(ms)} ms`}` });
  }
  return [...seen.values()];
}

export async function sceneNames(root = ROOT) {
  const files = (await readdir(path.join(root, STYLE, "scenes"))).filter((file) => file.endsWith(".mjs"));
  const ids = await Promise.all(files.map(async (file) => (await loadProgram(path.join(root, STYLE, "scenes", file))).default().meta?.id ?? "Z"));
  return files.map((file, i) => [ids[i], file.slice(0, -4)]).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, name]) => name);
}

async function write(file, bytes) {
  const current = await readFile(file).catch(() => null);
  if (current?.equals(Buffer.from(bytes))) return;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

/** One drawing, including geometry, style, motion and export budget checks. */
export async function measureScene(program) {
  const started = performance.now();
  const scene = compile(program);
  const issues = inspect(scene);
  if (issues.length) throw new Error(`${program.name} does not pass:\n${issues.map(({ code, text }) => `  ${code}: ${text}`).join("\n")}`);
  const files = await exportScene(scene, program.meta);
  return { scene, files, elapsed: performance.now() - started };
}

/** Build into `root`. The path of everything that a build writes comes back. */
async function build(root, names) {
  const scenes = [];
  for (const name of names) {
    const program = (await loadProgram(path.join(root, STYLE, "scenes", `${name}.mjs`))).default();
    if (program.name !== name) throw new SceneError("UNKNOWN_FIELD", "name", `is "${program.name}" in the file ${name}.mjs`, { scene: name });
    const { scene, files, elapsed } = await measureScene(program);
    scenes.push({ scene, program, files });
    console.log(`${name}: ${Math.round(elapsed)} ms`);
  }
  const written = [];
  for (const [file, bytes] of await registerScenes(root, scenes)) { await write(path.join(root, file), bytes); written.push(file); }
  for (const { files } of scenes) for (const [file, bytes] of files) { await write(path.join(root, STYLE, file), bytes); written.push(`${STYLE}/${file}`); }
  const script = (file, ...args) => run(process.execPath, [path.join(root, "scripts", file), ...args], { cwd: root }).catch((error) => { throw new Error(`${file} failed:\n${error.stdout}${error.stderr}`); });
  await script("analyze-ink-topology.mjs", ...names);
  await script("build-animation-manifests.mjs");
  await script("build-guide.mjs");
  return [...written, ...names.map((name) => `${STYLE}/animation/topology/${name}.json`), `${STYLE}/animation/index.mjs`, "animation/index.mjs", "animation/manifest.json", "src/ink-guide-data.ts"];
}

/** Keep originals on the same volume until every replacement succeeds. */
export async function publishFiles(root, copy, files, originals) {
  async function readTarget(file) {
    return readFile(path.join(root, file)).catch(error => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
  }
  async function check(file) {
    const current = await readTarget(file);
    const expected = originals.get(file) ?? null;
    if (current ? !expected?.equals(current) : expected !== null) {
      throw new Error(`${file} changed during the build. Stopping publication.`);
    }
  }
  // Detect conflicts across the entire batch before touching any destination.
  if (originals) {
    for (const file of files.keys()) await check(file);
  } else {
    originals = new Map();
    for (const file of files.keys()) originals.set(file, await readTarget(file));
  }
  const backups = await mkdtemp(path.join(copy, "originals-"));
  const replaced = [];
  try {
    for (const [file, bytes] of files) {
      const target = path.join(root, file);
      const current = originals.get(file);
      if (current?.equals(bytes)) continue;
      const backup = current && path.join(backups, String(replaced.length));
      if (backup) await copyFile(target, backup);
      else await mkdir(path.dirname(target), { recursive: true });
      await check(file);
      await rename(path.join(copy, file), target);
      replaced.push({ target, backup });
    }
  } catch (error) {
    const failures = [];
    for (const { target, backup } of replaced.reverse()) {
      try {
        if (backup) await rename(backup, target);
        else await rm(target);
      } catch (failure) { failures.push(failure); }
    }
    if (failures.length) throw new AggregateError([error, ...failures], `Rollback incomplete. Originals retained in ${backups}`);
    throw error;
  }
}

/** Validate in a private copy on the same filesystem before replacing any output. */
async function buildApart(names, publish = false) {
  await mkdir(path.join(ROOT, ".local"), { recursive: true });
  const copy = await mkdtemp(path.join(ROOT, ".local", "scenes-"));
  let cleanup = true;
  try {
    for (const folder of ["scripts", "animation", "src"]) await cp(path.join(ROOT, folder), path.join(copy, folder), { recursive: true });
    await cp(path.join(ROOT, STYLE), path.join(copy, STYLE), { recursive: true, filter: (file) => !/variants\/(svg|png|webp)$/.test(file) });
    await cp(path.join(ROOT, "package.json"), path.join(copy, "package.json"));
    const originals = new Map();
    if (publish) {
      for (const entry of await readdir(copy, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const file = path.join(entry.parentPath, entry.name);
        originals.set(path.relative(copy, file), await readFile(file));
      }
    }
    const files = new Map();
    for (const file of await build(copy, names)) files.set(file, await readFile(path.join(copy, file)));
    if (publish) {
      try { await publishFiles(ROOT, copy, files, originals); }
      catch (error) {
        if (error instanceof AggregateError) cleanup = false;
        throw error;
      }
    }
    return files;
  } finally {
    if (cleanup) await rm(copy, { recursive: true, force: true });
  }
}

async function main() {
  const { values, positionals: [command, ...chosen] } = parseArgs({ allowPositionals: true, options: { check: { type: "boolean" }, out: { type: "string" }, seed: { type: "string" }, port: { type: "string" } } });
  const known = await sceneNames();
  for (const name of chosen) if (command !== "dev" && !known.includes(name)) throw new Error(`There is no scene "${name}". Choose from ${known.join(", ")}`);
  const names = chosen.length ? known.filter((name) => chosen.includes(name)) : known;
  if (command === "build" && (values.check || values.out)) {
    const files = await buildApart(names);
    if (values.out) {
      if ((await readdir(values.out).catch(() => [])).length) throw new Error(`${values.out} is not empty`);
      for (const [file, bytes] of files) await write(path.join(values.out, file), bytes);
      console.log(`Wrote ${files.size} files to ${values.out}`);
      return;
    }
    const stale = [];
    for (const [file, bytes] of files) if (!(await readFile(path.join(ROOT, file)).catch(() => null))?.equals(bytes)) stale.push(file);
    if (stale.length) throw new Error(`Out of date. Run npm run scenes:build\n${stale.map((file) => `  ${file}`).join("\n")}`);
    console.log(`${files.size} files are up to date`);
  } else if (command === "build") {
    console.log(`Wrote ${(await buildApart(names, true)).size} files. Next: npm run build && npm run variants && npm run assets:record`);
  } else if (command === "pack") {
    if (!values.out) throw new Error("Name an empty folder with --out");
    const { packScenes } = await import("./pack.mjs");
    await packScenes({ root: ROOT, names, out: values.out, seed: values.seed === undefined ? undefined : Number(values.seed) });
  } else if (command === "dev") {
    const { preview } = await import("./dev-preview.mjs");
    await preview({ root: ROOT, name: chosen[0], port: Number(values.port ?? 4173) });
  } else throw new Error("Use build, pack or dev");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error instanceof SceneError || !process.env.DEBUG ? error.message : error); process.exitCode = 1; });
}
