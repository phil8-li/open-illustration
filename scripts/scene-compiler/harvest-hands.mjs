#!/usr/bin/env node
/**
 * Cut the hands of `data/hand-cuts.mjs` out of their reviewed masters.
 *
 *   node scripts/scene-compiler/harvest-hands.mjs [--check]
 */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { area, flatten, intersection, toPath } from "./geometry.mjs";
import { HAND_CUTS } from "./data/hand-cuts.mjs";

const STYLE_DIR = fileURLToPath(new URL("../../styles/ink-illustration/", import.meta.url));
const DATA = fileURLToPath(new URL("./data/harvested-hands.json", import.meta.url));

/** The text of `harvested-hands.json`. */
export async function harvestHands(styleDir = STYLE_DIR) {
  const hands = {};
  for (const [name, { family, source, grip, angle, pivot, cut, silhouette }] of Object.entries(HAND_CUTS)) {
    const master = await readFile(path.join(styleDir, source));
    const ink = flatten(String(master).match(/ d="([^"]+)"/)[1], 0.1);
    // Loose flecks of the sleeve and crumbs of the neighbouring line would be marks of their own. The slits stay.
    const rings = intersection(ink, [cut]).filter((ring) => (area(ring) > 0 ? area(ring) >= 260 : area(ring) <= -4));
    hands[name] = {
      family,
      sourceFile: source,
      sourceSha256: createHash("sha256").update(master).digest("hex"),
      grip,
      angle,
      pivot,
      silhouette: toPath([silhouette], 0),
      ink: toPath(rings, 0.2),
    };
  }
  return `${JSON.stringify({ version: 1, hands }, null, 1)}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = await harvestHands();
  if (process.argv.includes("--check")) {
    if (text !== (await readFile(DATA, "utf8"))) throw new Error("harvested-hands.json is stale. Run node scripts/scene-compiler/harvest-hands.mjs");
  } else await writeFile(DATA, text);
}
