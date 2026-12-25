#!/usr/bin/env node
/**
 * Single-source AEO & SEO generator for Open Illustration (zero external deps).
 *
 * Reads tools/entity.json, animation/manifest.json,
 * styles/command-space-ink/catalog.json, and index.html, and generates:
 *   - index.html JSON-LD @graph between <!-- AEO:JSONLD:START --> and <!-- AEO:JSONLD:END -->
 *   - index.html static no-JS catalog between <!-- AEO:NOSCRIPT:START --> and <!-- AEO:NOSCRIPT:END -->
 *   - index.md
 *   - setup.md
 *   - llms.txt
 *   - llms-full.txt
 *   - compare/index.html
 *   - compare/index.md
 *   - robots.txt
 *   - sitemap.xml
 *
 * Usage:
 *   node tools/aeo-gen.mjs          # generate / update all files in place
 *   node tools/aeo-gen.mjs --check  # exit 0 if all generated files are up to date, else 1
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const ENTITY_PATH = path.join(HERE, "entity.json");
const INDEX_PATH = path.join(ROOT, "index.html");
const CATALOG_PATH = path.join(ROOT, "styles", "command-space-ink", "catalog.json");
const MANIFEST_PATH = path.join(ROOT, "animation", "manifest.json");
const LAB_PATH = path.join(ROOT, "animation", "lab.html");
const CHECK_MODE = process.argv.includes("--check");

const JSONLD_START = "<!-- AEO:JSONLD:START -->";
const JSONLD_END = "<!-- AEO:JSONLD:END -->";
const NOSCRIPT_START = "<!-- AEO:NOSCRIPT:START -->";
const NOSCRIPT_END = "<!-- AEO:NOSCRIPT:END -->";
const INSTALL_START = "<!-- AEO:INSTALL:START -->";
const INSTALL_END = "<!-- AEO:INSTALL:END -->";

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "\u2019",
  lsquo: "\u2018",
  ldquo: "\u201c",
  rdquo: "\u201d",
  mdash: "\u2014",
  ndash: "\u2013",
  middot: "\u00b7",
  hellip: "\u2026",
  copy: "\u00a9",
  times: "\u00d7",
};

function decodeEntities(str) {
  return String(str || "").replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, code) => {
    if (code[0] === "#") {
      const cp =
        code[1] === "x" || code[1] === "X"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : m;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, code)
      ? NAMED_ENTITIES[code]
      : m;
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function flat(str) {
  return String(str || "").replace(/\s+/g, " ").trim();
}

function parseMetaContent(html, attrName, attrVal) {
  const metas = html.match(/<meta\b[^>]*>/gi) || [];
  const target = attrVal.toLowerCase();
  for (const tag of metas) {
    const km = tag.match(new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
    if (!km || (km[1] ?? km[2] ?? "").toLowerCase() !== target) continue;
    const cm = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (cm) return flat(decodeEntities(cm[1] ?? cm[2] ?? ""));
  }
  return "";
}

function parseTitle(html) {
  const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return m ? flat(decodeEntities(m[1])) : "";
}

function formatLongDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[(m || 1) - 1]} ${d}, ${y}`;
}

function replaceBlock(html, startMark, endMark, replacement, label) {
  const startIdx = html.indexOf(startMark);
  const endIdx = html.indexOf(endMark);
  if (startIdx < 0 || endIdx < 0 || endIdx < startIdx) {
    throw new Error(`${label} must contain ${startMark} and ${endMark}`);
  }
  return html.slice(0, startIdx) + replacement + html.slice(endIdx + endMark.length);
}

function collectScenes(entity, inkCatalog, manifest) {
  const storiesByKey = new Map(manifest.stories.map((s) => [s.key, s]));
  const inkOrder = ["micro-spot", "compact", "canvas"];
  const ink = [];
  for (const fmt of inkOrder) {
    for (const [name, asset] of Object.entries(inkCatalog)) {
      const key = `ink/${name}`;
      const story = storiesByKey.get(key);
      const format =
        story?.format ||
        (name.endsWith("-micro") ? "micro-spot" : name.endsWith("-canvas") ? "canvas" : "compact");
      if (format !== fmt) continue;
      ink.push({
        id: asset.id,
        key,
        name,
        family: "Command Space Ink",
        format,
        title: asset.title,
        description: asset.description,
        svgRel: `./styles/command-space-ink/${asset.src}`,
        pngRel: `./styles/command-space-ink/${asset.rasterSrc}`,
        rung: story?.rung ?? 1,
        holds: Boolean(story?.holds),
        duration: story?.duration ?? 0,
        beats: story?.beats?.length ?? 0,
      });
    }
  }
  const filled = entity.filledItems.map((item) => {
    const key = `filled/${item.name}`;
    const story = storiesByKey.get(key);
    return {
      id: item.id,
      key,
      name: item.name,
      family: "Command Space Filled",
      format: "filled",
      title: item.title,
      description: item.description,
      svgRel: `./styles/command-space-filled/${item.src}`,
      pngRel: null,
      rung: story?.rung ?? 1,
      holds: Boolean(story?.holds),
      duration: story?.duration ?? 0,
      beats: story?.beats?.length ?? 0,
    };
  });
  const s = entity.studyItem;
  const sKey = `study/${s.name}`;
  const sStory = storiesByKey.get(sKey);
  const study = {
    id: s.id,
    key: sKey,
    name: s.name,
    family: "Interface studies",
    format: "study",
    title: s.title,
    description: s.description,
    svgRel: `./styles/interface-studies/${s.src}`,
    pngRel: null,
    rung: sStory?.rung ?? 1,
    holds: Boolean(sStory?.holds),
    duration: sStory?.duration ?? 0,
    beats: sStory?.beats?.length ?? 0,
  };
  return { ink, filled, study, all: [...ink, ...filled, study] };
}

function buildCoreGraphNodes(entity, dateModified) {
  const base = entity.url.replace(/\/+$/, "") + "/";
  const authorId = `${base}#author`;
  const siteId = `${base}#website`;
  const appId = `${base}#open-illustration`;
  const sourceId = `${base}#source-code`;

  return {
    base,
    authorId,
    siteId,
    appId,
    sourceId,
    author: {
      "@type": entity.owner.type,
      "@id": authorId,
      name: entity.owner.name,
      alternateName: entity.owner.alternateName,
      url: entity.owner.url,
      sameAs: entity.owner.sameAs,
    },
    website: {
      "@type": "WebSite",
      "@id": siteId,
      url: base,
      name: entity.siteName,
      inLanguage: "en",
      publisher: { "@id": authorId },
    },
    app: {
      "@type": "SoftwareApplication",
      "@id": appId,
      name: entity.name,
      description: entity.description,
      disambiguatingDescription: entity.disambiguatingDescription,
      applicationCategory: entity.applicationCategory,
      applicationSubCategory: entity.applicationSubCategory,
      operatingSystem: entity.operatingSystem,
      softwareRequirements: entity.softwareRequirements,
      softwareVersion: entity.softwareVersion,
      license: entity.license,
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      url: base,
      downloadUrl: entity.tarballUrl,
      codeRepository: entity.codeRepository,
      featureList: entity.featureList,
      author: { "@id": authorId },
      publisher: { "@id": authorId },
      sameAs: entity.sameAs,
      dateModified,
    },
    sourceCode: {
      "@type": "SoftwareSourceCode",
      "@id": sourceId,
      name: entity.name,
      description: entity.description,
      codeRepository: entity.codeRepository,
      programmingLanguage: entity.programmingLanguage,
      license: entity.license,
      version: entity.softwareVersion,
      runtimePlatform: entity.softwareRequirements,
      targetProduct: { "@id": appId },
      author: { "@id": authorId },
      url: base,
      dateModified,
    },
  };
}

function buildHomeJsonLd(html, entity, dateModified) {
  const title = parseTitle(html) || entity.title;
  const desc = parseMetaContent(html, "name", "description") || entity.description;
  const core = buildCoreGraphNodes(entity, dateModified);
  const pageId = `${core.base}#webpage`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      core.author,
      core.website,
      { ...core.app, description: desc },
      { ...core.sourceCode, description: desc },
      {
        "@type": "WebPage",
        "@id": pageId,
        url: core.base,
        name: title,
        description: desc,
        isPartOf: { "@id": core.siteId },
        about: { "@id": core.appId },
        inLanguage: "en",
        dateModified,
      },
    ],
  };
}

function buildNoscriptCatalog(scenes, c) {
  const groups = [
    { label: "Micro-spot", items: scenes.ink.filter((x) => x.format === "micro-spot") },
    { label: "Compact", items: scenes.ink.filter((x) => x.format === "compact") },
    { label: "Canvas", items: scenes.ink.filter((x) => x.format === "canvas") },
    { label: "Command Space Filled archive", items: scenes.filled },
    { label: "Interface studies", items: [scenes.study] },
  ];

  const rows = [];
  for (const g of groups) {
    for (const item of g.items) {
      const files = item.pngRel
        ? `<a href="${escapeHtml(item.svgRel)}">SVG</a> · <a href="${escapeHtml(item.pngRel)}">PNG</a>`
        : `<a href="${escapeHtml(item.svgRel)}">SVG</a>`;
      rows.push(
        `                <tr><th scope="row">${escapeHtml(item.id)}</th><td>${escapeHtml(g.label)}</td><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.description)}</td><td>${escapeHtml(item.format)}</td><td>${item.duration} ms</td><td>${files}</td></tr>`
      );
    }
  }

  return [
    NOSCRIPT_START,
    `        <noscript>`,
    `          <p class="browse-status">`,
    `            JavaScript is turned off. All ${c.totalScenes} illustrations are listed below with direct static file links (or read the`,
    `            <a href="./index.md">Markdown mirror</a>,`,
    `            <a href="./styles/command-space-ink/catalog.json">Ink catalog JSON</a>,`,
    `            <a href="./animation/manifest.json">animation manifest JSON</a>,`,
    `            <a href="https://github.com/phil8-li/open-illustration/blob/main/styles/command-space-filled/README.md">Filled archive notes</a>, or`,
    `            <a href="https://github.com/phil8-li/open-illustration/blob/main/styles/interface-studies/README.md">Interface study notes</a>).`,
    `          </p>`,
    `          <div>`,
    `            <table>`,
    `              <caption>Complete ${c.totalScenes}-scene Open Illustration catalog (Micro-spot ${c.inkMicroSpot}, Compact ${c.inkCompact}, Canvas ${c.inkCanvas}, Filled archive ${c.filledScenes}, Interface study ${c.studyScenes})</caption>`,
    `              <thead>`,
    `                <tr><th scope="col">ID</th><th scope="col">Group</th><th scope="col">Title</th><th scope="col">Description</th><th scope="col">Format</th><th scope="col">Duration</th><th scope="col">Files</th></tr>`,
    `              </thead>`,
    `              <tbody>`,
    ...rows,
    `              </tbody>`,
    `            </table>`,
    `          </div>`,
    `        </noscript>`,
    `        ${NOSCRIPT_END}`,
  ].join("\n");
}

function buildInstallBlock(entity) {
  return [
    INSTALL_START,
    `            <div class="path-cmd">`,
    `              <pre><span class="t-cmd">${escapeHtml(entity.installCommand)}</span></pre>`,
    `              <button type="button" class="copy-btn" data-copy-cmd aria-label="Copy install command">`,
    `                <svg class="ico ico-copy" viewBox="0 0 16 16" aria-hidden="true"><use href="#icon-copy"/></svg>`,
    `                <svg class="ico ico-check" viewBox="0 0 16 16" aria-hidden="true"><use href="#icon-check"/></svg>`,
    `              </button>`,
    `            </div>`,
    `            <p class="path-meta">Pinned to commit ${escapeHtml(entity.pinnedCommitShort)} on main. See the source at that commit for the included scenes and entry points.</p>`,
    `            ${INSTALL_END}`,
  ].join("\n");
}

function injectHomeBlocks(html, entity, scenes, dateModified) {
  const data = buildHomeJsonLd(html, entity, dateModified);
  const safeJson = JSON.stringify(data).replace(/<\/script/gi, "<\\/script");
  const jsonldBlock = `${JSONLD_START}\n  <script type="application/ld+json">${safeJson}</script>\n  ${JSONLD_END}`;
  let next = replaceBlock(html, JSONLD_START, JSONLD_END, jsonldBlock, "index.html");
  if (next.includes(NOSCRIPT_START) && next.includes(NOSCRIPT_END)) {
    next = replaceBlock(next, NOSCRIPT_START, NOSCRIPT_END, buildNoscriptCatalog(scenes, entity.counts), "index.html");
  }
  if (next.includes(INSTALL_START) && next.includes(INSTALL_END)) {
    next = replaceBlock(next, INSTALL_START, INSTALL_END, buildInstallBlock(entity), "index.html");
  }
  // The install pills show a short form and copy the full command from their attribute.
  next = next
    .replace(/data-copy-install(?:="[^"]*")?(?=[ >])/g, `data-copy-install="${escapeHtml(entity.installCommand)}"`)
    .replace(/npm install …\/tar\.gz\/[0-9a-f]+/g, `npm install …/tar.gz/${entity.pinnedCommitShort}`)
    .replace(/(<p class="footer-brand-meta">)v[^ ]+/, `$1v${entity.softwareVersion}`);
  return next;
}

function buildIndexMd(entity, scenes, dateModified) {
  const c = entity.counts;
  const lines = [
    `# ${entity.name}`,
    "",
    `> ${entity.description}`,
    "",
    entity.disambiguatingDescription,
    "",
    `- **Canonical website:** ${entity.url}`,
    `- **Source repository (${entity.licenseName}):** ${entity.codeRepository}`,
    `- **Package name:** \`${entity.packageName}\` (v${entity.softwareVersion}; installed from pinned GitHub tarball, not yet published on npmjs.org)`,
    `- **Owner:** [${entity.owner.name}](${entity.owner.url}) (Haoyang (Phil) Li, \`${entity.owner.handle}\`)`,
    `- **Compare tools and FAQ:** [${entity.compareUrl}](${entity.compareUrl}) ([Markdown](${entity.url}compare/index.md))`,
    `- **Coding-agent setup guide:** [${entity.url}setup.md](${entity.url}setup.md)`,
    `- **LLM index:** [${entity.url}llms.txt](${entity.url}llms.txt)`,
    `- **Animation lab:** [${entity.labUrl}](${entity.labUrl})`,
    `- **Last updated:** ${dateModified}`,
    "",
    "## Three families on one single-clock engine",
    "",
    "Every scene mounts unmodified static SVG markup at rest, waits 50 ms on pointer hover, and drives transforms and reveal clips from one authoritative timeline that restores exact rest on leave.",
    "",
    "| Family | Status | Count | Formats | Canvas | Color model |",
    "| --- | --- | --- | --- | --- | --- |",
    ...entity.families.map(
      (f) => `| ${f.name} | ${f.status} | ${f.count} | ${f.formats} | ${f.canvas} | ${f.colorModel} |`
    ),
    "",
    "## Verified repository counts",
    "",
    `- **${c.totalScenes}** editable scenes with animated stories (${c.inkScenes} Ink, ${c.filledScenes} Filled archive, ${c.studyScenes} Interface study)`,
    `- **${c.inkPngMasters}** matching 1448 x 1086 PNG masters with SHA-256 provenance`,
    `- **${c.topologyMaps}** lossless ink topology maps (${c.totalSubpaths.toLocaleString("en-US")} subpaths, ${c.totalIslands.toLocaleString("en-US")} islands)`,
    `- **${c.timelineBeats}** animation beats across ${c.minDurationMs.toLocaleString("en-US")} to ${c.maxDurationMs.toLocaleString("en-US")} ms (${c.rung1Stories} Rung 1, ${c.rung2Stories} Rung 2; ${c.heldStories} held, ${c.oneShotStories} one-shot)`,
    `- **${c.agentSkills}** MIT agent skills across ${c.skillFiles} Markdown files`,
    `- **${c.runtimeDependencies}** runtime dependencies in the engine (optional \`react >= 18\`, \`node >= 24\` for build and test)`,
    "",
    `## Complete ${c.totalScenes}-illustration catalog`,
    "",
    "| ID | Key | Format | Title | Description | Rung | Holds | Duration | Beats |",
    "| --- | --- | --- | --- | --- | :---: | :---: | ---: | ---: |",
    ...scenes.all.map(
      (s) =>
        `| ${s.id} | \`${s.key}\` | ${s.format} | ${s.title} | ${s.description} | R${s.rung} | ${s.holds ? "Yes" : "No"} | ${s.duration} ms | ${s.beats} |`
    ),
    "",
    "## Three agent skills for adding matching scenes",
    "",
    "Reusable MIT-licensed Markdown skills ship inside the package so design and coding agents follow the same visual grammar, rigging checks, and provenance rules when authoring new artwork.",
    "",
    ...entity.skills.map(
      (sk) =>
        `- **[\`${sk.name}\`](${entity.codeRepository}/blob/main/${sk.path})** (${sk.version === "Bundled" ? "" : `v${sk.version}, `}${sk.files} ${sk.files === 1 ? "file" : "files"}, MIT): ${sk.scope}.`
    ),
    "",
    `${entity.attributionNote} Skill references discuss established editorial illustration and animation lineage for structural study only, with no third-party endorsement.`,
    "",
    "## Install or run locally",
    "",
    `Install \`${entity.packageName}\` from the pinned GitHub tarball (not published on npmjs.org yet; pinned to commit \`${entity.pinnedCommitShort}\` on \`main\`):`,
    "",
    "```sh",
    entity.installCommand,
    "```",
    "",
    "Render an ink illustration in React (serve the SVGs from a same-origin URL and pass `assetBase`):",
    "",
    "```tsx",
    'import { Illustration } from "@phil8-li/open-illustration/react";',
    "",
    '<Illustration name="welcome" assetBase="/illustrations" />',
    "```",
    "",
    "Render an archived filled color composition in React (set `--workspace-theme-color` on an ancestor):",
    "",
    "```tsx",
    'import { LegacyIllustration } from "@phil8-li/open-illustration/react/filled";',
    "",
    '<LegacyIllustration name="welcome" size="spot" />',
    "```",
    "",
    "Clone and run locally:",
    "",
    "```sh",
    `git clone ${entity.codeRepository}.git`,
    "cd open-illustration && npm ci && npm test",
    "python3 -m http.server 8095 --bind 127.0.0.1",
    "```",
    "",
    `Open \`http://localhost:8095/\` for the interactive specimen sheet and \`/animation/lab.html\` for the ${c.totalScenes}-scene filmstrip harness. For step-by-step agent instructions, see [setup.md](${entity.url}setup.md).`,
    "",
    "## Contribute",
    "",
    `- [Report an issue](${entity.issuesUrl}/new)`,
    `- [Read CONTRIBUTING.md](${entity.contributingUrl})`,
    `- [Browse GitHub Issues](${entity.issuesUrl})`,
    "",
    "## Related repositories and links",
    "",
    ...entity.siblings.map((sb) => `- [${sb.name}](${sb.url}): ${sb.role}`),
    `- [Compare Open Illustration with peer tools](${entity.compareUrl})`,
    `- [Coding-agent setup guide (setup.md)](${entity.url}setup.md)`,
    `- [LLM index (llms.txt)](${entity.url}llms.txt)`,
    `- [License (MIT)](${entity.url}LICENSE)`,
    "",
    `${entity.copyright}. ${entity.attributionNote}`,
    "",
  ];
  return lines.join("\n");
}

function buildSetupMd(entity, dateModified) {
  const c = entity.counts;
  const lines = [
    `# Set up ${entity.name}`,
    "",
    "For AI coding agents (Claude Code, Cursor, Codex, Gemini CLI, VS Code / GitHub Copilot, Antigravity, OpenCode) and developers. Someone asked you to follow this file. Run the steps in order, show each command before running it, ask before anything that requires credentials, writes outside the target workspace, or costs money, and never invent API keys or package names.",
    "",
    `**Important packaging rule:** \`${entity.packageName}\` is **not published on \`registry.npmjs.org\` yet** (returns \`E404\`). Do **not** run \`npm install ${entity.packageName}\`. Install from the pinned GitHub tarball URL below or clone the repository.`,
    "",
    `- Website: ${entity.url}`,
    `- Repository (${entity.licenseName}): ${entity.codeRepository}`,
    `- Owner: [${entity.owner.name}](${entity.owner.url}) (Haoyang (Phil) Li, \`${entity.owner.handle}\`)`,
    `- Pinned commit: \`${entity.pinnedCommit}\` (${entity.pinnedCommitDate})`,
    `- Runtime dependencies: ${c.runtimeDependencies} (packed tarball: ${c.packedSizeMb}, ${c.unpackedSizeMb} unpacked, ${c.packedFiles} files)`,
    `- Last updated: ${dateModified}`,
    "",
    "## 1. Check prerequisites",
    "",
    "```sh",
    "node --version    # required: >= 24 for build and test scripts",
    "npm --version     # if installing via tarball",
    "git --version     # if cloning the repository",
    "python3 --version # optional: for local HTTP preview (or use node serve.mjs)",
    "```",
    "",
    "- **React 18+** is an optional peer dependency, needed only if you import `./react` or `./react/filled`.",
    "- **Same-origin HTTP server** is required in the browser because Ink SVGs use `<use href=\"...#ink\"/>` and the animation engine uses `fetch()`. Opening HTML via `file://` will fail.",
    "",
    "## 2. Install the package or clone the repository",
    "",
    "Pick **one** option below.",
    "",
    "### Option A: Install into an existing JavaScript or React project",
    "",
    "```sh",
    entity.installCommand,
    "```",
    "",
    "### Option B: Clone locally to inspect, test, or contribute",
    "",
    "```sh",
    `git clone ${entity.codeRepository}.git`,
    "cd open-illustration",
    "npm ci",
    "npm test",
    "```",
    "",
    "Start the local preview server from the repository root:",
    "",
    "```sh",
    "python3 -m http.server 8095 --bind 127.0.0.1",
    "```",
    "",
    `Then open \`http://localhost:8095/\` (all ${c.totalScenes} scenes) or \`http://localhost:8095/animation/lab.html\` (filmstrip harness).`,
    "",
    "## 3. Serve static SVG files from a same-origin path (Option A)",
    "",
    "Copy the Ink SVGs and their smaller variants from `node_modules` into your app's public static directory (replace `public` with your framework's static folder):",
    "",
    "```sh",
    "mkdir -p public/illustrations",
    "cp node_modules/@phil8-li/open-illustration/styles/command-space-ink/artwork/*.svg public/illustrations/",
    "cp -R node_modules/@phil8-li/open-illustration/styles/command-space-ink/variants public/illustrations/",
    "```",
    "",
    "`delivery: \"mask\"`, `\"picture\"`, `\"img\"`, `\"svg-optimized\"` and email read the `variants` folder. The default `\"svg\"` reads the SVG files. Do not serve the 1448 x 1086 PNG masters in `artwork/` by default: they are opaque and up to 665 KB.",
    "",
    "## 4. Render an illustration",
    "",
    "### Plain HTML (zero build step)",
    "",
    "```html",
    '<svg viewBox="0 0 1448 1086" width="224" height="168" aria-hidden="true" style="color: currentColor">',
    '  <use href="/illustrations/welcome-v3.svg#ink" />',
    "</svg>",
    "```",
    "",
    "Use `aria-hidden=\"true\"` for decorative illustrations. Pass a descriptive `role=\"img\"` and `aria-label=\"...\"` when the illustration carries standalone meaning.",
    "",
    "### React (Command Space Ink)",
    "",
    "```tsx",
    'import { Illustration, MicroSpotIllustration } from "@phil8-li/open-illustration/react";',
    "",
    "export function EmptyState() {",
    "  return (",
    "    <>",
    '      <Illustration name="welcome" size="spot" delivery="mask" assetBase="/illustrations" />',
    '      <MicroSpotIllustration action="add-note" delivery="mask" assetBase="/illustrations" />',
    "    </>",
    "  );",
    "}",
    "```",
    "",
    "Valid Ink `size` tokens: `micro-spot` (64 px, micro-spot assets only), `inline` (112 px), `compact` (160 px), `spot` (224 px default), `hero` (400 px), `canvas` (520 px). `Illustration` applies `color: var(--foreground)` automatically. `mask` downloads 4.5 KB for this scene instead of 31 KB. Leave it out on pages that people print or save as a PDF on macOS.",
    "",
    "### React (archived Command Space Filled)",
    "",
    "```tsx",
    'import { LegacyIllustration } from "@phil8-li/open-illustration/react/filled";',
    "",
    "export function LegacyWelcome() {",
    "  return (",
    '    <div style={{ "--workspace-theme-color": "#33563e" } as React.CSSProperties}>',
    '      <LegacyIllustration name="welcome" size="spot" />',
    "    </div>",
    "  );",
    "}",
    "```",
    "",
    "Archived Filled names: `welcome`, `first-project`, `artifacts`, `team`. Valid sizes: `compact` (160 px), `spot` (224 px), `hero` (400 px). Note that standalone SVGs in `styles/command-space-filled/archive/*.svg` require `--workspace-theme-color` or `--sem-background-inverse` to be defined on a parent because they omit a fallback hex color.",
    "",
    "### Hover animation",
    "",
    "The player loads files when a pointer arrives, so serve the folders `styles/` and `animation/`:",
    "",
    "```sh",
    "mkdir -p public/open-illustration",
    "cp -R node_modules/@phil8-li/open-illustration/styles node_modules/@phil8-li/open-illustration/animation public/open-illustration/",
    "```",
    "",
    "On a page without a bundler, put this in a `<script type=\"module\">`:",
    "",
    "```js",
    'import { attachIllustrationAnimation } from "/open-illustration/animation/lazy.mjs";',
    "",
    "// host reacts to the pointer; slot is the element that directly holds the picture",
    'const host = document.querySelector("[data-fx-host]");',
    'const slot = document.querySelector("[data-fx-slot]");',
    'const detach = attachIllustrationAnimation(host, slot, "ink/welcome", {',
    '  baseUrl: "/open-illustration",',
    "});",
    "```",
    "",
    "With a bundler such as Vite or esbuild, copy only `styles/`, import from the package, and add `storyLoader`, because a bundler cannot see a computed path:",
    "",
    "```js",
    'import { attachIllustrationAnimation } from "@phil8-li/open-illustration/animation/lazy";',
    "",
    'const storyLoader = () => import("@phil8-li/open-illustration/styles/command-space-ink/animation/stories/welcome.mjs");',
    'attachIllustrationAnimation(host, slot, "ink/welcome", { baseUrl: "/open-illustration", storyLoader });',
    "```",
    "",
    "Call `detach()` when the element goes away. The scene starts after the pointer rests for 50 ms. Touch does not start it. A scene that holds its last pose goes back at 1.4x speed when the pointer leaves. Nothing loads or plays with `prefers-reduced-motion: reduce`.",
    "",
    "## 5. Optional: load the bundled AI agent skills",
    "",
    "Point your coding or design agent at these Markdown files inside the installed package or clone:",
    "",
    ...entity.skills.map((sk) => `- \`${sk.path}\` — ${sk.scope}.`),
    "",
    "For example, add a pointer line to your project's local agent instructions file (such as `CLAUDE.local.md` or `AGENTS.md` — ask the user which file to edit):",
    "",
    "```text",
    "When creating, reviewing, or animating illustrations, follow node_modules/@phil8-li/open-illustration/skills/open-illustration/SKILL.md.",
    "```",
    "",
    "## 6. Verify the installation",
    "",
    "For an installed package (Option A):",
    "",
    "```sh",
    "node -e 'const fs=require(\"node:fs\"); const c=JSON.parse(fs.readFileSync(\"node_modules/@phil8-li/open-illustration/styles/command-space-ink/catalog.json\",\"utf8\")); const m=JSON.parse(fs.readFileSync(\"node_modules/@phil8-li/open-illustration/animation/manifest.json\",\"utf8\")); console.log({ink:Object.keys(c).length,stories:m.count,reactDist:fs.existsSync(\"node_modules/@phil8-li/open-illustration/dist/ink.js\")});'",
    "```",
    "",
    `Expected output: \`{ ink: ${c.inkScenes}, stories: ${c.animatedStories}, reactDist: true }\`. Also confirm \`public/illustrations/welcome-v3.svg\` exists if you copied static assets.`,
    "",
    `For a cloned repository (Option B): confirm \`npm test\` exits with code 0 and reports 0 failures.`,
    "",
    "## 7. Package exports reference",
    "",
    "| Export subpath | Target | Runtime | Contents |",
    "| --- | --- | --- | --- |",
    ...entity.exports.map(
      (ex) => `| \`${ex.subpath}\` | \`${ex.target}\` | ${ex.runtime} | ${ex.contents} |`
    ),
    "",
    "## 8. If a step fails",
    "",
    `- **\`npm error 404\` for \`@phil8-li/open-illustration\`:** The package is not published on npmjs.org. Use the full \`https://codeload.github.com/phil8-li/open-illustration/tar.gz/${entity.pinnedCommit}\` URL instead.`,
    "- **Blank SVG when opening an HTML file directly:** `<use href=\"...#ink\"/>` is blocked over `file://` due to browser origin rules. Serve over `http://127.0.0.1` or `http://localhost`.",
    "- **Ink SVG appears invisible or wrong color in React:** `Illustration` sets `color: var(--foreground)`. Define `--foreground` on `:root` or a parent element.",
    "- **Standalone Filled archive SVG looks missing or transparent:** Define `--workspace-theme-color` (or `--sem-background-inverse`) on a parent element; archive SVGs use CSS Color 5 `oklch(from ...)` with no fallback hex.",
    `- **\`ERR_MODULE_NOT_FOUND: Cannot find package 'react'\` during \`npm test\`:** Run \`npm ci\` first (most tests have zero deps; React renderer tests import \`react\`).`,
    "- **`verify-animations.mjs` reports missing `playwright-core`:** `playwright-core` is intentionally omitted from `devDependencies`. Install it separately or pass `PLAYWRIGHT_CORE_PATH=/path/to/playwright-core`.",
    "- **Anything else:** Stop and show the user the exact failing command and its last lines of stderr. Do not guess alternative package names or unverified APIs.",
    "",
    "## Related links",
    "",
    `- [${entity.name} homepage (Markdown)](${entity.url}index.md)`,
    `- [Compare ${entity.name} with peer tools](${entity.url}compare/index.md)`,
    `- [LLM index (llms.txt)](${entity.url}llms.txt)`,
    `- [Contributing guide](${entity.contributingUrl})`,
    `- [GitHub Issues](${entity.issuesUrl})`,
    "",
  ];
  return lines.join("\n");
}

function buildLlmsTxt(entity) {
  const c = entity.counts;
  return [
    `# ${entity.name}`,
    "",
    `> ${entity.description}`,
    "",
    `Created by [${entity.owner.name}](${entity.owner.url}) (Haoyang (Phil) Li, \`${entity.owner.handle}\`). ${entity.licenseName} License. ${entity.attributionNote}`,
    "",
    "## Start here",
    "",
    `- [Coding-agent setup guide (setup.md)](${entity.url}setup.md): Step-by-step install (pinned GitHub tarball), static SVG hosting, plain HTML / React / animation engine usage, verification, and troubleshooting.`,
    `- [Homepage mirror (index.md)](${entity.url}index.md): Flattened Markdown copy of the landing page, verified counts, complete ${c.totalScenes}-illustration catalog, skills, and install commands.`,
    `- [Compare tools and FAQ (compare/index.md)](${entity.url}compare/index.md): Side-by-side comparison (Open Illustration vs unDraw, Open Peeps, Open Doodles, Storyset, Lottie, Rive), package exports, and 12 FAQs.`,
    `- [Full single-file docs (llms-full.txt)](${entity.url}llms-full.txt): Combined Markdown bundle of index.md, setup.md, and compare/index.md in one request.`,
    `- [Interactive specimen sheet](${entity.url}): Live ${c.totalScenes}-scene browser with hover playback, Story Inspector, theme toggle, and Filled swatch picker.`,
    `- [Animation lab](${entity.labUrl}): Deterministic ${c.totalScenes}-scene playback harness (?keys=...&theme=light|dark).`,
    "",
    "## Core verified facts",
    "",
    `- **Package:** \`${entity.packageName}\` v${entity.softwareVersion} (not on npmjs.org; install via \`${entity.installCommand}\`).`,
    `- **Catalog:** ${c.totalScenes} editable SVG scenes — ${c.inkScenes} Command Space Ink (${c.inkMicroSpot} micro-spot, ${c.inkCompact} compact, ${c.inkCanvas} canvas), ${c.filledScenes} archived Command Space Filled, ${c.studyScenes} Interface study.`,
    `- **Masters and topology:** ${c.inkPngMasters} PNG masters (1448 x 1086, SHA-256 verified) and ${c.topologyMaps} lossless topology JSON maps (${c.totalSubpaths.toLocaleString("en-US")} subpaths, ${c.totalIslands.toLocaleString("en-US")} islands).`,
    `- **Animation engine:** ${c.animatedStories} interactive stories (${c.timelineBeats} beats, ${c.minDurationMs} to ${c.maxDurationMs} ms, ${c.heldStories} held, ${c.oneShotStories} one-shot); single-clock rAF + WAAPI; 50 ms hover intent; 1.4x reverse on leave; unmodified static SVG at rest; automatic \`prefers-reduced-motion\` pause.`,
    `- **Theming:** Ink uses transparent \`currentColor\`; Filled derives shades/complements from \`--workspace-theme-color\` via CSS Color 5 \`oklch\`; Interface study uses fixed light \`#F5F5F7\`.`,
    `- **Dependencies and footprint:** ${c.runtimeDependencies} runtime dependencies; optional \`react >= 18\`; \`node >= 24\` for build/test; ${c.packedSizeMb} packed (${c.unpackedSizeMb} unpacked, ${c.packedFiles} files).`,
    `- **Exports:** ${entity.exports.map((ex) => `\`${ex.subpath}\``).join(", ")} (no root \`"."\` export).`,
    `- **Agent skills:** ${c.agentSkills} MIT Markdown skills (${c.skillFiles} files): \`open-illustration\` (v${entity.skillVersion}), \`command-space-illustrations\`, \`command-space-illustration-animation\`.`,
    `- **Non-goals:** Not a 16 to 24 px UI icon set; no Figma, Sketch, Lottie, or Rive source files; no hosted CDN or API.`,
    "",
    "## Machine-readable site files",
    "",
    `- [Asset integrity ledger JSON](${entity.url}styles/integrity.json)`,
    `- [Ink catalog JSON](${entity.url}styles/command-space-ink/catalog.json)`,
    `- [Ink semantic guide JSON](${entity.url}styles/command-space-ink/guide.json)`,
    `- [Ink provenance JSON (SHA-256)](${entity.url}styles/command-space-ink/provenance.json)`,
    `- [Animation manifest JSON](${entity.url}animation/manifest.json)`,
    `- [Sitemap](${entity.url}sitemap.xml)`,
    "",
    "## Repository documentation",
    "",
    `- [GitHub repository (phil8-li/open-illustration)](${entity.codeRepository})`,
    `- [README](${entity.codeRepository}/blob/main/README.md)`,
    `- [Unified Open Illustration skill (v${entity.skillVersion})](${entity.codeRepository}/blob/main/skills/open-illustration/SKILL.md)`,
    `- [Command Space Ink illustration skill](${entity.codeRepository}/blob/main/skills/command-space-illustrations/SKILL.md)`,
    `- [Command Space Ink animation skill](${entity.codeRepository}/blob/main/skills/command-space-illustration-animation/SKILL.md)`,
    `- [Animation engine contract](${entity.codeRepository}/blob/main/animation/engine/README.md)`,
    `- [Command Space Ink guide](${entity.codeRepository}/blob/main/styles/command-space-ink/README.md)`,
    `- [Command Space Filled guide](${entity.codeRepository}/blob/main/styles/command-space-filled/README.md)`,
    `- [Interface studies guide](${entity.codeRepository}/blob/main/styles/interface-studies/README.md)`,
    ...[
      ["API reference", "API"], ["Motion", "MOTION"], ["Troubleshooting", "TROUBLESHOOTING"],
      ["Compatibility: what was tested and what was not", "COMPATIBILITY"], ["Performance", "PERFORMANCE"], ["Migration from 0.1", "MIGRATION"],
    ].map(([title, file]) => `- [${title}](${entity.codeRepository}/blob/main/docs/${file}.md)`),
    `- [Contributing guide](${entity.contributingUrl})`,
    `- [MIT License](${entity.url}LICENSE)`,
    "",
    "## Sibling repositories",
    "",
    ...entity.siblings.map((sb) => `- [${sb.name}](${sb.url}): ${sb.role}`),
    "",
  ].join("\n");
}

function buildLlmsFullTxt(entity, dateModified, indexMd, setupMd, compareMd) {
  return [
    `# ${entity.name} — Complete Documentation`,
    "",
    `> Single-file AI reference combining index.md, setup.md, and compare/index.md for ${entity.name} (${entity.packageName}, v${entity.softwareVersion}, ${entity.licenseName} License).`,
    "",
    `- **Canonical website:** ${entity.url}`,
    `- **Source repository:** ${entity.codeRepository}`,
    `- **Concise index:** ${entity.url}llms.txt`,
    `- **Last updated:** ${dateModified}`,
    "",
    "---",
    "",
    indexMd.trimEnd(),
    "",
    "---",
    "",
    setupMd.trimEnd(),
    "",
    "---",
    "",
    compareMd.trimEnd(),
    "",
  ].join("\n");
}

function buildCompareJsonLd(entity, dateModified) {
  const core = buildCoreGraphNodes(entity, dateModified);
  const compareUrl = entity.compareUrl;
  const pageId = `${compareUrl}#webpage`;
  const title = "Compare Open Illustration with peer SVG and animation tools";
  const desc =
    "Compare Open Illustration with unDraw, Open Peeps, Open Doodles, Storyset, Lottie, and Rive on licensing, dark mode, animation, dependencies, and agent skills.";

  return {
    title,
    desc,
    data: {
      "@context": "https://schema.org",
      "@graph": [
        core.author,
        core.website,
        core.app,
        core.sourceCode,
        {
          "@type": "WebPage",
          "@id": pageId,
          url: compareUrl,
          name: title,
          description: desc,
          isPartOf: { "@id": core.siteId },
          about: { "@id": core.appId },
          inLanguage: "en",
          dateModified,
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${compareUrl}#breadcrumb`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: entity.name, item: core.base },
            { "@type": "ListItem", position: 2, name: "Compare tools", item: compareUrl },
          ],
        },
        {
          "@type": "FAQPage",
          "@id": `${compareUrl}#faq`,
          isPartOf: { "@id": pageId },
          mainEntity: entity.faq.map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: {
              "@type": "Answer",
              text: a,
            },
          })),
        },
      ],
    },
  };
}

function buildCompareHtml(entity, dateModified) {
  const { title, desc, data } = buildCompareJsonLd(entity, dateModified);
  const safeJson = JSON.stringify(data, null, 2).replace(/<\/script/gi, "<\\/script");
  const longDate = formatLongDate(dateModified);

  const compCols = entity.comparison.columns;
  const compHead = compCols
    .map((c) =>
      c.highlight
        ? `              <th scope="col" class="col-oi"><span class="oi-tag"><span class="oi-dot" aria-hidden="true"></span>${escapeHtml(c.label)}</span></th>`
        : `              <th scope="col">${escapeHtml(c.label)}</th>`
    )
    .join("\n");

  const compRows = entity.comparison.rows
    .map((r) => {
      const cells = compCols
        .map((c) =>
          c.highlight
            ? `              <td class="col-oi">${escapeHtml(r[c.key])}</td>`
            : `              <td>${escapeHtml(r[c.key])}</td>`
        )
        .join("\n");
      return `            <tr>\n              <th scope="row">${escapeHtml(r.label)}</th>\n${cells}\n            </tr>`;
    })
    .join("\n");

  const fitsHtml = entity.whenItFits
    .map((item, idx) => {
      const span =
        idx === entity.whenItFits.length - 1 && entity.whenItFits.length % 2 === 1
          ? " span-2"
          : "";
      return `        <article class="fit-cell${span}">\n          <h3>${escapeHtml(item.title)}</h3>\n          <p>${escapeHtml(item.body)}</p>\n        </article>`;
    })
    .join("\n");

  const altHtml = entity.whenAnotherFits
    .map(
      (item) =>
        `        <div class="alt-row">\n          <h3 class="alt-name">${escapeHtml(item.name)}</h3>\n          <p class="alt-body">${escapeHtml(item.body)}</p>\n        </div>`
    )
    .join("\n");

  const familyRows = entity.families
    .map(
      (f) =>
        `            <tr>\n              <th scope="row">${escapeHtml(f.name)}</th>\n              <td>${escapeHtml(f.status)}</td>\n              <td>${escapeHtml(f.count)}</td>\n              <td>${escapeHtml(f.canvas)}</td>\n              <td>${escapeHtml(f.colorModel)}</td>\n              <td>${escapeHtml(f.stories)}</td>\n            </tr>`
    )
    .join("\n");

  const exportRows = entity.exports
    .map(
      (ex) =>
        `            <tr>\n              <th scope="row"><code>${escapeHtml(ex.subpath)}</code></th>\n              <td><code>${escapeHtml(ex.target)}</code></td>\n              <td>${escapeHtml(ex.runtime)}</td>\n              <td>${escapeHtml(ex.contents)}</td>\n            </tr>`
    )
    .join("\n");

  const runtimeRows = entity.runtimes
    .map(
      (rt) =>
        `            <tr>\n              <th scope="row">${escapeHtml(rt.name)}</th>\n              <td>${escapeHtml(rt.integration)}</td>\n              <td>${escapeHtml(rt.animation)}</td>\n              <td>${escapeHtml(rt.notes)}</td>\n            </tr>`
    )
    .join("\n");

  const skillRows = entity.skills
    .map(
      (sk) =>
        `            <tr>\n              <th scope="row"><a href="${escapeHtml(entity.codeRepository)}/blob/main/${escapeHtml(sk.path)}" target="_blank" rel="noopener"><code>${escapeHtml(sk.name)}</code></a></th>\n              <td>${escapeHtml(sk.version)}</td>\n              <td>${sk.files}</td>\n              <td>${escapeHtml(sk.scope)}</td>\n            </tr>`
    )
    .join("\n");

  const faqHtml = entity.faq
    .map(
      ({ q, a }) =>
        `        <article class="qa-item">\n          <h3>${escapeHtml(q)}</h3>\n          <p class="qa-a">${escapeHtml(a)}</p>\n        </article>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fbf9f5">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#191816">
  <link rel="canonical" href="${escapeHtml(entity.compareUrl)}">
  <link rel="alternate" type="text/markdown" href="index.md" title="Compare Open Illustration (Markdown)">
  <link rel="alternate" type="text/plain" href="../llms.txt" title="Open Illustration for AI agents (llms.txt)">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(entity.siteName)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:url" content="${escapeHtml(entity.compareUrl)}">
  <meta property="og:image" content="${escapeHtml(entity.ogImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(entity.ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(desc)}">
  <meta name="twitter:image" content="${escapeHtml(entity.ogImage)}">
  <meta name="twitter:image:alt" content="${escapeHtml(entity.ogImageAlt)}">
  <link rel="icon" href="../favicon.ico" sizes="any">
  <link rel="icon" href="../site/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="../site/fonts/InstrumentSans-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../site/fonts/InterVariable-latin.woff2" as="font" type="font/woff2" crossorigin>
  <script type="application/ld+json">
${safeJson}
  </script>
  <script>
    (function () {
      try {
        var saved = localStorage.getItem("open-illustration-theme");
        if (saved === "light" || saved === "dark") {
          document.documentElement.dataset.theme = saved;
        }
      } catch (e) {}
    })();
  </script>
  <style>
    @font-face {
      font-family: "Instrument Sans";
      src: url("../site/fonts/InstrumentSans-latin.woff2") format("woff2");
      font-weight: 400 700;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: "Inter";
      src: url("../site/fonts/InterVariable-latin.woff2") format("woff2");
      font-weight: 400 700;
      font-style: normal;
      font-display: swap;
    }
    :root {
      color-scheme: light;
      --bg: light-dark(#fbf9f5, #191816);
      --band-alt: light-dark(#eae4d8, #141210);
      --surface: light-dark(#f2ede4, #22201d);
      --surface-hover: light-dark(#e7e0d2, #2c2925);
      --text: light-dark(#191816, #f5f1e8);
      --text-2: light-dark(#5c564d, #bfb7a8);
      --text-3: light-dark(#686157, #a39b8d);
      --accent: light-dark(#e65c00, #f27a2e);
      --accent-text: light-dark(#b34300, #f58e4c);
      --accent-tint: light-dark(rgb(230 92 0 / 0.06), rgb(242 122 46 / 0.1));
      --line: light-dark(rgb(25 24 22 / 0.12), rgb(245 241 232 / 0.14));
      --line-strong: light-dark(rgb(25 24 22 / 0.22), rgb(245 241 232 / 0.24));
      --line-hi: light-dark(rgb(25 24 22 / 0.36), rgb(245 241 232 / 0.36));
      --line-strong-hi: light-dark(rgb(25 24 22 / 0.56), rgb(245 241 232 / 0.58));
      --btn-primary-bg: light-dark(#191816, #f5f1e8);
      --btn-primary-fg: light-dark(#fbf9f5, #141210);
      --btn-primary-hover: light-dark(#2d2a26, #ffffff);
      --btn-secondary-bg: light-dark(rgb(242 237 228 / 0.72), rgb(34 32 29 / 0.78));
      --btn-secondary-hover: light-dark(#eae4d8, #2c2925);
      --nav-frost: light-dark(rgb(251 249 245 / 0.88), rgb(25 24 22 / 0.88));
      --link-rule: light-dark(rgb(179 67 0 / 0.35), rgb(245 142 76 / 0.4));
      --font: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
      --display: "Instrument Sans", var(--font);
      --mono: ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace;
      --wrap: 1120px;
      --wrap-wide: 1240px;
      --gutter: clamp(16px, 4vw, 40px);
      --radius-control: 10px;
      --radius-table: 14px;
      --radius-frame: 20px;
      --ease-hover: cubic-bezier(0.4, 0, 0.2, 1);
      --frost: blur(18px) saturate(1.5);
    }
    html[data-theme="dark"] {
      color-scheme: dark;
    }
    @media (prefers-contrast: more) {
      :root {
        --line: var(--line-hi);
        --line-strong: var(--line-strong-hi);
        --text-2: var(--text);
        --text-3: var(--text);
      }
    }
    @media (prefers-reduced-transparency: reduce) {
      :root {
        --frost: none;
        --nav-frost: var(--bg);
      }
    }
    *, *::before, *::after { box-sizing: border-box; }
    html {
      width: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 1rem;
      line-height: 1.625;
      font-feature-settings: "cv11", "ss01";
      -webkit-font-smoothing: antialiased;
      -webkit-text-size-adjust: 100%;
      -webkit-tap-highlight-color: transparent;
      scrollbar-gutter: stable;
      scroll-behavior: smooth;
      scroll-padding-block-start: 80px;
      overflow-x: clip;
    }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
    body {
      margin: 0;
      width: 100%;
      min-height: 100svh;
      background: var(--bg);
      color: var(--text);
      overflow-x: clip;
    }
    a {
      color: var(--accent-text);
      text-decoration-color: var(--link-rule);
      text-underline-offset: 0.2em;
      text-decoration-thickness: 1px;
      transition: color 150ms var(--ease-hover), text-decoration-color 150ms var(--ease-hover);
    }
    @media (hover: hover) and (pointer: fine) {
      a:hover { text-decoration-color: currentColor; }
    }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 6px; }
    .skip {
      position: absolute;
      top: 12px;
      left: 12px;
      z-index: 100;
      padding: 10px 14px;
      border-radius: var(--radius-control);
      background: var(--btn-primary-bg);
      color: var(--btn-primary-fg);
      font-weight: 600;
      text-decoration: none;
      transform: translateY(-220%);
    }
    .skip:focus-visible { transform: none; }
    .wrap {
      width: 100%;
      max-width: calc(var(--wrap-wide) + 2 * var(--gutter));
      margin-inline: auto;
      padding-left: max(var(--gutter), env(safe-area-inset-left, 0px));
      padding-right: max(var(--gutter), env(safe-area-inset-right, 0px));
    }
    .site-nav {
      position: sticky;
      top: 0;
      z-index: 40;
      width: 100%;
      background: var(--nav-frost);
      -webkit-backdrop-filter: var(--frost);
      backdrop-filter: var(--frost);
      border-bottom: 1px solid var(--line);
    }
    .nav-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 24px;
      min-height: 64px;
      padding-block: 10px;
      flex-wrap: wrap;
    }
    .brand-group { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      text-decoration: none;
      font: 600 0.9375rem/1 var(--display);
      letter-spacing: -0.02em;
      color: var(--text);
      white-space: nowrap;
    }
    .brand img { display: block; flex: none; border-radius: 5px; }
    .crumb-sep { color: var(--text-3); font-family: var(--mono); font-size: 0.8125rem; }
    .crumb-cur { color: var(--text-2); font-size: 0.875rem; white-space: nowrap; }
    .nav-links { display: flex; align-items: center; gap: 12px 18px; flex-wrap: wrap; }
    .nav-links a:not(.btn) {
      text-decoration: none;
      color: var(--text-2);
      font-size: 0.875rem;
      white-space: nowrap;
      min-height: 32px;
      display: inline-flex;
      align-items: center;
    }
    @media (hover: hover) and (pointer: fine) {
      .nav-links a:not(.btn):hover { color: var(--text); text-decoration: underline; }
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 18px;
      border-radius: var(--radius-control);
      font: 500 0.9375rem/1 var(--font);
      letter-spacing: -0.01em;
      text-decoration: none;
      white-space: nowrap;
      border: 1px solid transparent;
      cursor: pointer;
      touch-action: manipulation;
      transition: background-color 150ms var(--ease-hover), border-color 150ms var(--ease-hover), color 150ms var(--ease-hover);
    }
    .btn-sm { min-height: 36px; padding: 0 14px; font-size: 0.875rem; }
    .btn-primary { background: var(--btn-primary-bg); color: var(--btn-primary-fg); }
    .btn-secondary {
      background: var(--btn-secondary-bg);
      color: var(--text);
      border-color: var(--line-strong);
    }
    @media (hover: hover) and (pointer: fine) {
      .btn-primary:hover { background: var(--btn-primary-hover); text-decoration: none; }
      .btn-secondary:hover { background: var(--btn-secondary-hover); text-decoration: none; }
    }
    .theme-btn {
      background: var(--btn-secondary-bg);
      color: var(--text);
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-control);
      min-height: 36px;
      padding: 0 12px;
      font: 500 0.875rem/1 var(--font);
      cursor: pointer;
      touch-action: manipulation;
      white-space: nowrap;
      transition: background-color 150ms var(--ease-hover), border-color 150ms var(--ease-hover);
    }
    @media (hover: hover) and (pointer: fine) {
      .theme-btn:hover { background: var(--btn-secondary-hover); }
    }
    .band { width: 100%; padding-block: clamp(48px, 6.5vw, 88px); border-bottom: 1px solid var(--line); }
    .band-0 { background: var(--bg); }
    .band-1 { background: var(--band-alt); }
    .hero { padding-block: clamp(48px, 6.5vw, 84px) clamp(40px, 5vw, 64px); }
    h1 {
      margin: 0 0 18px;
      font: 500 clamp(2rem, 4.6vw, 3.5rem)/1.1 var(--display);
      letter-spacing: -0.035em;
      color: var(--text);
      text-wrap: balance;
      max-width: 24ch;
    }
    .lead {
      margin: 0 0 26px;
      font-size: clamp(1rem, 1.3vw, 1.125rem);
      line-height: 1.62;
      color: var(--text-2);
      max-width: 78ch;
      text-wrap: pretty;
    }
    .hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }
    .meta-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px 20px;
      padding-top: 18px;
      border-top: 1px solid var(--line);
      font-size: 0.875rem;
      color: var(--text-3);
    }
    .meta-strip a { color: var(--accent-text); }
    .section-head { margin-bottom: 26px; }
    h2 {
      margin: 0 0 10px;
      font: 500 clamp(1.5rem, 2.8vw, 2.375rem)/1.14 var(--display);
      letter-spacing: -0.03em;
      color: var(--text);
      text-wrap: balance;
    }
    .section-summary {
      margin: 0;
      font-size: 0.96875rem;
      line-height: 1.6;
      color: var(--text-2);
      max-width: 72ch;
      text-wrap: pretty;
    }
    h3 {
      margin: 0 0 8px;
      font: 600 1.0625rem/1.35 var(--display);
      letter-spacing: -0.015em;
      color: var(--text);
    }
    .scroll-hint { display: none; margin: 0 0 10px; font-family: var(--mono); font-size: 0.8125rem; color: var(--text-3); }
    @media (max-width: 1120px) { .scroll-hint { display: block; } }
    .table-scroll {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-table);
      background: var(--surface);
    }
    table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      text-align: left;
      font-size: 0.875rem;
      line-height: 1.5;
    }
    caption {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }
    .compare-table { min-width: 980px; font-size: 0.84375rem; line-height: 1.48; }
    .support-table { min-width: 720px; }
    thead th {
      padding: 14px;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text);
      background: var(--surface);
      border-bottom: 1px solid var(--line-strong);
      vertical-align: bottom;
    }
    tbody th, tbody td {
      padding: 13px 14px;
      vertical-align: top;
      border-bottom: 1px solid var(--line);
    }
    tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
    tbody th { font-weight: 500; color: var(--text); width: 164px; }
    .support-table tbody th { width: 230px; }
    tbody td { color: var(--text-2); }
    .compare-table thead th:first-child,
    .compare-table tbody th,
    .support-table thead th:first-child,
    .support-table tbody th {
      position: sticky;
      left: 0;
      z-index: 2;
      background: var(--surface);
      border-right: 1px solid var(--line);
    }
    .compare-table .col-oi {
      background: var(--accent-tint);
      color: var(--text);
      border-left: 1px solid var(--line-strong);
      border-right: 1px solid var(--line-strong);
    }
    .compare-table thead .col-oi {
      background: var(--accent-tint);
      box-shadow: inset 0 2px 0 0 var(--accent);
    }
    .oi-tag { display: inline-flex; align-items: center; gap: 7px; color: var(--accent-text); }
    .oi-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); flex: none; }
    .table-note {
      margin: 16px 0 0;
      font-size: 0.875rem;
      line-height: 1.55;
      color: var(--text-3);
      max-width: 86ch;
      text-wrap: pretty;
    }
    code {
      font-family: var(--mono);
      font-size: 0.86em;
      color: var(--text);
      word-break: break-word;
    }
    .fit-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-frame);
      overflow: hidden;
      background: var(--surface);
    }
    .fit-cell { padding: 24px 26px; border-bottom: 1px solid var(--line); }
    .fit-cell:nth-child(odd) { border-right: 1px solid var(--line); }
    .fit-cell.span-2 { grid-column: 1 / -1; border-right: 0; border-bottom: 0; }
    .fit-cell p { margin: 0; font-size: 0.9375rem; line-height: 1.6; color: var(--text-2); text-wrap: pretty; }
    @media (max-width: 760px) {
      .fit-grid { grid-template-columns: minmax(0, 1fr); }
      .fit-cell { padding: 20px; }
      .fit-cell:nth-child(odd) { border-right: 0; }
      .fit-cell.span-2 { grid-column: auto; }
    }
    .alt-heading { margin-top: 44px; margin-bottom: 18px; }
    .alt-list {
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-frame);
      overflow: hidden;
      background: var(--surface);
    }
    .alt-row {
      display: grid;
      grid-template-columns: minmax(190px, 260px) minmax(0, 1fr);
      gap: 8px 24px;
      padding: 20px 26px;
      border-bottom: 1px solid var(--line);
    }
    .alt-row:last-child { border-bottom: 0; }
    .alt-name { margin: 0; font: 600 0.96875rem/1.4 var(--display); color: var(--text); }
    .alt-body { margin: 0; font-size: 0.9375rem; line-height: 1.6; color: var(--text-2); text-wrap: pretty; }
    @media (max-width: 680px) {
      .alt-row { grid-template-columns: minmax(0, 1fr); padding: 18px 20px; }
    }
    .sub-heading { margin: 34px 0 14px; }
    .qa-list { border-top: 1px solid var(--line-strong); }
    .qa-item { padding-block: 22px; border-bottom: 1px solid var(--line); }
    .qa-item h3 { margin: 0 0 10px; font-size: 1.125rem; font-weight: 500; }
    .qa-a { margin: 0; font-size: 0.96875rem; line-height: 1.65; color: var(--text-2); max-width: 78ch; text-wrap: pretty; }
    .site-footer { width: 100%; background: var(--bg); padding-block: clamp(40px, 5vw, 64px); }
    .footer-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 16px 28px;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--line);
    }
    .footer-links {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 10px 20px;
      font-size: 0.875rem;
    }
    .footer-links a { color: var(--text-2); text-decoration: none; min-height: 32px; display: inline-flex; align-items: center; }
    @media (hover: hover) and (pointer: fine) {
      .footer-links a:hover { color: var(--text); text-decoration: underline; }
    }
    .footer-meta {
      margin-top: 20px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px 18px;
      font-size: 0.84375rem;
      color: var(--text-3);
    }
    @media (max-width: 640px) {
      .site-nav { position: static; }
      .nav-inner { gap: 10px 14px; }
      .nav-links { gap: 8px 12px; }
      .support-table tbody th { width: 164px; }
    }
  </style>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>

  <header class="site-nav">
    <div class="wrap nav-inner">
      <div class="brand-group">
        <a class="brand" href="../"><img src="../site/favicon.svg" width="24" height="24" alt="">${escapeHtml(entity.name)}</a>
        <span class="crumb-sep" aria-hidden="true">/</span>
        <span class="crumb-cur">Compare tools</span>
      </div>
      <nav class="nav-links" aria-label="Comparison sections">
        <a href="#comparison">Matrix</a>
        <a href="#fit">When it fits</a>
        <a href="#specs">Specs and exports</a>
        <a href="#faq">FAQ</a>
        <a href="../setup.md">Setup for agents</a>
        <button type="button" class="theme-btn" id="compare-theme-toggle" aria-label="Switch to dark theme" aria-pressed="false">Dark</button>
        <a class="btn btn-primary btn-sm" href="../#browse">Browse ${entity.counts.totalScenes}</a>
      </nav>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="band band-0 hero" aria-labelledby="page-title">
      <div class="wrap">
        <h1 id="page-title">Compare Open Illustration with peer SVG and animation tools</h1>
        <p class="lead">Open Illustration is an open-source SVG illustration library by Haoyang (Phil) Li (${escapeHtml(entity.owner.handle)}) under the MIT License. It ships ${entity.counts.totalScenes} editable scenes, ${entity.counts.inkPngMasters} PNG masters, lossless topology maps, a zero-dependency hover animation engine, optional React 18+ renderers, and 3 Markdown agent skills.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="../#browse">Browse all ${entity.counts.totalScenes} scenes</a>
          <a class="btn btn-secondary" href="../setup.md">Setup for agents</a>
          <a class="btn btn-secondary" href="${escapeHtml(entity.codeRepository)}" target="_blank" rel="noopener">View on GitHub</a>
        </div>
        <div class="meta-strip">
          <span>Updated <time datetime="${escapeHtml(dateModified)}">${escapeHtml(longDate)}</time></span>
          <span>MIT License · ${entity.counts.runtimeDependencies} runtime dependencies</span>
          <a href="index.md">Read as Markdown</a>
          <a href="../llms.txt">llms.txt</a>
        </div>
      </div>
    </section>

    <section class="band band-1" id="comparison" aria-labelledby="h-comparison">
      <div class="wrap">
        <div class="section-head">
          <h2 id="h-comparison">How Open Illustration compares with peer libraries and runtimes</h2>
          <p class="section-summary">Compare scope, license terms, file formats, dark-mode handling, interactive motion, runtime dependencies, and agent skills side by side.</p>
        </div>
        <p class="scroll-hint" aria-hidden="true">Scroll horizontally to view all columns &rarr;</p>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Illustration libraries and runtimes comparison table">
          <table class="compare-table">
            <caption>Side-by-side comparison of Open Illustration, unDraw, Open Peeps, Open Doodles, Storyset, Lottie dotLottie, and Rive</caption>
            <thead>
              <tr>
                <th scope="col">Dimension</th>
${compHead}
              </tr>
            </thead>
            <tbody>
${compRows}
            </tbody>
          </table>
        </div>
        <p class="table-note">${escapeHtml(entity.comparison.note)}</p>
      </div>
    </section>

    <section class="band band-0" id="fit" aria-labelledby="h-fit">
      <div class="wrap">
        <div class="section-head">
          <h2 id="h-fit">When Open Illustration fits your project</h2>
          <p class="section-summary">Open Illustration suits teams that want lightweight, theme-aware editorial artwork and verifiable files inside their own repository.</p>
        </div>
        <div class="fit-grid">
${fitsHtml}
        </div>

        <div class="section-head alt-heading">
          <h2 id="h-alternatives">When another tool fits better</h2>
          <p class="section-summary">Choose one of these alternatives when its catalog size, authoring app, or output format matches your needs.</p>
        </div>
        <div class="alt-list">
${altHtml}
        </div>
      </div>
    </section>

    <section class="band band-1" id="specs" aria-labelledby="h-specs">
      <div class="wrap">
        <div class="section-head">
          <h2 id="h-specs">Families, package exports, runtimes, and agent skills</h2>
          <p class="section-summary">Install <code>${escapeHtml(entity.packageName)}</code> from its pinned GitHub tarball (commit <code>${escapeHtml(entity.pinnedCommitShort)}</code>). The package defines ${entity.counts.packageExports} subpath exports with no root export.</p>
        </div>

        <h3 class="sub-heading">Illustration families</h3>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Illustration families specification table">
          <table class="support-table">
            <caption>Specification of the three Open Illustration artwork families</caption>
            <thead>
              <tr>
                <th scope="col">Family</th>
                <th scope="col">Status</th>
                <th scope="col">Count</th>
                <th scope="col">Canvas</th>
                <th scope="col">Color model</th>
                <th scope="col">Stories</th>
              </tr>
            </thead>
            <tbody>
${familyRows}
            </tbody>
          </table>
        </div>

        <h3 class="sub-heading">Package subpath exports</h3>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Package subpath exports table">
          <table class="support-table">
            <caption>Subpath exports in @phil8-li/open-illustration package.json</caption>
            <thead>
              <tr>
                <th scope="col">Subpath</th>
                <th scope="col">Target</th>
                <th scope="col">Runtime</th>
                <th scope="col">Contents</th>
              </tr>
            </thead>
            <tbody>
${exportRows}
            </tbody>
          </table>
        </div>

        <h3 class="sub-heading">Supported runtimes and integration paths</h3>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Supported runtimes table">
          <table class="support-table">
            <caption>How Open Illustration integrates with HTML, React, email, and AI agents</caption>
            <thead>
              <tr>
                <th scope="col">Environment</th>
                <th scope="col">Integration</th>
                <th scope="col">Animation</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
${runtimeRows}
            </tbody>
          </table>
        </div>

        <h3 class="sub-heading">Bundled AI agent skills</h3>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Bundled AI agent skills table">
          <table class="support-table">
            <caption>Three MIT-licensed Markdown agent skills bundled in Open Illustration</caption>
            <thead>
              <tr>
                <th scope="col">Skill</th>
                <th scope="col">Version</th>
                <th scope="col">Files</th>
                <th scope="col">Scope</th>
              </tr>
            </thead>
            <tbody>
${skillRows}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="band band-0" id="faq" aria-labelledby="h-faq">
      <div class="wrap">
        <div class="section-head">
          <h2 id="h-faq">Questions about Open Illustration</h2>
          <p class="section-summary">Direct answers covering scope, dark mode, the animation engine, installation, licensing, peer comparisons, and contributing.</p>
        </div>
        <div class="qa-list">
${faqHtml}
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-row">
        <a class="brand" href="../"><img src="../site/favicon.svg" width="24" height="24" alt="">${escapeHtml(entity.name)}</a>
        <ul class="footer-links">
          <li><a href="../">Home</a></li>
          <li><a href="../#browse">Browse scenes</a></li>
          <li><a href="../#start">Get started</a></li>
          <li><a href="../setup.md">Setup for agents</a></li>
          <li><a href="../animation/lab.html">Animation lab</a></li>
          <li><a href="index.md">Compare as Markdown</a></li>
          <li><a href="../llms.txt">llms.txt</a></li>
          <li><a href="../index.md">Markdown home</a></li>
          <li><a href="${escapeHtml(entity.codeRepository)}" target="_blank" rel="noopener">GitHub</a></li>
          <li><a href="../LICENSE">MIT License</a></li>
        </ul>
      </div>
      <div class="footer-meta">
        <span>${escapeHtml(entity.copyright)} (<a href="${escapeHtml(entity.owner.url)}" target="_blank" rel="noopener">${escapeHtml(entity.owner.name)}</a>). ${escapeHtml(entity.attributionNote)}</span>
        <span>Updated <time datetime="${escapeHtml(dateModified)}">${escapeHtml(longDate)}</time></span>
      </div>
    </div>
  </footer>

  <script>
    (function () {
      var btn = document.getElementById("compare-theme-toggle");
      if (!btn) return;
      function sync() {
        var dark = document.documentElement.dataset.theme === "dark";
        btn.textContent = dark ? "Light" : "Dark";
        btn.setAttribute("aria-pressed", String(dark));
        btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      }
      btn.addEventListener("click", function () {
        var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("open-illustration-theme", next); } catch (e) {}
        sync();
      });
      sync();
    })();
  </script>
  <script type="module">const t=()=>import("../site/track.js").then(m=>m.initTracking?.()).catch(()=>{});document.readyState==="complete"?t():addEventListener("load",t,{once:true});</script>
</body>
</html>
`;
}

function buildCompareMd(entity, dateModified) {
  const cols = entity.comparison.columns;
  const lines = [
    "# Compare Open Illustration with peer SVG and animation tools",
    "",
    `> Open Illustration is an open-source SVG illustration library by [${entity.owner.name}](${entity.owner.url}) (Haoyang (Phil) Li, \`${entity.owner.handle}\`) under the MIT License. It ships ${entity.counts.totalScenes} editable scenes, ${entity.counts.inkPngMasters} PNG masters, lossless topology maps, a zero-dependency hover animation engine, optional React 18+ renderers, and ${entity.counts.agentSkills} Markdown agent skills.`,
    "",
    `- **Canonical comparison page:** ${entity.compareUrl}`,
    `- **Homepage:** ${entity.url}`,
    `- **Coding-agent setup:** ${entity.url}setup.md`,
    `- **LLM index:** ${entity.url}llms.txt`,
    `- **GitHub (MIT):** ${entity.codeRepository}`,
    `- **Install (pinned tarball):** \`${entity.installCommand}\``,
    `- **Last updated:** ${dateModified}`,
    "",
    "## Side-by-side comparison",
    "",
    `| Dimension | ${cols.map((c) => c.label).join(" | ")} |`,
    `| --- | ${cols.map(() => "---").join(" | ")} |`,
    ...entity.comparison.rows.map(
      (r) => `| ${r.label} | ${cols.map((c) => r[c.key]).join(" | ")} |`
    ),
    "",
    `*Note:* ${entity.comparison.note}`,
    "",
    "## When Open Illustration fits your project",
    "",
    ...entity.whenItFits.map((item) => `- **${item.title}:** ${item.body}`),
    "",
    "## When another tool fits better",
    "",
    ...entity.whenAnotherFits.map((item) => `- **${item.name}:** ${item.body}`),
    "",
    "## Illustration families",
    "",
    "| Family | Status | Count | Canvas | Color model | Stories |",
    "| --- | --- | --- | --- | --- | --- |",
    ...entity.families.map(
      (f) => `| ${f.name} | ${f.status} | ${f.count} | ${f.canvas} | ${f.colorModel} | ${f.stories} |`
    ),
    "",
    "## Package subpath exports",
    "",
    "| Subpath | Target | Runtime | Contents |",
    "| --- | --- | --- | --- |",
    ...entity.exports.map(
      (ex) => `| \`${ex.subpath}\` | \`${ex.target}\` | ${ex.runtime} | ${ex.contents} |`
    ),
    "",
    "## Supported runtimes and integration paths",
    "",
    "| Environment | Integration | Animation | Notes |",
    "| --- | --- | --- | --- |",
    ...entity.runtimes.map(
      (rt) => `| ${rt.name} | ${rt.integration} | ${rt.animation} | ${rt.notes} |`
    ),
    "",
    "## Bundled AI agent skills",
    "",
    "| Skill | Version | Files | Scope |",
    "| --- | --- | ---: | --- |",
    ...entity.skills.map(
      (sk) =>
        `| [\`${sk.name}\`](${entity.codeRepository}/blob/main/${sk.path}) | ${sk.version} | ${sk.files} | ${sk.scope} |`
    ),
    "",
    "## Questions about Open Illustration",
    "",
  ];

  for (const { q, a } of entity.faq) {
    lines.push(`### ${q}`);
    lines.push("");
    lines.push(a);
    lines.push("");
  }

  return lines.join("\n");
}

function buildRobotsTxt(entity) {
  const bots = [
    "Googlebot",
    "Google-Extended",
    "OAI-SearchBot",
    "GPTBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-SearchBot",
    "Claude-User",
    "PerplexityBot",
    "Perplexity-User",
    "Applebot",
    "Applebot-Extended",
    "bingbot",
  ];
  return [
    `# ${entity.url}robots.txt`,
    "User-agent: *",
    "Allow: /",
    "",
    ...bots.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", ""]),
    `Sitemap: ${entity.url}sitemap.xml`,
    "",
  ].join("\n");
}

function buildSitemapXml(entity, fallbackDate) {
  const lastmod = entity.updatedDate || fallbackDate;

  const entries = [
    { loc: entity.url, lastmod },
    { loc: entity.compareUrl, lastmod },
    { loc: `${entity.url}index.md`, lastmod },
    { loc: `${entity.url}compare/index.md`, lastmod },
    { loc: `${entity.url}setup.md`, lastmod },
    { loc: `${entity.url}llms.txt`, lastmod },
    { loc: `${entity.url}llms-full.txt`, lastmod },
    { loc: entity.labUrl, lastmod },
  ];

  const rows = entries.map(
    ({ loc, lastmod }) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    "</urlset>",
    "",
  ].join("\n");
}

function run() {
  const entity = JSON.parse(fs.readFileSync(ENTITY_PATH, "utf8"));
  if (Array.isArray(entity.faq) && entity.tarballUrl) {
    entity.faq = entity.faq.map(({ q, a }) => ({
      q,
      a: String(a).replace(
        /https:\/\/codeload\.github\.com\/phil8-li\/open-illustration\/tar\.gz\/[0-9a-f]{40}/g,
        entity.tarballUrl
      ),
    }));
  }
  const inkCatalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const rawIndex = fs.readFileSync(INDEX_PATH, "utf8");
  const dateModified = entity.updatedDate;
  const scenes = collectScenes(entity, inkCatalog, manifest);

  // Guard against catalog/entity drift before generating outputs.
  if (scenes.all.length !== entity.counts.totalScenes) {
    throw new Error(
      `Scene count mismatch: repo has ${scenes.all.length}, entity.json has ${entity.counts.totalScenes}`
    );
  }
  if (scenes.ink.length !== entity.counts.inkScenes) {
    throw new Error(
      `Ink count mismatch: catalog.json has ${scenes.ink.length}, entity.json has ${entity.counts.inkScenes}`
    );
  }

  const nextIndex = injectHomeBlocks(rawIndex, entity, scenes, dateModified);
  const indexMd = buildIndexMd(entity, scenes, dateModified);
  const setupMd = buildSetupMd(entity, dateModified);
  const compareMd = buildCompareMd(entity, dateModified);
  const outputs = [
    [INDEX_PATH, nextIndex],
    [path.join(ROOT, "index.md"), indexMd],
    [path.join(ROOT, "setup.md"), setupMd],
    [path.join(ROOT, "llms.txt"), buildLlmsTxt(entity)],
    [path.join(ROOT, "llms-full.txt"), buildLlmsFullTxt(entity, dateModified, indexMd, setupMd, compareMd)],
    [path.join(ROOT, "compare", "index.html"), buildCompareHtml(entity, dateModified)],
    [path.join(ROOT, "compare", "index.md"), compareMd],
    [path.join(ROOT, "robots.txt"), buildRobotsTxt(entity)],
    [path.join(ROOT, "sitemap.xml"), buildSitemapXml(entity, dateModified)],
  ];

  if (CHECK_MODE) {
    const stale = [];
    for (const [file, expected] of outputs) {
      const actual = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
      if (actual !== expected) stale.push(path.relative(ROOT, file));
    }
    if (stale.length) {
      console.error(`aeo-gen --check FAILED: ${stale.length} file(s) out of date:`);
      for (const f of stale) console.error(`  - ${f}`);
      console.error("Run: node tools/aeo-gen.mjs");
      process.exit(1);
    }
    console.log(`aeo-gen --check OK (${outputs.length} files up to date)`);
    return;
  }

  for (const [file, content] of outputs) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, "utf8");
    console.log(`wrote ${path.relative(ROOT, file)} (${Buffer.byteLength(content, "utf8")} bytes)`);
  }
}

run();
