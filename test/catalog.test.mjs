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
  illustrationCatalog["zz-extra"] = { ...illustrationCatalog.welcome, title: "Extra" }
  illustrationNames.push("zz-extra")
  try {
    assert.equal(getCatalogManifest().assets.at(-1).intent, undefined)
    assert.deepEqual(findIllustrations({ text: "extra" }), [])
  } finally {
    illustrationNames.pop()
    delete illustrationCatalog["zz-extra"]
  }
})
