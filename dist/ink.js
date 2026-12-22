"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Component } from "react";
import { illustrationAsset, illustrationWidths, microSpotIllustrations, selectIllustrationVariant, } from "./ink-catalog.js";
import { pictureSources } from "./html.js";
export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-catalog.js";
// `LegacyIllustration` is deliberately NOT re-exported here. It is review-only
// art — scripts/verify-illustration-tokens.mjs rejects it outside src/app/ds and
// src/app/tune — and re-exporting it from the product barrel pulled legacy.tsx
// and its three-module subtree into the first-frame graph for every surface that
// imports an illustration. The one reviewer page imports it from "./legacy"
// directly, as tests/unit/illustration-contract.test.mjs already does.
/** Shared by loaded art and account-data placeholders. Artwork never shifts the host. */
function frameStyle(size) {
    return { display: "block", width: "100%", minWidth: 0, maxWidth: illustrationWidths[size], height: "auto", aspectRatio: "4 / 3", flexShrink: 0 };
}
export function IllustrationFrame({ size = "spot", children }) {
    return _jsx("div", { "data-illustration-frame": size, style: frameStyle(size), children: children });
}
/** Only raster frames need error state. A different source remounts this component. */
class RasterIllustration extends Component {
    state = { failed: false };
    render() {
        const { variant, label, fallback, onError, delivery, loading = "lazy", decoding = "async" } = this.props;
        const frame = {
            "data-illustration-frame": variant.size,
            "data-illustration": variant.name,
            style: frameStyle(variant.size),
        };
        if (this.state.failed) {
            return _jsx("div", { ...frame, "data-illustration-state": "error", style: { ...frame.style, overflow: "auto", overflowWrap: "anywhere" }, children: fallback ?? _jsx("span", { role: label ? "img" : undefined, "aria-label": label, "aria-hidden": label ? undefined : true }) });
        }
        const image = _jsx("img", { ...frame, src: variant.src, width: variant.displayWidth, height: variant.displayHeight, alt: label ?? "", role: label ? undefined : "presentation", "aria-hidden": label ? undefined : true, loading: loading, decoding: decoding, onError: () => {
                this.setState({ failed: true });
                onError?.();
            } });
        if (delivery === "img")
            return image;
        return _jsxs("picture", { style: frame.style, children: [pictureSources(this.props).map(source => _jsx("source", { ...source }, `${source.media}-${source.type}`)), image] });
    }
}
/** Render transparent vector ink by default. Opt in to raster or optimized delivery. */
export function Illustration(props) {
    const { delivery = "svg" } = props;
    const label = props.label?.trim() || undefined;
    const format = delivery === "picture" || delivery === "img" ? "png" : delivery;
    const variant = selectIllustrationVariant(props.name, { ...props, format });
    if (format === "png") {
        return _jsx(RasterIllustration, { ...props, label: label, variant: variant }, `${delivery}:${variant.src}`);
    }
    const { name, size: resolvedSize } = variant;
    const asset = illustrationAsset(name);
    return _jsx("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${asset.width} ${asset.height}`, width: "100%", height: "100%", display: "block", style: { ...frameStyle(resolvedSize), color: variant.tone === "light-ink" ? "#fdfbf6" : "var(--foreground)" }, "data-illustration-frame": resolvedSize, "data-illustration": name, "aria-hidden": label ? undefined : true, "aria-label": label, role: label ? "img" : undefined, focusable: "false", children: _jsx("use", { href: `${variant.src}#ink` }) });
}
/** Decorative card art: action is the only caller decision; text remains live UI. */
export function MicroSpotIllustration({ action, assetBase }) {
    return _jsx(Illustration, { name: microSpotIllustrations[action], assetBase: assetBase });
}
