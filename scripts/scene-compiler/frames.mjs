/** One moment of a compiled scene as an SVG: the paint rule of the format, written with masks. */
import { HEIGHT, WIDTH, toSvg } from "./compiler.mjs";
import { reviewTimes } from "./quality/review-pack.mjs";

export function frameSvg(scene, ms) {
  if (ms === 0 || ms === scene.duration) return toSvg(scene.still);
  const poses = scene.poseAt(ms);
  let [body, masks] = ["", ""];
  for (const [i, layer] of scene.layers.entries()) {
    const { matrix, opacity, draw, d = layer.ink, silhouette = layer.silhouette } = poses.get(layer.id);
    const move = `transform="matrix(${matrix.join(" ")})"`;
    if (silhouette && body) {
      masks += `<mask id="m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/><path fill-rule="evenodd" d="${silhouette}" ${move} opacity="${opacity}"/></mask>`;
      body = `<g mask="url(#m${i})">${body}</g>`;
    }
    if (draw && opacity) body += `<path fill-rule="evenodd" d="${d}" ${move} opacity="${opacity}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}"><defs>${masks}</defs><g id="ink" fill="currentColor">${body}</g></svg>`;
}

/** The nine moments of a review strip. */
export const strip = (scene) => reviewTimes.map((t) => frameSvg(scene, t * scene.duration));
