#!/usr/bin/env node
/**
 * Zero-dependency static quality gate for the Open Illustration landing page.
 *
 *   node check.mjs --only static
 *
 * Checks:
 * - Head metadata (lang, single title, description, canonical/og:url parity, og:image, icon)
 * - Heading order (single h1, zero skipped heading levels)
 * - DESIGN.md frontmatter token parity against site/styles.css (:root & html[data-theme="dark"])
 * - Zero raw hex literals outside :root and html[data-theme="dark"] in site/styles.css
 * - Banned repo palette hexes (#D97757, #FAF9F5) and forbidden internal strings/paths
 * - Local links, fragments, CSS url() references, and JS imports resolve inside repo root
 * - External target="_blank" links include rel="noopener"
 * - GLSL ES reserved words absent from inline shaders in site/*.js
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
  let current = null;
  for (const rawLine of m[1].split("\n")) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const secMatch = rawLine.match(/^([a-zA-Z0-9_-]+):\s*$/);
    if (secMatch) {
      current = secMatch[1];
      sections[current] = {};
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
  return sections;
}

const html = readUtf8("index.html");
const css = readUtf8("site/styles.css");
const appJs = readUtf8("site/app.js");
const shaderJs = readUtf8("site/shader.js");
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
  // Remove top-level :root { ... } and html[data-theme="dark"] { ... } blocks
  const stripped = clean
    .replace(/(^|\n):root\s*\{[^}]*\}/g, "\n")
    .replace(/(^|\n)html\[data-theme="dark"\]\s*\{[^}]*\}/g, "\n");
  const hexes = stripped.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert(hexes.length === 0, `Raw hex literal(s) outside token blocks: ${[...new Set(hexes)].join(", ")}`);
  return "0 raw hex literals";
});

check("css-banned-patterns", () => {
  const clean = stripCssComments(css);
  assert(!/\b100vw\b/.test(clean), "Forbidden 100vw found in CSS");
  assert(!/\b100vh\b/.test(clean), "Forbidden 100vh found in CSS (use 100svh)");
  assert(!/transition\s*:\s*all\b/i.test(clean), "Forbidden transition: all found in CSS");
  const joined = `${html}\n${css}\n${appJs}\n${shaderJs}`;
  assert(!/#d97757/i.test(joined), "Banned terracotta #D97757 found");
  assert(!/#faf9f5/i.test(joined), "Banned warm ivory #FAF9F5 found");
  return "0 banned viewport/transition/hex patterns";
});

check("design-token-parity", () => {
  const fm = parseDesignFrontmatter(designMd);
  const rootVars = extractCssBlockVars(css, /(?:^|\n):root\s*\{([^}]*)\}/g);
  const darkVars = extractCssBlockVars(css, /(?:^|\n)html\[data-theme="dark"\]\s*\{([^}]*)\}/g);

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
  total += checkGroup("colors-dark", darkVars);
  return `${total} tokens match 1:1`;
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
    "site/shader.js",
    "site/family-shader.js",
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

check("glsl-reserved-words", () => {
  const reserved = new Set([
    "active", "asm", "cast", "class", "common", "enum", "extern", "external",
    "filter", "fixed", "flat", "fvec2", "fvec3", "fvec4", "goto", "half",
    "hvec2", "hvec3", "hvec4", "inline", "input", "interface", "long",
    "namespace", "noinline", "noperspective", "output", "packed", "partition",
    "patch", "public", "resource", "sample", "short", "sizeof", "static",
    "subroutine", "superp", "template", "this", "typedef", "union", "unsigned",
    "using", "volatile",
  ]);
  const siteDir = path.join(ROOT, "site");
  let blocks = 0;
  for (const file of fs.readdirSync(siteDir).filter((f) => f.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(siteDir, file), "utf8");
    for (const m of src.matchAll(/`([\s\S]*?)`/g)) {
      if (/\bvoid\s+main\s*\(/.test(m[1]) && /\b(?:gl_FragColor|gl_Position)\b/.test(m[1])) {
        blocks += 1;
        const clean = m[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
        for (const tok of clean.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g)) {
          assert(!reserved.has(tok[1]), `Reserved GLSL word "${tok[1]}" in site/${file}`);
        }
      }
    }
  }
  assert(blocks >= 1, "No shader blocks found");
  return `${blocks} shader blocks clean`;
});

for (const p of passed) console.log(`PASS  ${p.name} (${p.detail})`);
for (const f of failures) console.error(`FAIL  ${f.name}: ${f.detail}`);
console.log(`\nGATE: ${failures.length === 0 ? "PASS" : "FAIL"} (${passed.length}/${passed.length + failures.length})`);
if (failures.length > 0) process.exit(1);
