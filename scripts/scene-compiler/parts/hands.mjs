/** Hands with a sleeve, cut from reviewed masters. They are never drawn new. */
import { readFileSync } from "node:fs";
import { SceneError } from "../errors.mjs";
import { place, apply, transformPath } from "../transform.mjs";

const { hands } = JSON.parse(readFileSync(new URL("../data/harvested-hands.json", import.meta.url), "utf8"));

export const GRIPS = Object.keys(hands);
/** Outside this range the outline is visibly thinner or thicker than the rest of a drawing. */
export const HAND_SCALE = [0.8, 1.25];

/**
 * @param grip One of `GRIPS`
 * @param at Where the grip point goes
 * @param angle Direction of the held edge in degrees. By default the edge has the angle that it has in the master
 */
export function hand({ grip, at, angle, scale = 1, mirror = false, name = "hand", depth = 10, ...rest }) {
  const h = hands[grip];
  if (!h) throw new SceneError("UNKNOWN_GRIP", `parts.${name}.grip`, `there is no hand "${grip}". Choose from ${GRIPS.join(", ")}`);
  if (!(scale >= HAND_SCALE[0] && scale <= HAND_SCALE[1])) {
    throw new SceneError("SCALE_OUT_OF_BOUNDS", `parts.${name}.scale`, `${scale} changes the line weight of the hand. Use ${HAND_SCALE.join(" to ")}`);
  }
  const natural = mirror ? 180 - h.angle : h.angle;
  const edgeAngle = angle ?? natural;
  const m = place({ from: h.grip, to: at, rotate: edgeAngle - natural, scale, mirror });
  return {
    ...rest,
    name,
    depth,
    grip,
    family: h.family,
    scale,
    edgeAngle,
    pivot: apply(m, h.pivot),
    anchors: { grip: [...at], wrist: apply(m, h.pivot) },
    ink: transformPath(h.ink, m),
    silhouette: transformPath(h.silhouette, m),
  };
}
