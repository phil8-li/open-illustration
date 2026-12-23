import test from "node:test"
import assert from "node:assert/strict"

import {
  findIllustrations, getCatalogManifest, illustrationAsset, illustrationCatalog, illustrationGuide, illustrationNames,
  illustrationSizeFor, illustrationWidths, selectIllustrationVariant,
} from "@phil8-li/open-illustration/catalog"
test("the headless catalog includes raster fallbacks and enforces frame sizes", () => {
  assert.ok(illustrationNames.length > 0)
  for (const name of illustrationNames) {
    assert.match(illustrationAsset(name).rasterSrc,/\.png$/)
    const size = illustrationSizeFor(name)
    assert.ok(illustrationWidths[size]>0)
    assert.throws(()=>illustrationSizeFor(name,size==="micro-spot"?"spot":"micro-spot"))
  }
})

test("a wrong width names the search that lists the scenes for it", () => {
  assert.throws(() => selectIllustrationVariant("empty-notes", { targetWidth: 320 }), /add-note-micro cannot use targetWidth 320.*Try findIllustrations\(\{ targetWidth: 320 \}\)/)
  assert.ok(findIllustrations({ targetWidth: 320, context: "empty", text: "notes" }).length > 0)
})

test("the manifest carries the meaning of every scene and accepts a scene without one", () => {
  const { assets } = getCatalogManifest()
  for (const { name, ...asset } of assets) {
    for (const [field, value] of Object.entries(illustrationGuide[name])) assert.equal(asset[field], value)
    assert.equal(asset.title, illustrationAsset(name).title)
  }
  // A host can extend the catalog in memory. That scene has no guide entry, and the search skips it.
  // The second and third names are properties that every object inherits.
  for (const name of ["zz-extra", "toString", "constructor"]) {
    illustrationCatalog[name] = { ...illustrationCatalog.welcome, title: "Extra" }
    illustrationNames.push(name)
    try {
      const { intent, ...asset } = getCatalogManifest().assets.at(-1)
      assert.equal(intent, undefined)
      assert.deepEqual(Object.keys(asset), Object.keys(assets[0]).filter(field => !Object.hasOwn(illustrationGuide.welcome, field)))
      assert.deepEqual(findIllustrations({ text: "extra" }), [])
      assert.equal(findIllustrations({ context: "empty" }).length, 5)
    } finally {
      illustrationNames.pop()
      delete illustrationCatalog[name]
    }
  }
})
