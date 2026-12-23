import { type IllustrationName, type IllustrationSize } from "./ink-core.js";
import { illustrationContexts, illustrationEmotions, illustrationGuide, illustrationIntents } from "./ink-guide-data.js";
export { illustrationContexts, illustrationEmotions, illustrationGuide, illustrationIntents };
export type IllustrationContext = typeof illustrationContexts[number];
export type IllustrationIntent = typeof illustrationIntents[number];
export type IllustrationEmotion = typeof illustrationEmotions[number];
export type IllustrationDensity = "low" | "medium" | "high";
/** What a scene says and where it fits. `alt` describes the drawing; the host decides whether to use it. */
export interface IllustrationGuideEntry {
    intent: readonly IllustrationIntent[];
    emotion: IllustrationEmotion;
    contexts: readonly IllustrationContext[];
    avoid: readonly IllustrationContext[];
    keywords: readonly string[];
    alt: string;
    density: IllustrationDensity;
    recommendedSizes: readonly IllustrationSize[];
    colors: {
        vector: "currentColor";
        ink: "#262c28";
        "light-ink": "#f4ecde";
    };
    motion: {
        story: string;
        durationMs: number;
        holds: boolean;
        fallback: "static";
    };
}
export interface IllustrationQuery {
    context?: IllustrationContext;
    /** One word or several. A scene needs at least one of them. */
    intent?: IllustrationIntent | readonly IllustrationIntent[];
    emotion?: IllustrationEmotion;
    maxDensity?: IllustrationDensity;
    /** CSS pixels, with the rounding and the bounds of `selectIllustrationVariant`. */
    targetWidth?: number;
    /** Words that raise the rank. They remove a scene only when the query has no context, intent or emotion. */
    text?: string;
}
export interface IllustrationMatch {
    name: IllustrationName;
    score: number;
    reasons: readonly string[];
}
/**
 * Rank the scenes that fit a question about meaning, best first. The same query always gives the same order.
 * An empty list means that no drawing fits. `reasons` explains each result and names the words that did not match.
 */
export declare function findIllustrations(query?: IllustrationQuery, options?: {
    limit?: number;
}): IllustrationMatch[];
