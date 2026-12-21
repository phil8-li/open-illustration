import test from "node:test"
import assert from "node:assert/strict"

import {illustrationNames, illustrationSizeFor, illustrationWidths, illustrationAsset} from "@phil8-li/open-illustration/catalog"
test("the headless catalog includes raster fallbacks and enforces frame sizes", () => {
  assert.ok(illustrationNames.length > 0)
  for (const name of illustrationNames) {
    assert.match(illustrationAsset(name).rasterSrc,/\.png$/)
    const size = illustrationSizeFor(name)
    assert.ok(illustrationWidths[size]>0)
    assert.throws(()=>illustrationSizeFor(name,size==="micro-spot"?"spot":"micro-spot"))
  }
})
