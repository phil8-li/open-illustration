import { selectIllustrationVariant, type IllustrationRef, type IllustrationSize, type IllustrationTone } from "./ink-catalog.js"
import { escapeHtml, imageAlternative } from "./html.js"

export interface EmailIllustrationOptions {
  name: IllustrationRef
  size?: IllustrationSize
  width?: number
  dpr?: number
  tone?: IllustrationTone
  assetBase: string
  variantBase?: string
  alt?: string
  decorative?: boolean
  align?: "center" | "left" | "right"
  surface?: "paper-card" | "transparent"
  /** Three or six hexadecimal digits prefixed with #. */
  backgroundColor?: string
  borderRadius?: number
  padding?: number
  caption?: string
  allowRelativeUrl?: boolean
}

function validateBase(key: string, value: string, preview: boolean) {
  if (typeof value === "string" && value.trim()) {
    if (preview && !/^[a-z][a-z\d+.-]*:/i.test(value.trim())) return
    if (/^https?:\/\/[^/\s]/i.test(value) && URL.canParse(value)) return
  }
  throw new Error(`${key} must be an absolute https:// or http:// URL for email. Use allowRelativeUrl: true only for local previews.`)
}

/** Render one transparent PNG. The host must retain published image URLs for old mail. */
export function renderEmailIllustrationHtml(options: EmailIllustrationOptions) {
  const {
    name, size, width: targetWidth, dpr = 2, tone = "ink", assetBase, variantBase, allowRelativeUrl = false,
    align = "center", surface = "paper-card", backgroundColor = "#fdfbf6", borderRadius = 0, padding = 0, caption,
  } = options
  validateBase("assetBase", assetBase, allowRelativeUrl === true)
  if (variantBase !== undefined) validateBase("variantBase", variantBase, allowRelativeUrl === true)
  if (!["left", "center", "right"].includes(align)) throw new Error("Invalid email illustration alignment")
  if (surface !== "paper-card" && surface !== "transparent") {
    throw new Error(`Invalid email illustration surface "${surface}": expected "paper-card" or "transparent"`)
  }
  if (typeof backgroundColor !== "string" || !/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(backgroundColor)) {
    throw new Error("backgroundColor must be a hex color such as #fdfbf6")
  }
  if (![padding, borderRadius].every(value => Number.isFinite(value) && value >= 0)) {
    throw new RangeError("padding and borderRadius must be non-negative numbers")
  }

  const variant = selectIllustrationVariant(name, { size, targetWidth, dpr, tone, assetBase, variantBase, format: "png" })
  const { src, fallbackSrc, displayWidth: width, displayHeight: height, naturalWidth, naturalHeight } = variant
  const { alt, decorative, attributes } = imageAlternative(options)
  const paper = surface === "paper-card"
  const bgcolor = paper ? ` bgcolor="${backgroundColor}"` : ""
  const background = paper ? `background-color:${backgroundColor};` : ""
  const cardWidth = Math.round(width + padding * 2)
  const image = `<img src="${escapeHtml(src)}" width="${width}" height="${height}" border="0" ${attributes} `
    + `style="display:block;width:100%;max-width:${width}px;height:auto;border:0;outline:none;text-decoration:none;">`
  const captionRow = caption ? `<tr><td align="${align}" style="word-break:break-word;overflow-wrap:anywhere;">${escapeHtml(caption)}</td></tr>` : ""
  const html = `<table role="presentation" align="${align}" width="${cardWidth}" border="0" cellspacing="0" cellpadding="0" `
    + `style="width:100%;max-width:${cardWidth}px;table-layout:fixed;border-collapse:separate;">`
    + `<tr><td align="${align}"${bgcolor} style="${background}padding:${padding}px;border-radius:${borderRadius}px;mso-line-height-rule:exactly;">`
    + `${image}</td></tr>${captionRow}</table>`
  return { html, src, fallbackSrc, width, height, naturalWidth, naturalHeight, decorative, alt, variant }
}
