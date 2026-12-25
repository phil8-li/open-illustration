"use client"

import { Component, createRef, type CSSProperties, type ReactNode } from "react"
import {
  illustrationAsset, illustrationWidths, microSpotIllustrations, oneOf, selectIllustrationVariant,
  type IllustrationSize, type IllustrationVariant, type MicroSpotAction,
} from "./ink-core.js"
import { formatOf, maskImages, pictureSources, type IllustrationHtmlOptions } from "./html.js"

export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-core.js"
export type { MicroSpotAction, IllustrationName, IllustrationRef, IllustrationSize } from "./ink-core.js"
// `LegacyIllustration` stays on ./react/filled, so an ink scene does not load the archived artwork.

/** Shared by loaded art and account-data placeholders. Artwork never shifts the host. */
function frameStyle(size: IllustrationSize, maxWidth: number = illustrationWidths[size]): CSSProperties {
  return { display: "block", width: "100%", minWidth: 0, maxWidth, height: "auto", aspectRatio: "4 / 3", flexShrink: 0 }
}

export function IllustrationFrame({ size = "spot", children }: { size?: IllustrationSize; children?: ReactNode }) {
  return <div data-illustration-frame={size} style={frameStyle(size)}>{children}</div>
}

export interface IllustrationProps extends Pick<IllustrationHtmlOptions,
  "name" | "size" | "targetWidth" | "assetBase" | "variantBase" | "delivery" | "tone" | "darkTone" | "dpr" | "saveData" | "loading" | "decoding"> {
  label?: string
  /** `delivery="mask"` has no error event, so it uses neither `fallback` nor `onError`. */
  fallback?: ReactNode
  onError?: () => void
  /** Change to remount the art and retry the same URL. */
  retryKey?: string | number
}

function renderErrorFrame(variant: IllustrationVariant, label: string | undefined, fallback: ReactNode | undefined) {
  const style = frameStyle(variant.size, variant.displayWidth)
  return <div
    data-illustration-frame={variant.size}
    data-illustration={variant.name}
    data-illustration-state="error"
    style={{ ...style, overflow: "auto", overflowWrap: "anywhere" }}
  >
    {fallback ?? <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />}
  </div>
}

function renderSvgElement(variant: IllustrationVariant, label: string | undefined, onError?: () => void) {
  const { name, size: resolvedSize } = variant
  const asset = illustrationAsset(name)
  // The colour is on the <svg> itself, where browsers do not force it by default.
  return <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox={`0 0 ${asset.width} ${asset.height}`}
    width="100%"
    height="100%"
    display="block"
    style={{ ...frameStyle(resolvedSize, variant.displayWidth), color: variant.tone === "light-ink" ? "#f4ecde" : "var(--foreground)", forcedColorAdjust: "auto" }}
    data-illustration-frame={resolvedSize}
    data-illustration={name}
    aria-hidden={label ? undefined : true}
    aria-label={label}
    role={label ? "img" : undefined}
    focusable="false"
    onErrorCapture={onError}
  >
    <use href={`${variant.src}#ink`} onError={onError} />
  </svg>
}

/** The frame holds the colour and the inner span paints with it: forced colours reach a mask only from a parent. */
function renderMaskElement(variant: IllustrationVariant, label: string | undefined, props: IllustrationProps, retry: string) {
  const { mask, imageSet } = maskImages(props)
  return <span
    style={{ ...frameStyle(variant.size, variant.displayWidth), color: variant.tone === "light-ink" ? "#f4ecde" : "var(--foreground)" }}
    data-illustration-frame={variant.size}
    data-illustration={variant.name}
    aria-hidden={label ? undefined : true}
    aria-label={label}
    role={label ? "img" : undefined}
  >
    {/* React clears a dropped maskImage without setting an equal mask again: a solid box. The key remounts instead. */}
    <span key={(imageSet || mask) + retry} style={{
      display: "block", aspectRatio: "4 / 3", backgroundColor: "currentColor", forcedColorAdjust: "preserve-parent-color",
      WebkitPrintColorAdjust: "exact", printColorAdjust: "exact", WebkitMask: mask, mask, ...(imageSet ? { maskImage: imageSet } : undefined),
    }} />
  </span>
}

/** Raster frames manage img error state. A different source remounts this component. */
class RasterIllustration extends Component<IllustrationProps & { variant: IllustrationVariant }, { failed: boolean }> {
  state = { failed: false }
  private handledError = false

  private handleError = () => {
    if (this.handledError) return
    this.handledError = true
    this.setState({ failed: true })
    this.props.onError?.()
  }

  private image = this.props.retryKey === undefined ? null : createRef<HTMLImageElement>()

  componentDidMount() {
    // An SSR image may have failed before hydration attached its error handler.
    const img = this.image?.current
    if (img && img.complete && img.naturalWidth === 0) this.handleError()
  }

  render() {
    const { variant, label, fallback, delivery, loading = "lazy", decoding = "async" } = this.props
    if (this.state.failed) {
      return renderErrorFrame(variant, label, fallback)
    }
    const frame = {
      "data-illustration-frame": variant.size,
      "data-illustration": variant.name,
      style: frameStyle(variant.size, variant.displayWidth),
      ...(this.image && { ref: this.image }),
    }
    const image = <img {...frame} src={variant.src} width={variant.displayWidth} height={variant.displayHeight}
      alt={label ?? ""} role={label ? undefined : "presentation"} aria-hidden={label ? undefined : true}
      loading={loading} decoding={decoding} onError={this.handleError} />
    if (delivery === "img") return image
    return <picture style={frame.style}>
      {pictureSources(this.props).map(source => <source key={`${source.media}-${source.type}`} {...source} />)}
      {image}
    </picture>
  }
}

/**
 * Stateful SVG wrapper for `fallback`, `onError` or `retryKey`.
 * Note: browser `<use>` error events vary across engines; prefer `delivery="picture"`
 * or `"img"` when deterministic load-error fallback is required in every browser.
 */
class SvgIllustration extends Component<IllustrationProps & { variant: IllustrationVariant }, { failed: boolean }> {
  state = { failed: false }
  private handledError = false

  private handleError = () => {
    if (this.handledError) return
    this.handledError = true
    this.setState({ failed: true })
    this.props.onError?.()
  }

  render() {
    const { variant, label, fallback } = this.props
    if (this.state.failed) {
      return renderErrorFrame(variant, label, fallback)
    }
    return renderSvgElement(variant, label, this.handleError)
  }
}

/** Render transparent vector ink by default. Opt in to raster, mask or optimized delivery. */
export function Illustration(props: IllustrationProps) {
  const { delivery = "svg" } = props
  const label = props.label?.trim() || undefined
  const format = formatOf(props)
  const variant = selectIllustrationVariant(props.name, { ...props, format })
  const retry = props.retryKey === undefined ? "" : `:retry=${props.retryKey}`
  if (delivery === "mask") return renderMaskElement(variant, label, props, retry)
  if (format === "png") {
    // saveData shortens a picture's srcset and can leave `src` as it was. An img has only `src`.
    const saving = delivery === "picture" && props.saveData ? ":saveData" : ""
    return <RasterIllustration key={`${delivery}:${variant.src}:${props.darkTone ?? "light-ink"}${saving}${retry}`} {...props} label={label} variant={variant} />
  }
  if (retry || props.fallback !== undefined || props.onError !== undefined) {
    return <SvgIllustration key={`${delivery}:${variant.src}:${variant.tone}${retry}`} {...props} label={label} variant={variant} />
  }
  return renderSvgElement(variant, label)
}

export interface MicroSpotIllustrationProps extends Pick<IllustrationProps,
  "assetBase" | "variantBase" | "delivery" | "tone" | "darkTone" | "dpr" | "saveData" | "targetWidth" | "loading" | "decoding" | "label" | "fallback" | "onError" | "retryKey"> {
  action: MicroSpotAction
}

/** Decorative card art: action is the only required caller decision; text remains live UI. */
export function MicroSpotIllustration({ action, ...rest }: MicroSpotIllustrationProps) {
  oneOf(action, "micro-spot action", Object.keys(microSpotIllustrations))
  return <Illustration name={microSpotIllustrations[action]} {...rest} />
}
