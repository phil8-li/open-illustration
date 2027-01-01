#!/usr/bin/env node
/**
 * Zero-dependency static quality gate for the Open Illustration landing page.
 *
 *   node check.mjs --only static
 *
 * Checks:
 * - Head metadata (lang, single title, description, canonical/og:url parity, og:image, icon)
 * - Heading order (single h1, zero skipped heading levels)
 * - DESIGN.md archetype metadata (hero_archetype, footer_archetype, closing_device) & token parity
 * - Zero raw hex literals outside :root in site/styles.css
 * - Banned repo palette hexes (#D97757, #FAF9F5) and forbidden internal strings/paths
 * - Local links, fragments, CSS url() references, and JS imports resolve inside repo root
 * - External target="_blank" links include rel="noopener"
 * - Zero orphaned WebGL shader files or canvas shader hosts
 * - The page: one hero, then the drawing brief as the first part of the paper, an empty stage dialog, four facts, one footer row of five scenes, all scenes in the static HTML, both fonts
 * - Core package.json#files untouched
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CANONICAL_BASE = "https://phil8-li.github.io/open-illustration/";

const failures = [];
const passed = [];

function check(name, fn) {
  try {
    const detail = fn();
    passed.push({ name, detail: detail || "ok" });
  } catch (err) {
    failures.push({ name, detail: err.message || String(err) });
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function readUtf8(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function extractCssBlockVars(css, selectorRegex) {
  const clean = stripCssComments(css);
  const vars = {};
  let match;
  while ((match = selectorRegex.exec(clean))) {
    const body = match[1];
    for (const m of body.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g)) {
      vars[m[1]] = m[2].replace(/\s+/g, " ").trim();
    }
  }
  return vars;
}

function parseDesignFrontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  assert(m, "DESIGN.md missing YAML frontmatter");
  const sections = {};
  const scalars = {};
  let current = null;
  for (const rawLine of m[1].split("\n")) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const secMatch = rawLine.match(/^([a-zA-Z0-9_-]+):\s*$/);
    if (secMatch) {
      current = secMatch[1];
      sections[current] = {};
      continue;
    }
    const topScalar = rawLine.match(/^([a-zA-Z0-9_-]+):\s+(.+)$/);
    if (topScalar) {
      current = null;
      let val = topScalar[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      scalars[topScalar[1]] = val.replace(/\s+/g, " ").trim();
      continue;
    }
    const kvMatch = rawLine.match(/^  ([a-zA-Z0-9_-]+):\s*(.+)$/);
    if (kvMatch && current) {
      let val = kvMatch[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      sections[current][kvMatch[1]] = val.replace(/\s+/g, " ").trim();
    }
  }
  return { sections, scalars };
}

const html = readUtf8("index.html");
const css = readUtf8("site/styles.css");
const appJs = readUtf8("site/app.js");
const designMd = readUtf8("DESIGN.md");
const pkg = JSON.parse(readUtf8("package.json"));

check("package-files-untouched", () => {
  const expected = ["animation", "styles", "skills", "dist"];
  assert(JSON.stringify(pkg.files) === JSON.stringify(expected), `package.json#files changed: ${JSON.stringify(pkg.files)}`);
  return expected.join(", ");
});

check("html-head-metadata", () => {
  assert(/<!doctype html>/i.test(html), "Missing <!doctype html>");
  assert(/<html[^>]*\blang="en"/i.test(html), "Missing lang=\"en\"");
  const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/gi)];
  assert(titles.length === 1, `Expected 1 <title>, found ${titles.length}`);
  const desc = [...html.matchAll(/<meta\s+name="description"\s+content="([^"]+)"/gi)];
  assert(desc.length === 1, `Expected 1 meta description, found ${desc.length}`);
  assert(/<meta\s+name="viewport"/i.test(html), "Missing viewport meta");
  assert(!/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?\b/i.test(html), "Viewport caps zoom");
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
  const ogUrl = html.match(/<meta\s+property="og:url"\s+content="([^"]+)"/i)?.[1];
  assert(canonical && ogUrl && canonical === ogUrl, `canonical (${canonical}) != og:url (${ogUrl})`);
  const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
  const twImg = html.match(/<meta\s+name="twitter:image"\s+content="([^"]+)"/i)?.[1];
  assert(ogImg && twImg && ogImg === twImg, "og:image and twitter:image mismatch");
  assert(html.includes("<!-- AEO:JSONLD:START -->") && html.includes("<!-- AEO:JSONLD:END -->"), "Missing AEO JSON-LD markers");
  assert(/<link\s+rel="icon"[^>]+href="\.\/site\/favicon\.svg"/i.test(html), "Missing favicon link");
  return `title=${titles[0][1].length}c desc=${desc[0][1].length}c`;
});

check("heading-order", () => {
  const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, "");
  const headings = [...withoutScripts.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    text: m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
  }));
  const h1s = headings.filter((h) => h.level === 1);
  assert(h1s.length === 1, `Expected 1 <h1>, found ${h1s.length}`);
  let prev = 0;
  for (const h of headings) {
    assert(h.text.length > 0, `Empty <h${h.level}> element`);
    if (prev > 0 && h.level > prev + 1) {
      throw new Error(`Skipped heading level: h${prev} -> h${h.level} ("${h.text}")`);
    }
    prev = h.level;
  }
  return `${headings.length} headings, no skips`;
});

check("no-generic-aria-label", () => {
  const matches = [...html.matchAll(/<(div|span)\b([^>]*)>/gi)];
  const bad = [];
  for (const m of matches) {
    const attrs = m[2];
    if (/\baria-label=/i.test(attrs) && !/\brole=/i.test(attrs)) {
      bad.push(`<${m[1]} ${attrs.trim().slice(0, 60)}>`);
    }
  }
  assert(bad.length === 0, `aria-label on generic element: ${bad.join("; ")}`);
  return "clean";
});

check("no-inline-handlers-and-noopener", () => {
  const inlineHandlers = html.match(/\son(?:click|load|error|change|input|submit)\s*=/gi) || [];
  assert(inlineHandlers.length === 0, `Inline event handlers found: ${inlineHandlers.join(", ")}`);
  const blanks = [...html.matchAll(/<a\b[^>]*\btarget="_blank"[^>]*>/gi)];
  for (const m of blanks) {
    assert(/\brel="[^"]*\bnoopener\b[^"]*"/i.test(m[0]), `target="_blank" missing rel="noopener": ${m[0].slice(0, 80)}`);
  }
  return `${blanks.length} external links checked`;
});

check("css-no-raw-hex-outside-tokens", () => {
  const clean = stripCssComments(css);
  // Remove the top-level :root { ... } block
  const stripped = clean.replace(/(^|\n):root\s*\{[^}]*\}/g, "\n");
  const hexes = stripped.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert(hexes.length === 0, `Raw hex literal(s) outside token blocks: ${[...new Set(hexes)].join(", ")}`);
  return "0 raw hex literals";
});

check("css-banned-patterns", () => {
  const clean = stripCssComments(css);
  assert(!/\b100vw\b/.test(clean), "Forbidden 100vw found in CSS");
  assert(!/\b100vh\b/.test(clean), "Forbidden 100vh found in CSS (use 100svh)");
  assert(!/transition\s*:\s*all\b/i.test(clean), "Forbidden transition: all found in CSS");
  const joined = `${html}\n${css}\n${appJs}`;
  assert(!/#d97757/i.test(joined), "Banned terracotta #D97757 found");
  assert(!/#faf9f5/i.test(joined), "Banned warm ivory #FAF9F5 found");
  return "0 banned viewport/transition/hex patterns";
});

check("design-token-parity", () => {
  const { sections: fm, scalars } = parseDesignFrontmatter(designMd);
  assert(scalars.hero_archetype === "monochrome-print-room", `Expected hero_archetype=monochrome-print-room, got "${scalars.hero_archetype || ""}"`);
  assert(scalars.footer_archetype === "standing-line", `Expected footer_archetype=standing-line, got "${scalars.footer_archetype || ""}"`);
  assert(Boolean(scalars.closing_device), "DESIGN.md missing closing_device");
  const rootVars = extractCssBlockVars(css, /(?:^|\n):root\s*\{([^}]*)\}/g);

  const checkGroup = (sectionName, target) => {
    const entries = Object.entries(fm[sectionName] || {});
    assert(entries.length > 0, `DESIGN.md missing section "${sectionName}"`);
    let count = 0;
    for (const [key, expected] of entries) {
      const cssKey = `--${key}`;
      const actual = target[cssKey];
      assert(actual !== undefined, `DESIGN.md ${sectionName}.${key} missing from CSS (${cssKey})`);
      assert(actual === expected, `Token mismatch ${sectionName}.${key}: DESIGN.md="${expected}" vs CSS="${actual}"`);
      count += 1;
    }
    return count;
  };

  let total = 0;
  total += checkGroup("colors", rootVars);
  total += checkGroup("rounded", rootVars);
  total += checkGroup("spacing", rootVars);
  total += checkGroup("typography", rootVars);
  assert(!fm["colors-dark"] && !/data-theme/.test(css), "The page has one theme: no dark token group");
  return `${total} tokens match 1:1 (${scalars.hero_archetype} + ${scalars.footer_archetype})`;
});

check("local-links-and-refs", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
  if (ogImg && ogImg.startsWith(CANONICAL_BASE)) refs.push(ogImg);
  let checked = 0;
  const allowMissing = new Set();
  for (const raw of refs) {
    if (raw.startsWith("mailto:") || raw.startsWith("data:") || raw.startsWith("javascript:")) continue;
    let ref = raw;
    if (ref.startsWith(CANONICAL_BASE)) {
      ref = "./" + ref.slice(CANONICAL_BASE.length);
    } else if (/^https?:\/\//i.test(ref)) {
      continue;
    }
    const [filePart, frag] = ref.split("#");
    if (!filePart) {
      assert(ids.has(frag), `Missing fragment target #${frag} in index.html`);
      checked += 1;
      continue;
    }
    let target = path.resolve(ROOT, filePart);
    assert(target === ROOT || target.startsWith(ROOT + path.sep), `Ref escapes root: ${raw}`);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, "index.html");
    }
    if (!allowMissing.has(filePart)) {
      assert(fs.existsSync(target), `Missing local target: ${raw} (${path.relative(ROOT, target)})`);
    }
    checked += 1;
  }

  // CSS url() refs
  const cssDir = path.join(ROOT, "site");
  for (const m of stripCssComments(css).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const u = m[1];
    if (u.startsWith("data:") || /^https?:\/\//i.test(u)) continue;
    const target = path.resolve(cssDir, u.split("?")[0]);
    assert(fs.existsSync(target), `Missing CSS url() target: ${u}`);
    checked += 1;
  }

  // Static JS import refs in site/*.js
  for (const file of fs.readdirSync(cssDir).filter((f) => f.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(cssDir, file), "utf8");
    for (const m of src.matchAll(/\bfrom\s+["'](\.[^"']+)["']/g)) {
      const target = path.resolve(cssDir, m[1]);
      assert(fs.existsSync(target), `Missing JS import in site/${file}: ${m[1]}`);
      checked += 1;
    }
  }
  return `${checked} local refs resolved`;
});

check("forbidden-strings-and-paths", () => {
  const files = [
    "index.html",
    "DESIGN.md",
    "site/styles.css",
    "site/app.js",
    "site/stage.js",
    "site/quiet.js",
    "site/chapters.js",
    "site/chapters-data.json",
    "compare/index.html",
    "index.md",
    "setup.md",
    "llms.txt",
    "robots.txt",
    "sitemap.xml",
  ].filter((f) => fs.existsSync(path.join(ROOT, f)));

  // Private repo names, internal codenames, and unreleased model names are matched by
  // truncated SHA-256 so the banned terms themselves never appear in this public repo.
  const BANNED_TERM_HASHES = new Set(["095b029eb35a9758", "0facb269d0e1d402", "137e2a55f90ba98a", "13d8e677e4660d13", "1a2b78f01a68b584", "1bb1faa0da6a454d", "2d06ab58c0225b10", "321f6944bd0a5d3c", "41418a61d982be10", "50cc321fc84a3266", "5609d8ee246803bf", "693b286515bd1dd0", "7287afc74731c5aa", "9918f0455cefecd7", "b77e09445a1212b7", "cb179b6472dca7dc", "e1e487c249d6054d", "edb0aeea9ab37997"]);
  const findBannedTerms = (text) => {
    const h = (t) => crypto.createHash("sha256").update(t).digest("hex").slice(0, 16);
    const hitSet = new Set();
    const checkHash = (t) => { const d = h(t); if (BANNED_TERM_HASHES.has(d)) hitSet.add(d); };
    const raw = String(text).toLowerCase().match(/[a-z0-9]+(?:[.-][a-z0-9]+)*/g) || [];
    for (let i = 0; i < raw.length; i += 1) {
      checkHash(raw[i]);
      if (i + 1 < raw.length) checkHash(`${raw[i]} ${raw[i + 1]}`);
      const sub = raw[i].match(/[a-z0-9]+|[.-]/g) || [];
      for (let j = 0; j < sub.length; j += 2) {
        let acc = sub[j];
        checkHash(acc);
        for (let k = j + 2; k < sub.length && k <= j + 6; k += 2) {
          acc += sub[k - 1] + sub[k];
          checkHash(acc);
        }
      }
    }
    return [...hitSet];
  };
  const patterns = [
    /(?:Users|home)\/[A-Za-z0-9_.-]+/,
    /@google\.com\b/i,
  ];
  const hits = [];
  for (const rel of files) {
    const content = readUtf8(rel);
    for (const re of patterns) {
      const m = content.match(re);
      if (m) hits.push(`${rel}: "${m[0]}"`);
    }
    const banned = findBannedTerms(content);
    if (banned.length) hits.push(`${rel}: banned term hash (${banned.join(", ")})`);
  }
  assert(hits.length === 0, `Forbidden strings/paths: ${hits.join("; ")}`);
  return `${files.length} files clean`;
});

check("page-parts", () => {
  const count = (re) => (html.match(re) || []).length;
  assert(count(/\sdata-hero(?=[\s>])/g) === 1, "Expected data-hero once");
  assert(count(/\sdata-paper(?=[\s>])/g) === 1, "Expected data-paper once");
  assert(count(/\bid="footer-stage"/g) === 1, "Expected #footer-stage once");
  const sections = [...html.matchAll(/<section class="chapter(?: beat)?" id="([^"]+)"/g)].map((m) => m[1]);
  assert(sections.join() === "why,motion,demo,quiet-ink,make,origin,different,start,compatibility", `Unexpected paper sections: ${sections.join(", ")}`);
  assert(count(/\bid="contribute"/g) === 1, "Expected #contribute once");
  // The drawing brief comes directly after the hero, and the stage loads no drawing before somebody opens it.
  assert(/<div class="rise" data-paper>\s*<section class="chapter" id="why"/.test(html), "Expected #why as the first part of the paper");
  assert(/<dialog\b[^>]*\bid="stage"/.test(html) && /<div\b[^>]*\bid="demo-slot"[^>]*><\/div>/.test(html), "Expected dialog#stage with an empty #demo-slot");
  const catalog = JSON.parse(readUtf8("styles/ink-illustration/catalog.json"));
  const quietCatalog = JSON.parse(readUtf8("styles/quiet-ink/catalog.json"));
  const sceneCount = Object.keys(catalog).length;
  const quietCount = Object.keys(quietCatalog).length;
  const tiles = html.match(/<!-- AEO:SCENES:START -->([\s\S]*?)<!-- AEO:SCENES:END -->/)?.[1] || "";
  assert((tiles.match(/<span class="tile-art"><img [^>]*\bsrcset=[^>]*\bloading="lazy"/g) || []).length === sceneCount, `Expected ${sceneCount} lazy tiles with srcset`);
  const quietTiles = html.match(/<!-- AEO:QUIET:START -->([\s\S]*?)<!-- AEO:QUIET:END -->/)?.[1] || "";
  assert((quietTiles.match(/data-quiet="[^"]+"/g) || []).length === quietCount, `Expected ${quietCount} quiet-ink entries in #quiet-ink`);
  const missingQuiet = Object.keys(quietCatalog).filter((name) => !quietTiles.includes(`data-quiet="${name}"`));
  assert(missingQuiet.length === 0, `Quiet Ink entries missing from #quiet-ink: ${missingQuiet.join(", ")}`);
  assert(count(/<span class="figure[ "]/g) === 5, "Expected five scenes in the footer row");
  const facts = html.match(/<ul class="facts" id="facts">([\s\S]*?)<\/ul>/)?.[1].match(/<li\b/g) || [];
  assert(facts.length === 4, `Expected 4 items in #facts, found ${facts.length}`);
  const missing = Object.keys(catalog).filter((name) => !html.includes(`data-value="${name}"`));
  assert(missing.length === 0, `Scenes missing from the demo index: ${missing.join(", ")}`);
  const fonts = fs.readdirSync(path.join(ROOT, "site/fonts")).filter((f) => f.endsWith(".woff2")).sort();
  assert(fonts.join() === "FragmentMono-latin.woff2,InstrumentSans-wdth-wght-latin.woff2", `Unexpected fonts: ${fonts.join(", ")}`);
  assert(!/data-theme-toggle|theme-toggle/.test(html), "Residual theme toggle in index.html");
  return `${sections.length} paper sections, ${sceneCount}+${quietCount} drawings, ${fonts.length} fonts`;
});

check("icon-records", () => {
  const catalog = JSON.parse(readUtf8("styles/quiet-ink/catalog.json"));
  const { pairs } = JSON.parse(readUtf8("styles/quiet-ink/recipe.json")).icons;
  let count = 0;
  for (const [name, scene] of Object.entries(catalog)) {
    const brief = readUtf8(`styles/quiet-ink/briefs/${name}.md`);
    const line = brief.match(/^- \*\*(?:Paired )?icon:\*\* (.+)$/im)?.[1];
    assert(line, `Missing icon record for ${name}`);
    const icon = line.match(/^`([^`]+)`/)?.[1] ?? null;
    // A fallback is the nearest icon, not an agreeing one. Remakes retain their page kind.
    const paired = pairs[`${scene.kind}/${name}`]?.icon ?? null;
    assert(icon === paired && icon === (scene.icon ?? null), `Icon records disagree for ${name}`);
    if (icon) count++;
  }
  const summary = `${count} of ${Object.keys(catalog).length} Quiet Ink briefs name an agreeing icon in`;
  assert(html.includes(summary), "Update the matching icon count in #origin");
  return summary;
});

check("no-orphaned-shaders", () => {
  const siteDir = path.join(ROOT, "site");
  const shaderFiles = fs.readdirSync(siteDir).filter((f) => /shader/i.test(f));
  assert(shaderFiles.length === 0, `Orphaned shader file(s) in site/: ${shaderFiles.join(", ")}`);
  assert(!/data-shader-host|\bhero-shader\b|\bfooter-shader\b/.test(html), "Residual shader host markup in index.html");
  assert(!/\bgetContext\s*\(\s*["'](?:webgl|webgl2|experimental-webgl)["']/.test(appJs), "Unexpected WebGL context in site/app.js");
  return "0 shader files, 0 WebGL hosts";
});

for (const p of passed) console.log(`PASS  ${p.name} (${p.detail})`);
for (const f of failures) console.error(`FAIL  ${f.name}: ${f.detail}`);
console.log(`\nGATE: ${failures.length === 0 ? "PASS" : "FAIL"} (${passed.length}/${passed.length + failures.length})`);
if (failures.length > 0) process.exit(1);
