import {
  buildIllustrationSrcSet, illustrationAsset, oneOf, selectIllustrationVariant,
  type IllustrationRef, type IllustrationVariantOptions,
} from "./ink-core.js"

export interface IllustrationHtmlOptions extends Omit<IllustrationVariantOptions, "format"> {
  name: IllustrationRef
  /**
   * `mask` cuts one small WebP out of the page's text colour, so it needs same-origin files or CORS.
   * It ignores `darkTone`, `loading` and `decoding`, and a file that fails draws nothing and reports nothing.
   */
  delivery?: "svg" | "svg-optimized" | "picture" | "img" | "mask"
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

/** @internal The file format of a delivery. */
export function formatOf({ delivery = "svg", darkTone }: IllustrationHtmlOptions) {
  oneOf(delivery, "delivery", ["svg", "svg-optimized", "picture", "img", "mask"])
  oneOf(darkTone ?? "none", "darkTone", ["light-ink", "none"])
  return delivery === "picture" || delivery === "img" ? "png" : delivery === "mask" ? "webp" : delivery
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

/** @internal An HTML attribute still needs `escapeHtml` around it. */
export function cssUrl(url: string) {
  return `url("${url.replace(/["\\\n\r\f]/g, encodeURIComponent)}")`
}

/** @internal The 1x mask, and an image-set() for denser screens. */
export function maskImages({ name, ...options }: IllustrationHtmlOptions) {
  // A file that serves several densities keeps the highest, so no screen skips it for a larger file.
  const files = new Map([1, 2, 3].map(dpr => [cssUrl(selectIllustrationVariant(name, { ...options, dpr, format: "webp" }).src), dpr]))
  const [first] = files.keys()
  return {
    mask: `${first} center/100% 100% no-repeat`,
    imageSet: files.size > 1 && `image-set(${[...files].map(([url, dpr]) => `${url} ${dpr}x`)})`,
  }
}

/** Static markup with a reserved 4:3 frame. SVG use references must be same-origin. */
export function renderIllustrationHtml(options: IllustrationHtmlOptions) {
  const { name, delivery = "svg", caption, className, id, fallbackText, loading = "lazy", decoding = "async" } = options
  const variant = selectIllustrationVariant(name, { ...options, format: formatOf(options) })
  const { displayWidth: width, displayHeight: height, src, fallbackSrc } = variant
  const { alt, decorative, attributes } = imageAlternative(options)
  const frame = `display:block;width:100%;max-width:min(100%,${width}px);height:auto;aspect-ratio:4/3;min-width:0`
  const extra = (id ? ` id="${escapeHtml(id)}"` : "") + (className ? ` class="${escapeHtml(className)}"` : "")
  const fallback = fallbackText ? ` data-fallback-text="${escapeHtml(fallbackText)}"` : ""
  const dimensions = `width="${width}" height="${height}"`
  const aria = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${escapeHtml(alt)}"`
  let html: string
  if (delivery === "svg" || delivery === "svg-optimized") {
    const asset = illustrationAsset(variant.name)
    const color = variant.tone === "light-ink" ? ";color:#f4ecde" : ""
    // Browsers keep a colour that is set on the <svg> itself, also from the host's class, when they force all others.
    const forced = color || extra ? ";forced-color-adjust:auto" : ""
    html = `<svg viewBox="0 0 ${asset.width} ${asset.height}" ${dimensions} style="${frame}${color}${forced}" focusable="false" ${aria}${extra}${fallback}>`
      + `<use href="${escapeHtml(src)}#ink"/></svg>`
  } else if (delivery === "mask") {
    const { mask, imageSet } = maskImages(options)
    const paint = `background-color:currentColor;forced-color-adjust:preserve-parent-color;-webkit-print-color-adjust:exact;print-color-adjust:exact`
      + escapeHtml(`;-webkit-mask:${mask};mask:${mask}${imageSet ? `;mask-image:${imageSet}` : ""}`)
    const color = variant.tone === "light-ink" ? ";color:#f4ecde" : ""
    // Forced colours reach a mask only from a parent, so the frame holds any colour, also one from the host's class.
    html = `<span style="${frame}${color}" ${aria}${extra}${fallback}><span style="display:block;aspect-ratio:4/3;${paint}"></span></span>`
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
