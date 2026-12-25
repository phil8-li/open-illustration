import { type ReactNode } from "react";
import { type IllustrationSize, type MicroSpotAction } from "./ink-core.js";
import { type IllustrationHtmlOptions } from "./html.js";
export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-core.js";
export type { MicroSpotAction, IllustrationName, IllustrationRef, IllustrationSize } from "./ink-core.js";
export declare function IllustrationFrame({ size, children }: {
    size?: IllustrationSize;
    children?: ReactNode;
}): import("react").JSX.Element;
export interface IllustrationProps extends Pick<IllustrationHtmlOptions, "name" | "size" | "targetWidth" | "assetBase" | "variantBase" | "delivery" | "tone" | "darkTone" | "dpr" | "saveData" | "loading" | "decoding"> {
    label?: string;
    /** `delivery="mask"` has no error event, so it uses neither `fallback` nor `onError`. */
    fallback?: ReactNode;
    onError?: () => void;
    /** Change to remount the art and retry the same URL. */
    retryKey?: string | number;
}
/** Render transparent vector ink by default. Opt in to raster, mask or optimized delivery. */
export declare function Illustration(props: IllustrationProps): import("react").JSX.Element;
export interface MicroSpotIllustrationProps extends Pick<IllustrationProps, "assetBase" | "variantBase" | "delivery" | "tone" | "darkTone" | "dpr" | "saveData" | "targetWidth" | "loading" | "decoding" | "label" | "fallback" | "onError" | "retryKey"> {
    action: MicroSpotAction;
}
/** Decorative card art: action is the only required caller decision; text remains live UI. */
export declare function MicroSpotIllustration({ action, ...rest }: MicroSpotIllustrationProps): import("react").JSX.Element;
