"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from "react";
import { IllustrationTexture } from "./texture.js";
import { ArtifactsArtwork, FirstProjectArtwork, TeamArtwork, WelcomeArtwork, } from "./artwork.js";
export const illustrationNames = ["welcome", "first-project", "artifacts", "team"];
const widths = { compact: 160, spot: 224, hero: 400 };
function frameStyle(size) {
    return { display: "block", width: "100%", maxWidth: widths[size], height: "auto", aspectRatio: "4 / 3", flexShrink: 0 };
}
const artwork = {
    welcome: WelcomeArtwork,
    "first-project": FirstProjectArtwork,
    artifacts: ArtifactsArtwork,
    team: TeamArtwork,
};
/** Also used by loading counterparts so reserved and loaded geometry match. */
export function IllustrationFrame({ size = "spot", children, }) {
    return _jsx("div", { "data-illustration-frame": size, style: frameStyle(size), children: children });
}
/** One theme-aware SVG owner for the whole illustration family. */
export function LegacyIllustration({ name, size = "spot", label, texture, }) {
    const Artwork = artwork[name];
    const filterId = `illustration-texture-${useId()}`;
    const textured = Boolean(texture);
    const svgRef = useRef(null);
    const [measuredWidth, setMeasuredWidth] = useState(null);
    useEffect(() => {
        const svg = svgRef.current;
        if (!textured || !svg || typeof ResizeObserver === "undefined")
            return;
        const observer = new ResizeObserver(([entry]) => {
            if (entry.contentRect.width > 0)
                setMeasuredWidth(entry.contentRect.width);
        });
        observer.observe(svg);
        return () => observer.disconnect();
    }, [textured]);
    return (_jsxs("svg", { ref: svgRef, xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 400 300", width: "100%", height: "100%", display: "block", style: frameStyle(size), "data-illustration-frame": size, "data-illustration": name, "data-illustration-texture": texture ? "custom" : "none", "aria-hidden": label ? undefined : true, "aria-label": label, role: label ? "img" : undefined, focusable: "false", children: [texture && _jsx("defs", { children: _jsx(IllustrationTexture, { id: filterId, recipe: texture, width: measuredWidth ?? widths[size] }) }), _jsx("g", { filter: texture ? `url(#${filterId})` : undefined, children: _jsx(Artwork, {}) })] }));
}
