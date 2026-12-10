"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { illustrationAsset, illustrationWidths, illustrationSizeFor, microSpotIllustrations } from "./ink-catalog.js";
export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-catalog.js";
// `LegacyIllustration` is deliberately NOT re-exported here. It is review-only
// art — scripts/verify-illustration-tokens.mjs rejects it outside src/app/ds and
// src/app/tune — and re-exporting it from the product barrel pulled legacy.tsx
// and its three-module subtree into the first-frame graph for every surface that
// imports an illustration. The one reviewer page imports it from "./legacy"
// directly, as tests/unit/illustration-contract.test.mjs already does.
/** Shared by loaded art and account-data placeholders. Artwork never shifts the host. */
function frameStyle(size) {
    return { display: "block", width: "100%", maxWidth: illustrationWidths[size], height: "auto", aspectRatio: "4 / 3", flexShrink: 0 };
}
export function IllustrationFrame({ size = "spot", children }) {
    return _jsx("div", { "data-illustration-frame": size, style: frameStyle(size), children: children });
}
/** Render transparent vector ink directly, without raster paper or luminance filters. */
export function Illustration({ name, size, label, assetBase = "/illustrations" }) {
    const asset = illustrationAsset(name);
    const resolvedSize = illustrationSizeFor(name, size);
    return _jsx("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${asset.width} ${asset.height}`, width: "100%", height: "100%", display: "block", style: { ...frameStyle(resolvedSize), color: "var(--foreground)" }, "data-illustration-frame": resolvedSize, "data-illustration": name, "aria-hidden": label ? undefined : true, "aria-label": label, role: label ? "img" : undefined, focusable: "false", children: _jsx("use", { href: `${assetBase.replace(/\/$/, "")}/${asset.src.split("/").at(-1)}#ink` }) });
}
/** Decorative card art: action is the only caller decision; text remains live UI. */
export function MicroSpotIllustration({ action, assetBase }) {
    return _jsx(Illustration, { name: microSpotIllustrations[action], assetBase: assetBase });
}
