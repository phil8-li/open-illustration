"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { IllustrationTexture, type TextureRecipe } from "./texture.js";
import {
  ArtifactsArtwork,
  FirstProjectArtwork,
  TeamArtwork,
  WelcomeArtwork,
} from "./artwork.js";

export const illustrationNames = ["welcome", "first-project", "artifacts", "team"] as const;
export type IllustrationName = (typeof illustrationNames)[number];
export type IllustrationSize = "compact" | "spot" | "hero";

const widths: Record<IllustrationSize, number> = { compact: 160, spot: 224, hero: 400 };
function frameStyle(size: IllustrationSize): CSSProperties {
  return { display: "block", width: "100%", maxWidth: widths[size], height: "auto", aspectRatio: "4 / 3", flexShrink: 0 };
}
const artwork = {
  welcome: WelcomeArtwork,
  "first-project": FirstProjectArtwork,
  artifacts: ArtifactsArtwork,
  team: TeamArtwork,
} satisfies Record<IllustrationName, () => ReactNode>;

/** Also used by loading counterparts so reserved and loaded geometry match. */
export function IllustrationFrame({
  size = "spot",
  children,
}: {
  size?: IllustrationSize;
  children?: ReactNode;
}) {
  return <div data-illustration-frame={size} style={frameStyle(size)}>{children}</div>;
}

/** One theme-aware SVG owner for the whole illustration family. */
export function LegacyIllustration({
  name,
  size = "spot",
  label,
  texture,
}: {
  name: IllustrationName;
  size?: IllustrationSize;
  label?: string;
  texture?: TextureRecipe;
}) {
  const Artwork = artwork[name];
  const filterId = `illustration-texture-${useId()}`;
  const textured = Boolean(texture);
  const svgRef = useRef<SVGSVGElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  useEffect(() => {
    const svg = svgRef.current;
    if (!textured || !svg || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setMeasuredWidth(entry.contentRect.width);
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [textured]);
  return (
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 400 300"
        width="100%"
        height="100%"
        display="block"
        style={frameStyle(size)}
        data-illustration-frame={size}
        data-illustration={name}
        data-illustration-texture={texture ? "custom" : "none"}
        aria-hidden={label ? undefined : true}
        aria-label={label}
        role={label ? "img" : undefined}
        focusable="false"
      >
        {texture && <defs><IllustrationTexture id={filterId} recipe={texture} width={measuredWidth ?? widths[size]} /></defs>}
        <g filter={texture ? `url(#${filterId})` : undefined}>
          <Artwork />
        </g>
      </svg>
  );
}
