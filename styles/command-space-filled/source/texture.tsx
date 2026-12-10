export type TextureRecipe = {
  blend: "normal" | "multiply" | "screen" | "darken" | "lighten" | "overlay" | "soft-light";
} & (
  | { image: string; tileSize: number; alpha: number }
  | { frequency: string; octaves: number; seed: number; neutralAlphaMatrix: string }
);

/** Paint the supplied texture and clip it to the editable drawing's alpha. */
export function IllustrationTexture({ id, recipe, width }: { id: string; recipe: TextureRecipe; width: number }) {
  const image = "image" in recipe;
  return (
    <filter id={id} x="0" y="0" width="400" height="300" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
      {image ? <>
        <feImage href={recipe.image} x="0" y="0" width={recipe.tileSize * 400 / width} height={recipe.tileSize * 400 / width}
          preserveAspectRatio="none" imageRendering="pixelated" />
        <feTile />
        <feComponentTransfer>
          <feFuncA type="table" tableValues={`${recipe.alpha} ${recipe.alpha}`} />
        </feComponentTransfer>
      </> : <>
        <feTurbulence type="fractalNoise" baseFrequency={recipe.frequency.split(" ").map(value => Number(value) * width / 400).join(" ")}
          numOctaves={recipe.octaves} stitchTiles="stitch" seed={recipe.seed} />
        <feColorMatrix type="matrix" values={recipe.neutralAlphaMatrix} />
      </>}
      <feBlend in2="SourceGraphic" mode={recipe.blend} />
      <feComposite in2="SourceAlpha" operator="in" />
    </filter>
  );
}
