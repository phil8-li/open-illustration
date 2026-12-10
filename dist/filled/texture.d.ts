export type TextureRecipe = {
    blend: "normal" | "multiply" | "screen" | "darken" | "lighten" | "overlay" | "soft-light";
} & ({
    image: string;
    tileSize: number;
    alpha: number;
} | {
    frequency: string;
    octaves: number;
    seed: number;
    neutralAlphaMatrix: string;
});
/** Paint the supplied texture and clip it to the editable drawing's alpha. */
export declare function IllustrationTexture({ id, recipe, width }: {
    id: string;
    recipe: TextureRecipe;
    width: number;
}): import("react").JSX.Element;
