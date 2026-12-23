import { type ReactNode } from "react";
import { type IllustrationSize, type MicroSpotAction } from "./ink-catalog.js";
import { type IllustrationHtmlOptions } from "./html.js";
export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-catalog.js";
export type { MicroSpotAction, IllustrationName, IllustrationRef, IllustrationSize } from "./ink-catalog.js";
export declare function IllustrationFrame({ size, children }: {
    size?: IllustrationSize;
    children?: ReactNode;
}): import("react").JSX.Element;
export interface IllustrationProps extends Pick<IllustrationHtmlOptions, "name" | "size" | "targetWidth" | "assetBase" | "variantBase" | "delivery" | "tone" | "darkTone" | "dpr" | "loading" | "decoding"> {
    label?: string;
    fallback?: ReactNode;
    onError?: () => void;
}
/** Render transparent vector ink by default. Opt in to raster or optimized delivery. */
export declare function Illustration(props: IllustrationProps): import("react").JSX.Element;
export interface MicroSpotIllustrationProps extends Pick<IllustrationProps, "assetBase" | "variantBase" | "delivery" | "tone" | "darkTone" | "dpr" | "targetWidth" | "loading" | "decoding" | "label" | "fallback" | "onError"> {
    action: MicroSpotAction;
}
/** Decorative card art: action is the only required caller decision; text remains live UI. */
export declare function MicroSpotIllustration({ action, ...rest }: MicroSpotIllustrationProps): import("react").JSX.Element;
