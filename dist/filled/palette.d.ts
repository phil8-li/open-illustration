export declare const illustrationPalette: {
    readonly primary: "var(--workspace-theme-color, var(--sem-background-inverse, #22303F))";
    readonly primaryEdge: "oklch(from var(--workspace-theme-color, var(--sem-background-inverse, #22303F)) clamp(0.5, calc(1 - l), 0.7) min(c, 0.06) h / max(clamp(0, calc((l - 0.82) * 3), 0.5), clamp(0, calc((0.35 - l) * 2), 0.4)))";
    readonly primaryShade: "color-mix(in oklab, var(--workspace-theme-color, var(--sem-background-inverse, #22303F)) 72%, #22303F)";
    readonly primaryTint: "color-mix(in oklab, var(--workspace-theme-color, var(--sem-background-inverse, #22303F)) 16%, #F2EDE3)";
    readonly paper: "#F2EDE3";
    readonly paperShade: "#E3D9C8";
    readonly complement: "oklch(from var(--workspace-theme-color, var(--sem-background-inverse, #22303F)) clamp(0.5, l, 0.64) clamp(0.06, c, 0.14) calc(h * min(1, calc(c / 0.01)) + 180))";
    readonly complementShade: "color-mix(in oklab, oklch(from var(--workspace-theme-color, var(--sem-background-inverse, #22303F)) clamp(0.5, l, 0.64) clamp(0.06, c, 0.14) calc(h * min(1, calc(c / 0.01)) + 180)) 74%, #22303F)";
    readonly skin: "#9E7054";
    readonly skinLight: "#CC936E";
};
