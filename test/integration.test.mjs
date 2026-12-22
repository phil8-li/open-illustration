import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

import {
  illustrationNames,
  illustrationFormatFor,
  illustrationVariantWidths,
  selectIllustrationVariant,
  buildIllustrationSrcSet,
} from "@phil8-li/open-illustration/catalog"
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email"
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
