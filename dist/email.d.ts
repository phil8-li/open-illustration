import { type IllustrationRef, type IllustrationSize, type IllustrationTone } from "./ink-catalog.js";
export interface EmailIllustrationOptions {
    name: IllustrationRef;
    size?: IllustrationSize;
    width?: number;
    dpr?: number;
    tone?: IllustrationTone;
    assetBase: string;
    variantBase?: string;
    alt?: string;
    decorative?: boolean;
    align?: "center" | "left" | "right";
    surface?: "paper-card" | "transparent";
    /** Three or six hexadecimal digits prefixed with #. */
    backgroundColor?: string;
    borderRadius?: number;
    padding?: number;
    caption?: string;
    allowRelativeUrl?: boolean;
}
/** Render one transparent PNG. The host must retain published image URLs for old mail. */
export declare function renderEmailIllustrationHtml(options: EmailIllustrationOptions): {
    html: string;
    src: string;
    fallbackSrc: string;
    width: number;
    height: number;
    naturalWidth: number;
    naturalHeight: number;
    decorative: boolean;
    alt: string;
    variant: import("./ink-catalog.js").IllustrationVariant;
};
