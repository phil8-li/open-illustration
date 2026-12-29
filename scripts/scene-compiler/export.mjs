/** Every file that a compiled scene becomes. Same scene, same bytes. */
import pako from "pako";
import sharp from "sharp";
import { makePngChunk, PNG_SIGNATURE } from "../png.mjs";
import { HEIGHT, WIDTH, toSvg } from "./compiler.mjs";
import { SceneError } from "./errors.mjs";
import { compileLottie } from "./exporters/lottie.mjs";
import { assertValidMotion } from "./exporters/motion-schema.mjs";
import { offlineModule } from "./exporters/offline-svg.mjs";

/** Black ink on white, 8-bit RGB. `pako` packs it, so the bytes do not depend on the zlib of the host. */
export async function renderMaster(svg) {
  const { data, info } = await sharp(Buffer.from(svg)).flatten({ background: "#ffffff" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== WIDTH || info.height !== HEIGHT || info.channels !== 3) throw new Error(`Unexpected master size ${info.width} × ${info.height} × ${info.channels}`);
  const row = WIDTH * 3;
  const rows = Buffer.alloc((row + 1) * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    // Filter "up": most rows of a drawing repeat the row above.
    rows[y * (row + 1)] = 2;
    for (let x = 0; x < row; x++) rows[y * (row + 1) + 1 + x] = (data[y * row + x] - (y ? data[(y - 1) * row + x] : 0)) & 255;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([PNG_SIGNATURE, makePngChunk("IHDR", header), makePngChunk("IDAT", Buffer.from(pako.deflate(rows, { level: 9 }))), makePngChunk("IEND", Buffer.alloc(0))]);
}

export function writeStory(scene, meta) {
  const fields = {
    key: `ink/${scene.name}`, style: "ink", name: scene.name, id: meta.id, title: meta.title, src: `artwork/${scene.name}-v1.svg`, format: scene.family,
    rung: meta.rung ?? 1, rungWhy: meta.rungWhy, means: meta.means, says: meta.says, trigger: "hover+click", holds: false, loop: true, duration: scene.duration,
    reducedMotion: meta.reducedMotion ?? "The drawing stays still and tells the story alone.",
    beats: meta.beats.map(([at, label]) => ({ at, label })),
  };
  return `// Generated from scenes/${scene.name}.mjs by scripts/scene-compiler/cli.mjs. Do not edit by hand.
import { playMotion } from "../../../../animation/engine/motion-player.mjs";

const motion = ${JSON.stringify(scene.motion)};

export default {
${Object.entries(fields).map(([key, value]) => `  ${key}: ${JSON.stringify(value)},`).join("\n")}
  rig: {},
  animate(stage, ctx) {
    playMotion(stage, ctx, motion);
  },
};
`;
}

/** Path in the style folder → bytes. */
export async function exportScene(scene, meta) {
  const { name } = scene;
  const svg = toSvg(scene.still);
  try {
    assertValidMotion(scene.motion, { checkBudget: true });
  } catch (error) {
    if (/exceeds|limit|gzip/i.test(error.message)) throw new SceneError("OVER_BUDGET", "motion", error.message, { scene: name });
    throw error;
  }
  let mjs, dts;
  try {
    ({ mjs, dts } = offlineModule(scene.motion, scene.still, { checkBudget: true }));
  } catch (error) {
    if (/exceeds|limit|gzip/i.test(error.message)) throw new SceneError("OVER_BUDGET", "offline", error.message, { scene: name });
    throw error;
  }
  let lottie;
  try {
    lottie = compileLottie(scene.motion, { checkBudget: true });
  } catch (error) {
    if (/exceeds|limit|gzip/i.test(error.message)) throw new SceneError("OVER_BUDGET", "lottie", error.message, { scene: name });
    throw error;
  }
  return new Map([
    [`artwork/${name}-v1.svg`, svg],
    [`artwork/${name}-v1.png`, await renderMaster(svg)],
    [`motion/${name}.json`, `${JSON.stringify(scene.motion)}\n`],
    [`lottie/${name}.json`, `${JSON.stringify(lottie)}\n`],
    [`animation/stories/${name}.mjs`, writeStory(scene, meta)],
    [`offline/${name}.mjs`, mjs],
    [`offline/${name}.d.mts`, dts],
  ]);
}
