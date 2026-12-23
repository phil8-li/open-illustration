import { type IllustrationRef, type IllustrationVariantOptions } from "./ink-core.js";
export interface IllustrationHtmlOptions extends Omit<IllustrationVariantOptions, "format"> {
    name: IllustrationRef;
    /**
     * `mask` cuts one small WebP out of the page's text colour, so it needs same-origin files or CORS.
     * It ignores `darkTone`, `loading` and `decoding`, and a file that fails draws nothing and reports nothing.
     */
    delivery?: "svg" | "svg-optimized" | "picture" | "img" | "mask";
    darkTone?: "light-ink" | "none";
    alt?: string;
    decorative?: boolean;
    loading?: "lazy" | "eager";
    decoding?: "async" | "sync" | "auto";
    caption?: string;
    /** Escaped data for a host's error handler. No inline script is emitted. */
    fallbackText?: string;
    className?: string;
    id?: string;
}
/** Static markup with a reserved 4:3 frame. SVG use references must be same-origin. */
export declare function renderIllustrationHtml(options: IllustrationHtmlOptions): {
    html: string;
    width: number;
    height: number;
    src: string;
    fallbackSrc: string;
    decorative: boolean;
    alt: string;
    variant: import("./ink-core.js").IllustrationVariant;
};
