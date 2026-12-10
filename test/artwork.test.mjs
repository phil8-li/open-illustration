import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFile, readdir } from "node:fs/promises"
import test from "node:test"

const style = new URL("../styles/command-space-ink/", import.meta.url)
const read = (name) => readFile(new URL(name, style))
const catalog = JSON.parse(await read("catalog.json"))
const { assets } = JSON.parse(await read("provenance.json"))

test("the ink catalog covers every asset and matches reviewed provenance", async () => {
  assert.ok(Object.keys(catalog).length > 0)
  assert.deepEqual(Object.keys(assets).sort(), Object.keys(catalog).sort())
  const listed = []
  for (const [name, entry] of Object.entries(catalog)) {
    const record = assets[name]
    assert.equal(entry.src, record.svg)
    assert.equal(entry.rasterSrc, record.rasterSource)
    const svg = await read(entry.src)
    const png = await read(entry.rasterSrc)
    assert.match(svg.toString(), /<path\b/)
    assert.doesNotMatch(svg.toString(), /<(?:image|script|foreignObject)\b/)
    assert.equal(entry.width * 3, entry.height * 4)
    assert.equal(png.readUInt32BE(16), entry.width)
    assert.equal(png.readUInt32BE(20), entry.height)
    assert.equal(createHash("sha256").update(svg).digest("hex"), record.sha256)
    assert.equal(createHash("sha256").update(png).digest("hex"), record.rasterSha256)
    listed.push(entry.src, entry.rasterSrc)
  }
  const files = await readdir(new URL("artwork/", style))
  assert.deepEqual(files.map(name => `artwork/${name}`).sort(), listed.sort())
})

test("the public renderer uses the same asset inventory, sizing and local paths", async () => {
  const { illustrationCatalog, illustrationSizeFor, microSpotIllustrations } = await import("../dist/ink.js")
  assert.deepEqual(Object.keys(illustrationCatalog).sort(), Object.keys(catalog).sort())
  for (const [name, asset] of Object.entries(illustrationCatalog)) {
    assert.equal(catalog[name].src, "artwork/" + asset.src.split("/").at(-1))
    assert.equal(catalog[name].rasterSrc, "artwork/" + asset.rasterSrc.split("/").at(-1))
  }
  assert.equal(illustrationSizeFor(microSpotIllustrations["add-note"]), "micro-spot")
  assert.match(await readFile(new URL("../styles/interface-studies/banner-in-context.svg", import.meta.url), "utf8"), /<svg\b/)
})

test("the filled renderer exposes each archived composition and accepts a local texture recipe", async () => {
  const { illustrationNames, LegacyIllustration, IllustrationFrame } = await import("@phil8-li/open-illustration/react/filled")
  const archives = await readdir(new URL("../styles/command-space-filled/archive/", import.meta.url))
  assert.deepEqual(archives.filter(name => name.endsWith(".svg")).map(name => name.slice(0, -4)).sort(), [...illustrationNames].sort())
  assert.equal(typeof LegacyIllustration, "function")
  assert.equal(IllustrationFrame({ size: "hero" }).props.style.maxWidth, 400)
  const { IllustrationTexture } = await import("../dist/filled/texture.js")
  const filter = IllustrationTexture({ id: "sample", recipe: { blend: "multiply", image: "/texture.svg", tileSize: 10, alpha: .3 }, width: 200 })
  assert.equal(filter.props.id, "sample")
  assert.equal(filter.props.children[0].props.children[0].props.width, 20)
})
