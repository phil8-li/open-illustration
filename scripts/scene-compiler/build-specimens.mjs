#!/usr/bin/env node
/**
 * Render a specimen sheet for every parametric part and harvested hand, in light and dark,
 * at every optical size that it supports (`micro-spot` 64, `compact` 160 & 224, `canvas` 520, plus 320 preview).
 *
 *   node scripts/scene-compiler/build-specimens.mjs [--out <dir>]
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { compile, toSvg } from "./compiler.mjs";
import { GRIPS } from "./parts/hands.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const THEMES = { light: ["#fdfbf6", "#262c28"], dark: ["#292620", "#f4ecde"] };
const SIZES = { "micro-spot": [64], compact: [160, 224], canvas: [520] };

/** Sample pose for each part so it fills the frame cleanly on its own. */
export const SPECIMENS = [
  { label: "sheet", families: ["micro-spot", "compact", "canvas"], part: { use: "sheet", at: [724, 543], size: [420, 540], tilt: -6, depth: 1, fold: "tr", lines: 3 } },
  { label: "card", families: ["micro-spot", "compact", "canvas"], part: { use: "card", at: [724, 543], size: [580, 390], tilt: 5, depth: 1, mark: "lines" } },
  { label: "card-eyes", families: ["micro-spot", "compact"], part: { use: "card", at: [724, 543], size: [540, 420], tilt: -4, depth: 1, mark: "eyes" } },
  { label: "envelope", families: ["micro-spot", "compact", "canvas"], part: { use: "envelope", at: [724, 650], size: [640, 380], tilt: -4, depth: 1, front: 3 } },
  { label: "folder", families: ["micro-spot", "compact", "canvas"], part: { use: "folder", at: [724, 543], size: [620, 410], tilt: 4, depth: 1, front: 3 } },
  { label: "tray", families: ["compact", "canvas"], part: { use: "tray", at: [724, 580], size: [620, 170], depth: 1, front: 3 } },
  { label: "clipboard", families: ["compact", "canvas"], part: { use: "clipboard", at: [724, 550], size: [480, 620], tilt: -7, depth: 1 } },
  { label: "calendar", families: ["compact", "canvas"], part: { use: "calendar", at: [724, 550], size: [520, 480], tilt: 4, depth: 1, marked: 4 } },
  { label: "checkbox", families: ["micro-spot", "compact", "canvas"], part: { use: "checkbox", at: [724, 543], size: [260, 260], tilt: -4, depth: 1, ticked: true } },
  { label: "tick", families: ["micro-spot", "compact", "canvas"], part: { use: "tick", at: [724, 543], size: [280, 280], tilt: -4, depth: 1 } },
  { label: "prose", families: ["compact", "canvas"], part: { use: "prose", at: [724, 543], size: [460, 80], depth: 1, count: 3 } },
  { label: "speechBubble", families: ["compact", "canvas"], part: { use: "speechBubble", at: [724, 543], size: [620, 440], tilt: -6, depth: 1, tail: "left", mark: "dots" } },
  { label: "tickCluster", families: ["micro-spot", "compact", "canvas"], part: { use: "tickCluster", at: [724, 620], size: [110, 0], depth: 1, count: 3, reach: 100 } },
  { label: "pencil", families: ["micro-spot", "compact", "canvas"], part: { use: "pencil", at: [440, 800], size: [600, 128], tilt: -42, depth: 1 } },
  { label: "flashlight", families: ["compact", "canvas"], part: { use: "flashlight", at: [640, 490], size: [420, 96], tilt: 16, depth: 2, front: 1, beam: { reach: 520 } } },
  { label: "signpost", families: ["compact", "canvas"], part: { use: "signpost", at: [724, 880], size: [44, 660], depth: 1 } },
  { label: "chainLink", families: ["micro-spot", "compact", "canvas"], part: { use: "chainLink", at: [724, 543], size: [520, 280], tilt: -16, depth: 1, gauge: 68 } },
  { label: "padlock", families: ["micro-spot", "compact", "canvas"], part: { use: "padlock", at: [724, 640], size: [380, 320], depth: 1, front: 2, open: true } },
  { label: "cord", families: ["micro-spot", "compact", "canvas"], part: { use: "cord", at: [0, 0], depth: 1, points: [[300, 420], [500, 640], [724, 480], [920, 680], [1120, 500]], frayed: true } },
  { label: "frame", families: ["compact", "canvas"], part: { use: "frame", at: [724, 620], size: [640, 460], tilt: -6, depth: 1 } },
  ...GRIPS.map((grip) => ({
    label: `hand:${grip}`,
    families: [grip.endsWith("-micro") ? "micro-spot" : "compact"],
    part: { use: "hand", grip, at: [724, 543], depth: 1 },
  })),
];

async function renderCell(svg, width, bg, fg) {
  const height = Math.round((width * 3) / 4);
  const colored = svg
    .replace(/<svg\b[^>]*>/i, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1448 1086">`)
    .replaceAll("currentColor", fg);
  return sharp(Buffer.from(colored)).flatten({ background: bg }).png().toBuffer();
}

export async function buildSpecimens({ out, families = ["micro-spot", "compact", "canvas"], engine = "harvested" }) {
  await mkdir(out, { recursive: true });
  const manifest = [];
  for (const family of families) {
    const items = SPECIMENS.filter((spec) => spec.families.includes(family));
    if (!items.length) continue;
    const compiled = items.map((spec) => {
      const part = family === "micro-spot" && spec.part.use === "sheet" ? { ...spec.part, lines: 0 } : spec.part;
      const result = compile({ version: 1, name: "specimen", family, seed: 7, parts: { item: part } }, { engine });
      return { label: spec.label, svg: toSvg(result.still) };
    });
    for (const width of [...SIZES[family], 320]) {
      const height = Math.round((width * 3) / 4);
      const pad = 12;
      const labelH = 18;
      const cols = Math.min(5, compiled.length);
      const rows = Math.ceil(compiled.length / cols);
      const cellW = Math.max(width, 96) + pad * 2;
      const cellH = height + labelH + pad * 2;
      for (const [tone, [bg, fg]] of Object.entries(THEMES)) {
        const layers = [];
        for (const [i, item] of compiled.entries()) {
          const left = (i % cols) * cellW + pad;
          const top = Math.floor(i / cols) * cellH + pad;
          layers.push({ input: await renderCell(item.svg, width, bg, fg), left: left + Math.floor((cellW - pad * 2 - width) / 2), top: top + labelH });
          layers.push({
            input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cellW - pad}" height="${labelH}"><text x="2" y="13" font-family="monospace" font-size="11" fill="${fg}">${item.label}</text></svg>`),
            left,
            top,
          });
        }
        const file = `specimens-${family}-${width}w-${tone}.png`;
        await sharp({ create: { width: cols * cellW, height: rows * cellH, channels: 3, background: bg } }).composite(layers).png().toFile(path.join(out, file));
        manifest.push({ family, width, tone, file, count: compiled.length });
      }
    }
  }
  await writeFile(path.join(out, "manifest.json"), `${JSON.stringify({ version: 1, sheets: manifest }, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { out: { type: "string" }, engine: { type: "string" } } });
  const out = path.resolve(values.out ?? path.join(ROOT, ".local/specimens"));
  const sheets = await buildSpecimens({ out, engine: values.engine ?? "harvested" });
  console.log(`Wrote ${sheets.length} specimen sheets to ${out}`);
}
