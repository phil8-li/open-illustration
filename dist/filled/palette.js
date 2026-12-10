/** Artwork paint recipes, not new interface token rungs. The primary is the
 * theme's exact published color, so prepaint, previews and nested themes agree. */
const primary = "var(--workspace-theme-color, var(--sem-background-inverse, #22303F))";
const ink = "#22303F";
const paper = "#F2EDE3";
// Keep the opposite hue quiet and legible even for extreme primary colors.
// Achromatic primaries converge to one quiet teal instead of amplifying an
// undefined hue (or floating-point color conversion noise).
const complement = `oklch(from ${primary} clamp(0.5, l, 0.64) clamp(0.06, c, 0.14) calc(h * min(1, calc(c / 0.01)) + 180))`;
export const illustrationPalette = {
    primary,
    // Extreme work-object colors need an edge on white or dark panels.
    // The edge is transparent for middle-lightness primaries.
    primaryEdge: `oklch(from ${primary} clamp(0.5, calc(1 - l), 0.7) min(c, 0.06) h / max(clamp(0, calc((l - 0.82) * 3), 0.5), clamp(0, calc((0.35 - l) * 2), 0.4)))`,
    primaryShade: `color-mix(in oklab, ${primary} 72%, ${ink})`,
    primaryTint: `color-mix(in oklab, ${primary} 16%, ${paper})`,
    paper,
    paperShade: "#E3D9C8",
    complement,
    complementShade: `color-mix(in oklab, ${complement} 74%, ${ink})`,
    skin: "#9E7054",
    skinLight: "#CC936E",
};
