import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import test from "node:test"
import {
  CATALOG_LICENSE, CATALOG_SCHEMA_VERSION, CATALOG_VERSION, buildIllustrationSrcSet,
  getCatalogManifest, illustrationAliases, illustrationAsset, illustrationFormatFor,
  illustrationNames, illustrationSizeFor, illustrationVariantWidths, illustrationWidths,
  microSpotIllustrations, resolveIllustrationName, selectIllustrationVariant,
} from "@phil8-li/open-illustration/catalog"
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email"
import { Illustration, IllustrationFrame, MicroSpotIllustration } from "@phil8-li/open-illustration/react"

import { canvas, compact, micro, total } from "./fixtures/scene-counts.mjs"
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
  assert.equal(manifest.count, total)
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
  assert.deepEqual(counts, { "micro-spot": micro, compact, canvas })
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
  for (const [name, targetWidth] of [["doorway", 72], ["welcome", 72.1], ["welcome", 72.49], ["welcome-canvas", 64], ["add-note", 96.5], ["add-note", 96.6], ["add-note", 97]]) {
    assert.throws(() => selectIllustrationVariant(name, { targetWidth }), /targetWidth/)
    assert.throws(() => buildIllustrationSrcSet(name, { targetWidth }), /targetWidth/)
    assert.throws(() => renderIllustrationHtml({ name, targetWidth }), /targetWidth/)
    assert.throws(() => renderEmailIllustrationHtml({ name, width: targetWidth, assetBase }), /targetWidth/)
    assert.throws(() => Illustration({ name, targetWidth }), /targetWidth/)
  }
  for (const value of [NaN, Infinity, -Infinity, -1, 0, "2", null]) {
    assert.throws(() => selectIllustrationVariant("welcome", { dpr: value }), /dpr/)
    assert.throws(() => selectIllustrationVariant("welcome", { targetWidth: value }), /targetWidth/)
  }
  // Fractional boundary rounding: displayWidth = Math.round(targetWidth) is validated against <=96 / >72
  const w72_5 = selectIllustrationVariant("welcome", { targetWidth: 72.5 })
  assert.deepEqual([w72_5.displayWidth, w72_5.displayHeight], [73, 55])
  const w73 = selectIllustrationVariant("welcome", { targetWidth: 73, dpr: 8 })
  assert.deepEqual([w73.displayWidth, w73.displayHeight, w73.dpr], [73, 55, 4])
  const m96 = selectIllustrationVariant("add-note", { targetWidth: 96, dpr: 0.5 })
  assert.deepEqual([m96.displayWidth, m96.displayHeight, m96.dpr], [96, 72, 1])
  const m96_4 = selectIllustrationVariant("add-note", { targetWidth: 96.4, dpr: 2 })
  assert.deepEqual([m96_4.displayWidth, m96_4.displayHeight, m96_4.dpr], [96, 72, 2])
  // Full valid DPR matrix (0.5 -> 1, 1, 2, 4, 8 -> 4)
  for (const [dprIn, dprOut] of [[0.5, 1], [1, 1], [2, 2], [4, 4], [8, 4]]) {
    assert.equal(selectIllustrationVariant("welcome", { dpr: dprIn }).dpr, dprOut)
  }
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
    const pendingPatches = []
    instance.setState = patch => { pendingPatches.push(patch) }
    const rendered = instance.render()
    assert.equal(rendered.type, delivery)
    const img = delivery === "picture" ? rendered.props.children[1] : rendered
    if (delivery === "picture") assert.equal(rendered.props.children[0].length, 4)
    assert.equal(img.props.alt, "Door")
    assert.equal(img.props.src, "/illustrations/variants/png/welcome-320w.png")
    img.props.onError()
    img.props.onError()
    assert.equal(errors, 1)
    assert.equal(pendingPatches.length, 1)
    for (const patch of pendingPatches) instance.state = { ...instance.state, ...patch }
    const failed = instance.render()
    assert.equal(failed.props["data-illustration-state"], "error")
    assert.equal(failed.props.style.aspectRatio, img.props.style.aspectRatio)
    assert.equal(failed.props.style.maxWidth, img.props.style.maxWidth)
    if (fallback) assert.equal(failed.props.children, fallback)
    else assert.equal(failed.props.children.props["aria-label"], "Door")
    assert.notEqual(element.key, Illustration({ ...options, name: "team" }).key)
  }
})

test("opt-in raster retries catch pre-hydration errors once, not pending or successful images", () => {
  for (const delivery of ["img", "picture"]) {
    const image = node => delivery === "picture" ? node.props.children[1] : node
    const options = { name: "welcome", delivery }
    const plain = Illustration(options)
    assert.ok(!("ref" in image(new plain.type(plain.props).render()).props))
    for (const [complete, naturalWidth, failed] of [[true, 0, true], [false, 0, false], [true, 320, false]]) {
      let errors = 0
      const attempt = Illustration({ ...options, retryKey: 0, onError: () => errors++ })
      assert.equal(attempt.key, `${plain.key}:retry=0`)
      const instance = new attempt.type(attempt.props)
      instance.setState = patch => Object.assign(instance.state, patch)
      const img = image(instance.render())
      img.props.ref.current = { complete, naturalWidth }
      instance.componentDidMount()
      assert.equal(errors, Number(failed))
      assert.equal(instance.render().props["data-illustration-state"] === "error", failed)
      if (failed) {
        img.props.onError()
        assert.equal(errors, 1)
      }
    }
  }
})

test("retryKey remounts SVG and mask art, including micro-spots, without changing URLs", () => {
  for (const delivery of ["svg", "svg-optimized", "mask"]) {
    const render = retryKey => {
      const micro = MicroSpotIllustration({ action: "add-note", retryKey, delivery })
      return micro.type(micro.props)
    }
    const plain = render(undefined)
    const first = render(0)
    const next = render("again")
    if (delivery === "mask") {
      const paint = node => node.props.children
      assert.equal(paint(first).key, `${paint(plain).key}:retry=0`)
      assert.equal(paint(next).key, `${paint(plain).key}:retry=again`)
      assert.deepEqual(paint(next).props.style, paint(plain).props.style)
    } else {
      assert.equal(plain.type, "svg")
      assert.equal(typeof first.type, "function")
      assert.equal(next.key, first.key.replace(/:retry=0$/, ":retry=again"))
      assert.notEqual(next.key, first.key)
      const instance = new first.type(first.props)
      instance.setState = patch => Object.assign(instance.state, patch)
      instance.render().props.children.props.onError()
      assert.equal(instance.render().props["data-illustration-state"], "error")
      const svg = new next.type(next.props).render()
      assert.equal(svg.props.children.props.href, plain.props.children.props.href)
      // unverified: whether a browser refetches a failed external <use> on remount.
    }
  }
})

test("React tries a failed picture again when saveData offers other files, and leaves an unchanged img alone", () => {
  const files = element => new element.type(element.props).render().props.children[0].map(source => source.props.srcSet)
  const options = { name: "welcome", delivery: "picture", label: "Door" }
  const [plain, saving] = [Illustration(options), Illustration({ ...options, saveData: true })]
  assert.equal(plain.props.variant.src, saving.props.variant.src)
  assert.notDeepEqual(files(plain), files(saving))
  assert.notEqual(plain.key, saving.key)
  assert.equal(plain.key, Illustration({ ...options, saveData: false }).key)
  assert.equal(Illustration({ ...options, delivery: "img" }).key, Illustration({ ...options, delivery: "img", saveData: true }).key)
})

test("React Illustration supports targetWidth, SVG fallback/onError, and MicroSpotIllustration option forwarding", () => {
  // targetWidth adjusts frame maxWidth on SVG and raster deliveries
  const svgSized = Illustration({ name: "welcome", size: "hero", targetWidth: 320 })
  assert.equal(svgSized.type, "svg")
  assert.equal(svgSized.props.style.maxWidth, 320)

  const picSized = Illustration({ name: "welcome", size: "hero", targetWidth: 320, delivery: "picture" })
  const picInst = new picSized.type(picSized.props)
  const picRendered = picInst.render()
  assert.equal(picRendered.type, "picture")
  assert.equal(picRendered.props.style.maxWidth, 320)
  const picImg = picRendered.props.children[1]
  assert.equal(picImg.props.width, 320)
  assert.equal(picImg.props.height, 240)
  assert.equal(picRendered.props.children[0][0].props.sizes, "(max-width: 320px) 100vw, 320px")

  // SVG fallback/onError preserves 4:3 geometry and fires at most once even under batched/deferred setState
  for (const delivery of ["svg", "svg-optimized"]) {
    let errors = 0
    const opts = { name: "welcome", delivery, targetWidth: 200, label: "Door", fallback: "SVG failed", onError: () => errors++ }
    const el = Illustration(opts)
    assert.equal(typeof el.type, "function")
    const inst = new el.type(el.props)
    // Simulate batched React setState: defer applying state patch until after both handlers fire
    const pendingPatches = []
    inst.setState = patch => { pendingPatches.push(patch) }
    const rendered = inst.render()
    assert.equal(rendered.type, "svg")
    assert.equal(rendered.props.style.maxWidth, 200)
    assert.equal(typeof rendered.props.onErrorCapture, "function")
    const useEl = rendered.props.children
    assert.equal(useEl.type, "use")
    assert.equal(typeof useEl.props.onError, "function")
    rendered.props.onErrorCapture()
    useEl.props.onError()
    assert.equal(errors, 1, "batched onErrorCapture + onError must invoke caller at most once")
    assert.equal(pendingPatches.length, 1, "batched onErrorCapture + onError must enqueue setState at most once")
    for (const patch of pendingPatches) inst.state = { ...inst.state, ...patch }
    const failed = inst.render()
    assert.equal(failed.props["data-illustration-state"], "error")
    assert.equal(failed.props.style.maxWidth, 200)
    assert.equal(failed.props.style.aspectRatio, "4 / 3")
    assert.equal(failed.props.children, "SVG failed")
    assert.notEqual(el.key, Illustration({ ...opts, name: "team" }).key)
  }

  // MicroSpotIllustration keeps { action, assetBase } compatible and forwards optional delivery/tone/darkTone/dpr/variantBase/label/fallback/onError
  const compat = MicroSpotIllustration({ action: "add-note", assetBase: "/art" })
  assert.equal(compat.props.name, "add-note-micro")
  assert.equal(compat.props.assetBase, "/art")

  let microErrors = 0
  const forwarded = MicroSpotIllustration({
    action: "add-note",
    assetBase: "/art",
    variantBase: "/var",
    delivery: "picture",
    tone: "ink",
    darkTone: "none",
    dpr: 2,
    targetWidth: 48,
    label: "Add a note",
    fallback: "Micro failed",
    onError: () => microErrors++,
  })
  assert.equal(forwarded.props.delivery, "picture")
  assert.equal(forwarded.props.tone, "ink")
  assert.equal(forwarded.props.darkTone, "none")
  assert.equal(forwarded.props.dpr, 2)
  assert.equal(forwarded.props.variantBase, "/var")
  assert.equal(forwarded.props.label, "Add a note")
  const microEl = forwarded.type(forwarded.props)
  const microInst = new microEl.type(microEl.props)
  microInst.setState = patch => { microInst.state = { ...microInst.state, ...patch } }
  const microRendered = microInst.render()
  assert.equal(microRendered.type, "picture")
  assert.equal(microRendered.props.style.maxWidth, 48)
  assert.equal(microRendered.props.children[0].length, 2, "darkTone='none' emits only light webp+png sources")
  microRendered.props.children[1].props.onError()
  assert.equal(microErrors, 1)
  assert.equal(microInst.render().props.children, "Micro failed")
  assert.throws(() => {
    const bad = MicroSpotIllustration({ action: "add-note", targetWidth: 96.5 })
    bad.type(bad.props)
  }, /targetWidth/)
  assert.throws(() => MicroSpotIllustration({ action: "toString" }), /micro-spot action|Unknown illustration/i)
})

/** Every tag with its decoded attributes. Text outside a tag, a stray quote or a repeated attribute fails the parse. */
function parseTags(html) {
  const tags = []
  const decode = text => text.replace(/&(quot|#39|lt|gt|amp);/g, (_, name) => ({ quot: '"', "#39": "'", lt: "<", gt: ">", amp: "&" })[name])
  const tag = /<(\/?[a-z]+)((?: [a-z-]+="[^"<>]*")*)>/y
  while (tag.lastIndex < html.length) {
    const start = tag.lastIndex
    const match = tag.exec(html)
    assert.ok(match, `unexpected markup at ${start}: ${html.slice(start, start + 80)}`)
    const pairs = [...match[2].matchAll(/ ([a-z-]+)="([^"]*)"/g)].map(([, name, value]) => [name, decode(value)])
    const attributes = Object.fromEntries(pairs)
    assert.equal(Object.keys(attributes).length, pairs.length)
    tags.push({ name: match[1], attributes })
  }
  return tags
}

test("a mask paints one small WebP with the page's text colour and keeps the frame and the name", () => {
  const { html, src, fallbackSrc, variant } = renderIllustrationHtml({ name: "welcome", delivery: "mask", alt: "Open doorway", id: "one", className: "art" })
  assert.equal(src, "/illustrations/variants/webp/welcome-320w.webp")
  assert.equal(fallbackSrc, "/illustrations/variants/png/welcome-320w.png")
  assert.equal(variant.mediaFormat, "webp")
  const url = width => `url("/illustrations/variants/webp/welcome-${width}w.webp")`
  const paint = `-webkit-mask:${url(320)} center/100% 100% no-repeat;mask:${url(320)} center/100% 100% no-repeat;`
    + `mask-image:image-set(${url(320)} 1x,${url(448)} 2x,${url(800)} 3x)`
  const frame = "display:block;width:100%;max-width:min(100%,224px);height:auto;aspect-ratio:4/3;min-width:0;"
  // A class can set the colour, and forced colours replace it only on the class's own element. So the paint is one level below.
  assert.deepEqual(parseTags(html), [
    { name: "span", attributes: { style: frame.slice(0, -1), role: "img", "aria-label": "Open doorway", id: "one", class: "art" } },
    { name: "span", attributes: {
      style: `display:block;aspect-ratio:4/3;background-color:currentColor;forced-color-adjust:preserve-parent-color;-webkit-print-color-adjust:exact;print-color-adjust:exact;${paint}`,
    } },
    { name: "/span", attributes: {} },
    { name: "/span", attributes: {} },
  ])

  const [light, inner] = parseTags(renderIllustrationHtml({ name: "welcome", delivery: "mask", tone: "light-ink" }).html)
  assert.equal(light.attributes.style, `${frame}color:#f4ecde`)
  assert.equal(light.attributes["aria-hidden"], "true")
  assert.match(inner.attributes.style, /^display:block;aspect-ratio:4\/3;background-color:currentColor/)
  assert.match(inner.attributes.style, /welcome-320w-dark\.webp/)

  const captioned = renderIllustrationHtml({ name: "welcome", delivery: "mask", caption: "A door" }).html
  assert.match(captioned, /^<figure [^>]+><span .*<\/span><figcaption>A door<\/figcaption><\/figure>$/)
})

test("a mask names each file once, at the highest density that it serves", () => {
  const densities = options => [...renderIllustrationHtml({ delivery: "mask", ...options }).html.matchAll(/(\d+)w\.webp&quot;\) (\d)x/g)].map(m => `${m[1]}@${m[2]}`)
  assert.deepEqual(densities({ name: "welcome" }), ["320@1", "448@2", "800@3"])
  assert.deepEqual(densities({ name: "welcome", size: "inline" }), ["320@2", "448@3"])
  assert.deepEqual(densities({ name: "welcome", targetWidth: 320 }), ["320@1", "800@3"])
  assert.deepEqual(densities({ name: "add-note" }), ["128@2", "192@3"])
  // 400 px at 3x needs more than the largest file has, so the last file serves every denser screen.
  assert.deepEqual(densities({ name: "welcome", size: "hero" }), ["448@1", "800@3"])
  assert.deepEqual(densities({ name: "add-note", targetWidth: 24 }), [])
  assert.doesNotMatch(renderIllustrationHtml({ name: "add-note", targetWidth: 24, delivery: "mask" }).html, /image-set/)
})

test("React paints the mask from a frame that holds the colour, and remounts it for another file", () => {
  const options = { name: "welcome", delivery: "mask", label: "Door", assetBase: "/art", onError: () => assert.fail("a mask has no error event") }
  const frame = Illustration(options)
  assert.equal(frame.type, "span")
  assert.deepEqual([frame.props.role, frame.props["aria-label"], frame.props["aria-hidden"]], ["img", "Door", undefined])
  assert.equal(frame.props.style.color, "var(--foreground)")
  assert.equal(frame.props.style.maxWidth, 224)
  assert.equal(frame.props["data-illustration"], "welcome")
  const paint = frame.props.children
  assert.equal(paint.props.style.backgroundColor, "currentColor")
  assert.equal(paint.props.style.mask, 'url("/art/variants/webp/welcome-320w.webp") center/100% 100% no-repeat')
  assert.match(paint.props.style.maskImage, /^image-set\(url\("[^"]+320w\.webp"\) 1x,url\("[^"]+448w\.webp"\) 2x,url\("[^"]+800w\.webp"\) 3x\)$/)
  const small = Illustration({ ...options, saveData: true }).props.children
  assert.ok(!("maskImage" in small.props.style))
  assert.notEqual(small.key, paint.key)
  assert.equal(Illustration({ ...options, label: " ", tone: "light-ink" }).props.style.color, "#f4ecde")
  assert.equal(Illustration({ ...options, label: " " }).props["aria-hidden"], true)
  const micro = MicroSpotIllustration({ action: "add-note", delivery: "mask", saveData: true })
  assert.match(micro.type(micro.props).props.children.props.style.mask, /add-note-micro-128w\.webp/)
})

test("1,000 hostile base URLs never leave the CSS string or the attribute", () => {
  let state = 11
  const random = () => { // mulberry32
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  const parts = ['"', "'", ")", "(", "\\", "\\22 ", "\n", "\r", "\f", "\u2028", "\0", " ", ",", ";", "{", "}", "<", ">", "&", "&quot;", "%22", "</style>", "/*", "*/",
    'url("', '") 1x', "<script>", '" onload="x', "é", "插画", "🖋", "\ud800", "/", "a", "9", "..", "#", "?", "https://cdn.example.org/"]
  const hostile = () => Array.from({ length: 1 + Math.floor(random() * 8) }, () => parts[Math.floor(random() * parts.length)]).join("")
  const shape = css => css.replace(/url\("[^"\\\n\r\f]*"\)/g, "URL")
  const plain = {}
  for (const tone of ["ink", "light-ink"]) {
    plain[tone] = parseTags(renderIllustrationHtml({ name: "welcome", delivery: "mask", tone }).html).map(({ attributes, ...rest }) => ({ ...rest, ...attributes, style: shape(attributes.style ?? "") }))
  }
  let rendered = 0
  for (let round = 0; round < 1000; round++) {
    const options = { name: "welcome", delivery: "mask", tone: random() < 0.5 ? "ink" : "light-ink", assetBase: hostile(), ...(random() < 0.5 ? { variantBase: hostile() } : {}) }
    let html
    try {
      html = renderIllustrationHtml(options).html
    } catch (error) {
      assert.match(error.message, /HTTP\(S\)/)
      continue
    }
    rendered++
    const tags = parseTags(html)
    assert.deepEqual(tags.map(({ attributes, ...rest }) => ({ ...rest, ...attributes, style: shape(attributes.style ?? "") })), plain[options.tone], JSON.stringify(options))
    const { mask, maskImage } = Illustration(options).props.children.props.style
    assert.equal(shape(mask), "URL center/100% 100% no-repeat", JSON.stringify(options))
    assert.equal(shape(maskImage), "image-set(URL 1x,URL 2x,URL 3x)", JSON.stringify(options))
  }
  assert.ok(rendered > 900, `only ${rendered} of 1,000 bases reached the markup`)
})

test("saveData asks for density 1 and offers no larger file in every delivery", () => {
  const saving = { name: "welcome", dpr: 3, saveData: true }
  assert.equal(selectIllustrationVariant("welcome", saving).src, "/illustrations/variants/webp/welcome-320w.webp")
  assert.equal(selectIllustrationVariant("welcome", saving).dpr, 1)
  assert.throws(() => selectIllustrationVariant("welcome", { dpr: NaN, saveData: true }), /dpr/)
  assert.equal(buildIllustrationSrcSet("welcome", saving).srcSet, "/illustrations/variants/webp/welcome-320w.webp 320w")
  assert.equal(buildIllustrationSrcSet("welcome", { ...saving, size: "hero", format: "png" }).srcSet,
    "/illustrations/variants/png/welcome-320w.png 320w, /illustrations/variants/png/welcome-448w.png 448w")
  for (const delivery of ["svg", "svg-optimized", "picture", "img", "mask"]) {
    const result = renderIllustrationHtml({ ...saving, delivery })
    assert.equal(result.variant.dpr, 1)
    assert.deepEqual([...new Set(result.html.match(/\d+w(?:-dark)?\.(?:webp|png)/g) ?? [])].filter(file => !file.startsWith("320w")), [], delivery)
    assert.deepEqual(renderIllustrationHtml({ ...saving, saveData: false, delivery }), renderIllustrationHtml({ name: "welcome", dpr: 3, delivery }))
  }
})

test("a light PNG falls back to a light PNG of another width, and an ink PNG keeps the master", () => {
  const expected = { "micro-spot": { 128: 192, 192: 128 }, compact: { 320: 448, 448: 800, 800: 448 }, canvas: { 320: 640, 640: 1040, 1040: 640 } }
  let changed = 0
  for (const name of illustrationNames) {
    const next = expected[illustrationFormatFor(name)]
    const seen = new Set()
    for (const size of Object.keys(illustrationWidths)) for (const dpr of [1, 2, 3, 4]) {
      const options = { size, dpr, format: "png", assetBase: "/art" }
      let light
      try { light = selectIllustrationVariant(name, { ...options, tone: "light-ink" }) } catch { continue }
      seen.add(light.naturalWidth)
      assert.equal(light.fallbackSrc, `/art/variants/png/${name}-${next[light.naturalWidth]}w-dark.png`)
      const ink = selectIllustrationVariant(name, options)
      assert.equal(ink.fallbackSrc, ink.masterRasterSrc)
      assert.equal(light.masterRasterSrc, ink.masterRasterSrc)
      changed++
    }
    assert.ok(seen.size >= 2)
  }
  assert.equal(changed, (compact + canvas) * 5 * 4 + micro * 4)
  const mail = renderEmailIllustrationHtml({ name: "welcome", assetBase, tone: "light-ink" })
  assert.equal(mail.fallbackSrc, `${assetBase}variants/png/welcome-800w-dark.png`)
})

test("a wrong option names itself and every allowed value, in every renderer", () => {
  const mail = { name: "welcome", assetBase }
  const deliveries = "svg, svg-optimized, picture, img, mask"
  for (const [call, message] of [
    [() => selectIllustrationVariant("welcome", { size: "big" }), 'Unknown illustration size "big". Use one of: micro-spot, inline, compact, spot, hero, canvas'],
    [() => selectIllustrationVariant("welcome", { tone: "dark" }), 'Unknown illustration tone "dark". Use one of: ink, light-ink'],
    [() => selectIllustrationVariant("welcome", { format: "gif" }), 'Unknown media format "gif". Use one of: auto, svg, svg-optimized, webp, png'],
    ...["webp", "png", "auto", "webp2", null].flatMap(delivery => [
      [() => renderIllustrationHtml({ name: "welcome", delivery }), `Unknown delivery "${delivery}". Use one of: ${deliveries}`],
      [() => Illustration({ name: "welcome", delivery }), `Unknown delivery "${delivery}". Use one of: ${deliveries}`],
    ]),
    [() => renderIllustrationHtml({ name: "welcome", delivery: "picture", darkTone: "dark" }), 'Unknown darkTone "dark". Use one of: light-ink, none'],
    [() => Illustration({ name: "welcome", delivery: "picture", darkTone: "dark" }), 'Unknown darkTone "dark". Use one of: light-ink, none'],
    [() => renderEmailIllustrationHtml({ ...mail, align: "top" }), 'Unknown email illustration alignment "top". Use one of: left, center, right'],
    [() => renderEmailIllustrationHtml({ ...mail, surface: "card" }), 'Unknown email illustration surface "card". Use one of: paper-card, transparent'],
    [() => MicroSpotIllustration({ action: "x" }), `Unknown micro-spot action "x". Use one of: ${Object.keys(microSpotIllustrations).join(", ")}`],
  ]) assert.throws(call, { name: "Error", message })
  // A value that is missing, or an empty `darkTone` from a condition in JavaScript, means the default.
  for (const darkTone of [undefined, null]) assert.match(renderIllustrationHtml({ name: "welcome", delivery: "picture", darkTone }).html, /prefers-color-scheme/)
})

test("an SVG that sets its own colour lets the browser force it, and other SVG markup stays as it was", () => {
  const forced = options => renderIllustrationHtml({ name: "welcome", ...options }).html.includes(";forced-color-adjust:auto\"")
  for (const delivery of ["svg", "svg-optimized"]) {
    assert.deepEqual([{}, { alt: "A door" }, { className: "brand" }, { id: "art" }, { tone: "light-ink" }].map(options => forced({ delivery, ...options })), [false, false, true, true, true])
    for (const tone of ["ink", "light-ink"]) assert.equal(Illustration({ name: "welcome", delivery, tone }).props.style.forcedColorAdjust, "auto")
  }
})
