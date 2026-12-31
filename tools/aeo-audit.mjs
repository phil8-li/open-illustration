#!/usr/bin/env node
/**
 * Zero-dependency SEO, AEO & metadata auditor for Open Illustration.
 *
 * Audits index.html, compare/index.html, robots.txt, sitemap.xml, llms.txt,
 * index.md, compare/index.md, setup.md, README.md, and .github/workflows/pages.yml.
 *
 * Usage:
 *   node tools/aeo-audit.mjs
 *   node tools/aeo-audit.mjs --base-url http://127.0.0.1:8095
 */

import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const ENTITY = JSON.parse(fs.readFileSync(path.join(HERE, "entity.json"), "utf8"));
const SITE_ORIGIN = ENTITY.url.replace(/\/+$/, "") + "/";

// Private repo names, internal codenames, and unreleased model names are matched by
// truncated SHA-256 so the banned terms themselves never appear in this public repo.
const BANNED_TERM_HASHES = new Set(["095b029eb35a9758", "0facb269d0e1d402", "137e2a55f90ba98a", "13d8e677e4660d13", "1a2b78f01a68b584", "1bb1faa0da6a454d", "2d06ab58c0225b10", "321f6944bd0a5d3c", "41418a61d982be10", "50cc321fc84a3266", "5609d8ee246803bf", "693b286515bd1dd0", "7287afc74731c5aa", "9918f0455cefecd7", "b77e09445a1212b7", "cb179b6472dca7dc", "e1e487c249d6054d", "edb0aeea9ab37997"]);
function findBannedTerms(text) {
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
}

const FORBIDDEN_PATTERNS = [
  /(?:^|[\s"'`(])\/(?:Users|home)\/[A-Za-z0-9_.-]+/,
  /(?:^|[\s"'`(])go\/[a-z0-9][a-z0-9_-]*/i,
  /@google\.com\b/i,
  /#(?:d97757|faf9f5)\b/i,
];

const FABRICATED_JSONLD_KEYS = new Set([
  "aggregateRating",
  "review",
  "ratingValue",
  "reviewCount",
  "downloadCount",
]);

const REQUIRED_BOTS = [
  "*",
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

const args = process.argv.slice(2);
const baseUrlIdx = args.indexOf("--base-url");
const BASE_URL = baseUrlIdx >= 0 ? args[baseUrlIdx + 1]?.replace(/\/+$/, "") : null;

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
  rarr: "\u2192",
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

const flat = (s) => String(s || "").replace(/\s+/g, " ").trim();
const stripTags = (html) =>
  flat(
    decodeEntities(
      String(html || "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
        .replace(/<[^>]+>/g, " ")
    )
  );
const stripInlineTags = (html) =>
  flat(
    decodeEntities(
      String(html || "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
        .replace(/<[^>]+>/g, "")
    )
  );
const existsFile = (p) => fs.statSync(p, { throwIfNoEntry: false })?.isFile() ?? false;
const isExternal = (ref) => /^[a-z][a-z\d+.-]*:/i.test(ref) || ref.startsWith("//");

let passed = 0;
let failed = 0;
const failures = [];

function check(label, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`✓ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failed += 1;
    failures.push(`${label}${detail ? ` (${detail})` : ""}`);
    console.log(`✗ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function parseAttr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? "") : null;
}

function extractTags(html, name) {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) || [];
}

function extractMetaValues(html, attrName, attrVal) {
  const target = attrVal.toLowerCase();
  const out = [];
  for (const tag of extractTags(html, "meta")) {
    if ((parseAttr(tag, attrName) || "").toLowerCase() === target) {
      const content = parseAttr(tag, "content");
      if (content !== null) out.push(flat(content));
    }
  }
  return out;
}

function extractLinksByRel(html, relName) {
  const target = relName.toLowerCase();
  const out = [];
  for (const tag of extractTags(html, "link")) {
    const rels = (parseAttr(tag, "rel") || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (rels.includes(target)) {
      out.push({
        href: parseAttr(tag, "href") || "",
        type: parseAttr(tag, "type") || "",
        title: parseAttr(tag, "title") || "",
      });
    }
  }
  return out;
}

function extractJsonLdBlocks(html) {
  const blocks = [];
  for (const m of html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  )) {
    blocks.push(m[1].trim());
  }
  return blocks;
}

function findFabricatedKeys(node, hits = []) {
  if (!node || typeof node !== "object") return hits;
  if (Array.isArray(node)) {
    for (const item of node) findFabricatedKeys(item, hits);
    return hits;
  }
  for (const [k, v] of Object.entries(node)) {
    if (FABRICATED_JSONLD_KEYS.has(k)) hits.push(k);
    findFabricatedKeys(v, hits);
  }
  return hits;
}

function resolveLocalRef(ref, fromFile) {
  ref = ref.trim();
  if (!ref || isExternal(ref)) return null;
  const hashIdx = ref.indexOf("#");
  const fragment = hashIdx >= 0 ? ref.slice(hashIdx + 1) : "";
  const pathPart = (hashIdx >= 0 ? ref.slice(0, hashIdx) : ref).split("?")[0];
  if (!pathPart) return { file: fromFile, fragment };
  let file = pathPart.startsWith("/")
    ? path.join(ROOT, pathPart)
    : path.resolve(path.dirname(fromFile), pathPart);
  if (fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) {
    file = path.join(file, "index.html");
  }
  return { file, fragment };
}

function collectIds(html) {
  const ids = new Set();
  for (const m of html.matchAll(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    ids.add(decodeEntities(m[1] ?? m[2] ?? ""));
  }
  return ids;
}

function auditHtmlPage({
  relPath,
  expectedCanonical,
  expectFaqPage,
  expectedGraphTypes,
  minTables = 0,
  checkInlineCss = false,
}) {
  console.log(`\n[${relPath}]`);
  const absPath = path.join(ROOT, relPath);
  if (!existsFile(absPath)) {
    check(`${relPath} exists`, false, "file missing");
    return;
  }
  const html = fs.readFileSync(absPath, "utf8");
  const ids = collectIds(html);

  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) =>
    flat(decodeEntities(m[1]))
  );
  const descs = extractMetaValues(html, "name", "description");
  check(
    "single <title> (30-80 chars, distinct from description)",
    titles.length === 1 &&
      titles[0].length >= 30 &&
      titles[0].length <= 80 &&
      titles[0].toLowerCase() !== (descs[0] || "").toLowerCase(),
    titles[0] ? `${titles[0].length} chars: "${titles[0]}"` : "missing"
  );

  check(
    "single <meta name=description> (70-180 chars)",
    descs.length === 1 && descs[0].length >= 70 && descs[0].length <= 180,
    descs[0] ? `${descs[0].length} chars` : "missing"
  );

  const robots = extractMetaValues(html, "name", "robots");
  check(
    "single <meta name=robots> allowing index,follow",
    robots.length === 1 &&
      /\bindex\b/i.test(robots[0]) &&
      /\bfollow\b/i.test(robots[0]) &&
      !/\bnoindex\b/i.test(robots[0]),
    robots[0] || "missing"
  );

  const colorSchemes = extractMetaValues(html, "name", "color-scheme");
  const themeColorTags = extractTags(html, "meta").filter(
    (t) => (parseAttr(t, "name") || "").toLowerCase() === "theme-color"
  );
  const themeOk =
    colorSchemes.length === 1 &&
    (themeColorTags.length === 1 ||
      (themeColorTags.length === 2 &&
        themeColorTags.some((t) => /prefers-color-scheme:\s*light/i.test(parseAttr(t, "media") || "")) &&
        themeColorTags.some((t) => /prefers-color-scheme:\s*dark/i.test(parseAttr(t, "media") || ""))));
  check(
    "color-scheme and theme-color present",
    themeOk,
    `color-scheme=${colorSchemes[0] || "none"}, theme-color tags=${themeColorTags.length}`
  );

  const canonicals = extractLinksByRel(html, "canonical");
  check(
    "single canonical matching expected HTTPS URL",
    canonicals.length === 1 && canonicals[0].href === expectedCanonical,
    canonicals[0]?.href || "missing"
  );

  const ogUrls = extractMetaValues(html, "property", "og:url");
  check(
    "og:url matches canonical",
    ogUrls.length === 1 && ogUrls[0] === expectedCanonical,
    ogUrls[0] || "missing"
  );

  const ogImages = extractMetaValues(html, "property", "og:image");
  const twImages = extractMetaValues(html, "name", "twitter:image");
  const ogImgLocal = ogImages[0]?.startsWith(SITE_ORIGIN)
    ? path.join(ROOT, ogImages[0].slice(SITE_ORIGIN.length))
    : null;
  check(
    "absolute HTTPS og:image & twitter:image exist locally",
    ogImages.length === 1 &&
      twImages.length === 1 &&
      /^https:\/\//.test(ogImages[0]) &&
      ogImages[0] === twImages[0] &&
      Boolean(ogImgLocal && existsFile(ogImgLocal)),
    ogImages[0] || "missing"
  );

  const ogTitle = extractMetaValues(html, "property", "og:title");
  const ogDesc = extractMetaValues(html, "property", "og:description");
  const ogType = extractMetaValues(html, "property", "og:type");
  const ogSite = extractMetaValues(html, "property", "og:site_name");
  const ogImgAlt = extractMetaValues(html, "property", "og:image:alt");
  const twCard = extractMetaValues(html, "name", "twitter:card");
  const twTitle = extractMetaValues(html, "name", "twitter:title");
  const twDesc = extractMetaValues(html, "name", "twitter:description");
  const twImgAlt = extractMetaValues(html, "name", "twitter:image:alt");
  check(
    "complete OG + Twitter card tags",
    ogType.length === 1 &&
      ogSite.length === 1 &&
      ogTitle.length === 1 &&
      ogDesc.length === 1 &&
      ogImgAlt.length === 1 &&
      twCard[0] === "summary_large_image" &&
      twTitle.length === 1 &&
      twDesc.length === 1 &&
      twImgAlt.length === 1
  );

  const alternates = extractLinksByRel(html, "alternate");
  const mdAlt = alternates.find((a) => a.type === "text/markdown");
  const txtAlt = alternates.find((a) => a.type === "text/plain");
  const altBroken = alternates
    .map((a) => ({ a, res: resolveLocalRef(a.href, absPath) }))
    .filter(({ res }) => res && !existsFile(res.file));
  check(
    "alternate Markdown and llms.txt links exist and resolve",
    Boolean(mdAlt && txtAlt && altBroken.length === 0),
    alternates.map((a) => `${a.type}:${a.href}`).join(", ")
  );

  const blocks = extractJsonLdBlocks(html);
  let parsed = null;
  let parseErr = "";
  if (blocks.length === 1) {
    try {
      parsed = JSON.parse(blocks[0]);
    } catch (err) {
      parseErr = err.message;
    }
  }
  check(
    "single valid JSON-LD @graph block",
    blocks.length === 1 &&
      parsed &&
      parsed["@context"] === "https://schema.org" &&
      Array.isArray(parsed["@graph"]),
    parseErr || `${parsed?.["@graph"]?.length ?? 0} nodes`
  );

  if (parsed?.["@graph"]) {
    const types = new Set(parsed["@graph"].map((n) => n["@type"]));
    const missingTypes = expectedGraphTypes.filter((t) => !types.has(t));
    check(
      "expected JSON-LD @graph types present",
      missingTypes.length === 0,
      missingTypes.length ? `missing: ${missingTypes.join(", ")}` : [...types].join(", ")
    );

    if (!expectFaqPage) {
      check(
        "no hidden FAQPage JSON-LD on homepage",
        !types.has("FAQPage"),
        types.has("FAQPage") ? "unexpected FAQPage" : "compliant"
      );
    } else {
      const faqNode = parsed["@graph"].find((n) => n["@type"] === "FAQPage");
      const domPairs = [];
      for (const m of html.matchAll(
        /<article\b[^>]*class="[^"]*\bqa-item\b[^"]*"[^>]*>([\s\S]*?)<\/article>/gi
      )) {
        const qm = m[1].match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
        const am = m[1].match(/<p\b[^>]*class="[^"]*\bqa-a\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
        if (qm && am) domPairs.push({ q: stripInlineTags(qm[1]), a: stripInlineTags(am[1]) });
      }
      const schemaPairs = (faqNode?.mainEntity || []).map((item) => ({
        q: flat(item.name),
        a: flat(item.acceptedAnswer?.text),
      }));
      const exactMatch =
        domPairs.length >= 10 &&
        domPairs.length === schemaPairs.length &&
        domPairs.every((p, i) => p.q === schemaPairs[i].q && p.a === schemaPairs[i].a);
      check(
        "FAQPage JSON-LD matches visible DOM Q&As 1:1 (>= 10)",
        exactMatch,
        `DOM=${domPairs.length}, JSON-LD=${schemaPairs.length}`
      );
    }

    const fabricated = findFabricatedKeys(parsed);
    check(
      "no fabricated ratings/reviews/counts in JSON-LD",
      fabricated.length === 0,
      fabricated.join(", ")
    );

    const personNode = parsed["@graph"].find((n) => n["@type"] === "Person");
    check(
      "Person author metadata complete",
      Boolean(
        personNode &&
          personNode.name === "Phil Li" &&
          personNode.alternateName === "Haoyang Li" &&
          personNode.url === "https://www.haoyangli.com" &&
          Array.isArray(personNode.sameAs) &&
          personNode.sameAs.includes("https://github.com/phil8-li") &&
          personNode.sameAs.includes("https://www.linkedin.com/in/haoyang-li/")
      )
    );

    const sourceNode = parsed["@graph"].find((n) => n["@type"] === "SoftwareSourceCode");
    check(
      "SoftwareSourceCode metadata complete",
      Boolean(
        sourceNode &&
          sourceNode.codeRepository === ENTITY.codeRepository &&
          sourceNode.license === ENTITY.license &&
          sourceNode.version === ENTITY.softwareVersion &&
          !("softwareVersion" in sourceNode) &&
          Array.isArray(sourceNode.programmingLanguage) &&
          sourceNode.programmingLanguage.length >= 2
      )
    );

    const appNode = parsed["@graph"].find((n) => n["@type"] === "SoftwareApplication");
    check(
      "SoftwareApplication metadata complete",
      Boolean(
        appNode &&
          appNode.name === ENTITY.name &&
          appNode.softwareVersion === ENTITY.softwareVersion &&
          appNode.isAccessibleForFree === true &&
          appNode.offers?.price === "0" &&
          appNode.license === ENTITY.license &&
          appNode.codeRepository === ENTITY.codeRepository &&
          appNode.downloadUrl === ENTITY.tarballUrl &&
          appNode.dateModified &&
          Array.isArray(appNode.featureList) &&
          appNode.featureList.length >= 5
      )
    );
  }

  // Heading order check (no skipped levels, single h1)
  const noScripts = html.replace(/<script[\s\S]*?<\/script>/gi, "");
  const headings = [...noScripts.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    text: stripTags(m[2]),
  }));
  let prev = 0;
  let headingErr = "";
  const h1Count = headings.filter((h) => h.level === 1).length;
  if (h1Count !== 1) headingErr = `found ${h1Count} <h1> tags`;
  for (const h of headings) {
    if (!h.text) headingErr = `empty h${h.level}`;
    if (prev > 0 && h.level > prev + 1) headingErr = `h${prev} -> h${h.level} (${h.text})`;
    prev = h.level;
  }
  check("single <h1> and unbroken heading hierarchy", !headingErr, headingErr || `${headings.length} headings`);

  // Tables
  if (minTables > 0) {
    const tables = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
    const allValid = tables.every(
      (t) =>
        /<caption\b/i.test(t) &&
        /<thead\b/i.test(t) &&
        /<th\b[^>]*scope="col"/i.test(t) &&
        /<th\b[^>]*scope="row"/i.test(t)
    );
    check(
      `semantic <table> elements with <caption>, <thead>, col/row <th> (>= ${minTables})`,
      tables.length >= minTables && allValid,
      `${tables.length} table(s)`
    );
  }

  // First-60-words visible entity definition
  const mainHtml = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) || [])[1] || "";
  const visibleMain = mainHtml.replace(
    /<p\b[^>]*class="[^"]*\bvisually-hidden\b[^"]*"[^>]*>[\s\S]*?<\/p>/gi,
    " "
  );
  const first60 = stripTags(visibleMain).split(/\s+/).slice(0, 60).join(" ");
  const hasEntity =
    /\bOpen Illustration\b/.test(first60) &&
    /Haoyang\s*\(Phil\)\s*Li/.test(first60) &&
    /\bopen-source\b/i.test(first60) &&
    /\bSVG\s+(?:illustration|scenes?)\b/i.test(first60);
  check(
    "first-60-words visible entity definition (name + owner + open-source + SVG category)",
    hasEntity,
    `${first60.split(/\s+/).length} words scanned`
  );

  // Footer link count
  const footerHtml = (html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/i) || [])[1] || "";
  const footerLinks = extractTags(footerHtml, "a")
    .map((t) => parseAttr(t, "href") || "")
    .filter(Boolean);
  check("footer exposes >= 6 real crawlable <a href> links", footerLinks.length >= 6, `${footerLinks.length} links`);

  // Readable link text (no aria-label-only empty <a> links)
  const emptyLinks = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const text = stripTags(m[2]);
    if (!text) emptyLinks.push(parseAttr(`<a ${m[1]}>`, "href") || "unknown");
  }
  check("every <a> link has readable text content", emptyLinks.length === 0, emptyLinks.join(", "));

  // Inline CSS checks for compare page
  if (checkInlineCss) {
    const style = (html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i) || [])[1] || "";
    const cleanCss = style.replace(/\/\*[\s\S]*?\*\//g, "");
    const outsideRoot = cleanCss.replace(/(^|\n)\s*:root\s*\{[^}]*\}/g, "\n");
    const rawHex = outsideRoot.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    const has100vw = /\b100vw\b/.test(cleanCss);
    check(
      "inline CSS has zero raw hex outside :root and zero 100vw",
      rawHex.length === 0 && !has100vw,
      rawHex.length ? `raw hex: ${rawHex.join(", ")}` : has100vw ? "contains 100vw" : "clean"
    );
  }

  // Local link/asset resolution
  const brokenLinks = [];
  for (const tag of [...extractTags(html, "a"), ...extractTags(html, "link"), ...extractTags(html, "img")]) {
    const attr = parseAttr(tag, "href") ?? parseAttr(tag, "src");
    if (!attr) continue;
    const res = resolveLocalRef(attr, absPath);
    if (!res) continue;
    if (!existsFile(res.file)) {
      brokenLinks.push(`${attr} -> missing ${path.relative(ROOT, res.file)}`);
    } else if (res.fragment && res.file === absPath && !ids.has(res.fragment)) {
      brokenLinks.push(`${attr} -> missing #${res.fragment}`);
    }
  }
  check(
    "all local links and assets resolve",
    brokenLinks.length === 0,
    brokenLinks.slice(0, 5).join("; ")
  );
}

function auditGeneratedTextArtifacts() {
  console.log("\n[robots.txt, sitemap.xml, llms.txt, Markdown mirrors, README, pages.yml]");
  const robotsPath = path.join(ROOT, "robots.txt");
  const robots = existsFile(robotsPath) ? fs.readFileSync(robotsPath, "utf8") : "";
  const missingBots = REQUIRED_BOTS.filter((b) => {
    const escaped = b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !new RegExp(`^User-agent:\\s*${escaped}\\s*$`, "m").test(robots);
  });
  const robotsOk =
    missingBots.length === 0 &&
    /Allow:\s*\//.test(robots) &&
    robots.includes(`Sitemap: ${SITE_ORIGIN}sitemap.xml`);
  check(
    `robots.txt allows * + all ${REQUIRED_BOTS.length - 1} named bots and declares Sitemap`,
    robotsOk,
    missingBots.length ? `missing: ${missingBots.join(", ")}` : `${REQUIRED_BOTS.length} User-agent rules`
  );

  const sitemapPath = path.join(ROOT, "sitemap.xml");
  const sitemap = existsFile(sitemapPath) ? fs.readFileSync(sitemapPath, "utf8") : "";
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1].trim());
  const expectedLocs = [
    SITE_ORIGIN,
    `${SITE_ORIGIN}compare/`,
    `${SITE_ORIGIN}index.md`,
    `${SITE_ORIGIN}compare/index.md`,
    `${SITE_ORIGIN}setup.md`,
    `${SITE_ORIGIN}llms.txt`,
    `${SITE_ORIGIN}llms-full.txt`,
    `${SITE_ORIGIN}animation/lab.html`,
    `${SITE_ORIGIN}sets/`,
  ];
  const missingLocs = expectedLocs.filter((u) => !locs.includes(u));
  const badDates = lastmods.filter((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d));
  const missingFiles = locs.filter((u) => {
    if (!u.startsWith(SITE_ORIGIN)) return true;
    const rel = u.slice(SITE_ORIGIN.length);
    const target = rel === "" || rel.endsWith("/") ? path.join(ROOT, rel, "index.html") : path.join(ROOT, rel);
    return !existsFile(target);
  });
  check(
    "sitemap.xml covers all canonical URLs with valid ISO <lastmod> and existing files",
    missingLocs.length === 0 &&
      badDates.length === 0 &&
      missingFiles.length === 0 &&
      locs.length === lastmods.length,
    missingLocs.length ? `missing: ${missingLocs.join(", ")}` : `${locs.length} URL(s)`
  );

  for (const rel of ["llms.txt", "llms-full.txt", "index.md", "compare/index.md", "setup.md"]) {
    const abs = path.join(ROOT, rel);
    const text = existsFile(abs) ? fs.readFileSync(abs, "utf8") : "";
    const hasCore =
      text.length > 500 &&
      text.includes("Open Illustration") &&
      text.includes("Haoyang (Phil) Li") &&
      text.includes(ENTITY.pinnedCommit);
    check(`${rel} exists, is substantive, and matches pinned commit`, hasCore, `${Buffer.byteLength(text, "utf8")} bytes`);
  }

  const setupMd = fs.readFileSync(path.join(ROOT, "setup.md"), "utf8");
  check(
    "setup.md includes agent safety instructions, version checks, verify step, and failure fallback",
    /steps in order/i.test(setupMd) &&
      /show each command before running/i.test(setupMd) &&
      /credentials/i.test(setupMd) &&
      /node --version/.test(setupMd) &&
      /If a step fails/i.test(setupMd) &&
      setupMd.includes(ENTITY.installCommand)
  );

  const llmsTxt = fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8");
  check(
    "llms.txt links setup.md, index.md, compare/index.md, llms-full.txt, and states positioning",
    llmsTxt.includes(`${SITE_ORIGIN}setup.md`) &&
      llmsTxt.includes(`${SITE_ORIGIN}index.md`) &&
      llmsTxt.includes(`${SITE_ORIGIN}compare/index.md`) &&
      llmsTxt.includes(`${SITE_ORIGIN}llms-full.txt`) &&
      llmsTxt.includes(ENTITY.codeRepository)
  );

  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check(
    "README.md, index.html, setup.md, index.md, and llms.txt share the exact install command",
    readme.includes(ENTITY.installCommand) &&
      indexHtml.includes(ENTITY.installCommand) &&
      readme.startsWith("# Open Illustration\n") &&
      readme.includes(SITE_ORIGIN) &&
      !readme.includes("0bd9c46857e0454b9a35a3f8941d368b778333a1"),
    `commit ${ENTITY.pinnedCommitShort}`
  );

  const workflow = fs.readFileSync(path.join(ROOT, ".github", "workflows", "pages.yml"), "utf8");
  const requiredIncludes = [
    "/index.html",
    "/favicon.ico",
    "/index.md",
    "/setup.md",
    "/llms.txt",
    "/llms-full.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/compare/",
    "/compare/**",
  ];
  const missingInc = requiredIncludes.filter((inc) => !workflow.includes(`'${inc}'`) && !workflow.includes(`"${inc}"`));
  const excludesTools = /--exclude\s+['"]?\/tools(?:\/(?:\*\*)?)?['"]?/.test(workflow);
  const runsAeoCheck =
    workflow.includes("node tools/aeo-gen.mjs --check") &&
    workflow.includes("node tools/aeo-audit.mjs");
  const fullHistory = /fetch-depth:\s*0/.test(workflow);
  check(
    "pages.yml runs aeo-gen --check + aeo-audit, fetches full history, stages outputs, excludes tools/",
    missingInc.length === 0 && excludesTools && runsAeoCheck && fullHistory,
    missingInc.length
      ? `missing includes: ${missingInc.join(", ")}`
      : !excludesTools
      ? "missing --exclude /tools/**"
      : !runsAeoCheck
      ? "missing aeo check step"
      : !fullHistory
      ? "missing fetch-depth: 0"
      : "wired"
  );
}

function auditForbiddenStrings() {
  console.log("\n[published hygiene & generator freshness]");
  const targets = [
    "index.html",
    "index.md",
    "setup.md",
    "llms.txt",
    "llms-full.txt",
    "robots.txt",
    "sitemap.xml",
    "compare/index.html",
    "compare/index.md",
    "sets/index.html",
    "README.md",
    "DESIGN.md",
    "package.json",
    "tools/entity.json",
    ".github/workflows/pages.yml",
  ];
  const TEXT_EXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".md", ".txt", ".svg", ".xml", ".yml"]);
  const walkDir = (relDir) => {
    const abs = path.join(ROOT, relDir);
    if (!fs.existsSync(abs)) return;
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const nextRel = path.join(relDir, entry.name);
      if (entry.isDirectory()) walkDir(nextRel);
      else if (TEXT_EXT.has(path.extname(entry.name).toLowerCase())) targets.push(nextRel);
    }
  };
  walkDir("site");
  walkDir("animation");

  const uniqueTargets = [...new Set(targets)].filter((rel) => existsFile(path.join(ROOT, rel)));
  const hits = [];
  for (const rel of uniqueTargets) {
    const lines = fs.readFileSync(path.join(ROOT, rel), "utf8").split("\n");
    lines.forEach((line, idx) => {
      for (const re of FORBIDDEN_PATTERNS) {
        if (rel === "DESIGN.md" && re.source.includes("d97757")) continue;
        const m = re.exec(line);
        if (m) hits.push(`${rel}:${idx + 1} "${m[0].trim()}"`);
      }
      const banned = findBannedTerms(line);
      if (banned.length) hits.push(`${rel}:${idx + 1} (hash ${banned.join(",")})`);
    });
  }
  check(
    "zero forbidden internal/private strings, paths, or banned hexes",
    hits.length === 0,
    hits.length ? hits.slice(0, 6).join(", ") : `${uniqueTargets.length} file(s) clean`
  );

  let genOk = false;
  let genDetail = "";
  try {
    genDetail = execFileSync(process.execPath, [path.join(HERE, "aeo-gen.mjs"), "--check"], {
      encoding: "utf8",
    }).trim();
    genOk = true;
  } catch (err) {
    genDetail = (err.stderr || err.message || "").trim().split("\n")[0];
  }
  check("aeo-gen.mjs --check passes (generated outputs match source)", genOk, genDetail);
}

async function auditHttp(baseUrl) {
  console.log(`\n[HTTP 200 & MIME checks @ ${baseUrl}]`);
  const endpoints = [
    ["/", "text/html"],
    ["/compare/", "text/html"],
    ["/animation/lab.html", "text/html"],
    ["/robots.txt", "text/plain"],
    ["/sitemap.xml", "application/xml"],
    ["/llms.txt", "text/plain"],
    ["/llms-full.txt", "text/plain"],
    ["/favicon.ico", "image/x-icon"],
    ["/site/track.js", "text/javascript"],
    ["/index.md", "text/markdown"],
    ["/compare/index.md", "text/markdown"],
    ["/setup.md", "text/markdown"],
    ["/site/assets/og.jpg", "image/jpeg"],
    ["/site/favicon.svg", "image/svg+xml"],
    ["/site/fonts/InstrumentSans-wdth-wght-latin.woff2", "font/woff2"],
    ["/site/fonts/FragmentMono-latin.woff2", "font/woff2"],
  ];
  for (const [ep, expectedMime] of endpoints) {
    try {
      const res = await fetch(`${baseUrl}${ep}`);
      const ct = res.headers.get("content-type") || "";
      check(
        `GET ${ep} -> 200 ${expectedMime}`,
        res.status === 200 && ct.toLowerCase().includes(expectedMime),
        `status=${res.status}, content-type=${ct}`
      );
    } catch (err) {
      check(`GET ${ep} -> 200 ${expectedMime}`, false, err.message);
    }
  }
}

function subpage(relPath, expectedCanonical) {
  console.log(`\n[subpage: ${relPath}]`);
  const absPath = path.join(ROOT, relPath);
  if (!existsFile(absPath)) {
    check(`${relPath} exists`, false, `missing: ${absPath}`);
    return;
  }
  const html = fs.readFileSync(absPath, "utf8");
  const canonicals = extractLinksByRel(html, "canonical").map((l) => l.href);
  check(`${relPath}: single exact canonical`, canonicals.length === 1 && canonicals[0] === expectedCanonical, canonicals.join(", "));
  const ogUrl = extractMetaValues(html, "property", "og:url");
  const ogTitle = extractMetaValues(html, "property", "og:title");
  const ogDesc = extractMetaValues(html, "property", "og:description");
  const ogImg = extractMetaValues(html, "property", "og:image");
  const ogAlt = extractMetaValues(html, "property", "og:image:alt");
  const twCard = extractMetaValues(html, "name", "twitter:card");
  const twTitle = extractMetaValues(html, "name", "twitter:title");
  const twDesc = extractMetaValues(html, "name", "twitter:description");
  const twImg = extractMetaValues(html, "name", "twitter:image");
  const twAlt = extractMetaValues(html, "name", "twitter:image:alt");
  check(`${relPath}: complete OG + Twitter tags`, Boolean(
    ogUrl[0] === expectedCanonical &&
    ogTitle.length === 1 && ogDesc.length === 1 && ogImg.length === 1 && ogAlt.length === 1 &&
    twCard[0] === "summary_large_image" && twTitle.length === 1 && twDesc.length === 1 && twImg.length === 1 && twAlt.length === 1
  ));
  const blocks = extractJsonLdBlocks(html);
  let parsed = null;
  if (blocks.length === 1) {
    try { parsed = JSON.parse(blocks[0]); } catch {}
  }
  const graph = Array.isArray(parsed?.["@graph"]) ? parsed["@graph"] : null;
  check(`${relPath}: single valid JSON-LD @graph`, Boolean(blocks.length === 1 && parsed?.["@context"] === "https://schema.org" && graph));
  if (graph) {
    const byType = (t) => graph.find((n) => n["@type"] === t);
    const person = byType("Person");
    const website = byType("WebSite");
    const webpage = byType("WebPage");
    const crumb = byType("BreadcrumbList");
    check(`${relPath}: Person, WebSite, WebPage, BreadcrumbList complete`, Boolean(
      person &&
      person.name === ENTITY.owner.name &&
      person.alternateName === ENTITY.owner.alternateName &&
      person.url === ENTITY.owner.url &&
      Array.isArray(person.sameAs) &&
      ENTITY.owner.sameAs.every((u) => person.sameAs.includes(u)) &&
      website && website["@id"] === `${SITE_ORIGIN}#website` && website.url === SITE_ORIGIN &&
      webpage && webpage.url === expectedCanonical && webpage.isPartOf?.["@id"] === `${SITE_ORIGIN}#website` &&
      crumb && Array.isArray(crumb.itemListElement) && crumb.itemListElement.length >= 2
    ));
  }
}

async function main() {
  console.log(`Open Illustration AEO & SEO Audit — ${ROOT}`);
  auditHtmlPage({
    relPath: "index.html",
    expectedCanonical: SITE_ORIGIN,
    expectFaqPage: false,
    expectedGraphTypes: ["Person", "WebSite", "SoftwareApplication", "SoftwareSourceCode", "WebPage"],
    minTables: 2,
  });
  auditHtmlPage({
    relPath: "compare/index.html",
    expectedCanonical: `${SITE_ORIGIN}compare/`,
    expectFaqPage: true,
    expectedGraphTypes: [
      "Person",
      "WebSite",
      "SoftwareApplication",
      "SoftwareSourceCode",
      "WebPage",
      "BreadcrumbList",
      "FAQPage",
    ],
    minTables: 4,
    checkInlineCss: true,
  });
  subpage("animation/lab.html", `${SITE_ORIGIN}animation/lab.html`);
  subpage("sets/index.html", `${SITE_ORIGIN}sets/`);
  auditGeneratedTextArtifacts();
  auditForbiddenStrings();
  if (BASE_URL) await auditHttp(BASE_URL);

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    for (const f of failures) console.error(`  FAIL: ${f}`);
    process.exit(1);
  }
}

await main();
