import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

import {
  illustrationAliases,
  illustrationNames,
  illustrationFormatFor,
  illustrationVariantWidths,
  illustrationWidths,
  selectIllustrationVariant,
  buildIllustrationSrcSet,
} from "@phil8-li/open-illustration/catalog"
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email"
import { Illustration } from "@phil8-li/open-illustration/react"
import { loadIllustrationStory, storyModuleRelativePath } from "@phil8-li/open-illustration/animation/lazy"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const INK_ROOT = path.join(ROOT, "styles/command-space-ink")

function resolveInkUrl(url) {
  const clean = url.split("#")[0]
  if (clean.startsWith("/styles/command-space-ink/")) {
    return path.join(INK_ROOT, clean.slice("/styles/command-space-ink/".length))
  }
  if (clean.startsWith("https://example.test/styles/command-space-ink/")) {
    return path.join(INK_ROOT, clean.slice("https://example.test/styles/command-space-ink/".length))
  }
  throw new Error(`Unexpected asset URL: ${url}`)
}

test("every variant URL emitted by catalog, html, and email consumers exists on disk", async () => {
  const manifest = JSON.parse(await readFile(path.join(INK_ROOT, "variants/manifest.json"), "utf8"))
  const assetBase = "/styles/command-space-ink/artwork"
  const variantBase = "/styles/command-space-ink/variants"

  for (const name of illustrationNames) {
    assert.ok(manifest.assets[name], `variants manifest missing ${name}`)
    const fmt = illustrationFormatFor(name)
    assert.equal(manifest.assets[name].format, fmt)
    const widths = illustrationVariantWidths[fmt]
    const defaultSize = fmt === "micro-spot" ? "micro-spot" : fmt === "canvas" ? "canvas" : "spot"

    for (const mediaFormat of ["svg", "svg-optimized", "webp", "png"]) {
      for (const tone of ["ink", "light-ink"]) {
        for (const dpr of [1, 2, 3]) {
          const v = selectIllustrationVariant(name, {
            size: defaultSize,
            dpr,
            format: mediaFormat,
            tone,
            assetBase,
            variantBase,
          })
          assert.ok(existsSync(resolveInkUrl(v.src)), `missing src file for ${name} (${mediaFormat}/${tone}@${dpr}x): ${v.src}`)
          assert.ok(existsSync(resolveInkUrl(v.fallbackSrc)), `missing fallbackSrc for ${name}: ${v.fallbackSrc}`)
          assert.ok(existsSync(resolveInkUrl(v.masterRasterSrc)), `missing masterRasterSrc for ${name}: ${v.masterRasterSrc}`)
        }
      }
    }

    for (const fmtKind of ["webp", "png"]) {
      for (const tone of ["ink", "light-ink"]) {
        const { srcSet } = buildIllustrationSrcSet(name, {
          format: fmtKind,
          tone,
          assetBase,
          variantBase,
        })
        const parts = srcSet.split(",").map((p) => p.trim().split(/\s+/)[0])
        assert.equal(parts.length, widths.length)
        for (const u of parts) {
          assert.ok(existsSync(resolveInkUrl(u)), `missing srcset target for ${name}: ${u}`)
        }
      }
    }

    const htmlPic = renderIllustrationHtml({
      name,
      size: defaultSize,
      delivery: "picture",
      assetBase,
      variantBase,
      alt: `Preview of ${name}`,
    })
    assert.ok(existsSync(resolveInkUrl(htmlPic.src)), `missing HTML picture src: ${htmlPic.src}`)
    assert.ok(existsSync(resolveInkUrl(htmlPic.fallbackSrc)), `missing HTML picture fallback: ${htmlPic.fallbackSrc}`)

    const email = renderEmailIllustrationHtml({
      name,
      size: defaultSize,
      dpr: 2,
      assetBase: "https://example.test/styles/command-space-ink/artwork",
      variantBase: "https://example.test/styles/command-space-ink/variants",
      alt: `Email ${name}`,
    })
    assert.ok(existsSync(resolveInkUrl(email.src)), `missing Email PNG src: ${email.src}`)
    assert.ok(existsSync(resolveInkUrl(email.fallbackSrc)), `missing Email fallback src: ${email.fallbackSrc}`)
    assert.doesNotMatch(email.html, /<svg\b|<script\b|var\(--/i)
  }
})

test("lazy single-story loader resolves and loads a single ink story without manifest", async () => {
  const rel = storyModuleRelativePath("ink/welcome")
  assert.equal(rel, "../styles/command-space-ink/animation/stories/welcome.mjs")
  const story = await loadIllustrationStory("ink/welcome")
  assert.equal(story.key, "ink/welcome")
  assert.equal(typeof story.animate, "function")
})

// Output of version 0.1.0 at commit 9844aca for every scene and alias, all six sizes, both tones, both darkTone values and
// dpr 1 to 4: one digest for each renderer, delivery and name. This file runs unchanged against that commit's dist/, and a
// mismatch prints the digests that the code under test makes. A new digest here means that old callers get different output.
const RELEASED = {
  "add-note-micro": "ab732d91b1 38cdeaaa45 19d5efc609 ac80408f7e 37ae978127 da8bb4b6c6 a5759e924e 32aa7686c3 bacc37e3c2",
  "first-project-micro": "c22cb79122 9eb73c47e0 6ad81c2f99 20922dce7c b2443f54ff fc8356dac3 c34cf30d0e f63d4682e9 408344f038",
  "artifacts": "9f86c48cfb 2fe4cb23fe 4cf7f9a99d 3816a1d6de e45c670c22 c9a4e76486 791856c701 d945071c7d b1134c02f5",
  "memory": "f43eb7b870 fec205c578 4156644f83 e7f2fc480e daf5406d23 5ca4de6dad 4676a362aa a87f3f84cb b67ba43b32",
  "team": "05caf19632 b62871d9a8 028ba2cfc8 1d0230e63c a39c55061e b3f1183959 7cc5606c1f 042efd3d2f 85bd1fe92d",
  "welcome": "ce4f0882ea 612c5d8b62 5688559f1f 61ccf4c034 577608b51a 2fe638b515 a9cb5b48b8 17f143e18c e35b9634a7",
  "context": "d9ff027220 2b7a9d2a09 4a72a254b6 ebef425221 105319c8d3 b5b918d7b7 c1b68eba76 84ef7f8bc4 fa90b471fe",
  "first-project": "6cb680d1ba 610a3c8e27 ad0359dd6c 23040266a5 af9e742eb4 0d442861aa da87e2d3b9 eb62ff1e62 18f2f461ac",
  "share": "b5c35ebe10 f11238dd23 e948c7e86a ae93bd6e5b 98ba680514 d4fed69ae6 4def601b15 4afb3404f5 8276de5445",
  "collaboration": "632fe1aea3 d68895264e 88e385af02 c14be8314d dda83f9589 0ae5803ef5 16ea83643b 4cd0529fa1 af0153262e",
  "sign-in": "bcadfb0ff5 c831ef5aff 17c35ee449 321513aaa5 13528f4da4 97ec1974a4 06140c68a6 a52c501a3e e98d9fb241",
  "notifications": "47540b8c36 eca4fd9a4d 1ec9d0dfe7 284e0630a2 157077ab7f 22fd22a675 7f298a816e fdedd8b8ef dd4189f402",
  "chats": "da292d32e1 895aef60c4 a6f7455c9b e4953d23d3 cda1dce634 ddbdfd3ea5 1c6b94f51d 89669b811c d9eed5882f",
  "recents": "d7a54690ea b96bf833c2 a06f091e66 fba2f3e1e8 7de8c00852 b5a41650e7 65275cab33 2f8b449c64 118db40883",
  "automations": "7fc80e5958 f7bf8e55af d65b60bb21 2f76151f24 d7cf163ca9 59d9322045 7d4954f306 ce3c0bc60a e5fec577a8",
  "note-taking": "41e4ba9ba8 2fe1a12ea5 4402e63fda 87c2c6cc01 11c9806680 6225522e98 585d17b9db 376675fe5c 69686e1f61",
  "document-writing": "4dfa88770c 5da39a3ec6 373d7d3e44 b6c9d3d0da e3169ae0f6 2507bf07da d0c9a4ce03 b7b2f4bedf 8b561e74a5",
  "legal-work": "04c03e8352 e8609836f4 db5e6bcaa0 9bae777d87 f40102cbef f3c3ea480b 8e80222532 7e75edb2d6 2c54ca049f",
  "welcome-canvas": "44215cf200 14d6effbe0 3f40368786 9589bee09e 659b7c8bf9 6b42151479 be2a8e2b6c a0adfe3550 ac21c6a3af",
  "chats-canvas": "cd8e58c56c e562c5bbc9 bbd2bdeabc 703f07a834 1eddd0adb1 895522bdf6 7eecbde209 605e5cab8f b5fcaeabe9",
  "notifications-canvas": "ed6d71c5e9 ee9f5077e0 636477e833 9d0ca611fe 2808c8c541 6a241133e2 7a2cc56a95 97e7bd7a61 56ef1c7a28",
  "recents-canvas": "9105885b20 f314c7b6f8 535d68122d c2d203f4ca a885e04c73 97d4324fdb 10eeef13b2 696df5d524 beb8a731ab",
  "automations-canvas": "dee017610f a37fc0b5c8 aacd1b81f1 1ec466ed84 da9970f5ed 905cf6e02a 117527cbf6 e06e3fd6d3 a0edba4439",
  "create-project": "840bf19873 92e1cef826 dad91dd1a5 c8553f3bb3 384040fcbc 7cba93acfa 30d8ebe13c 4f05b5456f 617ad250bd",
  "add-note": "494bf5b95d 8e44ae50ca ae3389d0b5 fcbe6ade7f 3d84b7db15 c41e3a389e 396d1f64cf 4f8cd901d3 053eeb5d47",
  "empty-notes": "da2f8bc049 448893fbe1 243c6762d1 3dc181efc0 d95a738492 56be77da6f 1c8f91ae9a 43b12932ce acaaeeda5e",
  "empty-project": "4ebc3bfd67 482816043b 5be72c458e 14b55ff2c9 ca804bb482 50f0616211 f251a72d96 6800a04128 25d055f543",
  "doorway": "18e6565c20 ed23ad08a1 241aba990d e171daa04c f11cc838f7 17bbed36cc 20b55f23a3 478d658f28 e2aa4e742b",
}

const outcome = fn => { try { return fn() } catch (error) { return `${error.name}` } }
const isLightPng = variant => variant.mediaFormat === "png" && variant.tone === "light-ink"
/** The one intended change: a light PNG no longer names the opaque master as its fallback. */
const withReleasedFallback = result => {
  if (typeof result === "string" || !isLightPng(result.variant)) return result
  const fallbackSrc = result.variant.masterRasterSrc
  return { ...result, fallbackSrc, variant: { ...result.variant, fallbackSrc } }
}
/** The second intended change: a colour that is set on the <svg> itself no longer hides the drawing in forced colours. */
const withReleasedStyle = result => {
  if (typeof result === "string" || !/^<(figure[^>]*><)?svg /.test(result.html)) return result
  const { html, variant } = result
  const added = html.split(";forced-color-adjust:auto").length - 1
  assert.ok(!added || (added === 1 && (variant.tone === "light-ink" || / (class|id)="/.test(html))), html)
  return { ...result, html: html.replace(";forced-color-adjust:auto", "") }
}
/** The host elements that React gets. A wrapper component counts by its key, because the key decides what remounts. */
const tree = node => {
  if (Array.isArray(node)) return node.map(tree)
  if (typeof node !== "object" || node === null) return node ?? null
  const { type, key, props: { children, ...props } } = node
  if (type === "svg" && props.style.forcedColorAdjust) {
    const { forcedColorAdjust, ...style } = props.style
    assert.equal(forcedColorAdjust, "auto")
    props.style = style
  }
  if (typeof type === "function") return [key, tree(new type(node.props).render())]
  return [type, key, JSON.stringify(props, (_, value) => typeof value === "function" ? "function" : value), tree(children)]
}

test("every call that the previous release accepted gives the same HTML, mail and React output", () => {
  const actual = {}
  let calls = 0
  for (const name of [...illustrationNames, ...Object.keys(illustrationAliases)]) {
    const digests = {}
    const add = (group, options, render) => {
      digests[group] ??= createHash("sha256")
      digests[group].update(JSON.stringify([options, outcome(() => render(options))]))
      calls++
    }
    for (const size of Object.keys(illustrationWidths)) for (const tone of ["ink", "light-ink"]) for (const dpr of [1, 2, 3, 4]) {
      // Odd densities carry the optional fields, so both shapes of the markup are covered.
      const named = dpr % 2 ? { alt: "Open \"door\"", caption: "A < B", className: "art", id: "one", fallbackText: "Not loaded" } : {}
      for (const delivery of ["svg", "svg-optimized", "picture", "img"]) for (const darkTone of ["light-ink", "none"]) {
        const options = { name, size, tone, dpr, delivery, darkTone }
        add(`html ${delivery}`, { ...options, ...named }, o => withReleasedStyle(withReleasedFallback(renderIllustrationHtml(o))))
        add(`react ${delivery}`, { ...options, assetBase: "/art", label: named.alt, fallback: named.fallbackText }, o => tree(Illustration(o)))
      }
      add("email", { name, size, tone, dpr, assetBase: "https://example.org/art/", alt: named.alt, caption: named.caption },
        o => withReleasedFallback(renderEmailIllustrationHtml(o)))
    }
    actual[name] = Object.values(digests).map(hash => hash.digest("hex").slice(0, 10)).join(" ")
  }
  assert.equal(calls, 28 * 6 * 2 * 4 * 17)
  assert.deepEqual(actual, RELEASED)
})
