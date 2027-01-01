#!/usr/bin/env node
/**
 * Single-source AEO & SEO generator for Open Illustration (zero external deps).
 *
 * Reads tools/entity.json, animation/manifest.json,
 * styles/ink-illustration/catalog.json, and index.html, and generates:
 *   - index.html JSON-LD @graph between <!-- AEO:JSONLD:START --> and <!-- AEO:JSONLD:END -->
 *   - index.html scene index, install step and facts between their AEO:SCENES, AEO:INSTALL, AEO:MAKE-INSTALL and AEO:FACTS comments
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
const CATALOG_PATH = path.join(ROOT, "styles", "ink-illustration", "catalog.json");
const QUIET_CATALOG_PATH = path.join(ROOT, "styles", "quiet-ink", "catalog.json");
const MANIFEST_PATH = path.join(ROOT, "animation", "manifest.json");
const LAB_PATH = path.join(ROOT, "animation", "lab.html");
const CHECK_MODE = process.argv.includes("--check");

const JSONLD_START = "<!-- AEO:JSONLD:START -->";
const JSONLD_END = "<!-- AEO:JSONLD:END -->";
const NOSCRIPT_START = "<!-- AEO:NOSCRIPT:START -->";
const NOSCRIPT_END = "<!-- AEO:NOSCRIPT:END -->";
const INSTALL_START = "<!-- AEO:INSTALL:START -->";
const INSTALL_END = "<!-- AEO:INSTALL:END -->";
const MAKE_INSTALL_START = "<!-- AEO:MAKE-INSTALL:START -->";
const MAKE_INSTALL_END = "<!-- AEO:MAKE-INSTALL:END -->";
const SCENES_START = "<!-- AEO:SCENES:START -->";
const SCENES_END = "<!-- AEO:SCENES:END -->";
const QUIET_START = "<!-- AEO:QUIET:START -->";
const QUIET_END = "<!-- AEO:QUIET:END -->";
const FACTS_START = "<!-- AEO:FACTS:START -->";
const FACTS_END = "<!-- AEO:FACTS:END -->";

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

function collectScenes(inkCatalog, manifest) {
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
        format,
        title: asset.title,
        // Keep the released catalog intact while correcting the public provenance wording.
        description: name === "legal-work" ? asset.description.replace("hand-drawn ", "") : asset.description,
        svgRel: `./styles/ink-illustration/${asset.src}`,
        pngRel: `./styles/ink-illustration/${asset.rasterSrc}`,
        rung: story?.rung ?? 1,
        holds: Boolean(story?.holds),
        loop: Boolean(story?.loop),
        duration: story?.duration ?? 0,
        beats: story?.beats?.length ?? 0,
      });
    }
  }
  return ink;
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

function buildNoscriptCatalog(scenes, c, quietItems = []) {
  const tables = [
    ["Compact", "compact"],
    ["Canvas", "canvas"],
    ["Micro-spot", "micro-spot"],
  ].map(([label, format]) => {
    const items = scenes.filter((x) => x.format === format);
    const rows = items.map(
      (item) =>
        `            <tr><th scope="row">${escapeHtml(item.id)}</th><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.description)}</td><td>${item.duration} ms</td><td><a href="${escapeHtml(item.svgRel)}">SVG</a> · <a href="${escapeHtml(item.pngRel)}">PNG</a></td></tr>`
    );
    return [
      `          <table>`,
      `            <caption>${label}: ${items.length} of the ${c.totalScenes} Open Illustration scenes</caption>`,
      `            <thead><tr><th scope="col">ID</th><th scope="col">Title</th><th scope="col">Description</th><th scope="col">Duration</th><th scope="col">Files</th></tr></thead>`,
      `            <tbody>`,
      ...rows,
      `            </tbody>`,
      `          </table>`,
    ].join("\n");
  });

  if (quietItems.length > 0) {
    const qRows = quietItems.map(
      (item) =>
        `            <tr><th scope="row">${escapeHtml(item.id)}</th><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.description)}</td><td>${item.durationMs ? `${item.durationMs} ms` : "Still"}</td><td><a href="${escapeHtml(item.svgRel)}">SVG</a></td></tr>`
    );
    tables.push([
      `          <table>`,
      `            <caption>Quiet Ink: ${quietItems.length} recipe-checked drawings (${c.quietInkPages} pages, ${c.quietInkSheets} sheets, ${c.quietInkSpots} list spots, ${c.quietInkRemakes} remakes)</caption>`,
      `            <thead><tr><th scope="col">ID</th><th scope="col">Title</th><th scope="col">Description</th><th scope="col">Motion</th><th scope="col">File</th></tr></thead>`,
      `            <tbody>`,
      ...qRows,
      `            </tbody>`,
      `          </table>`,
    ].join("\n"));
  }

  const totalText = quietItems.length > 0 ? `${c.totalDrawings} drawings across both sets` : `${c.totalScenes} drawings`;
  const quietNote = quietItems.length > 0 ? `, the <a href="./styles/quiet-ink/catalog.json">Quiet Ink catalog</a>` : "";

  return [
    NOSCRIPT_START,
    `      <noscript>`,
    `        <p class="after">JavaScript is off, so here are all ${totalText} as plain files. You can also read the <a href="./index.md">Markdown page</a>, the <a href="./styles/ink-illustration/catalog.json">catalog JSON</a>${quietNote} or the <a href="./animation/manifest.json">animation manifest</a>.</p>`,
    `        <div class="table scene-list">`,
    ...tables,
    `        </div>`,
    `      </noscript>`,
    `      ${NOSCRIPT_END}`,
  ].join("\n");
}

/** Two published widths for each drawing size, for screens with one and two pixels per point. */
const TILE_WIDTHS = { compact: [320, 448], canvas: [320, 640], "micro-spot": [128, 192] };

/** The gallery. The script puts the animation over `.tile-art`, so the title is outside it. */
function buildSceneIndex(scenes) {
  const sizes = { compact: "Compact", canvas: "Canvas", "micro-spot": "Micro-spot" };
  const buttons = Object.keys(sizes).flatMap((format) =>
    scenes
      .filter((x) => x.format === format)
      .map((x) => {
        const title = escapeHtml(x.title);
        const files = TILE_WIDTHS[format].map((w) => [`./styles/ink-illustration/variants/webp/${x.name}-${w}w.webp`, `${w}w`]);
        return [
          `          <button type="button" disabled aria-pressed="${x.name === "chats-canvas"}" data-value="${x.name}" data-title="${title}" data-about="${escapeHtml(x.description)}" data-size="${sizes[format]}, ${(x.duration / 1000).toFixed(1)} s" data-file="${escapeHtml(path.basename(x.svgRel))}">`,
          `<span class="tile-art"><img src="${files[0][0]}" srcset="${files.map((f) => f.join(" ")).join(", ")}" sizes="(max-width: 719px) 45vw, (max-width: 1199px) 31vw, 18vw" width="320" height="240" alt="" loading="lazy" decoding="async"></span>`,
          `<span class="tile-title">${title}</span></button>`,
        ].join("");
      })
  );
  return [
    SCENES_START,
    `        <div class="demo-thumbs" id="demo-index" role="group" aria-label="Drawings">`,
    ...buttons,
    `        </div>`,
    `        ${SCENES_END}`,
  ].join("\n");
}

function buildInstallBlock(entity, make = false) {
  const command = escapeHtml(
    [
      entity.installCommand,
      "mkdir -p public/illustrations",
      `cp -R node_modules/${entity.packageName}/styles/ink-illustration/variants public/illustrations/`,
    ].join("\n")
  );
  const copy = make ? 'data-copy data-copy-from="#make-install"' : `data-copy="${command.replaceAll("\n", "&#10;")}"`;
  return [
    make ? MAKE_INSTALL_START : INSTALL_START,
    `          <figure class="code">`,
    `            <figcaption class="code-bar"><span>Terminal</span><button class="copy" type="button" ${copy} data-copy-install aria-label="Copy install command" disabled>Copy</button></figcaption>`,
    `            <pre data-wrap><code id="${make ? "make-install" : "install-cmd"}">${command}</code></pre>`,
    `          </figure>`,
    `          ${make ? MAKE_INSTALL_END : INSTALL_END}`,
  ].join("\n");
}

function collectQuietInk(quietCatalog) {
  if (!quietCatalog || typeof quietCatalog !== "object") return [];
  const entries = Object.entries(quietCatalog).map(([name, asset]) => {
    const isRemake = name.startsWith("quiet-") || String(asset.src || "").startsWith("remakes/");
    const group = isRemake ? "remake" : asset.kind || "page";
    let durationMs = 0;
    if (asset.motion) {
      const mPath = path.join(ROOT, "styles", "quiet-ink", asset.motion);
      if (fs.existsSync(mPath)) {
        try {
          durationMs = JSON.parse(fs.readFileSync(mPath, "utf8")).durationMs || 0;
        } catch {}
      }
    }
    return {
      name,
      id: asset.id || `quiet/${name}`,
      kind: asset.kind || "page",
      group,
      title: asset.title || name.replaceAll("-", " "),
      description: asset.description || "",
      svgRel: `./styles/quiet-ink/${asset.src}`,
      motionRel: asset.motion ? `./styles/quiet-ink/${asset.motion}` : "",
      durationMs,
    };
  });
  const order = { page: 0, sheet: 1, remake: 2, spot: 3 };
  entries.sort((a, b) => (order[a.group] ?? 9) - (order[b.group] ?? 9) || a.name.localeCompare(b.name));
  return entries;
}

function buildQuietIndex(quietItems) {
  if (!quietItems.length) return null;
  const kindLabel = { page: "Page (220×165)", sheet: "Sheet (176×132)", remake: "Remake (220×165)", spot: "List spot (40×40)" };
  const visual = quietItems.filter((x) => x.group !== "spot");
  const spots = quietItems.filter((x) => x.group === "spot");
  const tiles = visual.map((x) => {
    const title = escapeHtml(x.title);
    const sizeText = x.durationMs ? `${kindLabel[x.group]}, ${(x.durationMs / 1000).toFixed(1)} s` : kindLabel[x.group];
    const motionAttr = x.motionRel ? ` data-motion="${escapeHtml(x.motionRel)}"` : "";
    const groupAttr = x.name === "create-folder" || x.name === "create-note" ? ' data-exclusive="create-cards"' : "";
    return `          <button type="button" disabled data-quiet="${escapeHtml(x.name)}" data-kind="${escapeHtml(x.group)}" data-title="${title}" data-about="${escapeHtml(x.description)}" data-size="${escapeHtml(sizeText)}" data-svg="${escapeHtml(x.svgRel)}"${motionAttr}${groupAttr}><span class="q-art" data-svg="${escapeHtml(x.svgRel)}"></span><span class="tile-title">${title}</span><span class="tile-meta">${escapeHtml(x.group === "remake" ? "remake" : x.kind)}</span></button>`;
  });
  const spotRows = spots.map((x) => {
    const title = escapeHtml(x.title);
    const desc = escapeHtml(x.description);
    return `          <button type="button" disabled class="q-spot" data-quiet="${escapeHtml(x.name)}" data-kind="spot" data-title="${title}" data-about="${desc}" data-size="${escapeHtml(kindLabel.spot)}" data-svg="${escapeHtml(x.svgRel)}"><span class="q-spot-art" data-svg="${escapeHtml(x.svgRel)}"></span><span class="q-spot-copy"><span class="q-spot-title">${title}</span><span class="q-spot-desc">${desc}</span></span></button>`;
  });
  return [
    QUIET_START,
    `        <div class="demo-thumbs quiet-thumbs" id="quiet-index" role="group" aria-label="Quiet Ink pages, sheets, and remakes">`,
    ...tiles,
    `        </div>`,
    `        <div class="q-spots-block" id="quiet-spots-wrap">`,
    `          <div class="q-spots-head"><h3>List spots at real size (40 × 40)</h3><p>Still verbs beside 15–16 pt text for how-to lists and first-run checklists.</p></div>`,
    `          <div class="q-spots" id="quiet-spots" role="group" aria-label="Quiet Ink 40 by 40 list spots">`,
    ...spotRows,
    `          </div>`,
    `        </div>`,
    `        ${QUIET_END}`,
  ].join("\n");
}

function buildFacts(entity) {
  const c = entity.counts;
  // The file that the default size loads on a screen with one pixel per point. A new export must change the entity too.
  const mask = entity.welcomeMask;
  const maskFile = path.join(ROOT, mask.file);
  if (fs.existsSync(maskFile) && fs.statSync(maskFile).size !== mask.bytes) throw new Error(`${mask.file} is not ${mask.bytes} bytes any more`);
  return [
    FACTS_START,
    `        <ul class="facts" id="facts">`,
    `          <li><b>${c.totalDrawings ?? c.totalScenes}</b> editable drawings in 2 sets</li>`,
    `          <li><b>${entity.opticalSizes.length}</b> optical sizes</li>`,
    `          <li><b>${(mask.bytes / 1000).toFixed(1)} KB</b> for Welcome as a mask</li>`,
    `          <li><b>${c.runtimeDependencies}</b> runtime dependencies</li>`,
    `        </ul>`,
    `        ${FACTS_END}`,
  ].join("\n");
}

function injectHomeBlocks(html, entity, scenes, quietItems, dateModified) {
  const data = buildHomeJsonLd(html, entity, dateModified);
  const safeJson = JSON.stringify(data).replace(/<\/script/gi, "<\\/script");
  const jsonldBlock = `${JSONLD_START}\n  <script type="application/ld+json">${safeJson}</script>\n  ${JSONLD_END}`;
  let next = replaceBlock(html, JSONLD_START, JSONLD_END, jsonldBlock, "index.html");
  const blocks = [
    [SCENES_START, SCENES_END, buildSceneIndex(scenes)],
    [NOSCRIPT_START, NOSCRIPT_END, buildNoscriptCatalog(scenes, entity.counts, quietItems)],
    [INSTALL_START, INSTALL_END, buildInstallBlock(entity)],
    [FACTS_START, FACTS_END, buildFacts(entity)],
  ];
  if (next.includes(MAKE_INSTALL_START) || next.includes(MAKE_INSTALL_END)) {
    blocks.push([MAKE_INSTALL_START, MAKE_INSTALL_END, buildInstallBlock(entity, true)]);
  }
  const quietBlock = buildQuietIndex(quietItems);
  if (quietBlock && next.includes(QUIET_START) && next.includes(QUIET_END)) {
    blocks.push([QUIET_START, QUIET_END, quietBlock]);
  }
  for (const [start, end, block] of blocks) {
    next = replaceBlock(next, start, end, block, "index.html");
  }
  // The tracker and test/pin.test.mjs read the pinned command from this attribute.
  next = next.replace(/data-copy-install(?:="[^"]*")?(?=[ >])/g, `data-copy-install="${escapeHtml(entity.installCommand)}"`);
  return next;
}

function buildIndexMd(entity, scenes, dateModified, quietItems = []) {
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
    `- **Interactive Sets Browser:** [${entity.setsUrl}](${entity.setsUrl}) (browse Ink Illustration and Quiet Ink with alignment guides)`,
    `- **Coding-agent setup guide:** [${entity.url}setup.md](${entity.url}setup.md)`,
    `- **LLM index:** [${entity.url}llms.txt](${entity.url}llms.txt)`,
    `- **Animation lab:** [${entity.labUrl}](${entity.labUrl})`,
    `- **Last updated:** ${dateModified}`,
    "",
    "## Two monochrome sets in six optical sizes",
    "",
    "Ink Illustration ships 35 looping scenes across compact, canvas, and micro-spot formats. Quiet Ink adds 38 recipe-checked drawings (16 pages, 8 sheets, 12 still 40 × 40 list spots, and 2 remakes) with one-shot interruptible motion (`animation/engine/interruptible.mjs`), a posed character rig (`animation/engine/character.mjs`), and a zero-dependency Swift 5.9+ renderer. Every SVG rests as static monochrome `currentColor` artwork.",
    "",
    "| Optical size | Scenes | Frame | Typical `size` | Use |",
    "| --- | --- | --- | --- | --- |",
    ...entity.opticalSizes.map((o) => `| ${o.name} | ${o.count} | ${o.frame} | ${o.tokens} | ${o.use} |`),
    "",
    "## Verified repository counts",
    "",
    `- **${c.totalDrawings ?? c.totalScenes}** total editable drawings across 2 sets (${c.totalScenes} looping Ink scenes${c.quietInkTotal ? ` + ${c.quietInkTotal} Quiet Ink drawings` : ""})`,
    `- **${c.totalScenes}** editable Ink Illustration scenes with animated stories (${c.inkMicroSpot} micro-spot, ${c.inkCompact} compact, ${c.inkCanvas} canvas)`,
    ...(c.quietInkTotal ? [`- **${c.quietInkTotal}** Quiet Ink drawings (${c.quietInkPages} pages, ${c.quietInkSheets} sheets, ${c.quietInkSpots} still 40×40 list spots, ${c.quietInkRemakes} remakes) built from \`styles/quiet-ink/recipe.json\``] : []),
    `- **${c.inkPngMasters}** matching 1448 x 1086 PNG masters with SHA-256 provenance`,
    `- **${c.topologyMaps}** lossless ink topology maps (${c.totalSubpaths.toLocaleString("en-US")} subpaths, ${c.totalIslands.toLocaleString("en-US")} islands)`,
    `- **${c.timelineBeats}** animation beats across ${c.minDurationMs.toLocaleString("en-US")} to ${c.maxDurationMs.toLocaleString("en-US")} ms (${c.rung1Stories} Rung 1, ${c.rung2Stories} Rung 2; ${c.loopingStories ?? c.animatedStories} seamless looping)`,
    `- **${c.agentSkills}** MIT agent skills across ${c.skillFiles} Markdown files`,
    `- **${c.runtimeDependencies}** runtime dependencies in the engine (optional \`react >= 18\`, \`node >= 24\` for build and test)`,
    "",
    `## Complete ${c.totalScenes}-illustration Ink catalog`,
    "",
    "| ID | Key | Format | Title | Description | Rung | Loop | Duration | Beats |",
    "| --- | --- | --- | --- | --- | :---: | :---: | ---: | ---: |",
    ...scenes.map(
      (s) =>
        `| ${s.id} | \`${s.key}\` | ${s.format} | ${s.title} | ${s.description} | R${s.rung} | ${s.loop ? "Yes" : "No"} | ${s.duration} ms | ${s.beats} |`
    ),
    ...(quietItems.length > 0
      ? [
          "",
          `## Complete ${quietItems.length}-drawing Quiet Ink catalog`,
          "",
          "| ID | Key | Kind | Title | Description | Motion |",
          "| --- | --- | --- | --- | --- | ---: |",
          ...quietItems.map(
            (q) =>
              `| ${q.id} | \`${q.name}\` | ${q.group} | ${q.title} | ${q.description} | ${q.durationMs ? `${q.durationMs} ms one-shot` : "Still (40×40)"} |`
          ),
        ]
      : []),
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
    `Skill references discuss established editorial illustration and animation lineage for structural study only, with no third-party endorsement.`,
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
    "Clone and run locally:",
    "",
    "```sh",
    `git clone ${entity.codeRepository}.git`,
    "cd open-illustration && npm ci && npm test",
    "python3 -m http.server 8095 --bind 127.0.0.1",
    "```",
    "",
    `Open \`http://localhost:8095/\` for this website and \`/animation/lab.html\` for the ${c.totalScenes}-scene filmstrip harness. For step-by-step agent instructions, see [setup.md](${entity.url}setup.md).`,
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
    `${entity.copyright}.`,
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
    "- **React 18+** is an optional peer dependency, needed only if you import `./react`.",
    "- **Same-origin HTTP server** is required in the browser because the SVGs use `<use href=\"...#ink\"/>` and the animation engine uses `fetch()`. Opening HTML via `file://` will fail.",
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
    "Copy the SVGs and their smaller variants from `node_modules` into your app's public static directory (replace `public` with your framework's static folder):",
    "",
    "```sh",
    "mkdir -p public/illustrations",
    "cp node_modules/@phil8-li/open-illustration/styles/ink-illustration/artwork/*.svg public/illustrations/",
    "cp -R node_modules/@phil8-li/open-illustration/styles/ink-illustration/variants public/illustrations/",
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
    "### React",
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
    "Valid `size` tokens: `micro-spot` (64 px, micro-spot assets only), `inline` (112 px), `compact` (160 px), `spot` (224 px default), `hero` (400 px), `canvas` (520 px). `Illustration` applies `color: var(--foreground)` automatically. `mask` downloads 4.5 KB for this scene instead of 31 KB. Leave it out on pages that people print or save as a PDF on macOS.",
    "",
    "### Hover and click animation",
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
    'const storyLoader = () => import("@phil8-li/open-illustration/styles/ink-illustration/animation/stories/welcome.mjs");',
    'attachIllustrationAnimation(host, slot, "ink/welcome", { baseUrl: "/open-illustration", storyLoader });',
    "```",
    "",
    "Call `detach()` when the element goes away. The scene starts after the pointer rests for 50 ms, and on a click or a tap. The next click brings it to rest. Set `clickToReplay: false` for hover only. A story with `loop: true` repeats while the pointer stays or after a click. A scene that holds its last pose goes back at 1.4x speed when the pointer leaves. Nothing loads or plays with `prefers-reduced-motion: reduce`.",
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
    "node -e 'const fs=require(\"node:fs\"); const c=JSON.parse(fs.readFileSync(\"node_modules/@phil8-li/open-illustration/styles/ink-illustration/catalog.json\",\"utf8\")); const m=JSON.parse(fs.readFileSync(\"node_modules/@phil8-li/open-illustration/animation/manifest.json\",\"utf8\")); console.log({ink:Object.keys(c).length,stories:m.count,reactDist:fs.existsSync(\"node_modules/@phil8-li/open-illustration/dist/ink.js\")});'",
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
    `Created by [${entity.owner.name}](${entity.owner.url}) (Haoyang (Phil) Li, \`${entity.owner.handle}\`). ${entity.licenseName} License.`,
    "",
    "## Start here",
    "",
    `- [Coding-agent setup guide (setup.md)](${entity.url}setup.md): Step-by-step install (pinned GitHub tarball), static SVG hosting, plain HTML / React / animation engine usage, verification, and troubleshooting.`,
    `- [Homepage mirror (index.md)](${entity.url}index.md): Flattened Markdown copy of the landing page, verified counts, complete ${c.totalScenes}-illustration catalog, skills, and install commands.`,
    `- [Compare tools and FAQ (compare/index.md)](${entity.url}compare/index.md): Side-by-side comparison (Open Illustration vs unDraw, Open Peeps, Open Doodles, Storyset, Lottie, Rive), package exports, and 12 FAQs.`,
    `- [Full single-file docs (llms-full.txt)](${entity.url}llms-full.txt): Combined Markdown bundle of index.md, setup.md, and compare/index.md in one request.`,
    `- [Website](${entity.url}): Browse all ${c.totalDrawings ?? c.totalScenes} drawings (${c.totalScenes} Ink Illustration + ${c.quietInkTotal ?? 0} Quiet Ink), play animations, and copy SVG.`,
    `- [Sets Browser](${entity.setsUrl}): Inspect Ink Illustration and Quiet Ink side by side in light and dark layouts with alignment guides.`,
    `- [Animation lab](${entity.labUrl}): Deterministic ${c.totalScenes}-scene playback harness (?keys=...&theme=light|dark).`,
    "",
    "## Core verified facts",
    "",
    `- **Package:** \`${entity.packageName}\` v${entity.softwareVersion} (not on npmjs.org; install via \`${entity.installCommand}\`).`,
    `- **Catalog:** ${c.totalDrawings ?? c.totalScenes} editable SVG drawings across two sets — ${c.inkScenes} Ink Illustration (${c.inkMicroSpot} micro-spot, ${c.inkCompact} compact, ${c.inkCanvas} canvas) and ${c.quietInkTotal ?? 0} Quiet Ink (${c.quietInkPages ?? 0} pages, ${c.quietInkSheets ?? 0} sheets, ${c.quietInkSpots ?? 0} 40 x 40 list spots, ${c.quietInkRemakes ?? 0} remakes).`,
    `- **Masters and topology:** ${c.inkPngMasters} PNG masters (1448 x 1086, SHA-256 verified) and ${c.topologyMaps} lossless topology JSON maps (${c.totalSubpaths.toLocaleString("en-US")} subpaths, ${c.totalIslands.toLocaleString("en-US")} islands).`,
    `- **Animation engine:** ${c.animatedStories} interactive looping stories (${c.timelineBeats} beats, ${c.minDurationMs} to ${c.maxDurationMs} ms, ${c.loopingStories ?? c.animatedStories} seamless loops); shared-clock rAF + direct SVG transforms; plays on hover (50 ms intent) or click; returns smoothly to unmodified static SVG at rest; automatic \`prefers-reduced-motion\` pause.`,
    `- **Theming:** Transparent \`currentColor\` paths follow the text color of the page in light and dark themes.`,
    `- **Dependencies and footprint:** ${c.runtimeDependencies} runtime dependencies; optional \`react >= 18\`; \`node >= 24\` for build/test; ${c.packedSizeMb} packed (${c.unpackedSizeMb} unpacked, ${c.packedFiles} files).`,
    `- **Exports:** ${entity.exports.map((ex) => `\`${ex.subpath}\``).join(", ")} (no root \`"."\` export).`,
    `- **Agent skills:** ${c.agentSkills} MIT Markdown skills (${c.skillFiles} files): \`open-illustration\` (v${entity.skillVersion}), \`ink-illustration\`, \`ink-illustration-animation\`.`,
    `- **Non-goals:** Not a 16 to 24 px UI icon set; no Figma, Sketch, or Rive source files; no hosted CDN or API. Compiled scenes include Lottie JSON.`,
    "",
    "## Machine-readable site files",
    "",
    `- [Asset integrity ledger JSON](${entity.url}styles/integrity.json)`,
    `- [Catalog JSON](${entity.url}styles/ink-illustration/catalog.json)`,
    `- [Semantic guide JSON](${entity.url}styles/ink-illustration/guide.json)`,
    `- [Provenance JSON (SHA-256)](${entity.url}styles/ink-illustration/provenance.json)`,
    `- [Animation manifest JSON](${entity.url}animation/manifest.json)`,
    `- [Sitemap](${entity.url}sitemap.xml)`,
    "",
    "## Repository documentation",
    "",
    `- [GitHub repository (phil8-li/open-illustration)](${entity.codeRepository})`,
    `- [README](${entity.codeRepository}/blob/main/README.md)`,
    `- [Unified Open Illustration skill (v${entity.skillVersion})](${entity.codeRepository}/blob/main/skills/open-illustration/SKILL.md)`,
    `- [Ink Illustration drawing skill](${entity.codeRepository}/blob/main/skills/ink-illustration/SKILL.md)`,
    `- [Ink Illustration animation skill](${entity.codeRepository}/blob/main/skills/ink-illustration-animation/SKILL.md)`,
    `- [Animation engine contract](${entity.codeRepository}/blob/main/animation/engine/README.md)`,
    `- [Ink Illustration style guide](${entity.codeRepository}/blob/main/styles/ink-illustration/README.md)`,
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

/** The last rows of the home page, with the links of a page one folder down. */
function compareUtility(home) {
  const start = home.indexOf('  <div class="end">');
  const end = home.indexOf("</footer>");
  if (start < 0 || end < start) throw new Error("index.html must contain the end rows of the footer");
  return home
    .slice(start, end)
    .replaceAll('href="./', 'href="../')
    .replace('<a href="../compare/">Compare</a>', '<span aria-current="page">Compare</span>')
    .replace('<span aria-current="page">Illustration</span>', '<a href="../">Illustration</a>');
}

function buildCompareHtml(entity, dateModified, home) {
  const { title, desc, data } = buildCompareJsonLd(entity, dateModified);
  const safeJson = JSON.stringify(data, null, 2).replace(/<\/script/gi, "<\\/script");
  const longDate = formatLongDate(dateModified);

  const compCols = entity.comparison.columns;
  const compHead = compCols.map((c) => `              <th scope="col">${escapeHtml(c.label)}</th>`).join("\n");

  const compRows = entity.comparison.rows
    .map((r) => {
      const cells = compCols.map((c) => `              <td>${escapeHtml(r[c.key])}</td>`).join("\n");
      return `            <tr>\n              <th scope="row">${escapeHtml(r.label)}</th>\n${cells}\n            </tr>`;
    })
    .join("\n");

  const fitsHtml = entity.whenItFits
    .map((item) => `      <article>\n        <h3>${escapeHtml(item.title)}</h3>\n        <p>${escapeHtml(item.body)}</p>\n      </article>`)
    .join("\n");

  const altHtml = entity.whenAnotherFits
    .map((item) => `      <article>\n        <h3>${escapeHtml(item.name)}</h3>\n        <p>${escapeHtml(item.body)}</p>\n      </article>`)
    .join("\n");

  const sizeRows = entity.opticalSizes
    .map(
      (o) =>
        `            <tr>\n              <th scope="row">${escapeHtml(o.name)}</th>\n              <td>${escapeHtml(o.count)}</td>\n              <td>${escapeHtml(o.frame)}</td>\n              <td>${escapeHtml(o.tokens)}</td>\n              <td>${escapeHtml(o.use)}</td>\n            </tr>`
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
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#0a0a0a">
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
  <link rel="preload" href="../site/fonts/InstrumentSans-wdth-wght-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../site/fonts/FragmentMono-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../site/styles.css">
  <script type="application/ld+json">
${safeJson}
  </script>
</head>
<body id="top">
<a class="skip-link" href="#main">Skip to content</a>

<header class="nav" data-nav data-on="black">
  <div class="nav-id">
    <a class="nav-home" href="${escapeHtml(entity.owner.url)}/">${escapeHtml(entity.owner.name)}</a>
    <a class="nav-name" href="../">${escapeHtml(entity.name)}</a>
  </div>
  <nav class="nav-links" aria-label="Page">
    <a href="../#demo" data-wide>Demo</a>
    <a href="../#start">Get started</a>
    <a href="${escapeHtml(entity.codeRepository)}">GitHub</a>
  </nav>
</header>

<main id="main" tabindex="-1">
  <article class="wrap doc">
    <h1 class="section-title">Compare Open Illustration with peer SVG and animation tools</h1>
    <p class="lead">Open Illustration is an open-source SVG illustration library by Haoyang (Phil) Li (${escapeHtml(entity.owner.handle)}) under the MIT License. It ships ${entity.counts.totalScenes} editable scenes, ${entity.counts.inkPngMasters} PNG masters, lossless topology maps, a zero-dependency hover and click animation engine, optional React 18+ renderers, and 3 Markdown agent skills.</p>
    <p class="meta-line"><span>Updated <time datetime="${escapeHtml(dateModified)}">${escapeHtml(longDate)}</time>. MIT License, ${entity.counts.runtimeDependencies} runtime dependencies.</span></p>
    <div class="meta-line">
      <a class="link" href="../#demo">Browse all ${entity.counts.totalDrawings ?? entity.counts.totalScenes} drawings</a>
      <a class="link" href="../sets/">Sets browser</a>
      <a class="link" href="../setup.md">Setup for agents</a>
      <a class="link" href="../animation/lab.html">Animation lab</a>
      <a class="link" href="index.md">Read as Markdown</a>
    </div>

    <h2 id="comparison">How Open Illustration compares with peer libraries and runtimes</h2>
    <p>Compare scope, license terms, file formats, dark-mode handling, interactive motion, runtime dependencies, and agent skills side by side.</p>
    <div class="table" data-wide tabindex="0" role="region" aria-label="Illustration libraries and runtimes comparison table">
      <table>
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
    <p class="note">${escapeHtml(entity.comparison.note)}</p>

    <h2 id="fit">When Open Illustration fits your project</h2>
    <p>Open Illustration suits teams that want lightweight, theme-aware editorial artwork and verifiable files inside their own repository.</p>
${fitsHtml}

    <h2 id="alternatives">When another tool fits better</h2>
    <p>Choose one of these alternatives when its catalog size, authoring app, or output format matches your needs.</p>
${altHtml}

    <h2 id="specs">Optical sizes, package exports, runtimes, and agent skills</h2>
    <p>Install <code>${escapeHtml(entity.packageName)}</code> from its pinned GitHub tarball (commit <code>${escapeHtml(entity.pinnedCommitShort)}</code>). The package defines ${entity.counts.packageExports} subpath exports with no root export.</p>

    <h3>Optical sizes</h3>
    <div class="table" tabindex="0" role="region" aria-label="Optical sizes specification table">
      <table>
        <caption>The three optical sizes of the Ink Illustration style</caption>
        <thead><tr><th scope="col">Optical size</th><th scope="col">Scenes</th><th scope="col">Frame</th><th scope="col">Typical size option</th><th scope="col">Use</th></tr></thead>
        <tbody>
${sizeRows}
        </tbody>
      </table>
    </div>

    <h3>Package subpath exports</h3>
    <div class="table" tabindex="0" role="region" aria-label="Package subpath exports table">
      <table>
        <caption>Subpath exports in @phil8-li/open-illustration package.json</caption>
        <thead><tr><th scope="col">Subpath</th><th scope="col">Target</th><th scope="col">Runtime</th><th scope="col">Contents</th></tr></thead>
        <tbody>
${exportRows}
        </tbody>
      </table>
    </div>

    <h3>Supported runtimes and integration paths</h3>
    <div class="table" tabindex="0" role="region" aria-label="Supported runtimes table">
      <table>
        <caption>How Open Illustration integrates with HTML, React, email, and AI agents</caption>
        <thead><tr><th scope="col">Environment</th><th scope="col">Integration</th><th scope="col">Animation</th><th scope="col">Notes</th></tr></thead>
        <tbody>
${runtimeRows}
        </tbody>
      </table>
    </div>

    <h3>Bundled AI agent skills</h3>
    <div class="table" tabindex="0" role="region" aria-label="Bundled AI agent skills table">
      <table>
        <caption>Three MIT-licensed Markdown agent skills bundled in Open Illustration</caption>
        <thead><tr><th scope="col">Skill</th><th scope="col">Version</th><th scope="col">Files</th><th scope="col">Scope</th></tr></thead>
        <tbody>
${skillRows}
        </tbody>
      </table>
    </div>

    <h2 id="faq">Questions about Open Illustration</h2>
    <p>Direct answers covering scope, dark mode, the animation engine, installation, licensing, peer comparisons, and contributing.</p>
${faqHtml}
  </article>
</main>

<footer class="footer" data-scheme="black" data-compact>
${compareUtility(home).trimEnd()}
</footer>
<script type="module">
import { initFamily } from "../site/family-motion.js";
initFamily();
const track = () => import("../site/track.js").then((module) => module.initTracking?.()).catch(() => {});
if (document.readyState === "complete") track();
else addEventListener("load", track, { once: true });
</script>
</body>
</html>
`;
}

function buildCompareMd(entity, dateModified) {
  const cols = entity.comparison.columns;
  const lines = [
    "# Compare Open Illustration with peer SVG and animation tools",
    "",
    `> Open Illustration is an open-source SVG illustration library by [${entity.owner.name}](${entity.owner.url}) (Haoyang (Phil) Li, \`${entity.owner.handle}\`) under the MIT License. It ships ${entity.counts.totalDrawings ?? entity.counts.totalScenes} editable monochrome drawings across 2 sets (${entity.counts.totalScenes} looping Ink scenes${entity.counts.quietInkTotal ? ` + ${entity.counts.quietInkTotal} Quiet Ink drawings` : ""}), ${entity.counts.inkPngMasters} PNG masters, lossless topology maps, zero-dependency JS and Swift 5.9+ animation runtimes, optional React 18+ renderers, and ${entity.counts.agentSkills} Markdown agent skills.`,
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
    "## Optical sizes",
    "",
    "| Optical size | Scenes | Frame | Typical `size` | Use |",
    "| --- | --- | --- | --- | --- |",
    ...entity.opticalSizes.map((o) => `| ${o.name} | ${o.count} | ${o.frame} | ${o.tokens} | ${o.use} |`),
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
    { loc: `${entity.url}sets/`, lastmod },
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

function deriveCounts(scenes, manifest, quietItems) {
  const stories = Array.isArray(manifest.stories) ? manifest.stories : [];
  const durs = stories.map((s) => s.duration).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const mid = Math.floor(durs.length / 2);
  const medianDurationMs = durs.length === 0 ? 0 : durs.length % 2 ? durs[mid] : Math.round((durs[mid - 1] + durs[mid]) / 2);
  const derived = {
    totalScenes: scenes.length,
    inkScenes: scenes.length,
    inkMicroSpot: scenes.filter((s) => s.format === "micro-spot").length,
    inkCompact: scenes.filter((s) => s.format === "compact").length,
    inkCanvas: scenes.filter((s) => s.format === "canvas").length,
    inkPngMasters: scenes.length,
    animatedStories: stories.length,
    rung1Stories: stories.filter((s) => s.rung === 1).length,
    rung2Stories: stories.filter((s) => s.rung === 2).length,
    rung3Stories: stories.filter((s) => s.rung === 3).length,
    heldStories: stories.filter((s) => s.holds).length,
    oneShotStories: stories.filter((s) => !s.loop && !s.holds).length,
    loopingStories: stories.filter((s) => s.loop).length,
    timelineBeats: stories.reduce((acc, s) => acc + (s.beats?.length ?? 0), 0),
    minDurationMs: durs[0] ?? 0,
    medianDurationMs,
    maxDurationMs: durs[durs.length - 1] ?? 0,
    topologyMaps: scenes.length,
  };
  if (quietItems.length > 0) {
    derived.quietInkTotal = quietItems.length;
    derived.quietInkPages = quietItems.filter((q) => q.group === "page").length;
    derived.quietInkSheets = quietItems.filter((q) => q.group === "sheet").length;
    derived.quietInkSpots = quietItems.filter((q) => q.group === "spot").length;
    derived.quietInkRemakes = quietItems.filter((q) => q.group === "remake").length;
    derived.totalDrawings = scenes.length + quietItems.length;
  }
  const topoDir = path.join(ROOT, "styles", "ink-illustration", "animation", "topology");
  if (fs.existsSync(topoDir)) {
    const topoFiles = fs.readdirSync(topoDir).filter((f) => f.endsWith(".json")).sort();
    let totalSubpaths = 0;
    let totalIslands = 0;
    for (const f of topoFiles) {
      const t = JSON.parse(fs.readFileSync(path.join(topoDir, f), "utf8"));
      totalSubpaths += t.subpathCount ?? t.subpaths?.length ?? 0;
      totalIslands += t.islandCount ?? t.islands?.length ?? 0;
    }
    derived.topologyMaps = topoFiles.length;
    derived.totalSubpaths = totalSubpaths;
    derived.totalIslands = totalIslands;
  }
  return derived;
}

function expandEntityTokens(value, counts) {
  if (typeof value === "string") {
    return value.replace(/\{\{([a-zA-Z0-9_]+)(?::(comma))?\}\}/g, (_, key, fmt) => {
      if (!Object.prototype.hasOwnProperty.call(counts, key)) {
        throw new Error(`Unknown entity.json count token: {{${key}${fmt ? `:${fmt}` : ""}}}`);
      }
      const raw = counts[key];
      return fmt === "comma" && typeof raw === "number" ? raw.toLocaleString("en-US") : String(raw);
    });
  }
  if (Array.isArray(value)) return value.map((item) => expandEntityTokens(item, counts));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = expandEntityTokens(v, counts);
    return out;
  }
  return value;
}

function run() {
  const rawEntity = JSON.parse(fs.readFileSync(ENTITY_PATH, "utf8"));
  const inkCatalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const quietCatalog = fs.existsSync(QUIET_CATALOG_PATH) ? JSON.parse(fs.readFileSync(QUIET_CATALOG_PATH, "utf8")) : null;
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const rawIndex = fs.readFileSync(INDEX_PATH, "utf8");
  const scenes = collectScenes(inkCatalog, manifest);
  const quietItems = collectQuietInk(quietCatalog);
  const derived = deriveCounts(scenes, manifest, quietItems);

  // Guard against catalog/manifest/topology/entity drift before generating outputs.
  const mismatches = [];
  for (const [key, expected] of Object.entries(derived)) {
    const actual = rawEntity.counts?.[key];
    if (actual !== expected) mismatches.push(`${key}: repo has ${expected}, entity.json has ${actual}`);
  }
  if (mismatches.length) {
    throw new Error(`Count mismatch:\n  - ${mismatches.join("\n  - ")}`);
  }

  const entity = expandEntityTokens(rawEntity, { ...rawEntity.counts, ...derived });
  if (Array.isArray(entity.faq) && entity.tarballUrl) {
    entity.faq = entity.faq.map(({ q, a }) => ({
      q,
      a: String(a).replace(
        /https:\/\/codeload\.github\.com\/phil8-li\/open-illustration\/tar\.gz\/[0-9a-f]{40}/g,
        entity.tarballUrl
      ),
    }));
  }
  const dateModified = entity.updatedDate;

  const nextIndex = injectHomeBlocks(rawIndex, entity, scenes, quietItems, dateModified);
  const indexMd = buildIndexMd(entity, scenes, dateModified, quietItems);
  const setupMd = buildSetupMd(entity, dateModified);
  const compareMd = buildCompareMd(entity, dateModified);
  const outputs = [
    [INDEX_PATH, nextIndex],
    [path.join(ROOT, "index.md"), indexMd],
    [path.join(ROOT, "setup.md"), setupMd],
    [path.join(ROOT, "llms.txt"), buildLlmsTxt(entity)],
    [path.join(ROOT, "llms-full.txt"), buildLlmsFullTxt(entity, dateModified, indexMd, setupMd, compareMd)],
    [path.join(ROOT, "compare", "index.html"), buildCompareHtml(entity, dateModified, nextIndex)],
    [path.join(ROOT, "compare", "index.md"), compareMd],
    [path.join(ROOT, "robots.txt"), buildRobotsTxt(entity)],
    [path.join(ROOT, "sitemap.xml"), buildSitemapXml(entity, dateModified)],
  ];

  for (const [file, content] of outputs) {
    const leftover = content.match(/\{\{[a-zA-Z0-9_:]+\}\}/);
    if (leftover) throw new Error(`Unexpanded token ${leftover[0]} in ${path.relative(ROOT, file)}`);
  }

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
