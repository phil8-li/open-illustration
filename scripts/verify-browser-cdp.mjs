#!/usr/bin/env node
/**
 * Zero-dependency real Chromium CDP verification & stress harness for Open Illustration.
 *
 * Uses Node.js 24's built-in WebSocket + local Chrome binary (zero Playwright/Puppeteer deps) to verify:
 * 1. 200 mixed illustration assets (picture WebP/PNG, img PNG, svg-optimized) under strict no-prefetch mode,
 *    repeated scrolling, viewport rotation (portrait <-> landscape), dark/light theme switching,
 *    prefers-reduced-motion live toggling, and real Chromium CLS (target <= 0.05).
 * 2. Real downloaded first-paint bytes comparing WebP/PNG/SVG variants vs full-size master PNGs (>= 60% reduction).
 * 3. WebP -> PNG <picture> fallback and broken-image onerror zero-CLS fallback.
 * 4. Static email HTML fallback rendered with JavaScript disabled at 320px and 600px viewports.
 * 5. Animation attachIllustrationAnimation mount/play/detach zero-leak cycles in real Chromium.
 * 6. The website (index.html + site/app.js): no engine before it is asked for, CLS, the hero turn, the demo choice,
 *    black and paper, mobile/landscape, and reduced-motion silence.
 * 7. The playback stage over the host's picture, in eleven slot layouts and four kinds of picture: nothing moves, the
 *    drawing keeps its place and colour, the accessible name stays, and the host can change the picture at any time.
 * 8. Only by name: attach, play and detach 2,000 times (or --cycles <n>). No node or listener stays, and the heap levels off.
 * 9. Only by name: 100 changes between loading, error, offline, empty and success in a fixed order and 100 in a seeded random
 *    order, with late, missing and wrong files, real mouse, keyboard and touch input, and the same faults on the website.
 *
 * Usage:
 *   node scripts/verify-browser-cdp.mjs
 *   node scripts/verify-browser-cdp.mjs --only stage        one or more suites, separated by commas
 *   node scripts/verify-browser-cdp.mjs --only soak --cycles 10000
 *   node scripts/verify-browser-cdp.mjs --only stateTransitions --seed 7
 */

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { MIME, resolvePath } from "../serve.mjs";
import { stopProcess } from "./stop-process.mjs";
import { findIllustrations, illustrationCatalog, illustrationNames, illustrationFormatFor } from "../dist/ink-catalog.js";
import { renderIllustrationHtml } from "../dist/html.js";
import { renderEmailIllustrationHtml } from "../dist/email.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REAL_ROOT = fs.realpathSync(ROOT);
/** The scenes, one card each on the website. */
const SCENE_COUNT = JSON.parse(fs.readFileSync(path.join(ROOT, "animation/manifest.json"), "utf8")).stories.length;

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("No Chrome/Chromium binary found. Set CHROME_PATH.");
}

class CdpSession {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(`${msg.error.message} (${msg.error.code})`));
          else entry.resolve(msg.result);
        }
        return;
      }
      if (msg.method) {
        const key = `${msg.sessionId || ""}:${msg.method}`;
        for (const fn of this.listeners.get(key) || []) fn(msg.params);
        for (const fn of this.listeners.get(`*:${msg.method}`) || []) fn(msg.params, msg.sessionId);
      }
    });
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, 20000);
      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify(payload));
    });
  }

  on(method, fn, sessionId = "*") {
    const key = `${sessionId}:${method}`;
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(fn);
    return () => this.listeners.get(key)?.delete(fn);
  }
}

async function launchBrowser() {
  const chromePath = findChrome();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oi-cdp-"));
  const proc = spawn(
    chromePath,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let stderr = "";
  const wsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Chrome CDP startup timeout: ${stderr}`)), 15000);
    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    proc.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}): ${stderr}`));
    });
  }).catch(async (err) => {
    await stopProcess(proc);
    throw err;
  });

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const cdp = new CdpSession(ws);
  const version = await cdp.send("Browser.getVersion");

  async function close() {
    try {
      ws.close();
    } catch {}
    await stopProcess(proc);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (err) {
      console.error(`Chrome still writes to ${userDataDir}, so this folder stays: ${err.message}`);
    }
  }

  return { cdp, version, close };
}

async function openPage(cdp, { width = 1280, height = 800, dpr = 1, mobile = false } = {}) {
  const { browserContextId } = await cdp.send("Target.createBrowserContext", { disposeOnDetach: true });
  const { targetId } = await cdp.send("Target.createTarget", {
    url: "about:blank",
    browserContextId,
  });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });

  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send("Network.enable", {}, sessionId);
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }, sessionId);
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: dpr, mobile },
    sessionId
  );

  // Inject real W3C session-window CLS observer BEFORE any document script executes.
  await cdp.send(
    "Page.addScriptToEvaluateOnNewDocument",
    {
      source: `(() => {
        const state = { total: 0, maxSession: 0, sessionVal: 0, sessionFirst: 0, sessionLast: 0, entries: [] };
        window.__oiCls = state;
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.hadRecentInput) continue;
              const v = entry.value || 0;
              state.total += v;
              state.entries.push({ value: v, startTime: entry.startTime });
              if (
                state.sessionVal === 0 ||
                entry.startTime - state.sessionLast > 1000 ||
                entry.startTime - state.sessionFirst > 5000
              ) {
                state.sessionFirst = entry.startTime;
                state.sessionVal = v;
              } else {
                state.sessionVal += v;
              }
              state.sessionLast = entry.startTime;
              if (state.sessionVal > state.maxSession) state.maxSession = state.sessionVal;
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch {}
      })();`,
    },
    sessionId
  );

  const network = {
    requests: [],
    byId: new Map(),
    failed: [],
    consoleErrors: [],
    pageErrors: [],
  };

  cdp.on(
    "Network.requestWillBeSent",
    (p) => {
      const rec = {
        requestId: p.requestId,
        url: p.request.url,
        pathname: (() => {
          try {
            return new URL(p.request.url).pathname;
          } catch {
            return p.request.url;
          }
        })(),
        type: p.type,
        status: null,
        encodedDataLength: 0,
        finished: false,
      };
      network.byId.set(p.requestId, rec);
      network.requests.push(rec);
    },
    sessionId
  );
  cdp.on(
    "Network.responseReceived",
    (p) => {
      const rec = network.byId.get(p.requestId);
      if (rec) {
        rec.status = p.response.status;
        rec.mimeType = p.response.mimeType;
        if (p.response.status >= 400) {
          network.failed.push(`${rec.pathname} (HTTP ${p.response.status})`);
        }
      }
    },
    sessionId
  );
  cdp.on(
    "Network.loadingFinished",
    (p) => {
      const rec = network.byId.get(p.requestId);
      if (rec) {
        rec.encodedDataLength = p.encodedDataLength || 0;
        rec.finished = true;
      }
    },
    sessionId
  );
  cdp.on(
    "Network.loadingFailed",
    (p) => {
      const rec = network.byId.get(p.requestId);
      if (!p.canceled) {
        network.failed.push(`${rec?.pathname || p.requestId} (${p.errorText})`);
      }
    },
    sessionId
  );
  cdp.on(
    "Runtime.consoleAPICalled",
    (p) => {
      if (p.type === "error") {
        network.consoleErrors.push((p.args || []).map((a) => a.value ?? a.description ?? "").join(" "));
      }
    },
    sessionId
  );
  cdp.on(
    "Runtime.exceptionThrown",
    (p) => {
      const desc = p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || "exception";
      network.pageErrors.push(desc);
    },
    sessionId
  );

  async function evaluate(expression) {
    const res = await cdp.send(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true },
      sessionId
    );
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }

  async function goto(url) {
    const loaded = new Promise((resolve) => {
      const off = cdp.on(
        "Page.loadEventFired",
        () => {
          off();
          resolve();
        },
        sessionId
      );
    });
    await cdp.send("Page.navigate", { url }, sessionId);
    await loaded;
  }

  async function setViewport({ width: w, height: h, dpr: scale = dpr, mobile: isMobile = mobile }) {
    await cdp.send(
      "Emulation.setDeviceMetricsOverride",
      { width: w, height: h, deviceScaleFactor: scale, mobile: isMobile },
      sessionId
    );
  }

  async function setMedia(features) {
    await cdp.send("Emulation.setEmulatedMedia", { features }, sessionId);
  }

  async function close() {
    await cdp.send("Target.closeTarget", { targetId }).catch(() => {});
    await cdp.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
  }

  return { sessionId, network, evaluate, goto, setViewport, setMedia, close };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function buildStress200Html() {
  const deliveries = ["picture", "img", "svg-optimized"];
  const assetBase = "/styles/ink-illustration/artwork";
  const variantBase = "/styles/ink-illustration/variants";
  const cards = [];

  for (let i = 0; i < 200; i++) {
    const name = illustrationNames[i % illustrationNames.length];
    const fmt = illustrationFormatFor(name);
    const size = fmt === "micro-spot" ? "micro-spot" : fmt === "canvas" ? "canvas" : "spot";
    const delivery = deliveries[i % deliveries.length];
    const rendered = renderIllustrationHtml({
      name,
      size,
      delivery,
      assetBase,
      variantBase,
      loading: "eager", // Strict no-prefetch is controlled by IntersectionObserver rootMargin: 0px
      alt: `${name} (${delivery})`,
    });
    const width = rendered.width;
    const height = rendered.height;
    cards.push({
      index: i,
      name,
      format: fmt,
      size,
      delivery,
      width,
      height,
      html: rendered.html,
    });
  }

  const cardMarkup = cards
    .map(
      (c) => `
      <article class="stress-card" data-idx="${c.index}" data-name="${c.name}" data-delivery="${c.delivery}">
        <div class="slot-box" style="width:100%;max-width:min(100%,${c.width}px);aspect-ratio:4/3;min-width:0;" data-hydrated="false"></div>
        <div class="card-meta">#${c.index + 1} · ${c.name} · ${c.delivery}</div>
      </article>`
    )
    .join("\n");

  const htmlPayload = JSON.stringify(cards.map((c) => c.html)).replace(/<\/script/gi, "<\\/script");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/site/favicon.svg">
<title>Open Illustration 200-Asset Stress Harness</title>
<style>
  :root { color-scheme: light dark; --bg: #f7f4ed; --fg: #222623; --card: #fdfbf6; --border: #ded7c8; --foreground: #222623; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #201e1a; --fg: #f4ecde; --card: #282520; --border: #3d3830; --foreground: #f4ecde; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 16px; background: var(--bg); color: var(--fg); font: 14px/1.4 system-ui, sans-serif; }
  .anim-stage { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 24px; }
  .anim-card { width: 224px; max-width: 100%; padding: 12px; background: var(--card); border: 1px solid var(--border); border-radius: 8px; }
  #leak-sandbox { width: 224px; max-width: 100%; aspect-ratio: 4 / 3; overflow: hidden; }
  .anim-slot { width: 100%; aspect-ratio: 4 / 3; min-width: 0; }
  .anim-slot svg { display: block; width: 100%; height: 100%; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 16px; }
  .stress-card { padding: 12px; background: var(--card); border: 1px solid var(--border); border-radius: 8px; display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; }
  .card-meta { font-size: 12px; opacity: 0.75; }
</style>
</head>
<body>
  <h1>200 Mixed Illustration Assets Stress Harness</h1>
  <section class="anim-stage">
    <div id="anim-host" class="anim-card" data-fx-host>
      <div id="anim-slot" class="anim-slot">
        <svg viewBox="0 0 1448 1086" aria-hidden="true"><use href="/styles/ink-illustration/variants/svg/welcome-v3.svg#ink"/></svg>
      </div>
    </div>
    <div id="leak-sandbox"></div>
  </section>
  <main class="grid" id="grid">${cardMarkup}</main>
  <script type="module">
    import { attachIllustrationAnimation } from "/animation/lazy.mjs";

    const MARKUP = ${htmlPayload};
    const boxes = [...document.querySelectorAll(".slot-box")];
    const hydratedIndices = new Set();

    function hydrateBox(box) {
      const idx = Number(box.parentElement.dataset.idx);
      if (hydratedIndices.has(idx)) return;
      hydratedIndices.add(idx);
      box.innerHTML = MARKUP[idx];
      box.dataset.hydrated = "true";
    }

    // Strict no-prefetch mode: rootMargin "0px" hydrates ONLY when actually intersecting viewport
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        hydrateBox(entry.target);
      }
    }, { rootMargin: "0px", threshold: 0.01 });

    for (const box of boxes) io.observe(box);

    // Bind live single-scene lazy animation for reduced-motion & hover verification
    const animHost = document.getElementById("anim-host");
    const animSlot = document.getElementById("anim-slot");
    const detachMain = attachIllustrationAnimation(animHost, animSlot, "ink/welcome", { baseUrl: "/" });

    window.__stressApi = {
      countHydrated: () => hydratedIndices.size,
      getOffscreenUnloadedCount: () => {
        const vh = window.innerHeight;
        let offscreenTotal = 0;
        let offscreenHydrated = 0;
        for (const box of boxes) {
          const r = box.getBoundingClientRect();
          if (r.top >= vh + 2) {
            offscreenTotal += 1;
            if (box.dataset.hydrated === "true") offscreenHydrated += 1;
          }
        }
        return { offscreenTotal, offscreenHydrated, visibleHydrated: hydratedIndices.size - offscreenHydrated };
      },
      playAnim: () => detachMain.player.playSlot(animSlot, { restart: true }),
      stopAnim: () => detachMain.player.stopSlot(animSlot),
      getAnimActive: () => Boolean(animSlot.querySelector('[data-fx-active="true"]')),
      getAnimStats: () => detachMain.player.getStats(),
      detachMain: () => detachMain(),
      runDetachCycles: async (cycles = 50) => {
        const sandbox = document.getElementById("leak-sandbox");
        let peakActive = 0;
        let allDestroyed = true;
        let remainingActiveRuns = 0;
        let remainingBoundSlots = 0;
        let remainingPending = 0;
        for (let i = 0; i < cycles; i++) {
          const host = document.createElement("div");
          host.dataset.fxHost = "";
          const slot = document.createElement("div");
          slot.className = "anim-slot";
          slot.innerHTML = '<svg viewBox="0 0 1448 1086" aria-hidden="true"><use href="/styles/ink-illustration/variants/svg/artifacts-v3.svg#ink"/></svg>';
          host.append(slot);
          sandbox.append(host);
          const detach = attachIllustrationAnimation(host, slot, "ink/artifacts", { baseUrl: "/" });
          const run = await detach.player.playSlot(slot, { restart: true });
          if (run) {
            peakActive = Math.max(peakActive, detach.player.getStats().activeRuns);
          }
          detach();
          detach(); // idempotent check
          const st = detach.player.getStats();
          if (!st.destroyed) allDestroyed = false;
          remainingActiveRuns += st.activeRuns;
          remainingBoundSlots += st.boundSlots;
          remainingPending += st.pendingBuilds;
          host.remove();
        }
        const activeDomLeft = sandbox.querySelectorAll('[data-fx-active="true"]').length;
        return {
          cycles,
          peakActive,
          allDestroyed,
          remainingActiveRuns,
          remainingBoundSlots,
          remainingPending,
          activeDomLeft,
          sandboxChildren: sandbox.children.length,
        };
      },
      inspectAssets: () => {
        const imgs = [...document.querySelectorAll(".slot-box img")];
        const brokenImgs = imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src);
        const picImgs = [...document.querySelectorAll(".slot-box picture img")];
        const webpCount = picImgs.filter((img) => img.currentSrc.endsWith(".webp")).length;
        const darkWebpCount = picImgs.filter((img) => img.currentSrc.endsWith("-dark.webp")).length;
        const svgs = [...document.querySelectorAll(".slot-box svg")];
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
        return {
          totalCards: boxes.length,
          hydrated: hydratedIndices.size,
          imgCount: imgs.length,
          brokenImgs,
          picCount: picImgs.length,
          webpCount,
          darkWebpCount,
          svgCount: svgs.length,
          overflow,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        };
      },
    };
  </script>
</body>
</html>`;
}

const FIRST_PAINT_SCENES = [
  { name: "welcome", size: "hero" },
  { name: "collaboration", size: "spot" },
  { name: "notifications", size: "spot" },
  { name: "welcome-canvas", size: "canvas" },
  { name: "add-note-micro", size: "micro-spot" },
  { name: "first-project-micro", size: "micro-spot" },
];

function buildFirstPaintHtml(mode) {
  const assetBase = "/styles/ink-illustration/artwork";
  const variantBase = "/styles/ink-illustration/variants";
  const items = FIRST_PAINT_SCENES.map(({ name, size }) => {
    if (mode === "master-png") {
      const ref = renderIllustrationHtml({ name, size, delivery: "img", assetBase, variantBase });
      return `<div class="fp-item"><img src="${ref.variant.masterRasterSrc}" width="${ref.width}" height="${ref.height}" alt="${name}" style="display:block;width:100%;max-width:${ref.width}px;height:auto;aspect-ratio:4/3"></div>`;
    }
    const rendered = renderIllustrationHtml({
      name,
      size,
      delivery: mode,
      assetBase,
      variantBase,
      loading: "eager",
      alt: name,
    });
    return `<div class="fp-item">${rendered.html}</div>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/site/favicon.svg">
<title>First-paint benchmark (${mode})</title>
<style>
  body { margin: 0; padding: 16px; display: flex; flex-wrap: wrap; gap: 16px; background: #f7f4ed; color: #222623; --foreground: #222623; }
  .fp-item { min-width: 0; }
</style>
</head>
<body>${items}</body>
</html>`;
}

function buildFallbackHtml() {
  const assetBase = "/styles/ink-illustration/artwork";
  const variantBase = "/styles/ink-illustration/variants";
  // 1) Normal responsive <picture>
  const normalPic = renderIllustrationHtml({
    name: "welcome",
    size: "spot",
    delivery: "picture",
    assetBase,
    variantBase,
    loading: "eager",
    alt: "Welcome picture",
  });
  // 2) Simulated browser without WebP support: replace type="image/webp" with unsupported MIME so <picture> falls through to PNG <source>
  const pngFallbackPic = normalPic.html.replaceAll('type="image/webp"', 'type="image/x-unsupported-webp"');
  // 3) Broken image URL with reserved 4:3 frame and onerror fallback
  const brokenImg = renderIllustrationHtml({
    name: "team",
    size: "spot",
    delivery: "img",
    assetBase: "/__missing",
    variantBase: "/__missing/variants",
    loading: "eager",
    alt: "Team broken",
    fallbackText: "Illustration unavailable",
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/site/favicon.svg">
<title>Fallback verification</title>
<style>* { box-sizing: border-box; } body { margin: 0; padding: 16px; display: flex; flex-direction: column; gap: 16px; background: #f7f4ed; color: #222623; }</style>
</head>
<body>
  <div id="normal">${normalPic.html}</div>
  <div id="png-fallback">${pngFallbackPic}</div>
  <div id="broken-wrap">${brokenImg.html}</div>
  <script>
    window.__brokenHandled = false;
    const broken = document.querySelector("#broken-wrap img");
    const boxBefore = broken.getBoundingClientRect();
    window.__brokenBefore = { width: boxBefore.width, height: boxBefore.height };
    broken.addEventListener("error", () => {
      const placeholder = document.createElement("div");
      placeholder.id = "broken-fallback";
      placeholder.setAttribute("role", "status");
      placeholder.style.cssText = broken.getAttribute("style") + ";box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:1px dashed currentColor;";
      placeholder.textContent = broken.dataset.fallbackText || "Fallback";
      broken.replaceWith(placeholder);
      window.__brokenHandled = true;
    });
  </script>
</body>
</html>`;
}

function buildEmailHtml(origin) {
  const assetBase = `${origin}/styles/ink-illustration/artwork`;
  const variantBase = `${origin}/styles/ink-illustration/variants`;
  const parts = [
    renderEmailIllustrationHtml({
      name: "add-note",
      assetBase,
      variantBase,
      alt: "Add a note",
      padding: 8,
      borderRadius: 8,
    }),
    renderEmailIllustrationHtml({
      name: "welcome",
      assetBase,
      variantBase,
      alt: "Welcome illustration",
      caption: "Welcome to your workspace.",
      padding: 12,
      borderRadius: 12,
    }),
    renderEmailIllustrationHtml({
      name: "welcome-canvas",
      assetBase,
      variantBase,
      tone: "light-ink",
      surface: "transparent",
      alt: "Dark canvas email illustration",
    }),
  ];

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/site/favicon.svg">
<title>Email static HTML fallback</title>
</head>
<body style="margin:0;padding:12px;background:#f7f4ed;">
  <div id="email-body" style="max-width:600px;margin:0 auto;">
    ${parts.map((p) => p.html).join("\n<br>\n")}
  </div>
</body>
</html>`;
}

const STAGE_SLOTS = {
  block: "",
  flex: "display:flex;justify-content:center;gap:12px;padding:10px",
  grid: "display:grid;place-items:center;gap:8px;min-height:240px",
  padded: "padding:24px 40px;border:3px solid;overflow:auto;height:160px;box-sizing:border-box",
  scaled: "transform:scale(0.75);transform-origin:0 0",
  rtl: "direction:rtl;padding:7.5px 13.25px",
  styled: "",
  stacked: "",
  shrunk: "",
  // A card that leans towards the pointer, and one that lies at an angle.
  tilted: "transform:rotate(1.1deg)",
  turned: "display:grid;place-items:center;rotate:-35deg;scale:0.7 0.6",
  // The slot is turned, and the picture has a scale of its own that is not the same in both directions.
  quarter: "rotate:90deg;scale:0.8",
  oblique: "transform:rotate(45deg) scale(0.6)",
  askew: "padding:30px 60px",
  zoomed: "padding:10px",
  // Cards in perspective: a mild and a strong one.
  card: "transform:perspective(800px) rotateY(10deg) rotateX(6deg)",
  deep: "padding:10px 30px;transform:perspective(600px) rotateY(25deg) scale(0.8)",
};
// `span` is a mask that a host wrote by itself, with one element.
const STAGE_KINDS = ["svg", "picture", "img", "mask", "span"];

/** Every slot layout with every kind of picture. Each picture has its own name, so a test can find it by that name. */
function buildStageHtml() {
  const assetBase = "/styles/ink-illustration/artwork";
  const variantBase = "/styles/ink-illustration/variants";
  const base = { name: "welcome", size: "spot", assetBase, variantBase, loading: "eager" };
  const art = {
    svg: (alt) => renderIllustrationHtml({ ...base, tone: "light-ink", alt }).html,
    picture: (alt) => renderIllustrationHtml({ ...base, tone: "light-ink", delivery: "picture", alt }).html,
    img: (alt) => renderIllustrationHtml({ ...base, tone: "light-ink", delivery: "img", alt }).html,
    mask: (alt) => renderIllustrationHtml({ ...base, tone: "light-ink", delivery: "mask", alt }).html,
    span: (alt) => {
      const url = `url(${variantBase}/webp/welcome-448w.webp) center / 100% 100% no-repeat`;
      return `<span role="img" aria-label="${alt}" style="display:block;width:100%;max-width:224px;aspect-ratio:4/3;background:currentColor;-webkit-mask:${url};mask:${url}"></span>`;
    },
  };
  const cases = Object.entries(STAGE_SLOTS).flatMap(([slot, css]) =>
    STAGE_KINDS.map(
      (kind) => `<section data-case="${slot}-${kind}"><div class="host"><div class="slot ${slot}" style="${css}">${art[kind](`${slot} ${kind}`)}</div></div><p>Text below</p></section>`
    )
  );
  const captioned = STAGE_KINDS.map((kind) => {
    const alt = `captioned ${kind}`, caption = "A caption that stays";
    const html = kind === "span" ? `<figure>${art.span(alt)}<figcaption>${caption}</figcaption></figure>` : renderIllustrationHtml({ ...base, delivery: kind, alt, caption }).html;
    return `<section data-case="captioned-${kind}"><div class="host"><div class="slot">${html}</div></div><p>Text below</p></section>`;
  });
  // What a framework writes when the scene of a mounted mask changes: new attributes outside, a new span inside.
  const nextMask = renderIllustrationHtml({ ...base, name: "chats", delivery: "mask", alt: "block mask" }).html;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/site/favicon.svg">
<title>Playback stage</title>
<style>
  /* Scrollbars that take space, as on Windows and Linux. macOS hides them, so a fault with them would not show there. */
  ::-webkit-scrollbar { width: 15px; height: 15px; }
  :root { --foreground: rgb(244, 236, 222); }
  body { margin: 0; background: #201e1a; color: rgb(244, 236, 222); font: 16px/24px system-ui, sans-serif; }
  section { height: 380px; overflow: hidden; }
  p { margin: 0; }
  .host { width: 600px; }
  .styled > * { translate: 0 8px; margin: 6px 0 0 20px; transition: all 300ms; opacity: 0.9; }
  .stacked > * + * { margin-top: 20px; }
  .stacked > :nth-child(2) { border-top: 5px solid; }
  .styled > svg { padding: 4px 6px; border: 2px solid transparent; }
  .shrunk > * { display: block; scale: 0.5; transform-origin: 20px 12px; }
  .shrunk > svg, .shrunk img { padding: 20px 12px 8px 24px; border: 4px solid transparent; box-sizing: border-box; }
  .shrunk > img { box-sizing: content-box; }
  .quarter > *, .oblique > * { transform: scale(1.5, 0.9); }
  /* The picture itself is turned, skewed and mirrored, about a corner. */
  .askew > * { rotate: 20deg; scale: -0.8 0.6; transform: skewX(12deg); transform-origin: 30px 10px; }
  .zoomed > * { zoom: 1.25; }
  .faded { opacity: 0.4; transition: opacity 300ms; }
  .other-mask { mask-image: url(${variantBase}/webp/chats-448w.webp) !important; }
  .red { color: rgb(1, 2, 3); }
  .blue { color: rgb(4, 5, 6); }
</style>
</head>
<body>
  ${cases.join("\n  ")}
  ${captioned.join("\n  ")}
  <template id="next-mask">${nextMask}</template>
  <script type="module">
    import { attachIllustrationAnimation } from "/animation/lazy.mjs";

    const box = (el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 0.05);
    const inner = (el) => {
      const [x, y, w, h] = box(el);
      const css = getComputedStyle(el);
      const own = el.closest(".shrunk") ? 0.5 : 1;
      const edge = (s) => own * (parseFloat(css["padding" + s]) + parseFloat(css["border" + s + "Width"]));
      return [x + edge("Left"), y + edge("Top"), w - edge("Left") - edge("Right"), h - edge("Top") - edge("Bottom")];
    };
    const parts = (key) => {
      const root = document.querySelector('[data-case="' + key + '"]');
      const slot = root.querySelector(".slot");
      const node = [...slot.children].find((el) => el.dataset.fxActive !== "true");
      return { root, slot, node, host: root.querySelector(".host"), text: root.querySelector("p"), painted: node.querySelector?.("img") ?? node, stage: slot.querySelector("[data-fx-active]") };
    };
    const scrollSize = (slot) => [slot.scrollWidth, slot.scrollHeight];
    const layout = (key) => { const { slot, node, text } = parts(key); return [box(slot), box(node), box(text)]; };

    // The test itself resizes a slot and removes pictures. Only a shift while playback starts, runs or ends counts.
    const windows = [];
    window.__stageApi = {
      frame,
      watchShifts: () => { windows.push([performance.now(), Infinity]); },
      async unwatchShifts() { await frame(); windows.at(-1)[1] = performance.now(); },
      shifts: () => window.__oiCls.entries.filter((e) => windows.some(([from, to]) => e.startTime >= from && e.startTime <= to)).reduce((sum, e) => sum + e.value, 0),
      parts,
      open(key, opts = {}) {
        const { host, slot } = parts(key);
        // The browser writes a changed style attribute in its own format ("a: b;"), so compare in that format.
        for (const el of slot.parentNode.querySelectorAll("[style]")) el.style.cssText += "";
        const markup = slot.outerHTML;
        const rest = layout(key);
        const scroll = scrollSize(slot);
        const detach = attachIllustrationAnimation(host, slot, "ink/welcome", { baseUrl: "", ...opts });
        return (window.__case = { key, markup, rest, scroll, slot, player: detach.player, detach });
      },
      seek: async (ms) => { await window.__case.player.playSlot(window.__case.slot, { seekMs: ms }); await frame(); },
      /** What a reader sees while a stage is up, compared with the page at rest. */
      check() {
        const { key, rest } = window.__case;
        const { stage, painted, node, slot } = parts(key);
        const moved = layout(key).flat().reduce((max, v, i) => Math.max(max, Math.abs(v - rest.flat()[i])), 0);
        // A stage that is put too far away gives a slot that scrolls something to scroll.
        const scroll = scrollSize(slot).some((size, i) => size !== window.__case.scroll[i]);
        return { moved, scroll, covers: Boolean(stage) && near(box(stage), inner(painted)), stage: stage && box(stage), painted: inner(painted), ink: stage && getComputedStyle(stage).color, inPlace: node.parentNode === slot };
      },
      async resize(px) { parts(window.__case.key).host.style.width = px; await frame(); await frame(); },
      close() {
        const { detach, slot, markup, key, rest } = window.__case;
        detach();
        return { sameMarkup: slot.outerHTML === markup, sameLayout: JSON.stringify(layout(key)) === JSON.stringify(rest), opacity: getComputedStyle(parts(key).node).opacity };
      },
    };
    window.__stageReady = true;
  </script>
</body>
</html>`;
}

/** The scene of each state in the test page. `error` can also be the frame that a renderer shows for a file that failed. */
const STATE_SCENES = { loading: "loading", error: "load-error", offline: "offline", empty: "empty", success: "welcome" };
const STATE_KINDS = ["inline", "picture", "mask", "use", "optimized", "img"];

/** One picture in each form that a host can have in its page. `inline` is the master itself, the next three only look like it. */
function stateArt(name, kind) {
  const assetBase = "/styles/ink-illustration/artwork";
  const variantBase = "/styles/ink-illustration/variants";
  const file = (scene, folder) => fs.readFileSync(path.join(ROOT, `styles/ink-illustration/${folder}/${path.basename(illustrationCatalog[scene].src)}`), "utf8");
  const asInline = (svg) => svg.trim().replace(/<svg[^>]*>/, (tag) => tag.replace(/ (width|height)="[^"]*"/g, "").replace("<svg", '<svg aria-hidden="true"')).replace(' id="ink"', "");
  if (kind === "inline") return asInline(file(name, "artwork"));
  if (kind === "optimized") return asInline(file(name, "variants/svg"));
  if (kind === "edited") return asInline(file(name, "artwork").replace(/\d(?=\D*"\/>)/, (digit) => String((Number(digit) + 1) % 10)));
  if (kind === "otherScene") return asInline(file(name === "chats" ? "welcome" : "chats", "artwork"));
  return renderIllustrationHtml({ name, size: "spot", delivery: kind === "use" ? "svg" : kind, assetBase, variantBase, loading: "eager" }).html;
}

/**
 * A gallery that a server rendered, with one card for each kind, and the state container that the documentation asks for:
 * one live region, Retry as a permanent button beside the picture, and a counter that drops answers that come too late.
 */
function buildStatesHtml(kinds = STATE_KINDS) {
  const art = Object.fromEntries(Object.entries(STATE_SCENES).map(([state, name]) => [state, Object.fromEntries(STATE_KINDS.map((kind) => [kind, stateArt(name, kind)]))]));
  const cards = kinds.map(
    (kind, i) => `<article class="card" data-kind="${kind}"><button type="button" class="title">Scene ${i + 1}</button><div class="slot">${stateArt("welcome", kind)}</div><p class="text">Ready.</p><button type="button" class="retry" hidden>Retry</button></article>`
  );
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/site/favicon.svg">
<title>State changes</title>
<style>
  :root { color-scheme: light dark; --foreground: #222623; }
  @media (prefers-color-scheme: dark) { :root { --foreground: #f4ecde; } }
  body { margin: 0; padding: 16px; background: Canvas; color: var(--foreground); font: 16px/24px system-ui, sans-serif; }
  main { display: grid; grid-template-columns: repeat(3, 260px); gap: 16px; align-items: start; }
  .card { padding: 16px; border: 1px solid; }
  .slot { width: 224px; aspect-ratio: 4 / 3; }
  .slot > svg { display: block; width: 100%; height: 100%; }
  .frame { display: grid; place-content: center; box-sizing: border-box; width: 100%; height: 100%; border: 1px dashed; }
  p { margin: 0; }
  #below { height: 4000px; }
</style>
</head>
<body>
  <main>${cards.join("\n")}</main>
  <p id="live" role="status"></p>
  <div id="below"></div>
  <script>window.__served = [...document.querySelectorAll(".slot")].map((slot) => slot.firstElementChild);</script>
  <script type="module">
    import { attachIllustrationAnimation } from "/animation/lazy.mjs";

    const ART = ${JSON.stringify(art).replaceAll("</", "<\\/")};
    const SCENES = ${JSON.stringify(STATE_SCENES)};
    const TEXT = {
      loading: "Loading.",
      empty: "Nothing here yet. Add the first scene and it shows up in this place.",
      offline: "You are offline. The list loads again when the connection is back, or when you press Retry.",
      error: "The list could not load. Try again.",
      success: "Ready.",
    };
    const live = document.querySelector("#live");
    const spoken = [];
    new MutationObserver((records) => {
      for (const { target } of records) {
        const region = (target.closest ? target : target.parentNode)?.closest("[role=status], [role=alert], [aria-live]");
        if (region?.textContent) spoken.push(region.textContent);
      }
    }).observe(document.body, { childList: true, characterData: true, subtree: true });

    // A shift comes from an illustration when something in a slot changed its size, or a slot itself did at that moment.
    // Longer text only moves the cards below it, so those entries are counted apart. Shifts after an input count too.
    const entries = [];
    const slotResizes = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const resized = entry.sources.some(({ node, previousRect: a, currentRect: b }) => {
          const el = node?.closest ? node : node?.parentElement;
          return el?.closest(".slot") && (Math.abs(a.width - b.width) > 0.5 || Math.abs(a.height - b.height) > 0.5);
        });
        entries.push({ resized, value: entry.value, at: entry.startTime });
      }
    }).observe({ type: "layout-shift", buffered: true });
    const shifts = () => {
      const out = { art: 0, text: 0, slotResizes: slotResizes.length };
      for (const { resized, value, at } of entries) out[resized || slotResizes.some((time) => Math.abs(time - at) < 100) ? "art" : "text"] += value;
      return out;
    };
    const sizes = new Map();
    const watchSize = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        const size = contentRect.width + "x" + contentRect.height;
        if (sizes.has(target) && sizes.get(target) !== size) slotResizes.push(performance.now());
        sizes.set(target, size);
      }
    });

    const cards = [...document.querySelectorAll(".card")].map((el) => {
      const [title, slot, text, retry] = el.children;
      const card = { el, title, slot, text, retry, state: "success", scene: "welcome", kind: el.dataset.kind, generation: 0, next: null };
      watchSize.observe(slot);
      retry.addEventListener("click", () => void load(card));
      return card;
    });
    const attach = (card, token) => {
      card.detach = attachIllustrationAnimation(card.el, card.slot, "ink/" + card.scene, { baseUrl: token ? "/__t/" + token : "" });
      card.player = card.detach.player;
    };
    // The browser writes a changed style attribute in its own format ("a: b;"), so compare in that format.
    const remember = (card) => {
      for (const el of card.slot.querySelectorAll("[style]")) el.style.cssText += "";
      card.markup = card.slot.innerHTML;
    };
    for (const card of cards) {
      remember(card);
      attach(card);
    }

    function show(card, state) {
      const { token, kind = "picture", frame = false } = card.next ?? {};
      const hadFocus = document.activeElement !== card.title && card.el.contains(document.activeElement);
      const framed = state === "error" && frame;
      card.detach();
      Object.assign(card, { state, scene: SCENES[state], kind: framed ? "frame" : state === "success" ? kind : "picture" });
      card.slot.innerHTML = framed ? '<div class="frame" data-illustration-state="error"><span>No picture</span><button type="button" class="retry">Retry</button></div>' : ART[state][card.kind];
      remember(card);
      card.slot.querySelector(".retry")?.addEventListener("click", () => void load(card));
      card.text.textContent = TEXT[state];
      // Retry stays while the next answer is on its way, so that the focus has a place.
      const canRetry = (state === "error" && !framed) || state === "offline";
      if (state !== "loading" || !hadFocus) card.retry.hidden = !canRetry;
      if (hadFocus) (card.slot.querySelector(".retry") ?? (card.retry.hidden ? card.title : card.retry)).focus({ preventScroll: true });
      live.textContent = card.title.textContent + ": " + TEXT[state];
      attach(card, token);
    }

    async function load(card, token = card.next.token) {
      const generation = ++card.generation;
      show(card, "loading");
      let state;
      try {
        const answer = await fetch("/__t/" + token + "/__data");
        if (!answer.ok) throw new Error(String(answer.status));
        state = (await answer.json()).items.length ? "success" : "empty";
      } catch {
        state = navigator.onLine ? "error" : "offline";
      }
      if (generation !== card.generation) return "late";
      show(card, state);
      return state;
    }
    window.addEventListener("online", () => {
      for (const card of cards) if (card.state === "offline") void load(card);
    });

    const stageOf = (card) => card.slot.querySelector("[data-fx-active]");
    const middle = (el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    };
    window.__states = {
      cards, spoken, shifts, middle, stageOf, load,
      retryOf: (card) => card.slot.querySelector(".retry") ?? card.retry,
      /** What has to be true at every moment, whatever came before. */
      problems(card) {
        const out = [];
        const retry = this.retryOf(card);
        const stages = document.querySelectorAll("[data-fx-active]").length;
        if (stages) out.push(stages + " stages without a hover");
        if (card.slot.innerHTML !== card.markup) out.push("the slot does not hold what the host put there");
        if (document.querySelector("button button")) out.push("a button inside a button");
        if (document.querySelectorAll("[role=status], [role=alert], [aria-live]").length !== 1) out.push("more than one live region");
        if (/error|offline/.test(card.state)) {
          if (retry.hidden || !retry.getClientRects().length) out.push("no Retry");
          else if (document.elementFromPoint(...middle(retry)) !== retry) out.push("something covers Retry");
        } else if (!card.retry.hidden) out.push("Retry in the state " + card.state);
        return out;
      },
      /** The check must see a shift that a picture without a reserved box makes. */
      async shiftControl() {
        const box = document.createElement("article");
        box.innerHTML = '<div class="slot" style="aspect-ratio:auto"><img alt="" style="display:block"></div><p>Text below</p>';
        document.querySelector("main").prepend(box);
        watchSize.observe(box.firstChild);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const img = box.querySelector("img");
        img.src = "/styles/ink-illustration/variants/png/welcome-320w.png";
        await img.decode();
        await new Promise((r) => setTimeout(r, 100));
        const seen = shifts().art;
        box.remove();
        return seen;
      },
    };
    window.__statesReady = true;
  </script>
</body>
</html>`;
}

function startHarnessServer() {
  const requestLog = [];
  /** Faults by path or by token: `{ delay: ms, answer: "404" | "html" | "empty" }`. `/__t/<token>/<path>` is <path> with the rule of the token. */
  const rules = new Map();
  let origin = "";

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const [, token, inner] = /^\/__t\/([^/]+)(\/.*)$/.exec(decodeURIComponent(url.pathname)) ?? [];
    const pathname = inner ?? decodeURIComponent(url.pathname);
    const rule = rules.get(token ?? pathname) ?? {};
    if (token) requestLog.push({ token, pathname });
    if (rule.delay) setTimeout(() => answer(req, res, url, pathname, rule), rule.delay);
    else answer(req, res, url, pathname, rule);
  });

  function answer(req, res, url, pathname, rule) {
    const send = (status, type, body) => {
      res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "Content-Length": String(Buffer.byteLength(body)) });
      res.end(body);
    };
    if (rule.answer === "404") return send(404, "text/plain; charset=utf-8", "not found");
    // What a server with a catch-all route sends for a missing file.
    if (rule.answer === "html") return send(200, "text/html; charset=utf-8", "<!doctype html><title>Not here</title><p>Not here</p>");
    if (pathname === "/__data") return send(200, "application/json", JSON.stringify({ items: rule.answer === "empty" ? [] : [1] }));

    if (pathname.startsWith("/__harness/")) {
      let body = null;
      if (pathname === "/__harness/stress-200.html") body = buildStress200Html();
      else if (pathname === "/__harness/first-paint-master-png.html") body = buildFirstPaintHtml("master-png");
      else if (pathname === "/__harness/first-paint-picture.html") body = buildFirstPaintHtml("picture");
      else if (pathname === "/__harness/first-paint-img.html") body = buildFirstPaintHtml("img");
      else if (pathname === "/__harness/first-paint-svg-optimized.html") body = buildFirstPaintHtml("svg-optimized");
      else if (pathname === "/__harness/fallback.html") body = buildFallbackHtml();
      else if (pathname === "/__harness/email.html") body = buildEmailHtml(origin);
      else if (pathname === "/__harness/stage.html") body = buildStageHtml();
      else if (pathname === "/__harness/states.html") body = buildStatesHtml(url.searchParams.get("kinds")?.split(","));

      if (body !== null) {
        const buf = Buffer.from(body, "utf8");
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Length": String(buf.length),
        });
        res.end(buf);
        return;
      }
    }

    if (pathname.startsWith("/__missing/")) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end("not found");
      return;
    }

    let file = resolvePath(REAL_ROOT, pathname);
    let info = file && fs.statSync(file, { throwIfNoEntry: false });
    if (info?.isDirectory()) {
      file = path.join(file, "index.html");
      info = fs.statSync(file, { throwIfNoEntry: false });
    }
    if (!info?.isFile()) {
      requestLog.push({ pathname, status: 404, bytes: 0 });
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("not found");
      return;
    }
    const ext = path.extname(file).toLowerCase();
    requestLog.push({ pathname, status: 200, bytes: info.size });
    res.writeHead(200, {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
      "Content-Length": String(info.size),
    });
    fs.createReadStream(file).pipe(res);
  }

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      origin = `http://127.0.0.1:${port}`;
      resolve({
        origin,
        requestLog,
        rules,
        clearLog: () => {
          requestLog.length = 0;
        },
        close: () =>
          new Promise((done) => {
            server.closeAllConnections?.();
            server.close(() => done());
          }),
      });
    });
  });
}

async function runStress200Suite(cdp, origin) {
  const page = await openPage(cdp, { width: 1280, height: 800, dpr: 2 });
  try {
    await page.setMedia([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    await page.goto(`${origin}/__harness/stress-200.html`);
    await sleep(400);

    // 1. Strict no-prefetch check BEFORE scrolling
    const initialNoPrefetch = await page.evaluate(`window.__stressApi.getOffscreenUnloadedCount()`);
    const initialReqs = page.network.requests.map((r) => r.pathname);
    const initialStoryReqs = initialReqs.filter((p) => p.includes("/animation/stories/"));
    const initialManifestReqs = initialReqs.filter((p) => p.includes("manifest.json"));
    const initialAssetReqs = initialReqs.filter((p) => p.startsWith("/styles/ink-illustration/"));

    // 2. Repeated scrolling across all 200 mixed assets (2 full top-to-bottom sweeps)
    const docHeight = await page.evaluate(`document.documentElement.scrollHeight`);
    for (let sweep = 0; sweep < 2; sweep++) {
      for (let y = 0; y <= docHeight; y += 520) {
        await page.evaluate(`window.scrollTo(0, ${y})`);
        await sleep(35);
      }
      await page.evaluate(`window.scrollTo(0, ${docHeight})`);
      await sleep(120);
      await page.evaluate(`window.scrollTo(0, 0)`);
      await sleep(120);
    }
    // Wait for all 200 assets to finish decoding
    await page.evaluate(`Promise.all([...document.querySelectorAll(".slot-box img")].map((img) =>
      img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })
    ))`);
    await sleep(200);

    const afterScrollLight = await page.evaluate(`window.__stressApi.inspectAssets()`);

    // 3. Dark/light theme switching (2 full light -> dark -> light cycles)
    await page.setMedia([
      { name: "prefers-color-scheme", value: "dark" },
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    await sleep(350);
    await page.evaluate(`Promise.all([...document.querySelectorAll(".slot-box picture img")].map((img) =>
      img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })
    ))`);
    const darkState = await page.evaluate(`window.__stressApi.inspectAssets()`);

    await page.setMedia([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    await sleep(250);
    const backToLight = await page.evaluate(`window.__stressApi.inspectAssets()`);

    // 4. Viewport rotation (portrait 390x844 <-> landscape 844x390 <-> desktop 1280x800, 2 cycles)
    const rotationResults = [];
    for (const vp of [
      { label: "portrait-390x844", width: 390, height: 844, dpr: 2, mobile: true },
      { label: "landscape-844x390", width: 844, height: 390, dpr: 2, mobile: true },
      { label: "portrait-390x844-2", width: 390, height: 844, dpr: 2, mobile: true },
      { label: "desktop-1280x800", width: 1280, height: 800, dpr: 2, mobile: false },
    ]) {
      await page.setViewport(vp);
      await sleep(180);
      const metrics = await page.evaluate(`({
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      })`);
      rotationResults.push({ ...vp, ...metrics });
    }

    // 5. prefers-reduced-motion toggle test
    await page.setMedia([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await sleep(100);
    const storiesBeforeRm = page.network.requests.filter((r) => r.pathname.includes("/animation/stories/")).length;
    await page.evaluate(`window.__stressApi.playAnim()`);
    await sleep(120);
    const activeUnderRm = await page.evaluate(`window.__stressApi.getAnimActive()`);
    const storiesAfterRm = page.network.requests.filter((r) => r.pathname.includes("/animation/stories/")).length;

    // Disable reduced motion -> play activates animation
    await page.setMedia([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    await sleep(80);
    await page.evaluate(`window.__stressApi.playAnim()`);
    await sleep(150);
    const activeNormal = await page.evaluate(`window.__stressApi.getAnimActive()`);

    // Toggle reduced motion back ON mid-flight -> immediately cancels and restores rest
    await page.setMedia([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await sleep(120);
    const activeAfterLiveRm = await page.evaluate(`window.__stressApi.getAnimActive()`);

    // 6. 50x animation mount/play/detach zero-leak check in real Chromium
    await page.setMedia([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    await sleep(60);
    const detachCycles = await page.evaluate(`window.__stressApi.runDetachCycles(50)`);
    await page.evaluate(`window.__stressApi.detachMain()`);
    const mainAfterDetach = await page.evaluate(`window.__stressApi.getAnimStats()`);

    const cls = await page.evaluate(`window.__oiCls`);

    return {
      pass:
        initialNoPrefetch.offscreenHydrated === 0 &&
        initialNoPrefetch.offscreenTotal >= 150 &&
        initialStoryReqs.length === 0 &&
        initialManifestReqs.length === 0 &&
        afterScrollLight.hydrated === 200 &&
        afterScrollLight.brokenImgs.length === 0 &&
        afterScrollLight.webpCount === afterScrollLight.picCount &&
        darkState.darkWebpCount === darkState.picCount &&
        backToLight.darkWebpCount === 0 &&
        rotationResults.every((r) => !r.overflow) &&
        !activeUnderRm &&
        storiesBeforeRm === storiesAfterRm &&
        activeNormal &&
        !activeAfterLiveRm &&
        detachCycles.allDestroyed &&
        detachCycles.remainingActiveRuns === 0 &&
        detachCycles.remainingBoundSlots === 0 &&
        detachCycles.remainingPending === 0 &&
        detachCycles.activeDomLeft === 0 &&
        mainAfterDetach.destroyed &&
        cls.maxSession <= 0.05 &&
        page.network.failed.length === 0 &&
        page.network.consoleErrors.length === 0 &&
        page.network.pageErrors.length === 0,
      noPrefetch: {
        ...initialNoPrefetch,
        initialAssetRequestCount: initialAssetReqs.length,
        initialStoryRequests: initialStoryReqs.length,
        initialManifestRequests: initialManifestReqs.length,
      },
      afterScrollLight,
      darkMode: {
        picCount: darkState.picCount,
        darkWebpCount: darkState.darkWebpCount,
        revertedToLightDarkWebpCount: backToLight.darkWebpCount,
      },
      rotations: rotationResults,
      reducedMotion: {
        activeUnderRm,
        storyRequestsUnderRm: storiesAfterRm - storiesBeforeRm,
        activeNormal,
        activeAfterLiveRm,
      },
      animationDetach: {
        ...detachCycles,
        mainAfterDetach,
      },
      cls: {
        maxSession: Number(cls.maxSession.toFixed(6)),
        total: Number(cls.total.toFixed(6)),
        entryCount: cls.entries.length,
      },
      failedRequests: page.network.failed,
      consoleErrors: page.network.consoleErrors,
      pageErrors: page.network.pageErrors,
    };
  } finally {
    await page.close();
  }
}

async function runFirstPaintBytesSuite(cdp, origin) {
  const results = {};
  for (const dpr of [1, 2]) {
    results[`dpr${dpr}`] = {};
    for (const mode of ["master-png", "picture", "img", "svg-optimized"]) {
      const page = await openPage(cdp, { width: 1280, height: 900, dpr });
      try {
        await page.setMedia([{ name: "prefers-color-scheme", value: "light" }]);
        await page.goto(`${origin}/__harness/first-paint-${mode}.html`);
        await sleep(300);
        await page.evaluate(`Promise.all([...document.querySelectorAll("img")].map((img) =>
          img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })
        ))`);
        const assetReqs = page.network.requests.filter((r) => r.pathname.startsWith("/styles/ink-illustration/"));
        const bytes = assetReqs.reduce((acc, r) => acc + r.encodedDataLength, 0);
        const cls = await page.evaluate(`window.__oiCls.maxSession`);
        results[`dpr${dpr}`][mode] = {
          requestCount: assetReqs.length,
          downloadedBytes: bytes,
          urls: assetReqs.map((r) => r.pathname),
          cls: Number(cls.toFixed(6)),
          failedRequests: page.network.failed,
        };
      } finally {
        await page.close();
      }
    }
    const master = results[`dpr${dpr}`]["master-png"].downloadedBytes;
    for (const mode of ["picture", "img", "svg-optimized"]) {
      const b = results[`dpr${dpr}`][mode].downloadedBytes;
      results[`dpr${dpr}`][mode].reductionPctVsMasterPng = Number((((master - b) / master) * 100).toFixed(2));
    }
  }
  const pass =
    results.dpr1.picture.reductionPctVsMasterPng >= 60 &&
    results.dpr2.picture.reductionPctVsMasterPng >= 60 &&
    results.dpr1.img.reductionPctVsMasterPng >= 60 &&
    results.dpr2.img.reductionPctVsMasterPng >= 60 &&
    results.dpr1["svg-optimized"].reductionPctVsMasterPng >= 60 &&
    results.dpr2["svg-optimized"].reductionPctVsMasterPng >= 60;
  return { pass, ...results };
}

async function runFallbackSuite(cdp, origin) {
  const page = await openPage(cdp, { width: 1024, height: 768, dpr: 2 });
  try {
    await page.setMedia([{ name: "prefers-color-scheme", value: "light" }]);
    await page.goto(`${origin}/__harness/fallback.html`);
    await sleep(350);

    const state = await page.evaluate(`(() => {
      const normalImg = document.querySelector("#normal img");
      const pngFallbackImg = document.querySelector("#png-fallback img");
      const brokenFallback = document.querySelector("#broken-fallback");
      const brokenRect = brokenFallback ? brokenFallback.getBoundingClientRect() : null;
      return {
        normalCurrentSrc: normalImg.currentSrc,
        normalNaturalWidth: normalImg.naturalWidth,
        pngFallbackCurrentSrc: pngFallbackImg.currentSrc,
        pngFallbackNaturalWidth: pngFallbackImg.naturalWidth,
        brokenHandled: window.__brokenHandled,
        brokenBefore: window.__brokenBefore,
        brokenAfter: brokenRect ? { width: brokenRect.width, height: brokenRect.height } : null,
        brokenText: brokenFallback?.textContent ?? null,
        cls: window.__oiCls.maxSession,
      };
    })()`);

    const geometryPreserved =
      state.brokenAfter &&
      Math.abs(state.brokenAfter.width - state.brokenBefore.width) < 1 &&
      Math.abs(state.brokenAfter.height - state.brokenBefore.height) < 1;

    return {
      pass:
        state.normalCurrentSrc.endsWith(".webp") &&
        state.normalNaturalWidth > 0 &&
        state.pngFallbackCurrentSrc.endsWith(".png") &&
        state.pngFallbackNaturalWidth > 0 &&
        state.brokenHandled === true &&
        geometryPreserved === true &&
        state.cls <= 0.05 &&
        page.network.consoleErrors.length === 0 &&
        page.network.pageErrors.length === 0,
      ...state,
      geometryPreserved,
      cls: Number(state.cls.toFixed(6)),
    };
  } finally {
    await page.close();
  }
}

async function runEmailSuite(cdp, origin) {
  const viewports = [
    { label: "mobile320", width: 320, height: 700, dpr: 2, mobile: true },
    { label: "email600", width: 600, height: 900, dpr: 2, mobile: false },
  ];
  const results = {};
  for (const vp of viewports) {
    const page = await openPage(cdp, vp);
    try {
      await cdp.send("Emulation.setScriptExecutionDisabled", { value: true }, page.sessionId);
      await page.goto(`${origin}/__harness/email.html`);
      await sleep(300);
      // Re-enable JS strictly for read-only DOM inspection after static email render
      await cdp.send("Emulation.setScriptExecutionDisabled", { value: false }, page.sessionId);
      const inspect = await page.evaluate(`(() => {
        const html = document.getElementById("email-body").innerHTML;
        const imgs = [...document.querySelectorAll("#email-body img")];
        return {
          imgCount: imgs.length,
          allLoaded: imgs.every((i) => i.complete && i.naturalWidth > 0),
          allPng: imgs.every((i) => i.currentSrc.endsWith(".png")),
          allHaveIntDims: imgs.every((i) => /^\\d+$/.test(i.getAttribute("width") || "") && /^\\d+$/.test(i.getAttribute("height") || "")),
          hasForbiddenMarkup: /<svg\\b|<script\\b|<picture\\b|srcset=|var\\(--/i.test(html),
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        };
      })()`);
      results[vp.label] = {
        ...inspect,
        failedRequests: page.network.failed,
      };
    } finally {
      await page.close();
    }
  }
  const pass = Object.values(results).every(
    (r) => r.imgCount === 3 && r.allLoaded && r.allPng && r.allHaveIntDims && !r.hasForbiddenMarkup && !r.overflow && r.failedRequests.length === 0
  );
  return { pass, ...results };
}

async function checkProofSurface(cdp, origin) {
  const page = await openPage(cdp, { width: 1440, height: 900 });
  const checks = {};
  try {
    await page.goto(`${origin}/#different`);
    checks.ready = await untilTrue(page, `document.querySelector("[data-ground] button:enabled") &&
      document.querySelector("#different [data-svg] svg")?.getBBox().width > 0`);
    if (!checks.ready) return checks;
    for (const [surface, scheme, color, ink] of [["night", "night", "rgb(10, 10, 10)", "rgb(255, 255, 255)"],
                                                ["paper", "white", "rgb(255, 255, 255)", "rgb(17, 17, 17)"]]) {
      await page.evaluate(`document.querySelector('[data-ground] [data-value="${surface}"]').click()`);
      checks[surface] = await untilTrue(page, `(() => {
        const section = document.querySelector("#different");
        const drawing = section.querySelector("[data-svg] svg path");
        return section.dataset.surface === "${surface}" && section.dataset.scheme === "${scheme}" &&
          section.querySelector('[data-ground] [aria-pressed="true"]').dataset.value === "${surface}" &&
          getComputedStyle(section).backgroundColor === "${color}" && getComputedStyle(drawing).fill === "${ink}";
      })()`);
    }
    const { failed, pageErrors, consoleErrors } = page.network;
    checks.clean = !failed.length && !pageErrors.length && !consoleErrors.length;
    return checks;
  } finally {
    await page.close();
  }
}

async function checkIconPairs(cdp, origin) {
  const page = await openPage(cdp, { width: 1440, height: 900 });
  const checks = {};
  const press = (selector) => page.evaluate(`document.querySelector("#origin ${selector}").click()`);
  try {
    await page.goto(`${origin}/#origin`);
    checks.ready = await untilTrue(page, `document.querySelector("#origin [data-film-play]:enabled") &&
      document.querySelectorAll("[data-pair-art] > svg").length === 2 && document.querySelector("[data-pair] > svg path[d]")`);
    if (!checks.ready) return checks;
    await page.evaluate(`document.querySelector("[data-pair]").scrollIntoView({ block: "center", behavior: "instant" })`);
    await press("[data-film-play]");
    checks.message = await untilTrue(page, `document.querySelectorAll("[data-pair-icon] circle").length === 3 &&
      document.querySelector("[data-pair-art] svg defs")`);
    await press("[data-value=bell]");
    checks.bell = await untilTrue(page, `document.querySelector('[data-pair="bell"] [data-kind="sheet"]') &&
      document.querySelector("#origin [data-film-play]").hidden`);
    await press("[data-value=rotate-ccw]");
    checks.undo = await untilTrue(page, `document.querySelector('[data-pair="rotate-ccw"] [data-kind="spot"]') &&
      document.querySelectorAll("[data-pair-art]:not([hidden])").length === 1 && !document.querySelector("[data-pair] > svg path[d]") &&
      document.querySelector("[data-pair-icon]").getAttribute("aria-label") === "Undo icon" &&
      document.querySelector("[data-pair-note]").textContent.includes("eraser")`);
    const { failed, pageErrors, consoleErrors } = page.network;
    checks.clean = !failed.length && !pageErrors.length && !consoleErrors.length;
    return checks;
  } finally {
    await page.close();
  }
}

async function checkMaking(cdp, origin) {
  const page = await openPage(cdp, { width: 1440, height: 900 });
  const checks = {};
  const pick = (group, value) => page.evaluate(`document.querySelector('#make [data-${group}] [data-value="${value}"]').click()`);
  const selected = (step) => `document.querySelector('#make [data-step="${step}"][aria-current="step"]')`;
  const verdict = (text) => untilTrue(page, `document.querySelector("#make [data-verdict]").textContent.includes(${JSON.stringify(text)})`);
  try {
    await page.goto(`${origin}/#make`);
    checks.message = await untilTrue(page, `${selected("message")} && document.querySelector("[data-make-view]").textContent.includes("card")`);
    if (!checks.message) return checks;
    for (const step of ["pose", "gesture", "ink"]) {
      await pick("make-steps", step);
      checks[step] = await untilTrue(page, `${selected(step)} && document.querySelector("[data-make-view] svg")`);
    }
    checks.drawn = await verdict("Gap 1.70 pt");
    await pick("pressure", "0.5");
    checks.light = await verdict("Gap 0.75 pt");
    await pick("tilt", "-14");
    checks.combined = await verdict("Gap 1.50 pt");
    await pick("pressure", "2.5");
    checks.heavy = await verdict("Ink 23.0%");
    await pick("make-steps", "motion");
    checks.motion = await untilTrue(page, `${selected("motion")} && document.querySelector("#make [data-film-play]:enabled") &&
      document.querySelector("#make [data-make-check]").hidden`);
    checks.examples = await page.evaluate(`document.querySelector("#make-install").textContent === document.querySelector("#install-cmd").textContent &&
      document.querySelector("#make-example").textContent === document.querySelector("#quickstart").textContent`);
    const { failed, pageErrors, consoleErrors } = page.network;
    checks.clean = !failed.length && !pageErrors.length && !consoleErrors.length;
    return checks;
  } finally {
    await page.close();
  }
}

async function checkDrawingPlan(cdp, origin) {
  const page = await openPage(cdp, { width: 1440, height: 900 });
  const checks = {};
  const press = (selector) => page.evaluate(`document.querySelector("#why ${selector}").click()`);
  const art = `document.querySelector("#why .film-art").getAttribute("aria-label")`;
  const ready = `document.querySelector("[data-plan-toggle]:enabled")`;
  try {
    await page.goto(`${origin}/#why`);
    checks.ready = await untilTrue(page, `${ready} && document.querySelector("#why .film-art svg")`);
    if (!checks.ready) return checks;
    checks.blind = await page.evaluate(`document.querySelector("[data-plan]").hidden && ${art}.startsWith("Drawing 1 of 3,") && !/card/.test(${art})`);
    await press("[data-plan-toggle]");
    checks.reveal = await page.evaluate(`!document.querySelector("[data-plan]").hidden &&
      document.querySelectorAll("[data-plan-row]").length === 6 && ${art}.includes("card")`);
    await page.evaluate(`document.querySelector("[data-plan-row]").focus()`);
    checks.pointer = await untilTrue(page, `(() => {
      const path = document.querySelector("#why .story-show > svg path[d]");
      const pin = document.querySelector("#why .story-show > svg circle");
      if (!path?.getTotalLength() || !pin) return false;
      const end = path.getPointAtLength(path.getTotalLength());
      return Math.hypot(end.x - pin.cx.baseVal.value, end.y - pin.cy.baseVal.value) < 1;
    })()`);
    await press("[data-value=empty-folder]");
    checks.folder = await untilTrue(page, `${ready} && ${art}.startsWith("Drawing 2 of 3,") && document.querySelector("[data-plan]").hidden`);
    await press("[data-plan-toggle]");
    checks.final = await page.evaluate(`${art}.includes("empty folder") && !document.querySelector("[data-plan-first]").hidden`);
    await press("[data-plan-first]");
    checks.first = await page.evaluate(`${art}.includes("paper plane")`);
    await press("[data-plan-first]");
    checks.restored = await page.evaluate(`${art}.includes("empty folder")`);
    await press("[data-value=no-documents]");
    checks.third = await untilTrue(page, `${ready} && ${art}.startsWith("Drawing 3 of 3,") && document.querySelector("[data-plan]").hidden`);
    const { failed, pageErrors, consoleErrors } = page.network;
    checks.clean = !failed.length && !pageErrors.length && !consoleErrors.length;
    return checks;
  } finally {
    await page.close();
  }
}

async function checkMotionChapter(cdp, origin) {
  const page = await openPage(cdp, { width: 390, height: 844, mobile: true });
  const click = (selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const checks = {};
  try {
    await page.goto(`${origin}/#motion`);
    checks.ready = await untilTrue(page, `document.querySelector("#motion [data-film-play]:enabled") &&
      document.querySelectorAll("#motion .film-strip img").length === 5`);
    if (!checks.ready) return checks;
    await page.evaluate(`document.querySelector("#motion .film-art").scrollIntoView({ block: "center", behavior: "instant" })`);
    const play = "#motion [data-film-play]";
    await click(play);
    checks.plays = await untilTrue(page, `document.querySelector("#motion .film-art svg defs") &&
      document.querySelector("${play}").textContent === "Stop"`);
    await click(play);
    checks.stops = await untilTrue(page, `!document.querySelector("#motion .film-art svg defs") &&
      document.querySelector("${play}").textContent === "Play"`);
    await click("#motion .film-strip li:nth-child(3) button");
    checks.seeks = await untilTrue(page, `document.querySelector('#motion .film-strip li:nth-child(3) button[aria-pressed="true"]') &&
      document.querySelector("#motion .film-art svg defs")`);
    await click('#motion [data-value="load-error"]');
    checks.switches = await untilTrue(page, `document.querySelector('#motion [data-film="load-error"] [data-film-play]:enabled') &&
      document.querySelector("#motion .film-strip img").src.endsWith("load-error-1.webp")`);
    await click('#places [data-value="empty-panel"]');
    const names = findIllustrations({ context: "micro", targetWidth: 64, placement: "empty-panel" }).map(({ name }) => name);
    checks.panel = names.length === 5 && await untilTrue(page, `JSON.stringify(JSON.parse(document.querySelector("#places [data-result]").textContent)) === ${JSON.stringify(JSON.stringify(names))}`);
    await click('#places [data-value="menu"]');
    checks.menu = await untilTrue(page, `document.querySelector("#places [data-result]").textContent === "[]"`);
    const { failed, consoleErrors, pageErrors, requests } = page.network;
    checks.clean = !failed.length && !consoleErrors.length && !pageErrors.length;
    checks.noStage = !requests.some((request) => request.pathname === "/site/stage.js");
    return checks;
  } finally {
    await page.close();
  }
}

async function checkChapterRetry(cdp, origin, server) {
  const page = await openPage(cdp);
  const checks = {};
  const file = "/site/chapters.js";
  try {
    server.rules.set(file, { answer: "404" });
    await page.goto(`${origin}/#why`);
    checks.fallback = await untilTrue(page, `document.querySelector("[data-plan]").offsetHeight > 0 &&
      [...document.querySelectorAll("[data-story]")].every((section) => section.querySelector("[data-load-notice].is-shown")?.offsetHeight > 0)`);
    server.rules.delete(file);
    await page.evaluate(`scrollTo({ top: 0, behavior: "instant" })`);
    await page.evaluate(`new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))`);
    await page.evaluate(`document.querySelector("#why").scrollIntoView({ behavior: "instant" })`);
    checks.retry = await untilTrue(page, `document.querySelector("[data-plan-toggle]:enabled") && !document.querySelector("[data-load-notice]") &&
      document.querySelector("[data-plan]").hidden && document.querySelector("#why .film-art svg")`);
    checks.clean = !page.network.pageErrors.length && page.network.failed.length > 0 && page.network.failed.every((failure) => failure.startsWith(file + " "));
    return checks;
  } finally {
    server.rules.delete(file);
    await page.close();
  }
}

async function checkStageRetry(cdp, origin, server) {
  const page = await openPage(cdp);
  const checks = {};
  const file = "/site/stage.js";
  try {
    server.rules.set(file, { answer: "404" });
    await page.goto(`${origin}/#quiet-ink`);
    if (!await untilTrue(page, `document.querySelector("#quiet-index button:enabled")`)) return { ready: false };
    for (const id of ["demo-index", "quiet-index"]) {
      await page.evaluate(`document.querySelector("#${id} button").click()`);
      checks[id] = await untilTrue(page, `(() => {
        const title = document.querySelector("#${id} .tile-title");
        return title.offsetHeight > 0 && title.textContent.includes("Press to try again") && !document.querySelector("#stage").open;
      })()`);
    }
    server.rules.delete(file);
    await page.evaluate(`document.querySelector("#quiet-index button").click()`);
    checks.retry = await untilTrue(page, `document.querySelector("#stage").open &&
      document.querySelector("#quiet-index .tile-title").textContent === document.querySelector("#quiet-index button").dataset.title`);
    checks.clean = !page.network.pageErrors.length && page.network.failed.length > 0 && page.network.failed.every((failure) => failure.startsWith(file + " "));
    return checks;
  } finally {
    server.rules.delete(file);
    await page.close();
  }
}

async function runLiveSiteSuite(cdp, origin, server) {
  // 1. Desktop 1440x900: nothing of the animation loads before it is asked for, and every control does what it says.
  const page = await openPage(cdp, { width: 1440, height: 900, dpr: 2 });
  const text = (selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent`);
  try {
    await page.goto(`${origin}/`);
    const ready = await untilTrue(page, `window.__oiReady === true && !document.querySelector("#footer-run").disabled`);
    await sleep(300);

    const initial = await page.evaluate(`({
      scenes: document.querySelectorAll("#demo-index button[data-value]").length,
      chosen: document.querySelector('#demo-index [aria-pressed="true"]').dataset.value,
      paperTop: Math.round(document.querySelector("[data-paper] > section:first-of-type").getBoundingClientRect().top + scrollY),
      stageEmpty: !document.querySelector("#stage").open && document.querySelector("#demo-slot").childElementCount === 0,
      last: document.querySelector("#last-art").dataset.scene,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    })`);
    const initialPaths = page.network.requests.map((r) => r.pathname);
    const initialEngineRequests = initialPaths.filter((p) => p.startsWith("/animation/") || p.includes("/animation/stories/")).length;

    const initialDeferred = initialPaths.filter((p) => /^\/site\/(?:stage\.js|quiet\.js|chapters\.js|chapters-data\.json|assets\/chapters\/)/.test(p));

    // The hero plays one turn of its story and comes to rest by itself.
    await page.evaluate(`document.querySelector("#hero-run").click()`);
    const heroPlays = await untilTrue(page, `document.querySelector('#hero-slot [data-fx-active="true"]')`);
    const heroRests = await untilTrue(page, `!document.querySelector('#hero-slot [data-fx-active="true"]') && /finished/.test(document.querySelector("#hero-status").textContent)`, 12000);

    // One choice opens the stage and changes its drawing, the copied source and the footer.
    await page.evaluate(`document.querySelector("#demo").scrollIntoView({ behavior: "instant" })`);
    await page.evaluate(`document.querySelector('#demo-index [data-value="chats"]').click()`);
    const chosen = await untilTrue(page, `document.querySelector("#last-art").dataset.scene === "chats"`);
    const source = fs.readFileSync(path.join(ROOT, "styles/ink-illustration/variants/svg/chats-v3.svg"), "utf8");
    const choice = {
      chosen,
      opens: await page.evaluate(`document.querySelector("#stage").open`),
      stageWhite: await page.evaluate(`(() => {
        const st = document.querySelector("#stage"), slot = document.querySelector("#demo-slot");
        return st.dataset.scheme === "white" && getComputedStyle(st).backgroundColor === "rgb(255, 255, 255)" && getComputedStyle(slot).color === "rgb(17, 17, 17)";
      })()`),
      preview: await page.evaluate(`document.querySelector("#demo-slot use").getAttribute("href").includes("chats-v3.svg")`),
      source: (await text("#scene-source")) === source,
      lastSource: (await text("#footer-source")) === source,
      lastButton: (await text("#footer-run")) === "Copy chats SVG",
    };
    await page.evaluate(`document.querySelector("#demo-play").click()`);
    choice.plays = await untilTrue(page, `document.querySelector('#demo-slot [data-fx-active="true"]')?.dataset.rigStory === "chats"`);
    await page.evaluate(`document.querySelector('#demo-index [data-value="welcome"]').click()`);
    // The next scene plays by itself, so look for the story of the one before.
    choice.nextStopsIt = await untilTrue(page, `!document.querySelector('#demo-slot [data-rig-story="chats"]') && document.querySelector("#last-art").dataset.scene === "welcome"`);
    choice.nextPlays = await untilTrue(page, `document.querySelector('#demo-slot [data-fx-active="true"]')?.dataset.rigStory === "welcome"`);
    await page.evaluate(`document.querySelector("#stage-next").click()`);
    choice.steps = await untilTrue(page, `document.querySelector("#last-art").dataset.scene === "context"`);
    await page.evaluate(`document.querySelector("#stage-close").click()`);
    choice.closes = await untilTrue(page, `!document.querySelector("#stage").open && !document.querySelector("#demo-slot [data-fx-active]") && document.activeElement.dataset.value === "context"`);
    // A filter shows the scenes of its contexts, and a scene from it is the same choice. A filter moves the page below it,
    // so press it with a real pointer: browsers count that move as an answer to the visitor, and the script's own shifts stay in the sum.
    const input = inputOf(cdp, page);
    const press = async (selector) => input.click(...(await page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`)));
    await press('#demo-filter [data-value="waiting"]');
    const seen = `[...document.querySelectorAll("#demo-index button:not([hidden])")].map((tile) => tile.dataset.value).sort().join()`;
    choice.filter = await untilTrue(page, `${seen} === "load-error,load-error-micro,loading,loading-micro,missing-page,offline,offline-micro"`);
    await page.evaluate(`document.querySelector('#demo-index [data-value="offline"]').click()`);
    choice.filtered = await untilTrue(page, `document.querySelector("#last-art").dataset.scene === "offline" && document.querySelector('#demo-index [aria-pressed="true"]').dataset.value === "offline"`);
    await page.evaluate(`document.querySelector("#stage-close").click()`);
    await untilTrue(page, `!document.querySelector("#stage").open`);
    await press('#demo-filter [data-value="all"]');
    choice.allAgain = await untilTrue(page, `document.querySelectorAll("#demo-index button:not([hidden])").length === ${SCENE_COUNT}`);
    // One press switches all drawings between black and white surfaces. Both src and srcset must change, or dense screens keep the old ink.
    const surfaces = { night: ["rgb(10, 10, 10)", "rgb(255, 255, 255)", true], paper: ["rgb(255, 255, 255)", "rgb(17, 17, 17)", false] };
    for (const [name, [ground, ink, dark]] of Object.entries(surfaces)) {
      await page.evaluate(`document.querySelector('#demo-surface [data-value="${name}"]').click()`);
      choice[`surface-${name}`] = await untilTrue(page, `(() => {
        const demo = document.querySelector("#demo"), stage = document.querySelector("#stage"), images = [...demo.querySelectorAll(".tile-art img")];
        const files = images.flatMap((img) => [img.getAttribute("src"), ...img.getAttribute("srcset").split(", ")]);
        return demo.dataset.surface === ${JSON.stringify(name)} && getComputedStyle(demo).backgroundColor === ${JSON.stringify(ground)}
          && stage.dataset.scheme === ${JSON.stringify(dark ? "night" : "white")} && getComputedStyle(stage).backgroundColor === ${JSON.stringify(ground)}
          && [...demo.querySelectorAll(".tile-art")].every((tile) => getComputedStyle(tile).color === ${JSON.stringify(ink)})
          && images.length > 20 && files.every((file) => file.includes("-dark.webp") === ${dark});
      })()`);
    }
    // Play all starts the drawings on the screen, and the same button stops them.
    await page.evaluate(`document.querySelector("#demo-wave").click()`);
    choice.wave = await untilTrue(page, `document.querySelectorAll('#demo-index [data-fx-active="true"]').length >= 4`);
    await page.evaluate(`document.querySelector("#demo-wave").click()`);
    choice.waveStops = await untilTrue(page, `!document.querySelector('#demo-index [data-fx-active="true"]')`);

    // Rotate to 390x844 mobile portrait and 844x390 landscape
    const wide = `document.documentElement.scrollWidth > document.documentElement.clientWidth`;
    await page.setViewport({ width: 390, height: 844, dpr: 2, mobile: true });
    await sleep(200);
    const mobileOverflow = await page.evaluate(wide);
    await page.setViewport({ width: 844, height: 390, dpr: 2, mobile: true });
    await sleep(200);
    const landscapeOverflow = await page.evaluate(wide);

    const cls = await page.evaluate(`window.__oiCls`);

    // 2. Reduced-motion live page check (separate clean context)
    const rmPage = await openPage(cdp, { width: 1440, height: 900, dpr: 2 });
    let rmSilent = false;
    let rmStoryRequests = 0;
    const proof = await checkProofSurface(cdp, origin);
    const pairs = await checkIconPairs(cdp, origin);
    const making = await checkMaking(cdp, origin);
    const plan = await checkDrawingPlan(cdp, origin);
    const motion = await checkMotionChapter(cdp, origin);
    const chapterRetry = await checkChapterRetry(cdp, origin, server);
    const retry = await checkStageRetry(cdp, origin, server);
    try {
      await rmPage.setMedia([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await rmPage.goto(`${origin}/`);
      await untilTrue(rmPage, `window.__oiReady === true`);
      await rmPage.evaluate(`document.querySelector("#hero-run").click()`);
      await sleep(250);
      rmSilent = await rmPage.evaluate(
        `!document.querySelector("[data-fx-active]") && /Reduced motion/.test(document.querySelector("#hero-status").textContent)`
      );
      await rmPage.evaluate(`document.querySelector("#motion").scrollIntoView({ behavior: "instant" })`);
      motion.reducedStrip = await untilTrue(rmPage, `document.querySelector("#motion .film-art").hidden &&
        document.querySelector("#motion [data-film-play]").hidden &&
        document.querySelectorAll("#motion .film-strip img").length === 5 &&
        [...document.querySelectorAll("#motion .film-strip img")].every((image) => image.naturalWidth && image.offsetWidth)`);
      motion.reducedSilent = !rmPage.network.requests.some((request) => request.pathname.startsWith("/animation/"));
      rmStoryRequests = rmPage.network.requests.filter((r) => r.pathname.includes("/animation/stories/")).length;
    } finally {
      await rmPage.close();
    }

    // 3. Arriving directly at Quiet Ink must hydrate the gallery and connect the shared stage.
    const quietPage = await openPage(cdp, { width: 390, height: 844, mobile: true });
    const quiet = {};
    try {
      await quietPage.goto(`${origin}/#quiet-ink`);
      quiet.ready = await untilTrue(quietPage, `document.querySelectorAll("[data-quiet]:enabled").length === 38 &&
        document.querySelector("#quiet-index .q-art svg")?.getBBox().width > 0`);
      if (quiet.ready) {
        const click = (selector) => quietPage.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
        const showing = (n) => untilTrue(quietPage, `document.querySelector('#stage[open][data-set="quiet"]:not(.is-flying)') &&
          document.querySelector("#demo-slot use")?.getAttribute("href") === document.querySelectorAll("#quiet-index button")[${n}].dataset.svg + "#ink"`);
        await click("#quiet-index button");
        quiet.opens = await showing(0);
        await click("#stage-next");
        quiet.steps = await showing(1);
        await click("#stage-close");
        quiet.closes = await untilTrue(quietPage, `!document.querySelector("#stage").open &&
          document.activeElement === document.querySelectorAll("#quiet-index button")[1]`);
      }
      const { failed, consoleErrors, pageErrors } = quietPage.network;
      quiet.clean = !failed.length && !consoleErrors.length && !pageErrors.length;
    } finally {
      await quietPage.close();
    }

    return {
      pass:
        ready &&
        initial.scenes === SCENE_COUNT &&
        initial.chosen === "chats-canvas" &&
        initial.paperTop <= 900 &&
        initial.stageEmpty &&
        initial.last === "chats-canvas" &&
        !initial.overflow &&
        initialEngineRequests === 0 &&
        initialDeferred.length === 0 &&
        Object.values(quiet).every(Boolean) &&
        Object.values(proof).every(Boolean) &&
        Object.values(pairs).every(Boolean) &&
        Object.values(making).every(Boolean) &&
        Object.values(plan).every(Boolean) &&
        Object.values(motion).every(Boolean) &&
        Object.values(chapterRetry).every(Boolean) &&
        Object.values(retry).every(Boolean) &&
        heroPlays &&
        heroRests &&
        Object.values(choice).every(Boolean) &&
        !mobileOverflow &&
        !landscapeOverflow &&
        rmSilent &&
        rmStoryRequests === 0 &&
        cls.maxSession <= 0.05 &&
        page.network.failed.length === 0 &&
        page.network.consoleErrors.length === 0 &&
        page.network.pageErrors.length === 0,
      ready,
      initial,
      initialEngineRequests,
      initialDeferred,
      proof,
      pairs,
      making,
      plan,
      chapterRetry,
      retry,
      motion,
      quiet,
      heroPlays,
      heroRests,
      choice,
      mobileOverflow,
      landscapeOverflow,
      rmSilent,
      rmStoryRequests,
      cls: {
        maxSession: Number(cls.maxSession.toFixed(6)),
        total: Number(cls.total.toFixed(6)),
        entryCount: cls.entries.length,
      },
      failedRequests: page.network.failed,
      consoleErrors: page.network.consoleErrors,
      pageErrors: page.network.pageErrors,
    };
  } finally {
    await page.close();
  }
}

async function runStageSuite(cdp, origin) {
  const page = await openPage(cdp, { width: 1000, height: 800, dpr: 2 });
  const { evaluate } = page;
  const failures = [];
  const expect = (ok, text) => {
    if (!ok) failures.push(text);
  };
  const namedImages = async (name) => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree", {}, page.sessionId);
    return nodes.filter((n) => !n.ignored && /^(image|img)$/i.test(n.role?.value ?? "") && n.name?.value === name).length;
  };
  const shoot = async (key) => {
    const clip = await evaluate(`(() => { const r = window.__stageApi.parts(${JSON.stringify(key)}).root.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: 640, height: r.height, scale: 1 }; })()`);
    return (await cdp.send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: false }, page.sessionId)).data;
  };
  /** Mean ink difference of two screenshots, as a share of the ink in the first. Edges differ by about 0.1, a wrong place or colour by more than 0.5. */
  const inkDelta = (a, b) =>
    evaluate(`(async () => {
      const read = async (data) => {
        const img = new Image();
        img.src = "data:image/png;base64," + data;
        await img.decode();
        const ctx = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, img.width, img.height).data;
      };
      const [a, b] = await Promise.all([read(${JSON.stringify(a)}), read(${JSON.stringify(b)})]);
      let diff = 0, ink = 0;
      for (let i = 1; i < a.length; i += 4) { diff += Math.abs(a[i] - b[i]); ink += Math.abs(a[i] - 0x1e); }
      return diff / ink;
    })()`);

  try {
    await page.setMedia([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    await page.goto(`${origin}/__harness/stage.html`);
    for (let i = 0; i < 100 && !(await evaluate(`window.__stageReady === true`)); i++) await sleep(50);
    await sleep(200);

    const rows = {};
    for (const key of Object.keys(STAGE_SLOTS).flatMap((slot) => STAGE_KINDS.map((kind) => `${slot}-${kind}`))) {
      const name = key.replace("-", " ");
      const id = JSON.stringify(key);
      await evaluate(`window.__stageApi.parts(${id}).root.scrollIntoView({ block: "center" })`);
      const restShot = await shoot(key);
      const names = [await namedImages(name)];
      await evaluate(`void window.__stageApi.open(${id})`);
      await evaluate(`window.__stageApi.watchShifts()`);

      await evaluate(`window.__stageApi.seek(0)`);
      const start = await evaluate(`window.__stageApi.check()`);
      const delta = await inkDelta(restShot, await shoot(key));
      names.push(await namedImages(name));

      // The end of a story that holds is the held pose. The slot then changes its size.
      await evaluate(`window.__stageApi.seek(1e6)`);
      const held = await evaluate(`window.__stageApi.check()`);
      names.push(await namedImages(name));
      await evaluate(`window.__stageApi.unwatchShifts()`);
      await evaluate(`window.__stageApi.resize("180px")`);
      const narrow = await evaluate(`window.__stageApi.check()`);
      await evaluate(`window.__stageApi.resize("")`);
      const wide = await evaluate(`window.__stageApi.check()`);

      await evaluate(`window.__stageApi.watchShifts()`);
      const end = await evaluate(`window.__stageApi.close()`);
      await evaluate(`window.__stageApi.unwatchShifts()`);
      names.push(await namedImages(name));

      expect(start.moved <= 0.01 && held.moved <= 0.01 && wide.moved <= 0.01, `${key}: the page moved by ${Math.max(start.moved, held.moved, wide.moved)} px`);
      expect(!start.scroll && !held.scroll && !wide.scroll, `${key}: the stage changes what the slot can scroll`);
      for (const [when, state] of Object.entries({ start, held, narrow, wide })) {
        expect(state.covers, `${key}: the stage misses the picture at "${when}": ${state.stage} against ${state.painted}`);
        expect(state.inPlace, `${key}: the picture left its slot at "${when}"`);
      }
      expect(delta <= 0.2, `${key}: the first frame differs from the picture by ${(100 * delta).toFixed(1)}% of its ink`);
      expect(names.every((n) => n === 1), `${key}: images named "${name}" at rest, start, held, after: ${names}`);
      expect(end.sameMarkup && end.sameLayout, `${key}: the slot is not the same after playback`);
      expect(end.opacity === (key.startsWith("styled") ? "0.9" : "1"), `${key}: the picture ends with opacity ${end.opacity}`);
      rows[key] = { movedPx: Math.max(start.moved, held.moved, wide.moved), ink: start.ink, firstFrameDelta: Number(delta.toFixed(4)), names: names.join() };
    }

    // A caption is not part of the drawing: it stays visible and in place.
    const caption = {};
    for (const kind of STAGE_KINDS) {
      const key = JSON.stringify(`captioned-${kind}`);
      await evaluate(`window.__stageApi.parts(${key}).root.scrollIntoView({ block: "center" })`);
      const seen = (caption[kind] = await evaluate(`(async () => {
        const api = window.__stageApi;
        api.open(${key});
        await api.seek(0);
        const { slot, stage, node } = api.parts(${key});
        const art = node.firstElementChild;
        const out = { figure: getComputedStyle(node).opacity, art: getComputedStyle(art).opacity, same: JSON.stringify(stage.getBoundingClientRect()) === JSON.stringify(art.getBoundingClientRect()), moved: api.check().moved };
        return { ...out, ...api.close(), slotClean: !slot.querySelector("[data-fx-active]") };
      })()`));
      expect(seen.figure === "1" && seen.art === "0" && seen.same && seen.moved === 0 && seen.sameMarkup && seen.slotClean, `captioned ${kind}: ${JSON.stringify(seen)}`);
    }

    // A picture that is not shown has no box, so its stage has none either.
    const absent = await evaluate(`(async () => {
      const api = window.__stageApi, { node, slot } = api.parts("block-svg"), display = node.style.display;
      node.style.display = "none";
      api.open("block-svg");
      await api.seek(0);
      const { width, height } = api.parts("block-svg").stage.getBoundingClientRect();
      const out = [width, height, slot.scrollWidth - slot.clientWidth, slot.scrollHeight - slot.clientHeight];
      node.style.display = display;
      await api.frame();
      out.push(api.check().covers);
      api.close();
      return out;
    })()`);
    expect(absent.join() === "0,0,0,0,true", `picture with display: none, then shown: ${absent}`);

    // The colour follows a theme switch during a held pose, when the picture inherits it and when it uses a variable.
    const theme = await evaluate(`(async () => {
      const api = window.__stageApi, out = {};
      for (const [how, css] of [["inherits", ""], ["variable", "var(--foreground)"], ["inline", "rgb(1, 2, 3)"], ["class", ""]]) {
        const { node } = api.parts("block-svg");
        const inline = node.getAttribute("style");
        node.style.color = css;
        if (how === "class") node.classList.add("red");
        api.open("block-svg");
        await api.seek(1e6);
        const ink = () => getComputedStyle(api.parts("block-svg").stage).color;
        const before = ink();
        document.body.style.color = "rgb(9, 9, 9)";
        document.documentElement.style.setProperty("--foreground", "rgb(9, 9, 9)");
        if (how === "inline") node.style.color = "rgb(4, 5, 6)";
        if (how === "class") node.classList.replace("red", "blue");
        await api.frame();
        out[how] = [before, ink()];
        api.close();
        document.body.style.color = "";
        document.documentElement.style.removeProperty("--foreground");
        node.setAttribute("style", inline);
        node.classList.remove("blue");
      }
      return out;
    })()`);
    expect(theme.inherits.join() === "rgb(244, 236, 222),rgb(9, 9, 9)" && theme.variable.join() === theme.inherits.join(), `theme switch: ${JSON.stringify(theme)}`);
    for (const how of ["inline", "class"]) expect(theme[how].join() === "rgb(1, 2, 3),rgb(4, 5, 6)", `colour change by the host, ${how}: ${JSON.stringify(theme[how])}`);

    // A class can change the strength of the picture too. The picture does not show through, and gets no fade afterwards.
    const faded = await evaluate(`(async () => {
      const api = window.__stageApi;
      const { node } = api.parts("block-svg");
      const inline = node.getAttribute("style");
      api.open("block-svg");
      await api.seek(1e6);
      node.classList.add("faded");
      await api.frame();
      const during = [api.parts("block-svg").stage, node].map((el) => getComputedStyle(el).opacity);
      window.__case.detach();
      const after = [getComputedStyle(node).opacity, node.getAttribute("style") === inline, node.getAnimations().length];
      node.classList.remove("faded");
      return [...during, ...after];
    })()`);
    expect(faded.join() === "0.4,0,0.4,true,0", `opacity from a class: ${JSON.stringify(faded)}`);

    // A host that removes, replaces or re-addresses the picture ends the run before its own next task.
    const replaced = await evaluate(`(async () => {
      const api = window.__stageApi, out = {};
      const change = {
        remove: ({ node }) => node.remove(),
        removeStyled: ({ node }) => node.remove(), // it has a transition
        replace: ({ node }) => node.replaceWith(Object.assign(document.createElement("b"), { textContent: "new" })),
        clear: ({ slot }) => slot.replaceChildren(),
        url: ({ node }) => node.querySelector("use").setAttribute("href", "/styles/ink-illustration/artwork/chats-v3.svg#ink"),
        // The scene of a mounted mask changes. A framework can keep the frame and replace the inner span, or keep both.
        maskSpan: ({ node }) => node.replaceChildren(...document.querySelector("#next-mask").content.firstElementChild.cloneNode(true).children),
        maskStyle: ({ node }) => (node.firstElementChild.style.cssText = document.querySelector("#next-mask").content.firstElementChild.firstElementChild.style.cssText),
        maskClass: ({ node }) => node.firstElementChild.classList.add("other-mask"),
        xlink: ({ node }) => node.querySelector("use").setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#x"),
      };
      for (const [how, act] of Object.entries(change)) {
        const key = how === "removeStyled" ? "styled-svg" : how.startsWith("mask") ? "block-mask" : "block-svg";
        const { slot, node } = api.parts(key), copy = node.cloneNode(true);
        const { player, detach } = api.open(key);
        const inline = node.getAttribute("style");
        await player.playSlot(slot);
        act({ slot, node });
        const after = slot.querySelectorAll("*").length - slot.querySelectorAll("[data-fx-active], [data-fx-active] *").length;
        await Promise.resolve();
        out[how] = { ended: player.getStats().activeRuns === 0 && !slot.querySelector("[data-fx-active]"), hostContentKept: slot.querySelectorAll("*").length === after, inlineKept: node.getAttribute("style") === inline };
        detach();
        slot.replaceChildren(copy);
      }
      return out;
    })()`);
    for (const [how, r] of Object.entries(replaced)) expect(r.ended && r.hostContentKept && r.inlineKept, `host change "${how}": ${JSON.stringify(r)}`);

    const cls = await evaluate(`window.__stageApi.shifts()`);
    expect(cls === 0, `layout shift score of playback: ${cls}`);
    expect(page.network.failed.length + page.network.consoleErrors.length + page.network.pageErrors.length === 0, `errors: ${[...page.network.failed, ...page.network.consoleErrors, ...page.network.pageErrors]}`);

    // The rig cannot load, then can. The picture stays, one error is logged, and the next play works where the browser asks for a failed module again.
    // Chromium 153 remembers the failure until the page loads again, Chrome 159 does not. A second address of the same file shows which kind this is.
    const retry = await openPage(cdp, { width: 1000, height: 800 });
    let recovery;
    try {
      await cdp.send("Network.setBlockedURLs", { urls: ["*svg-rig.mjs*"] }, retry.sessionId);
      await retry.goto(`${origin}/__harness/stage.html`);
      for (let i = 0; i < 100 && !(await retry.evaluate(`window.__stageReady === true`)); i++) await sleep(50);
      const play = `(async () => { const { player, slot } = window.__case; const run = await player.playSlot(slot); return { played: Boolean(run), opacity: getComputedStyle(window.__stageApi.parts("block-svg").node).opacity }; })()`;
      await retry.evaluate(`void window.__stageApi.open("block-svg")`);
      const blocked = await retry.evaluate(play);
      const logged = retry.network.consoleErrors.length;
      const probe = `import("/animation/engine/svg-rig.mjs?probe").then(() => true, () => false)`;
      await retry.evaluate(probe);
      await cdp.send("Network.setBlockedURLs", { urls: [] }, retry.sessionId);
      recovery = { blocked, logged, browserAsksAgain: await retry.evaluate(probe), after: await retry.evaluate(play) };
    } finally {
      await retry.close();
    }
    expect(!recovery.blocked.played && recovery.blocked.opacity === "1" && recovery.logged === 1 && recovery.after.played === recovery.browserAsksAgain && recovery.after.opacity === (recovery.after.played ? "0" : "1"), `rig that fails once: ${JSON.stringify(recovery)}`);

    return { pass: failures.length === 0, failures, cases: Object.keys(rows).length, rows, caption, theme, faded, replaced, recovery, cls };
  } finally {
    await page.close();
  }
}

/** Follow the README and the setup page as a reader without a bundler: run their copy commands and their code, then hover. */
async function runReadmeSuite(cdp) {
  const blocks = (text) => [...text.matchAll(/```(\w+)\n([\s\S]*?)```/g)].map(([, lang, code]) => ({ lang, code }));
  const copies = (list) => list.filter(({ lang }) => lang === "sh").flatMap(({ code }) => code.split("\n").filter((line) => /^(mkdir|cp) /.test(line)));
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const setup = fs.readFileSync(path.join(ROOT, "setup.md"), "utf8");
  const code = (text, part) => blocks(text).find((block) => block.lang === "js" && block.code.includes(part)).code;
  const quickStart = code(readme, "renderIllustrationHtml(");
  // The hover section replaces the last statement of the quick start.
  const program = quickStart.slice(0, quickStart.indexOf("console.log(")) + code(readme, "data-fx-slot>");
  const pages = {
    "README.md": [copies(blocks(readme)), code(readme, 'from "/open-illustration/animation/lazy.mjs"')],
    "setup.md": [[...copies(blocks(readme)).slice(0, 2), ...copies(blocks(setup.split("### Hover and click animation")[1]))], code(setup, 'from "/open-illustration/animation/lazy.mjs"')],
  };
  const result = {};
  for (const [name, [commands, hover]] of Object.entries(pages)) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "oi-readme-"));
    const site = path.join(dir, "public");
    let server;
    try {
      fs.mkdirSync(path.join(dir, "node_modules/@phil8-li"), { recursive: true });
      fs.symlinkSync(REAL_ROOT, path.join(dir, "node_modules/@phil8-li/open-illustration"), "dir");
      for (const command of commands) execFileSync("sh", ["-c", command], { cwd: dir });
      if (name === "README.md") {
        // Also execute the exact verbatim first quick-start example before the hover replacement.
        fs.writeFileSync(path.join(dir, "welcome-verbatim.mjs"), quickStart);
        fs.writeFileSync(path.join(site, "welcome-verbatim.html"), execFileSync(process.execPath, ["welcome-verbatim.mjs"], { cwd: dir }));
      }
      fs.writeFileSync(path.join(dir, "welcome.mjs"), program);
      fs.writeFileSync(path.join(site, "hover.mjs"), hover);
      fs.writeFileSync(path.join(site, "welcome.html"), execFileSync(process.execPath, ["welcome.mjs"], { cwd: dir }));
      server = http.createServer((req, res) => {
        const pathname = new URL(req.url, "http://127.0.0.1").pathname;
        const file = pathname === "/favicon.ico" ? path.join(ROOT, "site/favicon.svg") : resolvePath(fs.realpathSync(site), pathname);
        const found = file && fs.statSync(file, { throwIfNoEntry: false })?.isFile();
        res.writeHead(found ? 200 : 404, { "Content-Type": (found && MIME[path.extname(file)]) || "text/plain" });
        res.end(found ? fs.readFileSync(file) : "not found");
      });
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      const page = await openPage(cdp, { width: 800, height: 600 });
      try {
        let verbatimOk = true;
        if (name === "README.md") {
          await page.goto(`http://127.0.0.1:${server.address().port}/welcome-verbatim.html`);
          const maskLoaded = () => page.network.requests.some((r) => /welcome-\d+w\.webp$/.test(r.pathname) && r.status === 200 && r.finished);
          for (let i = 0; i < 100 && !maskLoaded(); i++) {
            await page.evaluate("new Promise((r) => requestAnimationFrame(() => r(true)))");
          }
          const ready = await page.evaluate("document.readyState === 'complete'");
          const box = await page.evaluate(`(() => { const el = document.querySelector('[role="img"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })()`);
          verbatimOk = Boolean(ready && maskLoaded() && box && box.w === 224 && box.h === 168 && !page.network.failed.length && !page.network.pageErrors.length);
        }
        await page.goto(`http://127.0.0.1:${server.address().port}/welcome.html`);
        const move = (x, y) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }, page.sessionId);
        const story = `document.querySelector("[data-fx-slot] > [data-fx-active]")?.dataset.rigStory ?? null`;
        const until = async (value) => {
          for (let i = 0; i < 200 && (await page.evaluate(story)) !== value; i++) await sleep(50);
          return page.evaluate(story);
        };
        await sleep(300);
        await move(60, 60);
        const plays = await until("welcome");
        await move(700, 500);
        const atRest = await until(null);
        const errors = [...page.network.failed, ...page.network.consoleErrors, ...page.network.pageErrors];
        result[name] = { pass: verbatimOk && plays === "welcome" && atRest === null && !errors.length, verbatimOk, commands: commands.length, plays, atRest, errors };
      } finally {
        await page.close();
      }
    } finally {
      server?.closeAllConnections();
      server?.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  return { pass: Object.values(result).every((r) => r.pass), ...result };
}

async function runSoakSuite(cdp, origin) {
  const page = await openPage(cdp, { width: 1000, height: 800 });
  const at = process.argv.indexOf("--cycles");
  const cycles = at < 0 ? 2000 : Number(process.argv[at + 1]);
  if (!Number.isInteger(cycles) || cycles < 100) throw new Error("--cycles needs a whole number of 100 or more");
  const kept = async () => {
    // One collection can leave the nodes of the last play.
    for (let i = 0; i < 5; i++) {
      await cdp.send("HeapProfiler.collectGarbage", {}, page.sessionId);
      await sleep(50);
    }
    const { metrics } = await cdp.send("Performance.getMetrics", {}, page.sessionId);
    const read = (name) => metrics.find((m) => m.name === name).value;
    return { nodes: read("Nodes"), listeners: read("JSEventListeners"), heapBytes: read("JSHeapUsedSize") };
  };
  const play = (count) =>
    page.evaluate(`(async () => {
      const api = window.__stageApi, keys = ["block-svg", "flex-picture", "grid-img", "scaled-mask"];
      let wrong = 0;
      for (let i = 0; i < ${count}; i++) {
        const key = keys[i % keys.length];
        // Every fifth scene stays where it is, often off screen. The player then ends the run, and the last seek comes too late.
        if (i % 5) api.parts(key).root.scrollIntoView();
        const { player } = api.open(key);
        const { slot } = window.__case;
        const run = await player.playSlot(slot);
        await new Promise(requestAnimationFrame);
        // Every second cycle ends while the scene plays, the others at its held pose.
        if (i % 2) run?.renderAt(1e6);
        const end = api.close();
        if ((i % 5 && !run) || !end.sameMarkup || player.getStats().activeRuns) wrong++;
      }
      return wrong;
    })()`);
  try {
    await page.setMedia([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    await cdp.send("Performance.enable", {}, page.sessionId);
    await page.goto(`${origin}/__harness/stage.html`);
    for (let i = 0; i < 100 && !(await page.evaluate(`window.__stageReady === true`)); i++) await sleep(50);
    let wrong = await play(50);
    const readings = [await kept()];
    const started = Date.now();
    // Parts of at most 250 cycles, so that no single call into the page runs for minutes.
    for (let done = 0; done < cycles; ) {
      const part = Math.min(250, cycles - done);
      wrong += await play(part);
      done += part;
      readings.push(await kept());
    }
    const seconds = Math.round((Date.now() - started) / 1000);
    const [first, last] = [readings[0], readings.at(-1)];
    const growth = Object.fromEntries(Object.keys(first).map((key) => [key, last[key] - first[key]]));
    const errors = page.network.failed.length + page.network.consoleErrors.length + page.network.pageErrors.length;
    const pass = !wrong && !errors && growth.nodes <= 0 && growth.listeners <= 0 && growth.heapBytes <= 1e6;
    return { pass, cycles, seconds, wrong, errors, growth, readings };
  } finally {
    await page.close();
  }
}

const STATE_SEED = 20251225;
const STATE_CYCLES = 100;

/** Numbers from 0 to n - 1 that are the same for the same seed. */
function randomFrom(seed) {
  let state = seed >>> 0;
  return (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * n);
  };
}

/** One change of state is loading, then `fault`, then Retry by `input`, then loading, then `outcome`. An offline outcome recovers when the connection is back. */
const STATE_STEPS = {
  card: [0, 1, 2, 3, 4, 5],
  fault: ["404", "html", "offline", "frame"],
  input: ["mouse", "keyboard", "touch"],
  outcome: ["success", "empty", "offline"],
  kind: STATE_KINDS,
  late: ["scene", "offscreen", "answer", "none"], // what arrives after its time is over
  engine: ["ok", "404", "html"], // the first answer for the files of the scene
  media: ["light", "dark", "forced", "reduced", "light"],
};
const pickSteps = (choose) => Object.fromEntries(Object.entries(STATE_STEPS).map(([name, values], i) => [name, values[choose(values.length, i)]]));
/** Counts with another stride for each name, so that the combinations differ although every value comes in turn. */
const fixedSteps = () => Array.from({ length: STATE_CYCLES }, (_, i) => pickSteps((n, at) => (i + Math.floor(i / n) * at) % n));
const randomSteps = (seed) => {
  const random = randomFrom(seed);
  return Array.from({ length: STATE_CYCLES }, () => pickSteps((n) => random(n)));
};

/** Wait for something in the page. A busy machine needs more than a fixed pause. */
async function untilTrue(page, expression, ms = 10000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(10)) if (await page.evaluate(`Boolean(${expression})`)) return true;
  return false;
}

function inputOf(cdp, page) {
  const send = (method, params) => cdp.send(method, params, page.sessionId);
  const key = async (name, code, extra = {}) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code: name, windowsVirtualKeyCode: code, ...extra });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code: name, windowsVirtualKeyCode: code });
  };
  const move = (x, y) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  return {
    move,
    async click(x, y) {
      await move(x, y);
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    },
    async tap(x, y) {
      await send("Emulation.setTouchEmulationEnabled", { enabled: true });
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await send("Emulation.setTouchEmulationEnabled", { enabled: false });
    },
    tab: (back = false) => key("Tab", 9, { modifiers: back ? 8 : 0 }),
    enter: () => key("Enter", 13, { text: "\r" }),
    offline: (offline) => send("Network.emulateNetworkConditions", { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }),
    media: (name) =>
      page.setMedia([
        { name: "prefers-color-scheme", value: name === "dark" || name === "forced" ? "dark" : "light" },
        { name: "forced-colors", value: name === "forced" ? "active" : "none" },
        { name: "prefers-reduced-motion", value: name === "reduced" ? "reduce" : "no-preference" },
      ]),
  };
}

async function openStatesPage(cdp, origin, kinds) {
  const page = await openPage(cdp, { width: 900, height: 900 });
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true }, page.sessionId);
  await page.goto(`${origin}/__harness/states.html${kinds ? `?kinds=${kinds}` : ""}`);
  if (!(await untilTrue(page, "window.__statesReady"))) throw new Error("The page with the states did not start");
  // Every picture that the server put in the page is there before the first change.
  await page.evaluate(`Promise.all([...document.images].map((img) => img.decode()))`);
  return page;
}

/** Runs the steps in a new page and stops at the first one that breaks a rule. */
async function runStateSteps(cdp, origin, server, steps, label) {
  const page = await openStatesPage(cdp, origin);
  const { evaluate } = page;
  const input = inputOf(cdp, page);
  const seen = { cycles: 0, transitions: 0, announcements: 0, lateBuildsDropped: 0, lateAnswersDropped: 0, plays: 0, reusedMasters: 0, fetchedMasters: 0, engineRecoveries: 0, retries: { mouse: 0, keyboard: 0, touch: 0 }, expectedLogs: 0 };
  const enginePaths = (token) => server.requestLog.filter((entry) => entry.token === token && entry.pathname.startsWith("/styles/")).map((entry) => entry.pathname);
  const failure = { cycle: null, problems: [] };

  async function cycle(step, i) {
    const problems = [];
    const expect = (ok, text) => ok || problems.push(text);
    const id = `${label}-${i}`;
    const card = `window.__states.cards[${step.card}]`;
    const playing = step.media !== "reduced";
    const settled = async (when) => problems.push(...(await evaluate(`window.__states.problems(${card})`)).map((text) => `${when}: ${text}`));
    const rule = (name, value) => (server.rules.set(`${id}-${name}`, value), `${id}-${name}`);
    /** Set what the next load of the card gets, then wait for the state that it leads to. */
    const next = (token, extra = {}) => evaluate(`void (${card}.next = ${JSON.stringify({ token, ...extra })})`);
    const reaches = async (state) => expect(await untilTrue(page, `${card}.state === ${JSON.stringify(state)}`), `the card did not reach "${state}" but ${await evaluate(`${card}.state`)}`);

    await input.media(step.media);
    await input.move(890, 890);
    await evaluate(`scrollTo(0, 0)`);
    const spokenBefore = await evaluate(`window.__states.spoken.length`);
    let changes = 0;

    // Files that arrive when their picture is gone from the page or from the screen.
    if (playing && (step.late === "scene" || step.late === "offscreen")) {
      const slow = rule("slow", { delay: 60 });
      await evaluate(`void (${card}.player.baseUrl = "/__t/${slow}", ${card}.build = ${card}.player.playSlot(${card}.slot))`);
      expect(await untilTrue(page, `${card}.player.getStats().pendingBuilds === 1`), "the late build did not start");
      if (step.late === "offscreen") {
        await evaluate(`scrollTo(0, 3000)`);
        expect((await evaluate(`${card}.build.then(Boolean)`)) === false, "a scene that left the screen during its build plays");
        await settled("off screen");
        await evaluate(`scrollTo(0, 0)`);
        // The screen observer has to see the slot again before it may play.
        await evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
        seen.lateBuildsDropped += 1;
      }
    }
    // An older request that ends in an error long after the newer one ended well.
    if (step.late === "answer") {
      const old = rule("old", { delay: 250, answer: "404" });
      await evaluate(`void (${card}.old = window.__states.load(${card}, "${old}"))`);
      changes += 1;
    }

    // The failure. The connection breaks while the request is on its way.
    const first = rule("first", { answer: step.fault === "html" ? "html" : "404", delay: step.fault === "offline" ? 1000 : 0 });
    await next(first, { frame: step.fault === "frame" });
    await evaluate(`void window.__states.load(${card})`);
    if (step.fault === "offline") await input.offline(true);
    await reaches(step.fault === "offline" ? "offline" : "error");
    changes += 2;
    if (playing && step.late === "scene") {
      expect((await evaluate(`${card}.build.then(Boolean)`)) === false, "a late build put its stage over a newer picture");
      seen.lateBuildsDropped += 1;
    }
    await settled("after the failure");

    // A pointer that rests on the text of a failed picture starts nothing over it.
    if (step.fault === "frame") {
      await input.move(...(await evaluate(`window.__states.middle(${card}.slot.querySelector("span"))`)));
      await sleep(80);
      await settled("a pointer on the error");
      expect(enginePaths(first).length === 0, "a pointer on the error loads files");
    }

    // Retry, with the input that a person uses.
    const second = rule("second", { answer: step.outcome === "empty" ? "empty" : "" });
    if (step.fault === "offline") await evaluate(`void window.addEventListener("online", (e) => e.stopImmediatePropagation(), { capture: true, once: true })`);
    await next(second, { kind: step.kind });
    if (step.fault === "offline" && step.outcome !== "offline") {
      // Only Retry may load again here, so the page does not hear that the connection is back.
      await evaluate(`void (${card}.state = "waits")`);
      await input.offline(false);
      await untilTrue(page, "navigator.onLine");
      await evaluate(`void (${card}.state = "offline")`);
    }
    if (step.outcome === "offline" && step.fault !== "offline") await input.offline(true);
    const at = await evaluate(`window.__states.middle(window.__states.retryOf(${card}))`);
    const before = await evaluate(`${card}.generation`);
    if (step.input === "mouse") await input.click(...at);
    if (step.input === "touch") {
      await input.tap(...at);
      expect(await untilTrue(page, `${card}.generation > ${before}`), "a tap did not press Retry");
    }
    if (step.input === "keyboard") {
      await evaluate(`${card}.title.focus()`);
      await input.tab();
      expect(await evaluate(`document.activeElement === window.__states.retryOf(${card})`), "Tab does not lead from the title to Retry");
      await evaluate(`void (${card}.focused = document.activeElement)`);
      await sleep(20);
      expect(await evaluate(`document.activeElement === ${card}.focused && ${card}.focused.isConnected`), "Retry lost the focus before it was pressed");
      await input.enter();
    }
    expect(await untilTrue(page, `${card}.generation > ${before}`), `${step.input} did not press Retry`);
    await reaches(step.outcome);
    changes += 2;
    seen.retries[step.input] += 1;
    await settled("after Retry");
    expect(await evaluate(`${card}.el.contains(document.activeElement)`), "the focus left the card");
    if (step.input === "touch") {
      await sleep(80);
      await settled("after a tap");
      expect(enginePaths(second).length === 0, "a tap loads the files of a scene");
    }
    if (step.outcome === "offline") {
      await input.offline(false);
      await reaches("success");
      changes += 2;
      await settled("after the connection is back");
    }

    // The scene of the newest state plays, once its files can be read. The first answer for them can be wrong.
    const state = await evaluate(`${card}.state`);
    const kind = await evaluate(`${card}.kind`);
    const files = `${id}-second`;
    const [x, y] = await evaluate(`window.__states.middle(${card}.slot)`);
    await input.move(890, 890);
    if (!playing) {
      await input.move(x, y);
      await sleep(80);
      await settled("reduced motion");
      expect((await evaluate(`${card}.player.playSlot(${card}.slot).then(Boolean)`)) === false, "a scene plays with reduced motion");
      expect(enginePaths(files).length === 0, "reduced motion loads the files of a scene");
    } else {
      if (step.engine !== "ok") {
        server.rules.set(files, { answer: step.engine });
        expect((await evaluate(`${card}.player.playSlot(${card}.slot).then(Boolean)`)) === false, "a scene plays without its files");
        await settled("without the files of the scene");
        seen.expectedLogs += 1;
        seen.engineRecoveries += 1;
      }
      server.rules.set(files, {});
      const asked = enginePaths(files).length;
      await input.move(x, y);
      expect(await untilTrue(page, `window.__states.stageOf(${card})`), `the scene does not play (${kind})`);
      const stage = await evaluate(`(() => {
        const card = ${card}, stage = window.__states.stageOf(card);
        const art = card.slot.querySelector("svg:not([data-fx-active])");
        return { story: stage?.dataset.rigStory, scene: card.scene, stages: document.querySelectorAll("[data-fx-active]").length, ink: stage && getComputedStyle(stage).color, own: art && getComputedStyle(art).color, page: getComputedStyle(document.body).backgroundColor, forced: matchMedia("(forced-colors: active)").matches };
      })()`);
      expect(stage.story === stage.scene && stage.stages === 1, `the stage shows ${stage.story} in the state ${state}`);
      expect(!stage.own || stage.ink === stage.own, `the stage has the colour ${stage.ink} and the picture ${stage.own}`);
      expect(!stage.own || stage.ink !== stage.page, `the drawing has the colour of the page: ${stage.ink}`);
      expect(stage.forced === (step.media === "forced"), "forced colours are not what the step asks for");
      const loaded = enginePaths(files).slice(asked);
      const masters = loaded.filter((file) => file.includes("/artwork/")).length;
      expect(loaded.length === 1 + masters && masters === (kind === "inline" ? 0 : 1), `${kind}: the first hover loads ${loaded}`);
      seen.plays += 1;
      seen[kind === "inline" ? "reusedMasters" : "fetchedMasters"] += 1;
      await input.move(890, 890);
      if (i % 10) await evaluate(`${card}.player.stopSlot(${card}.slot)`);
      expect(await untilTrue(page, `!window.__states.stageOf(${card})`), "the scene does not go back to rest");
    }
    if (step.late === "answer") {
      expect((await evaluate(`${card}.old`)) === "late", "the older answer was used");
      expect((await evaluate(`${card}.state`)) === state, "an older answer replaced a newer state");
      seen.lateAnswersDropped += 1;
    }
    await settled("at the end");

    const spoken = (await evaluate(`window.__states.spoken.length`)) - spokenBefore;
    expect(spoken === changes, `${changes} changes were announced ${spoken} times`);
    expect(page.network.consoleErrors.length === seen.expectedLogs, `${page.network.consoleErrors.length} logs instead of ${seen.expectedLogs}: ${page.network.consoleErrors.at(-1)}`);
    expect(page.network.pageErrors.length === 0, `errors in the page: ${page.network.pageErrors}`);
    seen.transitions += changes;
    seen.announcements += spoken;
    seen.cycles += 1;
    return problems;
  }

  try {
    for (const [i, step] of steps.entries()) {
      let problems;
      try {
        problems = await cycle(step, i);
      } catch (err) {
        problems = [`the step stopped: ${err.message}`];
      }
      if (problems.length) {
        Object.assign(failure, { cycle: i, problems });
        break;
      }
    }
    const shifts = await evaluate(`window.__states.shifts()`);
    if (failure.cycle === null && (shifts.art !== 0 || shifts.slotResizes !== 0)) Object.assign(failure, { cycle: steps.length - 1, problems: [`illustrations moved the page: ${JSON.stringify(shifts)}`] });
    return { failure, seen, shifts, shiftControl: failure.cycle === null ? await evaluate(`window.__states.shiftControl()`) : null };
  } finally {
    await page.close();
  }
}

/** The shortest end of the steps up to a failure that still fails in a new page. */
async function shortestFailure(cdp, origin, server, steps, label, { problems }) {
  for (let length = 1; length < steps.length; length *= 2) {
    const tail = steps.slice(-length);
    const { failure } = await runStateSteps(cdp, origin, server, tail, `${label}-last${length}`);
    if (failure.cycle !== null) return { steps: tail.slice(0, failure.cycle + 1), problems: failure.problems };
  }
  return { steps, problems };
}

/** What a page asks for: at rest, on the first hover, and on the second one. */
async function countStateRequests(cdp, origin) {
  const gzipped = (pathname) => gzipSync(fs.readFileSync(path.join(ROOT, pathname))).length;
  const rows = {};
  for (const kind of ["mask", "picture", "use", "inline", "optimized", "edited", "otherScene"]) {
    const page = await openStatesPage(cdp, origin, kind);
    const input = inputOf(cdp, page);
    try {
      await input.media("light");
      const taken = () => page.network.requests.splice(0).map((r) => r.pathname);
      await sleep(100);
      const rest = taken();
      const [x, y] = await page.evaluate(`window.__states.middle(window.__states.cards[0].slot)`);
      const hover = async () => {
        await input.move(x, y);
        const plays = await untilTrue(page, `window.__states.stageOf(window.__states.cards[0])`);
        await input.move(890, 890);
        await page.evaluate(`window.__states.cards[0].player.stopSlot(window.__states.cards[0].slot)`);
        return { plays, files: taken() };
      };
      const first = await hover();
      const second = await hover();
      const count = (part) => first.files.filter((file) => file.includes(part)).length;
      rows[kind] = {
        atRest: rest.filter((file) => file.startsWith("/styles/")).length,
        storyOrTopologyAtRest: rest.filter((file) => file.includes("/animation/stories/") || file.includes("/topology/") || file.includes("svg-rig")).length,
        plays: first.plays && second.plays,
        master: count("/artwork/"),
        topology: count("/topology/"),
        story: count("/stories/"),
        engine: count("/animation/engine/"),
        firstHover: first.files.length,
        firstHoverGzipBytes: first.files.reduce((sum, file) => sum + gzipped(file), 0),
        secondHover: second.files.length,
      };
    } finally {
      await page.close();
    }
  }
  return rows;
}

/** A page that a server rendered: the script adopts the nodes that are there, and without a script all of it stays readable. */
async function checkServedPage(cdp, origin) {
  const drawings = (page) => page.network.requests.map((r) => r.pathname).filter((file) => file.startsWith("/styles/")).sort();
  const page = await openStatesPage(cdp, origin);
  let adopted;
  try {
    adopted = await page.evaluate(`({
      sameNodes: window.__states.cards.every((card, i) => card.slot.firstElementChild === window.__served[i] && card.slot.children.length === 1),
      bound: window.__states.cards.every((card) => card.player.getStats().boundSlots === 1),
      shifts: window.__states.shifts(),
      cls: window.__oiCls.total,
    })`);
    adopted.files = drawings(page);
  } finally {
    await page.close();
  }

  const plain = await openPage(cdp, { width: 900, height: 900 });
  let withoutScript;
  try {
    await cdp.send("Emulation.setScriptExecutionDisabled", { value: true }, plain.sessionId);
    await plain.goto(`${origin}/__harness/states.html`);
    await cdp.send("Emulation.setScriptExecutionDisabled", { value: false }, plain.sessionId);
    withoutScript = await plain.evaluate(`({
      ran: Boolean(window.__statesReady),
      images: document.images.length,
      loaded: [...document.images].every((img) => img.complete && img.naturalWidth > 0),
      drawn: [...document.querySelectorAll(".slot")].filter((slot) => slot.firstElementChild.getBoundingClientRect().height > 100).length,
    })`);
    withoutScript.files = drawings(plain);
  } finally {
    await plain.close();
  }
  const pass =
    adopted.sameNodes && adopted.bound && adopted.cls === 0 && adopted.shifts.art === 0 && adopted.shifts.slotResizes === 0 && `${adopted.files}` === `${withoutScript.files}` &&
    !withoutScript.ran && withoutScript.loaded && withoutScript.images > 0 && withoutScript.drawn === STATE_KINDS.length;
  return { pass, adopted, withoutScript };
}

/** The website with files that are late, missing or wrong. The old drawing stays, and the same choice tries again. */
async function checkSiteFailures(cdp, origin, server) {
  const failures = [];
  const expect = (ok, text) => ok || failures.push(text);
  const page = await openPage(cdp, { width: 1440, height: 900 });
  const { evaluate } = page;
  const files = JSON.parse(fs.readFileSync(path.join(ROOT, "styles/ink-illustration/catalog.json"), "utf8"));
  const url = (name) => `/styles/ink-illustration/variants/svg/${path.basename(files[name].src)}`;
  const choose = (name) => evaluate(`document.querySelector('#demo-index [data-value="${name}"]').click()`);
  const says = (pattern) => untilTrue(page, `${pattern}.test(document.querySelector("#demo-status").textContent)`);
  const shows = (name) =>
    evaluate(`(() => {
      const file = ${JSON.stringify(path.basename(files[name].src))};
      return document.querySelector("#demo-slot use").getAttribute("href").includes(file)
        && document.querySelector("#last-art use").getAttribute("href").includes(file)
        && document.querySelector('#demo-index [aria-pressed="true"]').dataset.value === ${JSON.stringify(name)};
    })()`);
  try {
    await page.goto(`${origin}/`);
    expect(await untilTrue(page, `window.__oiReady`), "the website did not start");
    await choose("welcome");
    expect(await untilTrue(page, `document.querySelector("#last-art").dataset.scene === "welcome" && document.querySelector("#demo-slot use")?.getAttribute("href").includes("welcome-v3")`), "the welcome scene was not chosen");

    for (const answer of ["404", "html"]) {
      server.rules.set(url("chats"), { answer });
      await evaluate(`document.querySelector("#demo-status").textContent = ""`); // the message of the case before
      await choose("chats");
      expect(await says("/did not load/"), `no message for a drawing with the answer ${answer}`);
      expect(await shows("welcome"), `a drawing with the answer ${answer} replaced the one before`);
      expect(!(await evaluate(`document.querySelector("#demo-copy").disabled`)), "the drawing on the page can no longer be copied");
    }
    server.rules.clear();
    await choose("chats");
    expect((await says("/^Start a conversation\\. /")) && (await shows("chats")), "the same choice does not try again");

    // A slow answer must not replace a newer choice.
    server.rules.set(url("share"), { delay: 500 });
    await choose("share");
    await choose("empty");
    await sleep(800);
    expect(await shows("empty"), "a late drawing replaced a newer choice");
    server.rules.clear();

    // The story is missing: the still drawing stays and the page says so.
    server.rules.set("/styles/ink-illustration/animation/stories/chats-canvas.mjs", { answer: "404" });
    await evaluate(`document.querySelector("#hero-run").click()`);
    expect(await untilTrue(page, `/did not load/.test(document.querySelector("#hero-status").textContent)`), "no message for a missing story");
    expect(await evaluate(`Boolean(document.querySelector("#hero-slot svg use")) && !document.querySelector("#hero-slot [data-fx-active]")`), "the still drawing went away");
  } finally {
    server.rules.clear();
    await page.close();
  }
  return { pass: failures.length === 0, failures };
}

async function runStateTransitionsSuite(cdp, origin, server) {
  const at = process.argv.indexOf("--seed");
  const seed = at < 0 ? STATE_SEED : Number(process.argv[at + 1]);
  if (!Number.isInteger(seed)) throw new Error("--seed needs a whole number");
  const orders = {};
  for (const [order, steps] of Object.entries({ fixed: fixedSteps(), random: randomSteps(seed) })) {
    const started = Date.now();
    const { failure, seen, shifts, shiftControl } = await runStateSteps(cdp, origin, server, steps, order);
    const failed = failure.cycle !== null;
    orders[order] = {
      pass: !failed && shiftControl > 0,
      ...(order === "random" && { seed }),
      seconds: Math.round((Date.now() - started) / 1000),
      ...seen,
      illustrationCls: shifts.art,
      slotResizes: shifts.slotResizes,
      textCls: Number(shifts.text.toFixed(4)),
      shiftControl,
      ...(failed && { failure, shortest: await shortestFailure(cdp, origin, server, steps.slice(0, failure.cycle + 1), order, failure) }),
    };
  }
  server.rules.clear();

  const requests = await countStateRequests(cdp, origin);
  const requestsPass = Object.entries(requests).every(
    ([kind, row]) => row.plays && row.storyOrTopologyAtRest === 0 && row.topology === 1 && row.story === 1 && row.master === (kind === "inline" ? 0 : 1) && row.secondHover === 0
  );
  const served = await checkServedPage(cdp, origin);
  const email = await runEmailSuite(cdp, origin);
  const site = await checkSiteFailures(cdp, origin, server);
  const pass = Object.values(orders).every((order) => order.pass) && requestsPass && served.pass && email.pass && site.pass;
  return { pass, orders, requests: { pass: requestsPass, ...requests }, served, email: { pass: email.pass }, site };
}

const SUITES = {
  stress200: runStress200Suite,
  firstPaintBytes: runFirstPaintBytesSuite,
  fallback: runFallbackSuite,
  email: runEmailSuite,
  liveSite: runLiveSiteSuite,
  stage: runStageSuite,
  readme: runReadmeSuite,
};
/** Runs only when `--only` names it. */
const LONG_SUITES = { soak: runSoakSuite, stateTransitions: runStateTransitionsSuite };

function selectedSuites(argv) {
  const at = argv.indexOf("--only");
  if (at < 0) return Object.keys(SUITES);
  const names = (argv[at + 1] ?? "").split(",").map((name) => name.trim());
  const known = Object.keys({ ...SUITES, ...LONG_SUITES });
  const unknown = names.filter((name) => !known.includes(name));
  if (unknown.length) throw new Error(`Unknown suite "${unknown.join(", ")}". Use: ${known.join(", ")}`);
  return names;
}

async function main() {
  const names = selectedSuites(process.argv.slice(2));
  const server = await startHarnessServer();
  const browser = await launchBrowser();
  try {
    const results = {};
    for (const name of names) results[name] = await { ...SUITES, ...LONG_SUITES }[name](browser.cdp, server.origin, server);
    const summary = { ok: Object.values(results).every((r) => r.pass), browser: browser.version.product, ...results };
    console.log(JSON.stringify(summary, null, 2));
    if (!summary.ok) process.exitCode = 1;
  } finally {
    await browser.close();
    await server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
