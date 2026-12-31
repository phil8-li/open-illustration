#!/usr/bin/env node
// Build a self-contained HTML review sheet (and optional rendered PNG) for an illustration set.
//
// Shows:
// - Every picture at real size with ground-gap, ink-height, and centre guide lines, light and dark side-by-side
// - Each page and sheet inside a neutral UI layout with heading, body text, and button
// - All spots in one vertical list beside two lines of 15–16 pt text
// - Paired interface icon beside each picture when specified (pass --icons <dir> to inline SVGs)
//
// Usage:
//   node scripts/set/build-set-sheet.mjs <set-dir-or-name> [options]
//   npm run set:sheet -- quiet-ink
//
// Options:
//   --out <path>       Output HTML path (or directory). Defaults to .local/set-sheets/<set>.html
//   --recipe <path>    Explicit recipe.json path
//   --icons <dir>      Folder containing SVG icons (checked as <dir>/<slug>.svg and <dir>/svg/<slug>.svg)
//   --scan             Scan page/, sheet/, spot/ directly even when catalog.json exists
//   --no-metrics       Skip running checkPicture metrics on each tile
//   --png [path]       Also render a PNG via headless Chrome CDP (falls back to sharp strip if Chrome is absent)
//   --chrome <path>    Explicit Chrome/Chromium binary path for --png
//   --title <text>     Custom page title

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { stopProcess } from "../stop-process.mjs";
import {
  buildRules,
  checkPicture,
  discoverPictures,
  getSharp,
  loadIconPairs,
  loadRecipe,
  resolveIconFile,
  resolveRecipePath,
  resolveSetDir,
} from "./check-set.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const DEFAULT_COPY = {
  "page/welcome": { heading: "Come in, it is ready", body: "Everything here is set up for your first note or project.", action: "Start" },
  "page/signed-out": { heading: "You are signed out", body: "Your things are behind this door. Sign in to pick up where you left off.", action: "Sign in" },
  "page/no-documents": { heading: "No documents yet", body: "The first mark is easy. Start a blank page whenever you are ready.", action: "Write" },
  "page/empty-folder": { heading: "This folder is empty", body: "Put something here to keep related work together in one place.", action: "Add" },
  "page/empty-board": { heading: "Nothing on this board", body: "Work gets a place once you add the first card.", action: "Add a card" },
  "page/no-open-tasks": { heading: "All caught up", body: "Done, you can rest. New tasks will appear here when assigned.", action: "Done" },
  "page/no-notifications": { heading: "No notifications", body: "Quiet for now. We will tell you when something needs your eye.", action: "Close" },
  "page/no-conversations": { heading: "No conversations yet", body: "Someone is listening. Start a thread to share context.", action: "Start one" },
  "page/nothing-shared": { heading: "Nothing shared yet", body: "Better with two. Share an item to collaborate in real time.", action: "Share" },
  "page/no-team": { heading: "No team yet", body: "Bring someone in so you can review and finish work together.", action: "Invite" },
  "page/no-search-result": { heading: "No results found", body: "Not under this one. Try a shorter phrase or clear the search.", action: "Clear search" },
  "page/offline": { heading: "You are offline", body: "The line is cut, and your work is safe. Reconnect to sync changes.", action: "Try again" },
  "page/loading-failed": { heading: "Could not load", body: "Something came off, and we can fix it. Try reloading this view.", action: "Try again" },
  "page/no-access": { heading: "No access", body: "This one is closed for you. Ask an owner if you need to view it.", action: "Ask" },
  "page/nothing-scheduled": { heading: "Nothing scheduled", body: "Give it a day so upcoming work stays visible without clutter.", action: "Schedule" },
  "page/no-files": { heading: "No files yet", body: "They gather here once uploaded or dropped into this space.", action: "Upload" },
};

function esc(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function titleFromSlug(slug) {
  const words = slug.replaceAll(/[-_]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : slug;
}

function scopeSvgForInline(svgText, prefix, width, height) {
  let out = svgText.replace(/<\?xml[\s\S]*?\?>/gi, "").replace(/<!doctype[\s\S]*?>/gi, "").trim();
  // Scope local IDs so multiple inline copies (light/dark, strip/card) never collide.
  const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];
  for (const id of ids) {
    const safe = `${prefix}-${id}`;
    out = out.replaceAll(`id="${id}"`, `id="${safe}"`);
    out = out.replaceAll(`url(#${id})`, `url(#${safe})`);
    out = out.replaceAll(`href="#${id}"`, `href="#${safe}"`);
  }
  out = out.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    const cleaned = attrs
      .replace(/(?<=^|\s)width\s*=\s*["'][^"']*["']/gi, "")
      .replace(/(?<=^|\s)height\s*=\s*["'][^"']*["']/gi, "")
      .replace(/(?<=^|\s)class\s*=\s*["'][^"']*["']/gi, "")
      .trim();
    return `<svg class="art-svg" width="${width}" height="${height}" aria-hidden="true"${cleaned ? " " + cleaned : ""}>`;
  });
  return out;
}

function copyFor(item) {
  const key = `${item.kind}/${item.name}`;
  const preset = DEFAULT_COPY[key];
  const heading = item.title || preset?.heading || titleFromSlug(item.name);
  const body =
    item.description ||
    preset?.body ||
    (item.kind === "spot"
      ? `Short second line describing the ${item.name.replaceAll("-", " ")} action.`
      : item.kind === "sheet"
        ? "One focused step shown above a short how-to description."
        : "Short neutral body copy supporting the heading above.");
  const action = item.action || preset?.action || "Continue";
  return { heading, body, action };
}

function renderIconBadge(pair, iconsDir, uid) {
  if (!pair) return "";
  const slug = pair.icon || pair.fallbackIcon;
  const isFallback = !pair.icon && Boolean(pair.fallbackIcon);
  if (!slug) {
    return `<span class="icon-chip icon-chip--none" title="${esc(pair.note || "No paired icon")}">no icon</span>`;
  }
  const iconFile = resolveIconFile(iconsDir, slug);
  const traits = [];
  if (pair.tailSide) traits.push(`tail:${pair.tailSide}`);
  if (pair.tabSide) traits.push(`tab:${pair.tabSide}`);
  if (pair.facing) traits.push(`facing:${pair.facing}`);
  if (pair.repeatedMarks !== undefined) traits.push(`marks:${pair.repeatedMarks}`);
  const caption = `${slug}${isFallback ? " (nearest)" : ""}${traits.length ? ` · ${traits.join(" ")}` : ""}`;
  if (iconFile) {
    const raw = readFileSync(iconFile, "utf8");
    return `<span class="icon-chip" title="${esc(pair.note || caption)}"><span class="icon-glyph">${scopeSvgForInline(raw, `ic-${uid}`, 20, 20)}</span><span class="icon-label">${esc(caption)}</span></span>`;
  }
  return `<span class="icon-chip icon-chip--missing" title="${esc(pair.note || "Pass --icons <dir> to preview SVG")}">${esc(caption)}</span>`;
}

function renderGuidedFrame(svgText, rule, uid) {
  const [w, h] = rule.frame;
  const [hMin, hMax] = rule.height;
  const [bMin, bMax] = rule.bottom;
  // Top guide band spans the highest allowed ink top (h - bMax - hMax) to lowest (h - bMin - hMin).
  const topHigh = Math.max(0, h - bMax - hMax);
  const topLow = Math.max(topHigh, h - bMin - hMin);
  const groundBandH = Math.max(1, bMax - bMin);
  const topBandH = Math.max(1, topLow - topHigh);
  const centreLeft = w / 2 - rule.centre;
  const centreW = rule.centre * 2;
  return `
    <div class="frame" style="width:${w}px;height:${h}px">
      ${scopeSvgForInline(svgText, uid, w, h)}
      <div class="guides" aria-hidden="true">
        <div class="guide-centre-band" style="left:${centreLeft}px;width:${centreW}px"></div>
        <div class="guide-centre-line"></div>
        <div class="guide-band guide-top" style="top:${topHigh}px;height:${topBandH}px" title="Top ink band (${topHigh.toFixed(1)}–${topLow.toFixed(1)} pt from top)"></div>
        <div class="guide-band guide-ground" style="bottom:${bMin}px;height:${groundBandH}px" title="Ground gap band (${bMin}–${bMax} pt from bottom)"></div>
      </div>
    </div>
  `.trim();
}

function renderMetricLine(check) {
  if (!check || !check.metrics || check.metrics.empty) return "";
  const m = check.metrics;
  const statusClass = check.ok ? "badge--ok" : "badge--miss";
  const statusText = check.ok ? "ok" : `MISS (${check.findings.length})`;
  const gap = m.minGap === null ? "n/a" : `${m.minGap.toFixed(1)}`;
  return `<div class="meta-line"><span class="badge ${statusClass}">${statusText}</span> h ${m.height.toFixed(1)} · bot ${m.bottom.toFixed(1)} · ctr ${m.centre >= 0 ? "+" : ""}${m.centre.toFixed(1)} · ${(m.dark * 100).toFixed(1)}% · s ${m.stroke.toFixed(2)} · #${m.strokes} · gap ${gap}</div>`;
}

export function renderSheetHtml({ recipe, rules, entries, iconsDir, title }) {
  const light = recipe.surfaces?.light?.[0] ?? { ink: "#292620", background: "#fdfbf6" };
  const dark = recipe.surfaces?.dark?.[0] ?? { ink: "#fdfbf6", background: "#292620" };
  const pageTitle = title || `${recipe.name} — Set Sheet`;
  const kindOrder = Object.keys(recipe.kinds);
  let uidCounter = 0;
  const nextUid = () => `u${++uidCounter}`;

  const sections = [];

  for (const kind of kindOrder) {
    const group = entries.filter((e) => e.kind === kind);
    const r = rules[kind];
    if (group.length === 0) {
      sections.push(`<section class="section"><h2>${esc(titleFromSlug(kind))} <span class="sub">${r.w} × ${r.h} pt · 0 pictures</span></h2><p class="empty-note">No ${esc(kind)} SVGs found yet.</p></section>`);
      continue;
    }

    // 1. Real-size strip: light and dark side-by-side with shared ground/top guide lines.
    const stripRows = group
      .map((e) => {
        const iconLight = renderIconBadge(e.iconPair, iconsDir, nextUid());
        const iconDark = renderIconBadge(e.iconPair, iconsDir, nextUid());
        const missList =
          e.check && !e.check.ok
            ? `<ul class="miss-list">${e.check.findings.map((f) => `<li><strong>${esc(f.code)}:</strong> ${esc(f.fix)}</li>`).join("")}</ul>`
            : "";
        return `
          <div class="strip-item">
            <div class="item-head">
              <span class="item-name">${esc(e.name)}</span>
              <span class="item-src">${esc(e.src)}</span>
            </div>
            <div class="pair-row">
              <div class="surface surface--light">
                ${renderGuidedFrame(e.svgText, r, nextUid())}
                ${iconLight}
              </div>
              <div class="surface surface--dark">
                ${renderGuidedFrame(e.svgText, r, nextUid())}
                ${iconDark}
              </div>
            </div>
            ${renderMetricLine(e.check)}
            ${missList}
          </div>
        `;
      })
      .join("\n");

    // 2. Neutral UI layout preview.
    let contextBlock = "";
    if (kind === "page" || kind === "sheet") {
      const cardClass = kind === "sheet" ? "ui-card ui-card--sheet" : "ui-card ui-card--page";
      const cards = group
        .map((e) => {
          const copy = copyFor(e);
          const iconL = renderIconBadge(e.iconPair, iconsDir, nextUid());
          const iconD = renderIconBadge(e.iconPair, iconsDir, nextUid());
          const renderCard = (mode, iconHtml) => `
            <div class="${cardClass} surface surface--${mode}">
              <div class="ui-art">${scopeSvgForInline(e.svgText, nextUid(), r.w, r.h)}</div>
              <h3 class="ui-heading">${esc(copy.heading)}</h3>
              <p class="ui-body">${esc(copy.body)}</p>
              <div class="ui-actions"><span class="ui-btn">${esc(copy.action)}</span></div>
              ${iconHtml ? `<div class="ui-icon-row">${iconHtml}</div>` : ""}
            </div>
          `;
          return `
            <div class="context-pair">
              <div class="context-label">${esc(kind)}/${esc(e.name)}</div>
              <div class="pair-row pair-row--cards">
                ${renderCard("light", iconL)}
                ${renderCard("dark", iconD)}
              </div>
            </div>
          `;
        })
        .join("\n");
      contextBlock = `
        <h3 class="subhead">In neutral ${esc(kind)} layouts (heading should be seen first)</h3>
        <div class="context-grid">${cards}</div>
      `;
    } else if (kind === "spot") {
      const renderList = (mode) => `
        <div class="spot-list surface surface--${mode}">
          ${group
            .map((e) => {
              const copy = copyFor(e);
              const iconHtml = renderIconBadge(e.iconPair, iconsDir, nextUid());
              return `
                <div class="spot-row">
                  <div class="spot-art" style="width:${r.w}px;height:${r.h}px">${scopeSvgForInline(e.svgText, nextUid(), r.w, r.h)}</div>
                  <div class="spot-text">
                    <div class="spot-title">${esc(copy.heading)}</div>
                    <div class="spot-desc">${esc(copy.body)}</div>
                  </div>
                  ${iconHtml ? `<div class="spot-icon">${iconHtml}</div>` : ""}
                </div>
              `;
            })
            .join("\n")}
        </div>
      `;
      contextBlock = `
        <h3 class="subhead">In a vertical list beside 15–16 pt text (none should look larger, darker or weaker)</h3>
        <div class="pair-row pair-row--cards">
          ${renderList("light")}
          ${renderList("dark")}
        </div>
      `;
    }

    sections.push(`
      <section class="section" id="kind-${esc(kind)}">
        <h2>${esc(titleFromSlug(kind))} <span class="sub">${r.w} × ${r.h} pt · h ${r.height[0]}–${r.height[1]} · bottom ${r.bottom[0]}–${r.bottom[1]} · dark ${Math.round(r.dark[0] * 100)}–${Math.round(r.dark[1] * 100)}% · stroke ${r.stroke[0]}–${r.stroke[1]} · ≤${r.strokes} strokes · ${group.length} picture(s)</span></h2>
        <div class="strip-grid strip-grid--${esc(kind)}">${stripRows}</div>
        ${contextBlock}
      </section>
    `);
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<style>
  :root {
    --light-bg: ${light.background};
    --light-ink: ${light.ink};
    --dark-bg: ${dark.background};
    --dark-ink: ${dark.ink};
    --chrome-bg: #f1efe9;
    --chrome-border: #d8d4ca;
    --chrome-muted: #5f5b52;
    --guide-ground: rgba(210, 62, 42, 0.24);
    --guide-top: rgba(34, 118, 210, 0.22);
    --guide-centre: rgba(34, 148, 92, 0.14);
    --guide-line: rgba(34, 148, 92, 0.45);
    --guide-frame: rgba(128, 128, 128, 0.35);
    --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 32px 56px;
    background: var(--chrome-bg);
    color: var(--light-ink);
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.45;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px 24px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--chrome-border);
    margin-bottom: 28px;
  }
  h1 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.01em; }
  h2 { margin: 0 0 14px; font-size: 17px; font-weight: 600; display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; }
  .sub { font-size: 12px; font-weight: 400; color: var(--chrome-muted); font-family: var(--font-mono); }
  .subhead { margin: 24px 0 12px; font-size: 13px; font-weight: 600; color: var(--chrome-muted); text-transform: uppercase; letter-spacing: 0.04em; }
  .controls { display: flex; gap: 16px; align-items: center; font-size: 12px; color: var(--chrome-muted); }
  .legend { display: flex; gap: 10px; align-items: center; }
  .swatch { display: inline-block; width: 10px; height: 10px; border-radius: 2px; vertical-align: -1px; margin-right: 4px; }
  .section { margin-bottom: 40px; }
  .empty-note { color: var(--chrome-muted); font-style: italic; }

  #toggle-guides { position: absolute; opacity: 0; pointer-events: none; }
  .toggle-label { cursor: pointer; user-select: none; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--chrome-border); background: #fff; color: var(--light-ink); font-size: 12px; }
  #toggle-guides:not(:checked) ~ main .guides { display: none; }

  .strip-grid { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
  .strip-item {
    background: #ffffff;
    border: 1px solid var(--chrome-border);
    border-radius: 10px;
    padding: 12px;
  }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 8px; }
  .item-name { font-weight: 600; font-size: 13px; }
  .item-src { font-family: var(--font-mono); font-size: 11px; color: var(--chrome-muted); }

  .pair-row { display: flex; flex-wrap: nowrap; border-radius: 8px; overflow: hidden; border: 1px solid var(--chrome-border); }
  .pair-row--cards { flex-wrap: wrap; }
  .surface { padding: 14px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .surface--light { background: var(--light-bg); color: var(--light-ink); }
  .surface--dark { background: var(--dark-bg); color: var(--dark-ink); }

  .frame { position: relative; flex-shrink: 0; }
  .art-svg { display: block; width: 100%; height: 100%; }
  .guides { position: absolute; inset: 0; pointer-events: none; border: 1px dashed var(--guide-frame); }
  .guide-band { position: absolute; left: 0; right: 0; }
  .guide-ground { background: var(--guide-ground); border-top: 1px solid rgba(210, 62, 42, 0.55); border-bottom: 1px solid rgba(210, 62, 42, 0.55); }
  .guide-top { background: var(--guide-top); border-top: 1px solid rgba(34, 118, 210, 0.55); border-bottom: 1px solid rgba(34, 118, 210, 0.55); }
  .guide-centre-band { position: absolute; top: 0; bottom: 0; background: var(--guide-centre); }
  .guide-centre-line { position: absolute; top: 0; bottom: 0; left: 50%; width: 1px; background: var(--guide-line); }

  .icon-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-family: var(--font-mono);
    opacity: 0.78;
  }
  .icon-glyph { display: inline-flex; width: 20px; height: 20px; }
  .icon-glyph svg { width: 20px; height: 20px; }
  .icon-chip--none, .icon-chip--missing { font-style: italic; opacity: 0.6; }

  .meta-line { margin-top: 8px; font-family: var(--font-mono); font-size: 11px; color: var(--chrome-muted); }
  .badge { display: inline-block; padding: 1px 6px; border-radius: 4px; font-weight: 600; margin-right: 4px; }
  .badge--ok { background: #e2f2e8; color: #195e37; }
  .badge--miss { background: #fbe4e1; color: #8c2318; }
  .miss-list { margin: 6px 0 0; padding-left: 16px; font-size: 11px; color: #8c2318; max-width: 480px; }
  .miss-list li { margin-bottom: 3px; }

  .context-grid { display: flex; flex-wrap: wrap; gap: 18px; }
  .context-pair { display: flex; flex-direction: column; gap: 6px; }
  .context-label { font-family: var(--font-mono); font-size: 11px; color: var(--chrome-muted); }
  .ui-card {
    width: 300px;
    padding: 28px 24px 24px;
    text-align: center;
    gap: 0;
  }
  .ui-card--sheet { width: 272px; padding: 22px 20px 20px; }
  .ui-art { margin-bottom: 14px; }
  .ui-heading { margin: 0 0 6px; font-size: 20px; font-weight: 700; letter-spacing: -0.015em; line-height: 1.2; }
  .ui-card--sheet .ui-heading { font-size: 17px; }
  .ui-body { margin: 0 0 16px; font-size: 14px; line-height: 1.45; opacity: 0.78; max-width: 30ch; }
  .ui-btn {
    display: inline-block;
    padding: 8px 18px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 600;
    background: currentColor;
  }
  .surface--light .ui-btn { color: var(--light-bg); background: var(--light-ink); }
  .surface--dark .ui-btn { color: var(--dark-bg); background: var(--dark-ink); }
  .ui-icon-row { margin-top: 12px; }

  .spot-list { width: 380px; padding: 14px 18px; align-items: stretch; gap: 0; }
  .spot-row {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 0;
    border-bottom: 1px solid rgba(128, 128, 128, 0.2);
  }
  .spot-row:last-child { border-bottom: none; }
  .spot-art { flex-shrink: 0; }
  .spot-text { flex: 1; min-width: 0; }
  .spot-title { font-size: 16px; font-weight: 600; line-height: 1.3; }
  .spot-desc { font-size: 15px; line-height: 1.35; opacity: 0.76; }
  .spot-icon { flex-shrink: 0; }
</style>
</head>
<body>
<input type="checkbox" id="toggle-guides" checked>
<header>
  <div>
    <h1>${esc(pageTitle)}</h1>
    <div class="sub">set: ${esc(recipe.name)} · recipe v${recipe.version} · ${entries.length} picture(s) · light ${light.ink} on ${light.background} · dark ${dark.ink} on ${dark.background}</div>
  </div>
  <div class="controls">
    <div class="legend">
      <span><i class="swatch" style="background:var(--guide-top);border:1px solid rgba(34,118,210,0.55)"></i>top band</span>
      <span><i class="swatch" style="background:var(--guide-ground);border:1px solid rgba(210,62,42,0.55)"></i>ground band</span>
      <span><i class="swatch" style="background:var(--guide-centre);border:1px solid var(--guide-line)"></i>±centre</span>
    </div>
    <label class="toggle-label" for="toggle-guides">Toggle guides</label>
  </div>
</header>
<main>
${sections.join("\n")}
</main>
</body>
</html>
`;
}

function findChrome(explicit) {
  if (explicit && existsSync(explicit)) return explicit;
  if (process.env.CHROME && existsSync(process.env.CHROME)) return process.env.CHROME;
  for (const candidate of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
    if (existsSync(candidate)) return candidate;
  }
  for (const cmd of ["google-chrome", "chromium", "chromium-browser"]) {
    const res = spawnSync("which", [cmd], { encoding: "utf8" });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim();
  }
  return null;
}

async function renderPngViaChrome(chromeBin, htmlPath, pngPath) {
  const url = pathToFileURL(resolve(htmlPath)).href;
  const proc = spawn(
    chromeBin,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--remote-debugging-port=0",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );

  let stderr = "";
  const wsUrl = await new Promise((resolveWs, rejectWs) => {
    const timer = setTimeout(() => rejectWs(new Error("Timed out waiting for headless Chrome DevTools URL")), 15_000);
    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolveWs(m[1]);
      }
    });
    proc.once("exit", (code) => {
      clearTimeout(timer);
      rejectWs(new Error(`Chrome exited early (${code}): ${stderr.slice(0, 300)}`));
    });
  });

  try {
    const port = new URL(wsUrl).port;
    const targetsRes = await fetch(`http://127.0.0.1:${port}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) throw new Error("No page target found in headless Chrome");

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res, { once: true });
      ws.addEventListener("error", rej, { once: true });
    });

    let msgId = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) fn(msg.params);
      }
    });
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        const id = ++msgId;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const onceEvent = (method) =>
      new Promise((res) => {
        const list = listeners.get(method) || [];
        const wrap = (params) => {
          listeners.set(method, (listeners.get(method) || []).filter((f) => f !== wrap));
          res(params);
        };
        list.push(wrap);
        listeners.set(method, list);
      });

    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false,
    });
    const loaded = onceEvent("Page.loadEventFired");
    await send("Page.navigate", { url });
    await loaded;
    const { data } = await send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
      fromSurface: true,
    });
    ws.close();
    mkdirSync(dirname(pngPath), { recursive: true });
    writeFileSync(pngPath, Buffer.from(data, "base64"));
  } finally {
    await stopProcess(proc);
  }
}

async function renderPngViaSharp(recipe, rules, entries, pngPath) {
  const sharp = getSharp();
  const light = recipe.surfaces?.light?.[0] ?? { ink: "#292620", background: "#fdfbf6" };
  const dark = recipe.surfaces?.dark?.[0] ?? { ink: "#fdfbf6", background: "#292620" };
  const pad = 16;
  const rows = [];
  let maxW = 480;
  let totalH = pad;
  for (const e of entries) {
    const r = rules[e.kind];
    const rowW = pad * 3 + r.w * 2;
    if (rowW > maxW) maxW = rowW;
    rows.push({ e, r, y: totalH });
    totalH += r.h + pad;
  }
  const composites = [];
  for (const { e, r, y } of rows) {
    const toBuf = async (ink, bg) => {
      const svg = e.svgText
        .replace(/<\?xml[\s\S]*?\?>/gi, "")
        .replace(/\bcurrentColor\b/gi, ink)
        .replace(/<svg\b([^>]*)>/i, (_, attrs) => {
          const cleaned = attrs
            .replace(/(?<=^|\s)width\s*=\s*["'][^"']*["']/gi, "")
            .replace(/(?<=^|\s)height\s*=\s*["'][^"']*["']/gi, "")
            .trim();
          return `<svg width="${r.w}" height="${r.h}"${cleaned ? " " + cleaned : ""}>`;
        });
      return sharp(Buffer.from(svg), { density: 72, limitInputPixels: false })
        .resize(r.w, r.h, { fit: "fill" })
        .flatten({ background: bg })
        .png()
        .toBuffer();
    };
    composites.push({ input: await toBuf(light.ink, light.background), left: pad, top: y });
    composites.push({ input: await toBuf(dark.ink, dark.background), left: pad * 2 + r.w, top: y });
  }
  mkdirSync(dirname(pngPath), { recursive: true });
  await sharp({
    create: { width: maxW, height: Math.max(totalH, 64), channels: 4, background: { r: 241, g: 239, b: 233, alpha: 1 } },
  })
    .composite(composites)
    .png()
    .toFile(pngPath);
}

export async function buildSetSheet(
  setInput,
  { out = null, recipePath = null, iconsDir = null, scan = false, metrics = true, png = null, chrome = null, title = null } = {}
) {
  const setDir = resolveSetDir(setInput);
  if (!existsSync(setDir)) {
    const err = new Error(`Set directory does not exist: ${setInput}`);
    err.code = "ERR_USAGE";
    throw err;
  }
  const resolvedRecipe = resolveRecipePath(setDir, recipePath);
  const recipe = loadRecipe(resolvedRecipe);
  const rules = buildRules(recipe);
  const iconPairs = loadIconPairs(setDir, recipe);
  const resolvedIconsDir = iconsDir ? resolve(iconsDir) : null;
  const { source, items } = discoverPictures(setDir, recipe, { scan });

  const entries = [];
  for (const item of items) {
    if (!item.exists) continue;
    const svgText = readFileSync(item.file, "utf8");
    const iconPair = iconPairs[`${item.kind}/${item.name}`] ?? (item.icon ? { icon: item.icon } : null);
    const check = metrics
      ? await checkPicture(item.file, rules[item.kind], { svgText, iconPair, iconsDir: resolvedIconsDir })
      : null;
    entries.push({ ...item, svgText, iconPair, check });
  }

  let htmlPath;
  if (!out) {
    htmlPath = resolve(REPO_ROOT, ".local/set-sheets", `${recipe.name}.html`);
  } else {
    const absOut = resolve(out);
    if (existsSync(absOut) && statSync(absOut).isDirectory()) {
      htmlPath = join(absOut, `${recipe.name}.html`);
    } else if (absOut.endsWith(".html") || absOut.endsWith(".htm")) {
      htmlPath = absOut;
    } else {
      htmlPath = join(absOut, `${recipe.name}.html`);
    }
  }

  const html = renderSheetHtml({ recipe, rules, entries, iconsDir: resolvedIconsDir, title });
  mkdirSync(dirname(htmlPath), { recursive: true });
  writeFileSync(htmlPath, html, "utf8");

  let pngPath = null;
  let pngBackend = null;
  if (png) {
    pngPath = png === true ? htmlPath.replace(/\.html?$/i, ".png") : resolve(png);
    const chromeBin = findChrome(chrome);
    if (chromeBin && typeof WebSocket === "function") {
      try {
        await renderPngViaChrome(chromeBin, htmlPath, pngPath);
        pngBackend = "chrome";
      } catch {
        await renderPngViaSharp(recipe, rules, entries, pngPath);
        pngBackend = "sharp";
      }
    } else {
      await renderPngViaSharp(recipe, rules, entries, pngPath);
      pngBackend = "sharp";
    }
  }

  return { set: recipe.name, source, count: entries.length, htmlPath, pngPath, pngBackend };
}

function parseCliArgs(argv) {
  const opts = {
    setInput: null,
    out: null,
    recipePath: null,
    iconsDir: null,
    scan: false,
    metrics: true,
    png: null,
    chrome: null,
    title: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--scan") opts.scan = true;
    else if (arg === "--no-metrics") opts.metrics = false;
    else if (arg === "--out" && argv[i + 1]) opts.out = argv[++i];
    else if (arg === "--recipe" && argv[i + 1]) opts.recipePath = argv[++i];
    else if (arg === "--icons" && argv[i + 1]) opts.iconsDir = argv[++i];
    else if (arg === "--chrome" && argv[i + 1]) opts.chrome = argv[++i];
    else if (arg === "--title" && argv[i + 1]) opts.title = argv[++i];
    else if (arg === "--png") {
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) opts.png = argv[++i];
      else opts.png = true;
    } else if (arg.startsWith("-")) {
      const err = new Error(`Unknown option: ${arg}`);
      err.code = "ERR_USAGE";
      throw err;
    } else if (!opts.setInput) {
      opts.setInput = arg;
    } else {
      const err = new Error(`Unexpected argument: ${arg}`);
      err.code = "ERR_USAGE";
      throw err;
    }
  }
  return opts;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.help || !opts.setInput) {
      console.log(
        "Usage: node scripts/set/build-set-sheet.mjs <set-dir-or-name> [--out <file.html>] [--recipe <path>] [--icons <dir>] [--scan] [--no-metrics] [--png [file.png]] [--chrome <path>] [--title <text>]"
      );
      process.exit(opts.help ? 0 : 2);
    }
    const res = await buildSetSheet(opts.setInput, opts);
    console.log(`Wrote ${res.htmlPath} (${res.count} picture(s), source: ${res.source})`);
    if (res.pngPath) console.log(`Wrote ${res.pngPath} (via ${res.pngBackend})`);
    process.exit(0);
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(err.code === "ERR_USAGE" || err.code === "ERR_INVALID_RECIPE" ? 2 : 1);
  }
}
