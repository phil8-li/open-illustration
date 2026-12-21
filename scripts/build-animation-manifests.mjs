#!/usr/bin/env node
/**
 * Deterministic manifest & index builder for Open Illustration animations.
 *
 * Scans per-style `animation/stories/*.mjs`, validates metadata and Ink topology IDs,
 * generates per-style `animation/index.mjs`, root `animation/index.mjs`, and
 * `animation/manifest.json`. Emits JSON on stdout for workflow script nodes.
 */

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const allowPartial = args.includes("--allow-partial");

const FAMILIES = [
  {
    style: "ink",
    dir: "styles/command-space-ink/animation",
    expected: Object.keys(
      JSON.parse(await readFile(path.join(ROOT, "styles/command-space-ink/catalog.json"), "utf8"))
    ),
  },
  {
    style: "filled",
    dir: "styles/command-space-filled/animation",
    expected: ["welcome", "first-project", "artifacts", "team"],
  },
  {
    style: "study",
    dir: "styles/interface-studies/animation",
    expected: ["banner-in-context"],
  },
];

const REQUIRED_FIELDS = [
  "key",
  "style",
  "name",
  "id",
  "title",
  "src",
  "format",
  "rung",
  "rungWhy",
  "means",
  "says",
  "trigger",
  "holds",
  "duration",
  "reducedMotion",
  "beats",
  "rig",
  "animate",
];

function ident(name) {
  return "story_" + name.replace(/[^a-zA-Z0-9]/g, "_");
}

async function main() {
  const errors = [];
  const missing = [];
  const allMeta = [];
  const familyExports = [];

  for (const fam of FAMILIES) {
    const animDir = path.join(ROOT, fam.dir);
    const storiesDir = path.join(animDir, "stories");
    await mkdir(storiesDir, { recursive: true });

    const files = existsSync(storiesDir)
      ? (await readdir(storiesDir)).filter((f) => f.endsWith(".mjs")).sort()
      : [];

    const foundNames = new Set();
    const loaded = [];

    for (const file of files) {
      const name = file.slice(0, -4);
      const fullPath = path.join(storiesDir, file);
      try {
        const mod = await import(`${pathToFileURL(fullPath).href}?t=${Date.now()}`);
        const story = mod.default;
        if (!story || typeof story !== "object") {
          errors.push(`${fam.dir}/stories/${file}: missing default export object`);
          continue;
        }
        for (const field of REQUIRED_FIELDS) {
          if (story[field] === undefined || story[field] === null) {
            errors.push(`${fam.dir}/stories/${file}: missing required field "${field}"`);
          }
        }
        if (typeof story.animate !== "function") {
          errors.push(`${fam.dir}/stories/${file}: "animate" must be a function`);
        }
        if (story.style !== fam.style) {
          errors.push(`${fam.dir}/stories/${file}: style "${story.style}" !== "${fam.style}"`);
        }
        if (story.name !== name) {
          errors.push(`${fam.dir}/stories/${file}: name "${story.name}" !== filename "${name}"`);
        }
        if (story.key !== `${fam.style}/${name}`) {
          errors.push(`${fam.dir}/stories/${file}: key "${story.key}" !== "${fam.style}/${name}"`);
        }
        if (![1, 2, 3, 4].includes(story.rung)) {
          errors.push(`${fam.dir}/stories/${file}: rung must be 1, 2, 3, or 4`);
        }
        if (typeof story.duration !== "number" || story.duration < 400 || story.duration > 3500) {
          errors.push(`${fam.dir}/stories/${file}: duration ${story.duration} out of bounds (400..3500ms)`);
        }
        if (!Array.isArray(story.beats) || story.beats.length === 0) {
          errors.push(`${fam.dir}/stories/${file}: beats must be a non-empty array`);
        }

        // Validate Ink topology island references
        if (fam.style === "ink") {
          const topoPath = path.join(animDir, "topology", `${name}.json`);
          if (!existsSync(topoPath)) {
            errors.push(`${fam.dir}/stories/${file}: missing topology ${topoPath}`);
          } else {
            const topo = JSON.parse(await readFile(topoPath, "utf8"));
            const maxId = topo.islandCount - 1;
            const checkId = (id, where) => {
              if (!Number.isInteger(id) || id < 0 || id > maxId) {
                errors.push(`${fam.dir}/stories/${file}: invalid island id ${id} in ${where} (valid 0..${maxId})`);
              }
            };
            for (const a of story.rig?.actors ?? []) {
              for (const id of a.islands ?? []) checkId(id, `actor "${a.name}"`);
            }
            for (const c of story.rig?.cuts ?? []) {
              if (c.fromIsland != null) checkId(c.fromIsland, `cut "${c.name}".fromIsland`);
              for (const id of c.includeIslands ?? []) checkId(id, `cut "${c.name}".includeIslands`);
              if (c.fromIsland != null && (!Array.isArray(c.polygon) || c.polygon.length < 3)) {
                errors.push(`${fam.dir}/stories/${file}: cut "${c.name}" needs polygon with >=3 points`);
              }
            }
          }
        }

        foundNames.add(name);
        loaded.push({ name, file, story });
      } catch (err) {
        errors.push(`${fam.dir}/stories/${file}: import failed: ${err.message}`);
      }
    }

    for (const exp of fam.expected) {
      if (!foundNames.has(exp)) missing.push(`${fam.style}/${exp}`);
    }

    // Order by expected catalog order
    loaded.sort((a, b) => {
      const ia = fam.expected.indexOf(a.name);
      const ib = fam.expected.indexOf(b.name);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    const imports = loaded
      .map(({ name, file }) => `import ${ident(name)} from "./stories/${file}";`)
      .join("\n");
    const entries = loaded
      .map(({ name }) => `  ${JSON.stringify(name)}: ${ident(name)},`)
      .join("\n");
    const listExpr = loaded.map(({ name }) => ident(name)).join(", ");

    const indexCode = `// Generated by scripts/build-animation-manifests.mjs — do not edit by hand.
${imports}

export const storiesByName = {
${entries}
};

export const storyList = [${listExpr}];
export default storiesByName;
`;
    await writeFile(path.join(animDir, "index.mjs"), indexCode);
    familyExports.push({ fam, loaded });

    for (const { story } of loaded) {
      allMeta.push({
        key: story.key,
        style: story.style,
        name: story.name,
        id: story.id,
        title: story.title,
        src: story.src,
        format: story.format,
        rung: story.rung,
        rungWhy: story.rungWhy,
        means: story.means,
        says: story.says,
        trigger: story.trigger,
        holds: Boolean(story.holds),
        duration: story.duration,
        reducedMotion: story.reducedMotion,
        beats: story.beats,
      });
    }
  }

  // Root animation/index.mjs and animation/manifest.json
  const rootAnimDir = path.join(ROOT, "animation");
  await mkdir(rootAnimDir, { recursive: true });
  const rootIndex = `// Generated by scripts/build-animation-manifests.mjs — do not edit by hand.
import { storyList as inkStories } from "../styles/command-space-ink/animation/index.mjs";
import { storyList as filledStories } from "../styles/command-space-filled/animation/index.mjs";
import { storyList as studyStories } from "../styles/interface-studies/animation/index.mjs";

export const storyList = [...inkStories, ...filledStories, ...studyStories];
export const storiesByKey = Object.fromEntries(storyList.map((s) => [s.key, s]));
export default storiesByKey;
`;
  await writeFile(path.join(rootAnimDir, "index.mjs"), rootIndex);
  await writeFile(
    path.join(rootAnimDir, "manifest.json"),
    JSON.stringify({ count: allMeta.length, stories: allMeta }, null, 2) + "\n"
  );

  const ok = errors.length === 0 && (allowPartial || missing.length === 0);
  console.log(
    JSON.stringify(
      {
        ok,
        count: allMeta.length,
        expected: FAMILIES.reduce((sum, f) => sum + f.expected.length, 0),
        missing,
        errors,
      },
      null,
      2
    )
  );
  if (!ok) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
