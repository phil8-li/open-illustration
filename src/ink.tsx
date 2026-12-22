"use client"

import { Component, type CSSProperties, type ReactNode } from "react"
import {
  illustrationAsset, illustrationWidths, microSpotIllustrations, selectIllustrationVariant,
  type IllustrationSize, type IllustrationVariant, type MicroSpotAction,
} from "./ink-catalog.js"
import { pictureSources, type IllustrationHtmlOptions } from "./html.js"

export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-catalog.js"
export type { MicroSpotAction, IllustrationName, IllustrationRef, IllustrationSize } from "./ink-catalog.js"
// `LegacyIllustration` is deliberately NOT re-exported here. It is review-only
// art — scripts/verify-illustration-tokens.mjs rejects it outside src/app/ds and
// src/app/tune — and re-exporting it from the product barrel pulled legacy.tsx
// and its three-module subtree into the first-frame graph for every surface that
// imports an illustration. The one reviewer page imports it from "./legacy"
// directly, as tests/unit/illustration-contract.test.mjs already does.

/** Shared by loaded art and account-data placeholders. Artwork never shifts the host. */
function frameStyle(size: IllustrationSize): CSSProperties {
  return { display: "block", width: "100%", minWidth: 0, maxWidth: illustrationWidths[size], height: "auto", aspectRatio: "4 / 3", flexShrink: 0 }
}

export function IllustrationFrame({ size = "spot", children }: { size?: IllustrationSize; children?: ReactNode }) {
  return <div data-illustration-frame={size} style={frameStyle(size)}>{children}</div>
}

export interface IllustrationProps extends Pick<IllustrationHtmlOptions,
  "name" | "size" | "assetBase" | "variantBase" | "delivery" | "tone" | "dpr" | "loading" | "decoding"> {
  label?: string
  fallback?: ReactNode
  onError?: () => void
}

/** Only raster frames need error state. A different source remounts this component. */
class RasterIllustration extends Component<IllustrationProps & { variant: IllustrationVariant }, { failed: boolean }> {
  state = { failed: false }

  render() {
    const { variant, label, fallback, onError, delivery, loading = "lazy", decoding = "async" } = this.props
    const frame = {
      "data-illustration-frame": variant.size,
      "data-illustration": variant.name,
      style: frameStyle(variant.size),
    }
    if (this.state.failed) {
      return <div {...frame} data-illustration-state="error" style={{ ...frame.style, overflow: "auto", overflowWrap: "anywhere" }}>
        {fallback ?? <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />}
      </div>
    }
    const image = <img {...frame} src={variant.src} width={variant.displayWidth} height={variant.displayHeight}
      alt={label ?? ""} role={label ? undefined : "presentation"} aria-hidden={label ? undefined : true}
      loading={loading} decoding={decoding} onError={() => {
        this.setState({ failed: true })
        onError?.()
      }} />
    if (delivery === "img") return image
    return <picture style={frame.style}>
      {pictureSources(this.props).map(source => <source key={`${source.media}-${source.type}`} {...source} />)}
      {image}
    </picture>
  }
}

/** Render transparent vector ink by default. Opt in to raster or optimized delivery. */
export function Illustration(props: IllustrationProps) {
  const { delivery = "svg" } = props
  const label = props.label?.trim() || undefined
  const format = delivery === "picture" || delivery === "img" ? "png" : delivery
  const variant = selectIllustrationVariant(props.name, { ...props, format })
  if (format === "png") {
    return <RasterIllustration key={`${delivery}:${variant.src}`} {...props} label={label} variant={variant} />
  }
  const { name, size: resolvedSize } = variant
  const asset = illustrationAsset(name)
  return <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox={`0 0 ${asset.width} ${asset.height}`}
    width="100%"
    height="100%"
    display="block"
    style={{ ...frameStyle(resolvedSize), color: variant.tone === "light-ink" ? "#fdfbf6" : "var(--foreground)" }}
    data-illustration-frame={resolvedSize}
    data-illustration={name}
    aria-hidden={label ? undefined : true}
    aria-label={label}
    role={label ? "img" : undefined}
    focusable="false"
  >
    <use href={`${variant.src}#ink`} />
  </svg>
}

/** Decorative card art: action is the only caller decision; text remains live UI. */
export function MicroSpotIllustration({ action, assetBase }: { action: MicroSpotAction; assetBase?: string }) {
  return <Illustration name={microSpotIllustrations[action]} assetBase={assetBase} />
}
