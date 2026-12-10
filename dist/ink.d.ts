import { type ReactNode } from "react";
import { type MicroSpotAction, type IllustrationName, type IllustrationSize } from "./ink-catalog.js";
export { illustrationNames, illustrationCatalog, illustrationAsset, illustrationSizeFor, microSpotIllustrations } from "./ink-catalog.js";
export type { MicroSpotAction, IllustrationName, IllustrationSize } from "./ink-catalog.js";
export declare function IllustrationFrame({ size, children }: {
    size?: IllustrationSize;
    children?: ReactNode;
}): import("react").JSX.Element;
/** Render transparent vector ink directly, without raster paper or luminance filters. */
export declare function Illustration({ name, size, label, assetBase }: {
    name: IllustrationName;
    size?: IllustrationSize;
    label?: string;
    assetBase?: string;
}): import("react").JSX.Element;
/** Decorative card art: action is the only caller decision; text remains live UI. */
export declare function MicroSpotIllustration({ action, assetBase }: {
    action: MicroSpotAction;
    assetBase?: string;
}): import("react").JSX.Element;
