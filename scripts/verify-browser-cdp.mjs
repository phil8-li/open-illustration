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
 * 6. Live specimen sheet (index.html + site/app.js) lazy loading, CLS, dark/light, mobile/landscape,
 *    real hover/leave restoration, and reduced-motion silence.
 *
 * Usage:
 *   node scripts/verify-browser-cdp.mjs
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MIME, resolvePath } from "../serve.mjs";
import { illustrationNames, illustrationFormatFor } from "../dist/ink-catalog.js";
import { renderIllustrationHtml } from "../dist/html.js";
import { renderEmailIllustrationHtml } from "../dist/email.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REAL_ROOT = fs.realpathSync(ROOT);

function findChrome() {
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
    if (proc.exitCode === null) {
      await new Promise((resolve) => {
        const killTimer = setTimeout(() => {
          try {
            proc.kill("SIGKILL");
          } catch {}
        }, 3000);
        proc.once("exit", () => {
          clearTimeout(killTimer);
          resolve();
        });
        proc.kill("SIGTERM");
      });
    }
    fs.rmSync(userDataDir, { recursive: true, force: true });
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
  const assetBase = "/styles/command-space-ink/artwork";
  const variantBase = "/styles/command-space-ink/variants";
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
        <svg viewBox="0 0 1448 1086" aria-hidden="true"><use href="/styles/command-space-ink/variants/svg/welcome-v3.svg#ink"/></svg>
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
          slot.innerHTML = '<svg viewBox="0 0 1448 1086" aria-hidden="true"><use href="/styles/command-space-ink/variants/svg/artifacts-v3.svg#ink"/></svg>';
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
  const assetBase = "/styles/command-space-ink/artwork";
  const variantBase = "/styles/command-space-ink/variants";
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
  const assetBase = "/styles/command-space-ink/artwork";
  const variantBase = "/styles/command-space-ink/variants";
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
  const assetBase = `${origin}/styles/command-space-ink/artwork`;
  const variantBase = `${origin}/styles/command-space-ink/variants`;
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

function startHarnessServer() {
  const requestLog = [];
  let origin = "";

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith("/__harness/")) {
      let body = null;
      if (pathname === "/__harness/stress-200.html") body = buildStress200Html();
      else if (pathname === "/__harness/first-paint-master-png.html") body = buildFirstPaintHtml("master-png");
      else if (pathname === "/__harness/first-paint-picture.html") body = buildFirstPaintHtml("picture");
      else if (pathname === "/__harness/first-paint-img.html") body = buildFirstPaintHtml("img");
      else if (pathname === "/__harness/first-paint-svg-optimized.html") body = buildFirstPaintHtml("svg-optimized");
      else if (pathname === "/__harness/fallback.html") body = buildFallbackHtml();
      else if (pathname === "/__harness/email.html") body = buildEmailHtml(origin);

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
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      origin = `http://127.0.0.1:${port}`;
      resolve({
        origin,
        requestLog,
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
    const initialAssetReqs = initialReqs.filter((p) => p.startsWith("/styles/command-space-ink/"));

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
        const assetReqs = page.network.requests.filter((r) => r.pathname.startsWith("/styles/command-space-ink/"));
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

async function runLiveSiteSuite(cdp, origin) {
  // 1. Desktop 1440x900 live landing page: initial no-prefetch, CLS, scroll, dark toggle, rotations
  const page = await openPage(cdp, { width: 1440, height: 900, dpr: 2 });
  try {
    await page.goto(`${origin}/`);
    for (let i = 0; i < 40; i++) {
      if (await page.evaluate(`window.__oiReady === true`)) break;
      await sleep(50);
    }
    await sleep(300);

    const initial = await page.evaluate(`(() => {
      const readyCards = document.querySelectorAll('.card .fx-slot[data-slot-state="ready"]').length;
      const pendingCards = document.querySelectorAll('.card .fx-slot[data-slot-state="pending"]').length;
      const totalCards = document.querySelectorAll('.card').length;
      return {
        oiReady: window.__oiReady === true,
        totalCards,
        readyCards,
        pendingCards,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    })()`);

    const initialPaths = page.network.requests.map((r) => r.pathname);
    const initialManifestRequests = initialPaths.filter((p) => p.includes("manifest.json")).length;
    const initialStoryRequests = initialPaths.filter((p) => p.includes("/animation/stories/")).length;

    // Click hero plate to verify live animation plays and restores cleanly
    await page.evaluate(`document.querySelector('.hero-plate[data-hero-story-key="ink/welcome"]').click()`);
    await sleep(250);
    const heroActive = await page.evaluate(
      `Boolean(document.querySelector('.hero-plate[data-hero-story-key="ink/welcome"] [data-fx-active="true"]'))`
    );

    // Toggle dark theme and back
    await page.evaluate(`document.querySelector('#theme-toggle').click()`);
    await sleep(200);
    const darkThemeAttr = await page.evaluate(`document.documentElement.dataset.theme`);
    await page.evaluate(`document.querySelector('#theme-toggle').click()`);
    await sleep(200);

    // Scroll to gallery to hydrate cards on demand
    await page.evaluate(`document.querySelector('#browse').scrollIntoView()`);
    await sleep(450);
    const hydratedAfterScroll = await page.evaluate(
      `document.querySelectorAll('.card .fx-slot[data-slot-state="ready"]').length`
    );

    // Rotate to 390x844 mobile portrait and 844x390 landscape
    await page.setViewport({ width: 390, height: 844, dpr: 2, mobile: true });
    await sleep(200);
    const mobileOverflow = await page.evaluate(
      `document.documentElement.scrollWidth > document.documentElement.clientWidth`
    );
    await page.setViewport({ width: 844, height: 390, dpr: 2, mobile: true });
    await sleep(200);
    const landscapeOverflow = await page.evaluate(
      `document.documentElement.scrollWidth > document.documentElement.clientWidth`
    );

    const cls = await page.evaluate(`window.__oiCls`);

    // 2. Reduced-motion live page check (separate clean context)
    const rmPage = await openPage(cdp, { width: 1440, height: 900, dpr: 2 });
    let rmSilent = false;
    let rmStoryRequests = 0;
    try {
      await rmPage.setMedia([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await rmPage.goto(`${origin}/`);
      for (let i = 0; i < 40; i++) {
        if (await rmPage.evaluate(`window.__oiReady === true`)) break;
        await sleep(50);
      }
      await rmPage.evaluate(`document.querySelector('.hero-plate[data-hero-story-key="ink/welcome"]').click()`);
      await sleep(250);
      const active = await rmPage.evaluate(
        `Boolean(document.querySelector('.hero-plate[data-hero-story-key="ink/welcome"] [data-fx-active="true"]'))`
      );
      rmSilent = !active;
      rmStoryRequests = rmPage.network.requests.filter((r) => r.pathname.includes("/animation/stories/")).length;
    } finally {
      await rmPage.close();
    }

    return {
      pass:
        initial.oiReady &&
        initial.totalCards === 28 &&
        initial.pendingCards > 0 &&
        !initial.overflow &&
        initialManifestRequests === 0 &&
        initialStoryRequests === 0 &&
        heroActive &&
        darkThemeAttr === "dark" &&
        hydratedAfterScroll > initial.readyCards &&
        !mobileOverflow &&
        !landscapeOverflow &&
        rmSilent &&
        rmStoryRequests === 0 &&
        cls.maxSession <= 0.05 &&
        page.network.failed.length === 0 &&
        page.network.consoleErrors.length === 0 &&
        page.network.pageErrors.length === 0,
      initial,
      initialManifestRequests,
      initialStoryRequests,
      heroActive,
      darkThemeAttr,
      hydratedAfterScroll,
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

async function main() {
  const server = await startHarnessServer();
  const browser = await launchBrowser();
  try {
    const stress200 = await runStress200Suite(browser.cdp, server.origin);
    const firstPaintBytes = await runFirstPaintBytesSuite(browser.cdp, server.origin);
    const fallback = await runFallbackSuite(browser.cdp, server.origin);
    const email = await runEmailSuite(browser.cdp, server.origin);
    const liveSite = await runLiveSiteSuite(browser.cdp, server.origin);

    const summary = {
      ok: stress200.pass && firstPaintBytes.pass && fallback.pass && email.pass && liveSite.pass,
      browser: browser.version.product,
      stress200,
      firstPaintBytes,
      fallback,
      email,
      liveSite,
    };
    console.log(JSON.stringify(summary, null, 2));
    if (!summary.ok) process.exitCode = 1;
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
