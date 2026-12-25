"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Component, createRef } from "react";
import { illustrationAsset, illustrationWidths, microSpotIllustrations, oneOf, selectIllustrationVariant, } from "./ink-core.js";
import { formatOf, maskImages, pictureSources } from "./html.js";
export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-core.js";
// `LegacyIllustration` stays on ./react/filled, so an ink scene does not load the archived artwork.
/** Shared by loaded art and account-data placeholders. Artwork never shifts the host. */
function frameStyle(size, maxWidth = illustrationWidths[size]) {
    return { display: "block", width: "100%", minWidth: 0, maxWidth, height: "auto", aspectRatio: "4 / 3", flexShrink: 0 };
}
export function IllustrationFrame({ size = "spot", children }) {
    return _jsx("div", { "data-illustration-frame": size, style: frameStyle(size), children: children });
}
function renderErrorFrame(variant, label, fallback) {
    const style = frameStyle(variant.size, variant.displayWidth);
    return _jsx("div", { "data-illustration-frame": variant.size, "data-illustration": variant.name, "data-illustration-state": "error", style: { ...style, overflow: "auto", overflowWrap: "anywhere" }, children: fallback ?? _jsx("span", { role: label ? "img" : undefined, "aria-label": label, "aria-hidden": label ? undefined : true }) });
}
function renderSvgElement(variant, label, onError) {
    const { name, size: resolvedSize } = variant;
    const asset = illustrationAsset(name);
    // The colour is on the <svg> itself, where browsers do not force it by default.
    return _jsx("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${asset.width} ${asset.height}`, width: "100%", height: "100%", display: "block", style: { ...frameStyle(resolvedSize, variant.displayWidth), color: variant.tone === "light-ink" ? "#f4ecde" : "var(--foreground)", forcedColorAdjust: "auto" }, "data-illustration-frame": resolvedSize, "data-illustration": name, "aria-hidden": label ? undefined : true, "aria-label": label, role: label ? "img" : undefined, focusable: "false", onErrorCapture: onError, children: _jsx("use", { href: `${variant.src}#ink`, onError: onError }) });
}
/** The frame holds the colour and the inner span paints with it: forced colours reach a mask only from a parent. */
function renderMaskElement(variant, label, props, retry) {
    const { mask, imageSet } = maskImages(props);
    return _jsx("span", { style: { ...frameStyle(variant.size, variant.displayWidth), color: variant.tone === "light-ink" ? "#f4ecde" : "var(--foreground)" }, "data-illustration-frame": variant.size, "data-illustration": variant.name, "aria-hidden": label ? undefined : true, "aria-label": label, role: label ? "img" : undefined, children: _jsx("span", { style: {
                display: "block", aspectRatio: "4 / 3", backgroundColor: "currentColor", forcedColorAdjust: "preserve-parent-color",
                WebkitPrintColorAdjust: "exact", printColorAdjust: "exact", WebkitMask: mask, mask, ...(imageSet ? { maskImage: imageSet } : undefined),
            } }, (imageSet || mask) + retry) });
}
/** Raster frames manage img error state. A different source remounts this component. */
class RasterIllustration extends Component {
    state = { failed: false };
    handledError = false;
    handleError = () => {
        if (this.handledError)
            return;
        this.handledError = true;
        this.setState({ failed: true });
        this.props.onError?.();
    };
    image = this.props.retryKey === undefined ? null : createRef();
    componentDidMount() {
        // An SSR image may have failed before hydration attached its error handler.
        const img = this.image?.current;
        if (img && img.complete && img.naturalWidth === 0)
            this.handleError();
    }
    render() {
        const { variant, label, fallback, delivery, loading = "lazy", decoding = "async" } = this.props;
        if (this.state.failed) {
            return renderErrorFrame(variant, label, fallback);
        }
        const frame = {
            "data-illustration-frame": variant.size,
            "data-illustration": variant.name,
            style: frameStyle(variant.size, variant.displayWidth),
            ...(this.image && { ref: this.image }),
        };
        const image = _jsx("img", { ...frame, src: variant.src, width: variant.displayWidth, height: variant.displayHeight, alt: label ?? "", role: label ? undefined : "presentation", "aria-hidden": label ? undefined : true, loading: loading, decoding: decoding, onError: this.handleError });
        if (delivery === "img")
            return image;
        return _jsxs("picture", { style: frame.style, children: [pictureSources(this.props).map(source => _jsx("source", { ...source }, `${source.media}-${source.type}`)), image] });
    }
}
/**
 * Stateful SVG wrapper for `fallback`, `onError` or `retryKey`.
 * Note: browser `<use>` error events vary across engines; prefer `delivery="picture"`
 * or `"img"` when deterministic load-error fallback is required in every browser.
 */
class SvgIllustration extends Component {
    state = { failed: false };
    handledError = false;
    handleError = () => {
        if (this.handledError)
            return;
        this.handledError = true;
        this.setState({ failed: true });
        this.props.onError?.();
    };
    render() {
        const { variant, label, fallback } = this.props;
        if (this.state.failed) {
            return renderErrorFrame(variant, label, fallback);
        }
        return renderSvgElement(variant, label, this.handleError);
    }
}
/** Render transparent vector ink by default. Opt in to raster, mask or optimized delivery. */
export function Illustration(props) {
    const { delivery = "svg" } = props;
    const label = props.label?.trim() || undefined;
    const format = formatOf(props);
    const variant = selectIllustrationVariant(props.name, { ...props, format });
    const retry = props.retryKey === undefined ? "" : `:retry=${props.retryKey}`;
    if (delivery === "mask")
        return renderMaskElement(variant, label, props, retry);
    if (format === "png") {
        // saveData shortens a picture's srcset and can leave `src` as it was. An img has only `src`.
        const saving = delivery === "picture" && props.saveData ? ":saveData" : "";
        return _jsx(RasterIllustration, { ...props, label: label, variant: variant }, `${delivery}:${variant.src}:${props.darkTone ?? "light-ink"}${saving}${retry}`);
    }
    if (retry || props.fallback !== undefined || props.onError !== undefined) {
        return _jsx(SvgIllustration, { ...props, label: label, variant: variant }, `${delivery}:${variant.src}:${variant.tone}${retry}`);
    }
    return renderSvgElement(variant, label);
}
/** Decorative card art: action is the only required caller decision; text remains live UI. */
export function MicroSpotIllustration({ action, ...rest }) {
    oneOf(action, "micro-spot action", Object.keys(microSpotIllustrations));
    return _jsx(Illustration, { name: microSpotIllustrations[action], ...rest });
}
