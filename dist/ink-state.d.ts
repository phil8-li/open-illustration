import { type IllustrationName } from "./ink-core.js";
export declare const illustrationStates: readonly ["loading", "empty", "offline", "error"];
export type IllustrationState = typeof illustrationStates[number];
export interface StateIllustrationOptions {
    /** Rounded CSS pixels. Use dedicated micro art through 72 px. */
    targetWidth?: number;
}
export interface StateIllustrationResolution {
    state: IllustrationState | "unknown";
    /** Null means show text only, not a different state. */
    name: IllustrationName | null;
    retry: boolean;
}
export declare function resolveStateIllustration(state: IllustrationState | (string & {}) | null | undefined, options?: StateIllustrationOptions): StateIllustrationResolution;
