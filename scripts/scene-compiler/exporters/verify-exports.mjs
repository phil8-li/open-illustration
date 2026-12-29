#!/usr/bin/env node
/**
 * Cross-target pixel-parity verifier for `motion.json` v1 scenes (see `animation/motion.schema.json`).
 *
 * Uses headless Chrome via Node 24's built-in WebSocket (zero Playwright/Puppeteer deps)
 * with transparent background to compare alpha channels at 672 x 504 against the
 * independent `reference.mjs` SVG renderer:
 *   - `browser`: `animation/engine/motion-player.mjs` (`playMotion` on a rigged SVG stage)
 *   - `offline`: `offline-svg.mjs` (`animatedSvg` SMIL + `prefers-reduced-motion: reduce`)
 *   - `lottie-svg` / `lottie-canvas`: optional `lottie.mjs` output via `lottie-web` (stage 2)
 *
 * Ink error = sum(|alpha_target - alpha_ref|) / sum(alpha_ref).
 * Every frame must be <= 0.015 (1.5%). No averages. Empty reference is an error.
 *
 * Usage:
 *   node scripts/scene-compiler/exporters/verify-exports.mjs --scene <name> [--targets browser,offline]
 *   node scripts/scene-compiler/exporters/verify-exports.mjs --motion <motion.json> --still <master.svg>
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

import { MIME, resolvePath } from "../../../serve.mjs";
import { stopProcess } from "../../stop-process.mjs";
import { findChrome } from "../../verify-browser-cdp.mjs";
import { assertValidMotion, validateSvgPath } from "./motion-schema.mjs";
import { offlineSvg } from "./offline-svg.mjs";
import { renderReferenceSvg } from "./reference.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const REAL_ROOT = fs.realpathSync(ROOT);

export const VERIFY_WIDTH = 672;
export const VERIFY_HEIGHT = 504;
export const MAX_INK_ERROR = 0.015;
export const ALLOWED_TARGETS = Object.freeze(["browser", "offline", "lottie-svg", "lottie-canvas"]);
const ALLOWED_SET = new Set(ALLOWED_TARGETS);

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 1;
    this.pending = new Map();
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(String(ev.data));
      if (!m.id) return;
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      if (m.error) p.reject(new Error(`${m.error.message} (${m.error.code})`));
      else p.resolve(m.result);
    });
  }
  send(method, params = {}, sessionId) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }
}

export async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "oi-verify-exp-"));
  let proc = null;
  let ws = null;
  let server = null;

  async function close() {
    try { ws?.close(); } catch {}
    try { server?.closeAllConnections?.(); server?.close(); } catch {}
    if (proc) await stopProcess(proc).catch(() => {});
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  }

  try {
    proc = spawn(findChrome(), [
      "--headless=new",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-background-timer-throttling",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ], { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    const wsUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Browser startup timeout: ${stderr}`)), 15000);
      proc.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
        const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
      proc.once("error", (err) => { clearTimeout(timer); reject(err); });
      proc.once("exit", (code) => { clearTimeout(timer); reject(new Error(`Browser exited (${code}): ${stderr}`)); });
    });
    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
    const cdp = new Cdp(ws);
    const { browserContextId } = await cdp.send("Target.createBrowserContext", { disposeOnDetach: true });
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: VERIFY_WIDTH, height: VERIFY_HEIGHT, deviceScaleFactor: 1, mobile: false }, sessionId);
    await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } }, sessionId);

    server = http.createServer((req, res) => {
      const pathname = new URL(req.url, "http://127.0.0.1").pathname;
      if (pathname === "/harness.html") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:${VERIFY_WIDTH}px;height:${VERIFY_HEIGHT}px;overflow:hidden;background:transparent;color:#000}#host{width:${VERIFY_WIDTH}px;height:${VERIFY_HEIGHT}px}#host>svg,#host>canvas{display:block;width:${VERIFY_WIDTH}px;height:${VERIFY_HEIGHT}px}</style><div id="host"></div>`);
        return;
      }
      const file = resolvePath(REAL_ROOT, pathname);
      const ok = file && fs.statSync(file, { throwIfNoEntry: false })?.isFile();
      res.writeHead(ok ? 200 : 404, { "Content-Type": (ok && MIME[path.extname(file)]) || "application/octet-stream" });
      res.end(ok ? fs.readFileSync(file) : "not found");
    });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    await cdp.send("Page.navigate", { url: `${origin}/harness.html` }, sessionId);
    await cdp.send("Runtime.evaluate", {
      expression: `new Promise((r) => document.readyState === "complete" ? r(1) : window.addEventListener("load", () => r(1), { once: true }))`,
      awaitPromise: true,
    }, sessionId);

    async function evalJs(expression) {
      const res = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (res.exceptionDetails) {
        throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
      }
      return res.result?.value;
    }

    async function captureAlpha() {
      await evalJs(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))`);
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true }, sessionId);
      const buf = Buffer.from(data, "base64");
      const { data: rgba, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (info.width !== VERIFY_WIDTH || info.height !== VERIFY_HEIGHT) {
        throw new Error(`Expected ${VERIFY_WIDTH}x${VERIFY_HEIGHT}, got ${info.width}x${info.height}`);
      }
      const alpha = new Uint8Array(info.width * info.height);
      for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
      return alpha;
    }

    return { cdp, sessionId, origin, evalJs, captureAlpha, close };
  } catch (err) {
    await close();
    throw err;
  }
}

/** Exact sample timestamps: durationMs*i/8 (i=0..8) plus every k*1000/fps frame where a drawOn track changes. */
export function sampleTimestamps(motion, fps = 60) {
  if (!Number.isFinite(fps) || fps <= 0) throw new RangeError("fps must be finite and positive");
  const times = new Set();
  const dur = motion.durationMs;
  for (let i = 0; i <= 8; i++) times.add((dur * i) / 8);
  for (const p of motion.parts) {
    const tr = p.tracks?.drawOn;
    if (!tr || tr.length < 2) continue;
    for (let i = 1; i < tr.length; i++) {
      if (Math.abs(tr[i][1] - tr[i - 1][1]) <= 1e-6) continue;
      const t0 = tr[i - 1][0], t1 = tr[i][0];
      times.add(t0);
      times.add(t1);
      const kStart = Math.floor((t0 * fps) / 1000) + 1;
      const kEnd = Math.ceil((t1 * fps) / 1000) - 1;
      for (let k = kStart; k <= kEnd; k++) {
        const ms = (k * 1000) / fps;
        if (ms > t0 && ms < t1) times.add(ms);
      }
    }
  }
  return [...times].sort((a, b) => a - b);
}

export function computeInkError(targetAlpha, refAlpha) {
  if (!targetAlpha || !refAlpha || typeof targetAlpha.length !== "number" || typeof refAlpha.length !== "number") {
    throw new TypeError("targetAlpha and refAlpha must be array-like");
  }
  if (targetAlpha.length !== refAlpha.length) {
    throw new RangeError(`Alpha buffer length mismatch: target=${targetAlpha.length}, ref=${refAlpha.length}`);
  }
  if (refAlpha.length === 0) {
    throw new RangeError("Alpha buffer must not be empty");
  }
  let diff = 0;
  let refSum = 0;
  let changedPixels = 0;
  for (let i = 0; i < refAlpha.length; i++) {
    const tv = targetAlpha[i];
    const rv = refAlpha[i];
    if (!Number.isFinite(tv) || !Number.isFinite(rv)) {
      throw new RangeError(`Non-finite alpha value at index ${i}`);
    }
    const d = Math.abs(tv - rv);
    if (d > 0) changedPixels++;
    diff += d;
    refSum += rv;
  }
  if (refSum === 0) throw new Error("Reference frame is completely empty (sum(alpha_ref) === 0)");
  return { error: diff / refSum, changedPixels, refSum };
}

export async function verifyMotionExports({
  motion,
  stillD,
  targets = ["browser", "offline"],
  lottieJson = null,
  lottieBundlePath = null,
  fps = 60,
  chrome = null,
}) {
  assertValidMotion(motion);
  if (!Array.isArray(targets) || targets.length === 0) {
    throw new Error(`targets must be a non-empty list of: ${ALLOWED_TARGETS.join(", ")}`);
  }
  const uniqueTargets = [...new Set(targets)];
  for (const t of uniqueTargets) {
    if (!ALLOWED_SET.has(t)) throw new Error(`Unknown export target "${String(t)}". Use: ${ALLOWED_TARGETS.join(", ")}`);
  }
  if ((uniqueTargets.includes("lottie-svg") || uniqueTargets.includes("lottie-canvas")) && (!lottieJson || typeof lottieJson !== "object")) {
    throw new Error("lottieJson is required when verifying lottie-svg or lottie-canvas targets");
  }
  if (stillD !== null && stillD !== undefined) {
    const err = validateSvgPath(stillD, { allowEmpty: false });
    if (err) throw new Error(`Invalid stillD SVG path (${err})`);
  }
  targets = uniqueTargets;
  const owned = !chrome;
  const ctx = chrome ?? (await launchChrome());
  const times = sampleTimestamps(motion, fps);
  const report = { name: motion.name, width: VERIFY_WIDTH, height: VERIFY_HEIGHT, frameCount: times.length, ok: true, targets: {} };

  try {
    // 1. Capture independent reference alpha for every timestamp.
    const refFrames = new Map();
    for (const ms of times) {
      const svg = renderReferenceSvg(motion, ms, stillD, { idPrefix: `ref-${ms}` });
      await ctx.evalJs(`document.getElementById("host").innerHTML = ${JSON.stringify(svg)};`);
      refFrames.set(ms, await ctx.captureAlpha());
    }
    const stillRef = refFrames.get(0);

    // 2. Browser player (`animation/engine/motion-player.mjs`).
    if (targets.includes("browser")) {
      await ctx.evalJs(`(async () => {
        const { playMotion } = await import("/animation/engine/motion-player.mjs");
        const motion = ${JSON.stringify(motion)};
        const stillD = ${JSON.stringify(stillD)};
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 " + motion.width + " " + motion.height);
        const defs = document.createElementNS(NS, "defs");
        const root = document.createElementNS(NS, "g");
        root.setAttribute("fill", "currentColor");
        const base = document.createElementNS(NS, "g");
        const p = document.createElementNS(NS, "path");
        p.setAttribute("fill-rule", "evenodd");
        p.setAttribute("d", stillD);
        base.append(p);
        root.append(base);
        svg.append(defs, root);
        const host = document.getElementById("host");
        host.replaceChildren(svg);
        let update = null;
        playMotion({ svg, defs, uid: "bp", layers: { base } }, { story: { duration: motion.durationMs }, tween: ({ onUpdate }) => (update = onUpdate) }, motion);
        window.__bpUpdate = update;
      })()`);
      let maxError = 0;
      let worstMs = 0;
      const failures = [];
      for (const ms of times) {
        await ctx.evalJs(`window.__bpUpdate(${ms / motion.durationMs}, ${ms});`);
        const alpha = await ctx.captureAlpha();
        const { error, changedPixels } = computeInkError(alpha, refFrames.get(ms));
        if (error > maxError) { maxError = error; worstMs = ms; }
        if ((ms === 0 || ms === motion.durationMs) && changedPixels > 0) {
          failures.push({ ms, error, changedPixels, reason: "rest frame differs from still" });
        } else if (error > MAX_INK_ERROR) {
          failures.push({ ms, error, changedPixels, reason: "exceeds 1.5% ink error" });
        }
      }
      report.targets.browser = { ok: failures.length === 0, maxError, worstMs, failures };
      if (failures.length) report.ok = false;
    }

    // 3. Offline SMIL SVG (`offline-svg.mjs`).
    if (targets.includes("offline")) {
      const { animatedSvg } = offlineSvg(motion, stillD);
      await ctx.evalJs(`(() => {
        const host = document.getElementById("host");
        host.innerHTML = ${JSON.stringify(animatedSvg)};
        const svg = host.querySelector("svg");
        svg.pauseAnimations();
        window.__offSvg = svg;
      })()`);
      let maxError = 0;
      let worstMs = 0;
      const failures = [];
      for (const ms of times) {
        // Avoid exact durationMs wrapping past SMIL loop boundary by clamping slightly inside or testing 0 for loop end.
        const seekSec = ms === motion.durationMs ? motion.durationMs / 1000 : ms / 1000;
        await ctx.evalJs(`window.__offSvg.setCurrentTime(${seekSec});`);
        const alpha = await ctx.captureAlpha();
        const { error, changedPixels } = computeInkError(alpha, refFrames.get(ms));
        if (error > maxError) { maxError = error; worstMs = ms; }
        if ((ms === 0 || ms === motion.durationMs) && changedPixels > 0) {
          failures.push({ ms, error, changedPixels, reason: "rest frame differs from still" });
        } else if (error > MAX_INK_ERROR) {
          failures.push({ ms, error, changedPixels, reason: "exceeds 1.5% ink error" });
        }
      }
      // Verify prefers-reduced-motion: reduce shows exact still at mid-cycle.
      await ctx.cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, ctx.sessionId);
      await ctx.evalJs(`window.__offSvg.setCurrentTime(${(motion.durationMs / 2) / 1000});`);
      const rmAlpha = await ctx.captureAlpha();
      await ctx.cdp.send("Emulation.setEmulatedMedia", { features: [] }, ctx.sessionId);
      const rmRes = computeInkError(rmAlpha, stillRef);
      if (rmRes.changedPixels > 0) {
        failures.push({ ms: motion.durationMs / 2, error: rmRes.error, changedPixels: rmRes.changedPixels, reason: "reduced-motion differs from still" });
      }
      report.targets.offline = { ok: failures.length === 0, maxError, worstMs, reducedMotionExact: rmRes.changedPixels === 0, failures };
      if (failures.length) report.ok = false;
    }

    // 4. Optional Lottie renderers (stage 2).
    if ((targets.includes("lottie-svg") || targets.includes("lottie-canvas")) && lottieJson) {
      const bundle = lottieBundlePath || "/node_modules/lottie-web/build/player/lottie.min.js";
      await ctx.evalJs(`new Promise((resolve, reject) => {
        if (window.lottie) return resolve(1);
        const s = document.createElement("script");
        s.src = ${JSON.stringify(bundle)};
        s.onload = () => resolve(1);
        s.onerror = () => reject(new Error("Failed to load lottie-web from ${bundle}"));
        document.head.append(s);
      })`);
      for (const renderer of ["svg", "canvas"]) {
        const key = `lottie-${renderer}`;
        if (!targets.includes(key)) continue;
        await ctx.evalJs(`(() => {
          const host = document.getElementById("host");
          host.replaceChildren();
          window.__lAnim?.destroy?.();
          window.__lAnim = window.lottie.loadAnimation({
            container: host,
            renderer: ${JSON.stringify(renderer)},
            loop: false,
            autoplay: false,
            animationData: ${JSON.stringify(lottieJson)},
          });
        })()`);
        let maxError = 0;
        let worstMs = 0;
        const failures = [];
        const lFps = lottieJson.fr || 60;
        for (const ms of times) {
          const frame = Math.min((motion.durationMs / 1000) * lFps, (ms / 1000) * lFps);
          await ctx.evalJs(`window.__lAnim.goToAndStop(${frame}, true);`);
          const alpha = await ctx.captureAlpha();
          const { error, changedPixels } = computeInkError(alpha, refFrames.get(ms));
          if (error > maxError) { maxError = error; worstMs = ms; }
          if (error > MAX_INK_ERROR) failures.push({ ms, error, changedPixels, reason: "exceeds 1.5% ink error" });
        }
        report.targets[key] = { ok: failures.length === 0, maxError, worstMs, failures };
        if (failures.length) report.ok = false;
      }
    }

    return report;
  } finally {
    if (owned) await ctx.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const get = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
  const sceneName = get("--scene");
  const motionPath = get("--motion") || (sceneName ? path.join(ROOT, `styles/ink-illustration/motion/${sceneName}.json`) : null);
  let stillPath = get("--still");
  if (!stillPath && sceneName) {
    const catalogPath = path.join(ROOT, "styles/ink-illustration/catalog.json");
    const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, "utf8")) : {};
    const entry = catalog[sceneName];
    stillPath = entry?.src
      ? path.join(ROOT, "styles/ink-illustration", entry.src)
      : path.join(ROOT, `styles/ink-illustration/artwork/${sceneName}-v1.svg`);
  }
  const targets = (get("--targets") || "browser,offline").split(",").map((s) => s.trim()).filter(Boolean);
  if (!motionPath || !stillPath) {
    console.error("Usage: verify-exports.mjs --scene <name> [--targets browser,offline,lottie-svg,lottie-canvas]");
    process.exit(2);
  }
  const motion = JSON.parse(fs.readFileSync(motionPath, "utf8"));
  const svgText = fs.readFileSync(stillPath, "utf8");
  const stillD = svgText.match(/\bd="([^"]+)"/)?.[1];
  if (!stillD) throw new Error(`No <path d="..."> found in ${stillPath}`);
  const lottiePath = get("--lottie") || (sceneName ? path.join(ROOT, `styles/ink-illustration/lottie/${sceneName}.json`) : null);
  const lottieJson = lottiePath && fs.existsSync(lottiePath) ? JSON.parse(fs.readFileSync(lottiePath, "utf8")) : null;
  const report = await verifyMotionExports({ motion, stillD, targets, lottieJson });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
