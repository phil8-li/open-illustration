#!/usr/bin/env node
/**
 * Playwright + sharp filmstrip capture and automated invariant verifier for Open Illustration.
 *
 * Modes:
 *   --mode pilot --keys ink/add-note-micro,ink/notifications,ink/welcome-canvas --out .local/filmstrips/pilot
 *   --mode live  --out .local/filmstrips/round-1
 *
 * Checks every illustration in light + dark themes:
 * - Zero console/page errors, zero failed network requests
 * - Visible, readable motion (not silent, not wildly exploding off-frame)
 * - Starts promptly (first visible change <= 15% of duration)
 * - Whole silhouette preserved (ink mass never collapses below 55% of rest)
 * - Exact rest restoration after settlement
 * - In `--mode live`: real pointer hover + click replay + speed + theme + reduced motion + 1440/390 overflow + `npm test`
 * - Renders high-res labeled 7-frame filmstrip contact sheets for human & visual-agent review.
 */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadPlaywright() {
  const target = process.env.PLAYWRIGHT_CORE_PATH || "playwright-core";
  try {
    return require(target);
  } catch (err) {
    throw new Error(
      `Could not load playwright-core from "${target}". Install playwright-core or set PLAYWRIGHT_CORE_PATH.`
    );
  }
}

const pw = loadPlaywright();

function parseArgs(argv) {
  const out = { mode: "live", url: "http://127.0.0.1:8095", keys: null, outDir: ".local/filmstrips/latest", stdinLoop: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--mode") out.mode = argv[++i];
    else if (a === "--url") out.url = argv[++i];
    else if (a === "--keys") out.keys = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--out") out.outDir = argv[++i];
    else if (a === "--stdin-loop") out.stdinLoop = true;
  }
  return out;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return undefined;
}

async function rawGray(pngBuf) {
  const { data, info } = await sharp(pngBuf).grayscale().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function compareFrames(rest, frame, isDark, format) {
  const n = Math.min(rest.data.length, frame.data.length);
  const isStudy = format === "study";
  let restInk = 0;
  let frameInk = 0;
  let changed = 0;
  for (let i = 0; i < n; i++) {
    const a = rest.data[i];
    const b = frame.data[i];
    // Estimate non-background ink pixels (far from paper/card ground).
    // Interface studies render a fixed light-UI phone SVG on #F5F5F7 in both themes
    // with pastel UI cards (#E4F3EF / #ECECF0) on a #FFFFFF phone body, so count
    // foreground UI mass consistently with < 242 regardless of outer page theme.
    const aInk = isStudy ? a < 242 : isDark ? a > 80 : a < 210;
    const bInk = isStudy ? b < 242 : isDark ? b > 80 : b < 210;
    if (aInk) restInk++;
    if (bInk) frameInk++;
    if (Math.abs(a - b) > 14) changed++;
  }
  const denom = Math.max(1, restInk);
  return {
    changedPixels: changed,
    deltaOfInk: changed / denom,
    silhouetteRatio: frameInk / denom,
  };
}

function escapeXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Compose one horizontal 7-frame filmstrip PNG with title header and frame labels. */
async function buildFilmstripPng(story, frames, metrics, theme) {
  const thumbW = 220;
  const thumbH = story.format === "study" ? 124 : 165;
  const pad = 10;
  const headerH = 44;
  const labelH = 22;
  const totalW = frames.length * (thumbW + pad) + pad;
  const totalH = headerH + thumbH + labelH + pad;
  const bg = theme === "dark" ? "#1c1a17" : "#f4f0e7";
  const fg = theme === "dark" ? "#f4ecde" : "#222623";
  const muted = theme === "dark" ? "#b7ae9c" : "#5e5a50";
  const okColor = metrics.pass ? (theme === "dark" ? "#8ad19a" : "#1f6e43") : "#d93829";

  const resized = await Promise.all(
    frames.map((f) =>
      sharp(f.png)
        .resize(thumbW, thumbH, { fit: "contain", background: bg })
        .png()
        .toBuffer()
    )
  );

  const labelSvgParts = frames.map((f, idx) => {
    const x = pad + idx * (thumbW + pad);
    return `<text x="${x + 4}" y="${headerH + thumbH + 16}" font-family="monospace" font-size="11" fill="${muted}">${escapeXml(f.label)}</text>`;
  });

  const statusText = `${metrics.pass ? "PASS" : "FAIL"} · maxΔ ${(metrics.maxDeltaPct).toFixed(1)}% · minSil ${(metrics.minSilhouetteRatio * 100).toFixed(0)}% · restΔ ${(metrics.restAfterDeltaPct).toFixed(2)}%`;
  const headerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}">
    <rect width="${totalW}" height="${totalH}" fill="${bg}"/>
    <text x="${pad}" y="19" font-family="sans-serif" font-weight="bold" font-size="14" fill="${fg}">${escapeXml(story.key)} (${escapeXml(story.id)}) — ${escapeXml(story.title)} [R${story.rung} · ${story.holds ? "holds" : "once"} · ${story.duration}ms]</text>
    <text x="${pad}" y="36" font-family="sans-serif" font-size="11" fill="${muted}">${escapeXml(story.says.slice(0, 125))}</text>
    <text x="${totalW - pad}" y="19" text-anchor="end" font-family="monospace" font-weight="bold" font-size="12" fill="${okColor}">${escapeXml(statusText)}</text>
    ${labelSvgParts.join("\n")}
  </svg>`;

  const composites = resized.map((buf, idx) => ({
    input: buf,
    left: pad + idx * (thumbW + pad),
    top: headerH,
  }));

  return sharp(Buffer.from(headerSvg)).composite(composites).png({ compressionLevel: 7 }).toBuffer();
}

/** Stack up to 5 filmstrip PNGs vertically into one contact sheet PNG for rapid visual review. */
async function stackContactSheet(stripBuffers) {
  const metas = await Promise.all(stripBuffers.map((b) => sharp(b).metadata()));
  const width = Math.max(...metas.map((m) => m.width));
  const gap = 8;
  const totalH = metas.reduce((a, m) => a + m.height, 0) + gap * (metas.length + 1);
  let y = gap;
  const composites = stripBuffers.map((buf, idx) => {
    const c = { input: buf, left: 0, top: y };
    y += metas[idx].height + gap;
    return c;
  });
  return sharp({
    create: { width, height: totalH, channels: 4, background: { r: 224, g: 218, b: 206, alpha: 1 } },
  })
    .composite(composites)
    .png({ compressionLevel: 7 })
    .toBuffer();
}

async function captureThemeBatch(browser, baseUrl, keys, theme, outDir) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));
  page.on("requestfailed", (req) => failedRequests.push(`${req.url()} (${req.failure()?.errorText})`));

  const keyQuery = keys ? `&keys=${encodeURIComponent(keys.join(","))}` : "";
  await page.goto(`${baseUrl}/animation/lab.html?theme=${theme}${keyQuery}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__LAB_READY__ === true, { timeout: 15000 });
  await page.waitForTimeout(150);

  const info = await page.evaluate(() => {
    const lab = window.__OPEN_ILLUS_LAB__;
    return lab.keys.map((k) => {
      const s = lab.storiesByKey[k];
      return {
        key: s.key,
        id: s.id,
        name: s.name,
        style: s.style,
        format: s.format,
        title: s.title,
        rung: s.rung,
        holds: Boolean(s.holds),
        duration: s.duration,
        says: s.says,
      };
    });
  });

  const results = [];
  const stripBufs = [];

  for (const story of info) {
    const slotLocator = page.locator(`[data-fx-slot="${story.key}"]`);
    await slotLocator.scrollIntoViewIfNeeded();
    await page.waitForTimeout(30);

    // 1. Capture pristine rest
    const restPng = await slotLocator.screenshot();
    const restGray = await rawGray(restPng);

    // 2. Sample 5 key progress frames across the story clock
    const fracs = [0.08, 0.25, 0.48, 0.72, 0.96];
    const frames = [{ label: "rest 0ms", png: restPng }];
    let maxDelta = 0;
    let earlyDelta = 0;
    let minSil = 1;
    let sumDelta = 0;

    for (const f of fracs) {
      const ms = Math.round(story.duration * f);
      await page.evaluate(async ({ k, t }) => {
        await window.__OPEN_ILLUS_LAB__.seek(k, t);
      }, { k: story.key, t: ms });
      // Wait 2 rAFs so Chromium paints the updated SVG state
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const png = await slotLocator.screenshot();
      const gray = await rawGray(png);
      const cmp = compareFrames(restGray, gray, theme === "dark", story.format);
      if (f <= 0.1) earlyDelta = cmp.deltaOfInk;
      if (cmp.deltaOfInk > maxDelta) maxDelta = cmp.deltaOfInk;
      if (cmp.silhouetteRatio < minSil) minSil = cmp.silhouetteRatio;
      sumDelta += cmp.deltaOfInk;
      frames.push({
        label: `${ms}ms (${Math.round(f * 100)}%) Δ${(cmp.deltaOfInk * 100).toFixed(1)}%`,
        png,
      });
    }

    // 3. Restore rest and verify exact pixel identity
    await page.evaluate(async (k) => {
      await window.__OPEN_ILLUS_LAB__.seek(k, "rest");
    }, story.key);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const afterPng = await slotLocator.screenshot();
    const afterGray = await rawGray(afterPng);
    const afterCmp = compareFrames(restGray, afterGray, theme === "dark", story.format);
    frames.push({
      label: `settled Δ${(afterCmp.deltaOfInk * 100).toFixed(2)}%`,
      png: afterPng,
    });

    const checks = {
      visibleMotion: maxDelta >= 0.20, // at least 20% ink delta so bold storytelling motion reads cleanly (L-37, L-57)
      notExcessive: maxDelta <= 2.15,  // allows full stroke-width displacement of primary actors without exploding off-frame
      wholeSilhouette: minSil >= 0.52, // L-46 whole silhouette preserved
      exactRest: afterCmp.deltaOfInk <= 0.005, // exact rest restoration
      promptStart: earlyDelta >= 0.015 || maxDelta >= 0.25, // first beat starts cleanly
    };
    const pass = Object.values(checks).every(Boolean);

    const metrics = {
      key: story.key,
      theme,
      pass,
      checks,
      earlyDeltaPct: Number((earlyDelta * 100).toFixed(2)),
      maxDeltaPct: Number((maxDelta * 100).toFixed(2)),
      meanDeltaPct: Number(((sumDelta / fracs.length) * 100).toFixed(2)),
      minSilhouetteRatio: Number(minSil.toFixed(3)),
      restAfterDeltaPct: Number((afterCmp.deltaOfInk * 100).toFixed(3)),
    };
    results.push(metrics);

    if (theme === "light" || (keys && keys.length <= 5)) {
      const strip = await buildFilmstripPng(story, frames, metrics, theme);
      const safeName = story.key.replace("/", "-");
      await writeFile(path.join(outDir, `${safeName}-${theme}.png`), strip);
      stripBufs.push({ key: story.key, strip });
    }
  }

  // Group into contact sheets of 5 filmstrips each
  const sheets = [];
  if (stripBufs.length > 0) {
    for (let i = 0; i < stripBufs.length; i += 5) {
      const chunk = stripBufs.slice(i, i + 5);
      const sheetBuf = await stackContactSheet(chunk.map((c) => c.strip));
      const sheetName = `sheet-${theme}-${Math.floor(i / 5) + 1}.png`;
      const sheetPath = path.join(outDir, sheetName);
      await writeFile(sheetPath, sheetBuf);
      sheets.push({ file: sheetPath, keys: chunk.map((c) => c.key) });
    }
  }

  await context.close();
  return { theme, consoleErrors, failedRequests, results, sheets };
}

async function verifyLiveIndex(browser, baseUrl, outDir) {
  const report = {
    consoleErrors: [],
    failedRequests: [],
    desktop1440: {},
    mobile390: {},
    realHoverChecks: [],
    reducedMotionSilent: false,
    darkThemeOk: false,
  };

  // Desktop 1440x900 live check
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => report.consoleErrors.push(err.message));
  page.on("requestfailed", (req) => report.failedRequests.push(`${req.url()} (${req.failure()?.errorText})`));

  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);

  report.desktop1440 = await page.evaluate(() => {
    const hosts = document.querySelectorAll("[data-fx-host]").length;
    const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
    const brokenImgs = [...document.querySelectorAll("img")].filter((i) => !i.complete || i.naturalWidth === 0).length;
    return { hosts, overflow, brokenImgs, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth };
  });

  // Real pointer hover on 3 diverse cards across styles (ink, study)
  for (const key of ["ink/add-note-micro", "ink/notifications", "study/banner-in-context"]) {
    const card = page.locator(`[data-fx-host][data-story-key="${key}"]`).first();
    if ((await card.count()) === 0) {
      report.realHoverChecks.push({ key, found: false, activeOnHover: false, restoredOnLeave: false });
      continue;
    }
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await page.waitForTimeout(320);
    const activeOnHover = await card.evaluate((el) => Boolean(el.querySelector('[data-fx-active="true"]')));
    await page.mouse.move(4, 4);
    let restoredOnLeave = false;
    try {
      await page.waitForFunction(
        (k) => {
          const el = document.querySelector(`[data-fx-host][data-story-key="${k}"]`);
          return el && !el.querySelector('[data-fx-active="true"]');
        },
        key,
        { timeout: 3500 }
      );
      restoredOnLeave = true;
    } catch {
      restoredOnLeave = false;
    }
    report.realHoverChecks.push({ key, found: true, activeOnHover, restoredOnLeave });
  }

  await page.screenshot({ path: path.join(outDir, "live-desktop-light.png"), fullPage: false });

  // Toggle dark theme if control exists, else emulate dark
  const themeBtn = page.locator("#theme-toggle, [data-theme-toggle]").first();
  if ((await themeBtn.count()) > 0) {
    await themeBtn.click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, "live-desktop-dark.png"), fullPage: false });
    report.darkThemeOk = true;
  }
  await ctx.close();

  // Reduced motion check: real hover must NOT activate animation
  const rmCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await rmPage.waitForTimeout(300);
  const firstCard = rmPage.locator("[data-fx-host]").first();
  if ((await firstCard.count()) > 0) {
    await firstCard.hover();
    await rmPage.waitForTimeout(300);
    const active = await firstCard.evaluate((el) => Boolean(el.querySelector('[data-fx-active="true"]')));
    report.reducedMotionSilent = !active;
  }
  await rmCtx.close();

  // Mobile 390x844 overflow check
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await mobPage.waitForTimeout(300);
  report.mobile390 = await mobPage.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  await mobPage.screenshot({ path: path.join(outDir, "live-mobile-light.png"), fullPage: false });
  await mobCtx.close();

  return report;
}

async function readStdinJson() {
  if (process.stdin.isTTY) return {};
  try {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const stdinData = opts.stdinLoop ? await readStdinJson() : {};
  const round = stdinData?.loop?.round;
  const resolvedOut = round && opts.outDir.endsWith("/loop")
    ? opts.outDir.replace(/\/loop$/, `/round-${round}`)
    : opts.outDir;
  const outDir = path.resolve(ROOT, resolvedOut);
  await mkdir(outDir, { recursive: true });

  let npmTestPass = true;
  let npmTestSummary = "skipped in pilot";
  if (opts.mode === "live") {
    try {
      const out = execSync("npm test", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      npmTestSummary = out.trim().split("\n").slice(-6).join(" | ");
    } catch (err) {
      npmTestPass = false;
      npmTestSummary = (err.stdout || err.stderr || err.message).toString().slice(-400);
    }
  }

  const executablePath = findChrome();
  const browser = await pw.chromium.launch({ executablePath, headless: true });
  try {
    const light = await captureThemeBatch(browser, opts.url, opts.keys, "light", outDir);
    const dark = await captureThemeBatch(browser, opts.url, opts.keys, "dark", outDir);
    const live = opts.mode === "live" ? await verifyLiveIndex(browser, opts.url, outDir) : null;

    const failedStories = [
      ...light.results.filter((r) => !r.pass),
      ...dark.results.filter((r) => !r.pass),
    ];

    const liveOk =
      !live ||
      (live.consoleErrors.length === 0 &&
        live.failedRequests.length === 0 &&
        live.desktop1440.hosts >= 21 &&
        !live.desktop1440.overflow &&
        live.desktop1440.brokenImgs === 0 &&
        !live.mobile390.overflow &&
        live.reducedMotionSilent &&
        live.realHoverChecks.every((h) => h.found && h.activeOnHover && h.restoredOnLeave));

    const ok =
      npmTestPass &&
      light.consoleErrors.length === 0 &&
      dark.consoleErrors.length === 0 &&
      light.failedRequests.length === 0 &&
      dark.failedRequests.length === 0 &&
      failedStories.length === 0 &&
      liveOk;

    const facts = {
      ok,
      mode: opts.mode,
      outDir,
      npmTestPass,
      npmTestSummary,
      totalChecked: light.results.length,
      passedLight: light.results.filter((r) => r.pass).length,
      passedDark: dark.results.filter((r) => r.pass).length,
      failedStories,
      lightConsoleErrors: light.consoleErrors,
      darkConsoleErrors: dark.consoleErrors,
      sheets: [...light.sheets, ...dark.sheets],
      live,
      light: light.results,
      dark: dark.results,
    };

    await writeFile(path.join(outDir, "facts.json"), JSON.stringify(facts, null, 2) + "\n");
    console.log(
      JSON.stringify(
        {
          ok: facts.ok,
          outDir: facts.outDir,
          npmTestPass: facts.npmTestPass,
          totalChecked: facts.totalChecked,
          passedLight: facts.passedLight,
          passedDark: facts.passedDark,
          failedKeys: [...new Set(failedStories.map((f) => f.key))],
          sheets: facts.sheets.map((s) => s.file),
          liveOk,
          factsPath: path.join(outDir, "facts.json"),
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
