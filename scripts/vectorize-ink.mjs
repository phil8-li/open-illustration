#!/usr/bin/env node
// Trace reviewed PNG masters into transparent SVG paths. See the skill for usage.
import { createRequire } from "node:module";
import { realpathSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const { Potrace } = require(process.env.POTRACE_MODULE || "potrace");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const styleDir = join(root, "styles/command-space-ink");

// At original resolution, 144 retains dark brush edges and open dry-brush gaps.
// The near-white paper texture is deliberately outside this single ink layer.
// Speckles below three source pixels disappear, while longer brush breaks stay.
const parameters = {
  threshold: 144,
  blackOnWhite: true,
  turdSize: 2,
  turnPolicy: Potrace.TURNPOLICY_MINORITY,
  alphaMax: 1,
  optCurve: true,
  optTolerance: 0.15,
};

export async function traceInkPng(input) {
  const source = await readFile(input);
  const { data: normalized, info } = await sharp(source)
    .flatten({ background: "#ffffff" })
    .greyscale()
    .png()
    .toBuffer({ resolveWithObject: true });
  const trace = new Potrace(parameters);
  await new Promise((done, fail) => {
    trace.loadImage(normalized, (error) => (error ? fail(error) : done()));
  });
  const path = trace.getPathTag().match(/\bd="([^"]+)"/)?.[1];
  if (!path || !/^M/.test(path)) throw new Error(`No ink paths in ${input}`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}" viewBox="0 0 ${info.width} ${info.height}">\n  <g id="ink" fill="currentColor">\n    <path fill-rule="evenodd" d="${path}"/>\n  </g>\n</svg>\n`;
  return {
    svg,
    width: info.width,
    height: info.height,
    bytes: Buffer.byteLength(svg),
    contours: (path.match(/\bM/g) || []).length,
  };
}

async function vectorize(input, output, { check = false } = {}) {
  const result = await traceInkPng(input);
  if (check) {
    let committed;
    try {
      committed = await readFile(output, "utf8");
    } catch (err) {
      return { ok: false, output, reason: `missing committed SVG (${err.code || err.message})` };
    }
    if (committed !== result.svg) {
      return {
        ok: false,
        output,
        reason: `traced SVG (${result.bytes} bytes) differs from committed SVG (${Buffer.byteLength(committed)} bytes)`,
      };
    }
    return { ok: true, output, ...result };
  }
  await writeFile(output, result.svg);
  console.log(`${output}: ${result.width}×${result.height}, ${result.bytes} bytes, ${result.contours} contours`);
  return { ok: true, output, ...result };
}

async function runCli() {
  const rawArgs = process.argv.slice(2);
  const check = rawArgs.includes("--check");
  const args = rawArgs.filter((a) => a !== "--check");

  if (args.length === 1 && args[0] === "--all") {
    const catalog = JSON.parse(await readFile(join(styleDir, "catalog.json"), "utf8"));
    const entries = Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b));
    if (entries.length === 0) throw new Error("No catalog entries found");
    const failures = [];
    for (const [, entry] of entries) {
      const input = join(styleDir, entry.rasterSrc);
      const output = join(styleDir, entry.src);
      const res = await vectorize(input, output, { check });
      if (!res.ok) failures.push(res);
    }
    if (check) {
      if (failures.length > 0) {
        for (const f of failures) console.error(`DRIFT ${f.output}: ${f.reason}`);
        console.error(`FAIL: ${failures.length} of ${entries.length} master SVGs differ from fresh traces.`);
        process.exitCode = 1;
        return;
      }
      console.log(`PASS: All ${entries.length} master SVGs match fresh traces byte-for-byte.`);
    }
    return;
  }

  if (args.length === 2 && args[0].endsWith(".png") && args[1].endsWith(".svg")) {
    const res = await vectorize(resolve(args[0]), resolve(args[1]), { check });
    if (check) {
      if (!res.ok) {
        console.error(`DRIFT ${res.output}: ${res.reason}`);
        process.exitCode = 1;
        return;
      }
      console.log(`PASS: ${res.output} matches fresh trace byte-for-byte.`);
    }
    return;
  }

  console.error("Usage: vectorize-ink.mjs --all [--check] | input.png output.svg [--check]");
  process.exitCode = 2;
}

function isDirectRun(metaUrl) {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(metaUrl));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(metaUrl);
  }
}

if (isDirectRun(import.meta.url)) {
  runCli().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
