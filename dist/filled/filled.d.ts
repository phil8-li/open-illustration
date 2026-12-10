import { type ReactNode } from "react";
import { type TextureRecipe } from "./texture.js";
export declare const illustrationNames: readonly ["welcome", "first-project", "artifacts", "team"];
export type IllustrationName = (typeof illustrationNames)[number];
export type IllustrationSize = "compact" | "spot" | "hero";
/** Also used by loading counterparts so reserved and loaded geometry match. */
export declare function IllustrationFrame({ size, children, }: {
    size?: IllustrationSize;
    children?: ReactNode;
}): import("react").JSX.Element;
/** One theme-aware SVG owner for the whole illustration family. */
export declare function LegacyIllustration({ name, size, label, texture, }: {
    name: IllustrationName;
    size?: IllustrationSize;
    label?: string;
    texture?: TextureRecipe;
}): import("react").JSX.Element;
