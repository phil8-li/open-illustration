#!/usr/bin/env node
// Trace reviewed PNG masters into transparent SVG paths. See the skill for usage.
import { createRequire } from "node:module"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const require = createRequire(import.meta.url)
const { Potrace } = require(process.env.POTRACE_MODULE || "potrace")
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const artworkDir = join(root, "styles/command-space-ink/artwork")
const args = process.argv.slice(2)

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
}

async function vectorize(input, output) {
  const source = await readFile(input)
  const { data: normalized, info } = await sharp(source)
    .flatten({ background: "#ffffff" })
    .greyscale()
    .png()
    .toBuffer({ resolveWithObject: true })
  const trace = new Potrace(parameters)
  await new Promise((done, fail) => {
    trace.loadImage(normalized, (error) => error ? fail(error) : done())
  })
  const path = trace.getPathTag().match(/\bd="([^"]+)"/)?.[1]
  if (!path || !/^M/.test(path)) throw new Error(`No ink paths in ${input}`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}" viewBox="0 0 ${info.width} ${info.height}">\n  <g id="ink" fill="currentColor">\n    <path fill-rule="evenodd" d="${path}"/>\n  </g>\n</svg>\n`
  await writeFile(output, svg)
  console.log(`${output}: ${info.width}×${info.height}, ${Buffer.byteLength(svg)} bytes, ${(path.match(/\bM/g) || []).length} contours`)
}

if (args.length === 1 && args[0] === "--all") {
  const masters = (await readdir(artworkDir)).filter((name) => name.endsWith("-v1.png")).sort()
  if (masters.length === 0) throw new Error("No reviewed PNG masters found")
  for (const name of masters) {
    const destination = /-(canvas|micro)-v1\.png$/.test(name)
      ? name.replace(/\.png$/, ".svg")
      : name.replace(/-v1\.png$/, "-v2.svg")
    await vectorize(join(artworkDir, name), join(artworkDir, destination))
  }
} else if (args.length === 2 && args[0].endsWith(".png") && args[1].endsWith(".svg")) {
  await vectorize(resolve(args[0]), resolve(args[1]))
} else {
  throw new Error("Usage: vectorize-ink.mjs --all | input.png output.svg")
}
