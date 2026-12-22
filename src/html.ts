import {
  buildIllustrationSrcSet, illustrationAsset, selectIllustrationVariant,
  type IllustrationRef, type IllustrationVariantOptions,
} from "./ink-catalog.js"

export interface IllustrationHtmlOptions extends Omit<IllustrationVariantOptions, "format"> {
  name: IllustrationRef
  delivery?: "svg" | "svg-optimized" | "picture" | "img"
  darkTone?: "light-ink" | "none"
  alt?: string
  decorative?: boolean
  loading?: "lazy" | "eager"
  decoding?: "async" | "sync" | "auto"
  caption?: string
  /** Escaped data for a host's error handler. No inline script is emitted. */
  fallbackText?: string
  className?: string
  id?: string
}

/** @internal Shared by the two markup serializers. */
export function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

/** @internal The host, not the asset filename or catalog, supplies alternative text. */
export function imageAlternative(options: { alt?: string; decorative?: boolean }) {
  const alt = options.decorative ? "" : options.alt?.trim() ?? ""
  const decorative = !alt
  const attributes = decorative ? 'alt="" role="presentation" aria-hidden="true"' : `alt="${escapeHtml(alt)}"`
  return { alt, decorative, attributes }
}

/** @internal The first matching type and media query wins in both HTML and React. */
export function pictureSources({ name, darkTone = "light-ink", ...options }: IllustrationHtmlOptions) {
  const sources = (dark: boolean) => (["webp", "png"] as const).map(format => ({
    type: `image/${format}`,
    media: dark ? "(prefers-color-scheme: dark)" : undefined,
    ...buildIllustrationSrcSet(name, { ...options, format, tone: dark ? "light-ink" : options.tone }),
  }))
  return darkTone === "none" || options.tone === "light-ink" ? sources(false) : [...sources(true), ...sources(false)]
}

/** Static markup with a reserved 4:3 frame. SVG use references must be same-origin. */
export function renderIllustrationHtml(options: IllustrationHtmlOptions) {
  const { name, delivery = "svg", caption, className, id, fallbackText, loading = "lazy", decoding = "async" } = options
  const format = delivery === "picture" || delivery === "img" ? "png" : delivery
  const variant = selectIllustrationVariant(name, { ...options, format })
  const { displayWidth: width, displayHeight: height, src, fallbackSrc } = variant
  const { alt, decorative, attributes } = imageAlternative(options)
  const frame = `display:block;width:100%;max-width:min(100%,${width}px);height:auto;aspect-ratio:4/3;min-width:0`
  const extra = (id ? ` id="${escapeHtml(id)}"` : "") + (className ? ` class="${escapeHtml(className)}"` : "")
  const fallback = fallbackText ? ` data-fallback-text="${escapeHtml(fallbackText)}"` : ""
  const dimensions = `width="${width}" height="${height}"`
  let html: string
  if (delivery === "svg" || delivery === "svg-optimized") {
    const asset = illustrationAsset(variant.name)
    const aria = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${escapeHtml(alt)}"`
    const color = variant.tone === "light-ink" ? ";color:#fdfbf6" : ""
    html = `<svg viewBox="0 0 ${asset.width} ${asset.height}" ${dimensions} style="${frame}${color}" focusable="false" ${aria}${extra}${fallback}>`
      + `<use href="${escapeHtml(src)}#ink"/></svg>`
  } else {
    const img = `<img src="${escapeHtml(src)}" ${dimensions} ${attributes} loading="${escapeHtml(loading)}" decoding="${escapeHtml(decoding)}"`
      + ` style="${frame}"${delivery === "picture" ? "" : extra}${fallback}>`
    if (delivery === "picture") {
      const sources = pictureSources(options).map(({ type, media, srcSet, sizes }) => {
        const query = media ? ` media="${media}"` : ""
        return `<source${query} type="${type}" srcset="${escapeHtml(srcSet)}" sizes="${escapeHtml(sizes)}">`
      }).join("")
      html = `<picture${extra} style="${frame}">${sources}${img}</picture>`
    } else {
      html = img
    }
  }
  if (caption) {
    html = `<figure style="margin:0;max-width:100%;min-width:0;overflow-wrap:anywhere">${html}<figcaption>${escapeHtml(caption)}</figcaption></figure>`
  }
  return { html, width, height, src, fallbackSrc, decorative, alt, variant }
}
