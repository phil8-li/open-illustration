import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import test from "node:test"
import {
  CATALOG_LICENSE, CATALOG_SCHEMA_VERSION, CATALOG_VERSION, buildIllustrationSrcSet,
  getCatalogManifest, illustrationAliases, illustrationAsset, illustrationFormatFor,
  illustrationNames, illustrationSizeFor, illustrationVariantWidths, illustrationWidths,
  resolveIllustrationName, selectIllustrationVariant,
} from "@phil8-li/open-illustration/catalog"
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email"
import { Illustration, IllustrationFrame, MicroSpotIllustration } from "@phil8-li/open-illustration/react"

const assetBase = "https://example.org/illustrations/"

test("the three standalone entry points work in a fresh process without React", () => {
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import { registerHooks } from 'node:module'
    registerHooks({ resolve(id, context, next) {
      if (/^react(?:-dom)?(?:\\/|$)/.test(id)) throw Error('Unexpected dependency: ' + id)
      return next(id, context)
    } })
    const { selectIllustrationVariant } = await import('@phil8-li/open-illustration/catalog')
    const { renderIllustrationHtml } = await import('@phil8-li/open-illustration/html')
    const { renderEmailIllustrationHtml } = await import('@phil8-li/open-illustration/email')
    selectIllustrationVariant('welcome')
    renderIllustrationHtml({ name: 'welcome', delivery: 'picture' })
    renderEmailIllustrationHtml({ name: 'welcome', assetBase: 'https://example.org' })
  `], { cwd: new URL("../", import.meta.url) })
})

test("the versioned manifest preserves every canonical ID, frame tier and master path", () => {
  const manifest = getCatalogManifest()
  assert.deepEqual([CATALOG_SCHEMA_VERSION, CATALOG_VERSION, CATALOG_LICENSE], [1, "1.1.0", "MIT"])
  assert.deepEqual([manifest.schemaVersion, manifest.version, manifest.license], [1, "1.1.0", "MIT"])
  assert.equal(manifest.count, 23)
  assert.deepEqual(manifest.aliases, illustrationAliases)
  assert.deepEqual(manifest.widths, illustrationWidths)
  assert.deepEqual(manifest.variantWidths, illustrationVariantWidths)
  assert.deepEqual(manifest.assets.map(a => a.name), illustrationNames)
  const counts = { "micro-spot": 0, compact: 0, canvas: 0 }
  for (const entry of manifest.assets) {
    const { name, format } = entry
    counts[format]++
    assert.equal(illustrationFormatFor(name), format)
    assert.deepEqual(entry.variantWidths, illustrationVariantWidths[format])
    const variant = selectIllustrationVariant(name, { format: "svg" })
    assert.equal(variant.resolvedFromAlias, null)
    assert.equal(variant.id, illustrationAsset(name).id)
    assert.equal(variant.size, entry.defaultSize)
    assert.equal(variant.src, entry.src)
    assert.equal(variant.masterRasterSrc, entry.rasterSrc)
    assert.deepEqual([variant.naturalWidth, variant.naturalHeight], [1448, 1086])
  }
  assert.deepEqual(counts, { "micro-spot": 2, compact: 16, canvas: 5 })
})

test("aliases resolve without changing the asset inventory or accepting inherited keys", () => {
  for (const [alias, name] of Object.entries({
    "create-project": "first-project-micro", "add-note": "add-note-micro", "empty-notes": "add-note-micro",
    "empty-project": "first-project", doorway: "welcome",
  })) {
    assert.equal(resolveIllustrationName(alias), name)
    assert.equal(resolveIllustrationName(name), name)
    assert.deepEqual(selectIllustrationVariant(alias), { ...selectIllustrationVariant(name), resolvedFromAlias: alias })
  }
  for (const name of ["missing", "constructor", "toString", "__proto__"]) {
    assert.throws(() => selectIllustrationVariant(name), /Unknown illustration.*welcome/)
  }
})

test("compositions reject invalid frames and explicit widths across consumers", () => {
  for (const [name, size] of [["doorway", "micro-spot"], ["add-note", "inline"]]) {
    assert.throws(() => illustrationSizeFor(name, size), /micro-spot/)
    assert.throws(() => renderIllustrationHtml({ name, size }), /micro-spot/)
    assert.throws(() => renderEmailIllustrationHtml({ name, size, assetBase }), /micro-spot/)
    assert.throws(() => Illustration({ name, size }), /micro-spot/)
  }
  assert.throws(() => illustrationSizeFor("unknown-scene", "spot"), /Unknown illustration/)
  assert.throws(() => illustrationSizeFor("welcome", "bogus"), /Unknown illustration size/)
  assert.equal(illustrationSizeFor("add-note"), "micro-spot")
  assert.equal(illustrationSizeFor("doorway"), "spot")
  for (const [name, targetWidth] of [["doorway", 72], ["welcome-canvas", 64], ["add-note", 97]]) {
    assert.throws(() => selectIllustrationVariant(name, { targetWidth }), /targetWidth/)
    assert.throws(() => buildIllustrationSrcSet(name, { targetWidth }), /targetWidth/)
    assert.throws(() => renderEmailIllustrationHtml({ name, width: targetWidth, assetBase }), /targetWidth/)
  }
  for (const value of [NaN, Infinity, -1, 0, "2", null]) {
    assert.throws(() => selectIllustrationVariant("welcome", { dpr: value }), /dpr/)
    assert.throws(() => selectIllustrationVariant("welcome", { targetWidth: value }), /targetWidth/)
  }
  assert.equal(selectIllustrationVariant("add-note", { targetWidth: 96, dpr: 0.5 }).dpr, 1)
  assert.equal(selectIllustrationVariant("welcome", { targetWidth: 73, dpr: 8 }).dpr, 4)
  assert.throws(() => selectIllustrationVariant("welcome", { size: "bogus" }), /size/)
  assert.throws(() => selectIllustrationVariant("welcome", { format: "gif" }), /format/)
  assert.throws(() => buildIllustrationSrcSet("welcome", { format: "svg" }), /webp or png/)
})

test("responsive delivery rounds up by DPR and caps at the composition's largest tier", () => {
  for (const [name, size, width, expected] of [
    ["add-note-micro", "micro-spot", 64, [128, 128, 192]],
    ["welcome", "inline", 112, [320, 320, 448]],
    ["welcome", "compact", 160, [320, 320, 800]],
    ["welcome", "spot", 224, [320, 448, 800]],
    ["welcome", "hero", 320, [320, 800, 800]],
    ["welcome", "hero", 400, [448, 800, 800]],
    ["welcome-canvas", "canvas", 320, [320, 640, 1040]],
    ["welcome-canvas", "canvas", 520, [640, 1040, 1040]],
  ]) {
    for (const dpr of [1, 2, 3]) {
      const targetWidth = width === 320 ? width : undefined
      const variant = selectIllustrationVariant(name, { size, targetWidth, dpr })
      const natural = expected[dpr - 1]
      assert.deepEqual([variant.displayWidth, variant.displayHeight], [width, width * .75])
      assert.deepEqual([variant.naturalWidth, variant.naturalHeight], [natural, natural * .75])
      assert.equal(variant.src, `/illustrations/variants/webp/${name}-${natural}w.webp`)
      assert.equal(variant.fallbackSrc, `/illustrations/variants/png/${name}-${natural}w.png`)
    }
  }
})

test("tier descriptors are deterministic, tone-aware and independent of pixel density", () => {
  const options = { assetBase, variantBase: "/cdn/v1/", tone: "light-ink", format: "png" }
  const result = buildIllustrationSrcSet("add-note", options)
  assert.deepEqual(result, {
    srcSet: "/cdn/v1/png/add-note-micro-128w-dark.png 128w, /cdn/v1/png/add-note-micro-192w-dark.png 192w",
    sizes: "(max-width: 64px) 100vw, 64px",
  })
  assert.deepEqual(buildIllustrationSrcSet("add-note", { ...options, dpr: 4 }), result)
  assert.match(buildIllustrationSrcSet("welcome-canvas").srcSet, /welcome-canvas-1040w.webp 1040w$/)
})

test("static SVG retains currentColor art, optional accessible names and escaped metadata", () => {
  const result = renderIllustrationHtml({ name: "doorway", alt: "  " })
  assert.equal(result.decorative, true)
  assert.match(result.html, /<svg viewBox="0 0 1448 1086" width="224" height="168"/)
  assert.match(result.html, /aria-hidden="true"/)
  assert.doesNotMatch(result.html, /aria-label=/)
  assert.match(result.html, /<use href="\/illustrations\/welcome-v3.svg#ink"\/>/)
  const text = `"'><script>&`
  const svg = renderIllustrationHtml({ name: "welcome", delivery: "svg-optimized", assetBase: "/art/", alt: text, className: text, id: text, fallbackText: text, caption: text })
  assert.equal(svg.src, "/art/variants/svg/welcome-v3.svg")
  assert.match(svg.html, /role="img" aria-label="&quot;&#39;&gt;&lt;script&gt;&amp;"/)
  assert.equal(svg.html.match(/&quot;&#39;&gt;&lt;script&gt;&amp;/g).length, 5)
  assert.doesNotMatch(svg.html, /<script>/)
  assert.throws(() => renderIllustrationHtml({ name: "welcome", assetBase: "java\nscript:invalid" }), /HTTP/)
})

test("picture prefers dark WebP then PNG, supports opt-out and wraps long captions", () => {
  const caption = "Überraschung".repeat(80)
  const options = { name: "welcome-canvas", size: "canvas", delivery: "picture", alt: " Open the door ", caption }
  const { html, alt, width, height } = renderIllustrationHtml(options)
  assert.deepEqual([width, height, alt], [520, 390, "Open the door"])
  assert.match(html, /<figure style="[^"]*min-width:0;overflow-wrap:anywhere/)
  assert.ok(html.includes(`<figcaption>${caption}</figcaption>`))
  assert.ok(html.includes("display:block;width:100%;max-width:min(100%,520px);height:auto;aspect-ratio:4/3;min-width:0"))
  const sources = html.match(/<source[^>]+>/g)
  assert.equal(sources.length, 4)
  for (const [index, source] of sources.entries()) {
    assert.equal(source.includes('media="(prefers-color-scheme: dark)"'), index < 2)
    assert.equal(source.includes("-dark"), index < 2)
    assert.ok(source.includes(`type="image/${index % 2 ? "png" : "webp"}"`))
    assert.match(source, /320w, .*640w, .*1040w" sizes=/)
  }
  assert.match(html, /<img src="[^"]+640w.png" width="520" height="390" alt="Open the door"/)
  assert.doesNotMatch(renderIllustrationHtml({ ...options, darkTone: "none" }).html, /-dark|prefers-color-scheme/)
})

test("img emits a single safe, sized PNG with decorative and informative alternatives", () => {
  const options = { name: "doorway", delivery: "img", tone: "light-ink", loading: "eager", decoding: "sync", alt: "A door" }
  const img = renderIllustrationHtml(options)
  assert.match(img.html, /^<img .*welcome-320w-dark.png" width="224" height="168" alt="A door" loading="eager" decoding="sync"/)
  const hidden = renderIllustrationHtml({ ...options, decorative: true, variantBase: '/foo" data-x="test' })
  assert.match(hidden.html, /alt="" role="presentation" aria-hidden="true"/)
  assert.doesNotMatch(hidden.html, /A door|" data-x="/)
})

test("mail requires absolute HTTP(S) paths for originals and variants unless explicitly previewing", () => {
  for (const url of [undefined, "", "/assets", "//cdn.example.org", "https://", "file:///art", "data:image/png,test"]) {
    assert.throws(() => renderEmailIllustrationHtml({ name: "welcome", assetBase: url }), /assetBase.*absolute.*allowRelativeUrl/)
  }
  assert.throws(() => renderEmailIllustrationHtml({ name: "welcome", assetBase, variantBase: "/images" }), /variantBase/)
  const preview = renderEmailIllustrationHtml({ name: "welcome", assetBase: "./assets", allowRelativeUrl: true })
  assert.equal(preview.src, "./assets/variants/png/welcome-448w.png")
  assert.equal(preview.fallbackSrc, "./assets/welcome-v2.png")
})

test("mail uses a 2x PNG by default, explicit dimensions, presentation table and safe inline CSS", () => {
  const caption = "Unbroken".repeat(100) + "<script>"
  const email = renderEmailIllustrationHtml({ name: "doorway", assetBase, caption, alt: ` A door & "pencil" `, padding: 8, borderRadius: 12 })
  assert.equal(email.src, `${assetBase}variants/png/welcome-448w.png`)
  assert.deepEqual([email.width, email.height, email.naturalWidth, email.naturalHeight], [224, 168, 448, 336])
  assert.match(email.html, /^<table role="presentation" align="center" width="240"/)
  assert.match(email.html, /bgcolor="#fdfbf6".*padding:8px;border-radius:12px;mso-line-height-rule:exactly/)
  assert.match(email.html, /width="224" height="168" border="0" alt="A door &amp; &quot;pencil&quot;"/)
  assert.ok(email.html.includes("display:block;width:100%;max-width:224px;height:auto;border:0;outline:none;text-decoration:none;"))
  assert.match(email.html, /word-break:break-word;overflow-wrap:anywhere;/)
  assert.match(email.html, /&lt;script&gt;/)
  assert.doesNotMatch(email.html, /<script|svg|webp|var\(|srcset|<picture|aria-hidden/i)
  const darkMail = renderEmailIllustrationHtml({ name: "welcome", assetBase, tone: "light-ink", surface: "transparent" })
  assert.equal(darkMail.src, `${assetBase}variants/png/welcome-448w-dark.png`)
  const transparent = renderEmailIllustrationHtml({ name: "add-note", assetBase, surface: "transparent", alt: "  ", align: "left", dpr: 3 })
  assert.match(transparent.html, /align="left" width="64".*192w.png" width="64" height="48" border="0" alt="" role="presentation"/)
  assert.doesNotMatch(transparent.html, /bgcolor|background-color/)
  for (const invalid of [{ align: '" onclick="' }, { padding: -2 }, { backgroundColor: "red;display:none" }, { surface: "solid" }]) {
    assert.throws(() => renderEmailIllustrationHtml({ name: "welcome", assetBase, ...invalid }))
  }
})

test("React retains original SVG output and micro action semantics", () => {
  const svg = Illustration({ name: "welcome", assetBase: "/images/", label: "Door" })
  assert.equal(svg.type, "svg")
  assert.equal(svg.props.children.type, "use")
  assert.equal(svg.props.children.props.href, "/images/welcome-v3.svg#ink")
  assert.equal(svg.props["aria-label"], "Door")
  assert.equal(svg.props.style.color, "var(--foreground)")
  const optimized = Illustration({ name: "doorway", delivery: "svg-optimized", label: "   " })
  assert.equal(optimized.props.children.props.href, "/illustrations/variants/svg/welcome-v3.svg#ink")
  assert.equal(optimized.props["aria-hidden"], true)
  assert.equal(optimized.props["aria-label"], undefined)
  const micro = MicroSpotIllustration({ action: "create-project" })
  assert.equal(micro.props.name, "first-project-micro")
  assert.equal(micro.type(micro.props).props.style.maxWidth, 64)
  const lightInkHtml = renderIllustrationHtml({ name: "welcome", tone: "light-ink" })
  assert.match(lightInkHtml.html, /color:#f4ecde/)
  const lightInkReact = Illustration({ name: "welcome", tone: "light-ink" })
  assert.equal(lightInkReact.props.style.color, "#f4ecde")
  const picNoDark = Illustration({ name: "welcome", delivery: "picture", darkTone: "none" })
  const picWithDark = Illustration({ name: "welcome", delivery: "picture", darkTone: "light-ink" })
  assert.notEqual(picNoDark.key, picWithDark.key)
  const frame = IllustrationFrame({ size: "canvas" })
  assert.equal(frame.props.style.minWidth, 0)
  assert.equal(frame.props.style.maxWidth, 520)
})

test("React raster errors preserve frame dimensions, use the caller fallback and reset with a new URL", () => {
  for (const delivery of ["picture", "img"]) {
    let errors = 0
    const fallback = delivery === "img" ? "Unavailable" : undefined
    const options = { name: "welcome", label: "Door", delivery, fallback, onError: () => errors++ }
    const element = Illustration(options)
    const instance = new element.type(element.props)
    // No DOM renderer dependency: apply the component's state patch synchronously.
    instance.setState = patch => { instance.state = { ...instance.state, ...patch } }
    const rendered = instance.render()
    assert.equal(rendered.type, delivery)
    const img = delivery === "picture" ? rendered.props.children[1] : rendered
    if (delivery === "picture") assert.equal(rendered.props.children[0].length, 4)
    assert.equal(img.props.alt, "Door")
    assert.equal(img.props.src, "/illustrations/variants/png/welcome-320w.png")
    img.props.onError()
    assert.equal(errors, 1)
    const failed = instance.render()
    assert.equal(failed.props["data-illustration-state"], "error")
    assert.equal(failed.props.style.aspectRatio, img.props.style.aspectRatio)
    assert.equal(failed.props.style.maxWidth, img.props.style.maxWidth)
    if (fallback) assert.equal(failed.props.children, fallback)
    else assert.equal(failed.props.children.props["aria-label"], "Door")
    assert.notEqual(element.key, Illustration({ ...options, name: "team" }).key)
  }
})
