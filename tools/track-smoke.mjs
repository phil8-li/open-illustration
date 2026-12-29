#!/usr/bin/env node
// Automated Playwright smoke verification for Open Illustration cookieless tracking.
// Usage: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node tools/track-smoke.mjs

import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { startServer } from "../serve.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "..")
const TRACK_PATH = path.join(ROOT, "site", "track.js")
const REPO_SLUG = "phil8-li/open-illustration"

async function loadPlaywright() {
  const candidates = []
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE)
  if (process.env.SITE_PLAYWRIGHT_DIR) {
    candidates.push(
      path.join(process.env.SITE_PLAYWRIGHT_DIR, "index.mjs"),
      path.join(process.env.SITE_PLAYWRIGHT_DIR, "node_modules/playwright/index.mjs"),
    )
  }
  for (const p of candidates) {
    if (fs.existsSync(p)) return import(pathToFileURL(p).href)
  }
  return import("playwright")
}

function checkIcoPngFrames(buf) {
  assert.equal(buf.readUInt16LE(0), 0, "ICO reserved=0")
  assert.equal(buf.readUInt16LE(2), 1, "ICO type=1")
  const count = buf.readUInt16LE(4)
  assert.equal(count, 3, "favicon.ico must contain 3 sizes (16/32/48)")
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const dims = []
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + i * 16
    const bytesInRes = buf.readUInt32LE(entry + 8)
    const offset = buf.readUInt32LE(entry + 12)
    const frame = buf.subarray(offset, offset + bytesInRes)
    assert.ok(frame.subarray(0, 8).equals(PNG_SIG), `ICO frame ${i} must be valid PNG`)
    assert.equal(frame.subarray(12, 16).toString("ascii"), "IHDR", `ICO frame ${i} must start with IHDR`)
    const w = frame.readUInt32BE(16)
    const h = frame.readUInt32BE(20)
    assert.equal(w, h, `ICO frame ${i} must be square`)
    dims.push(w)
  }
  dims.sort((a, b) => a - b)
  assert.deepEqual(dims, [16, 32, 48], "favicon.ico must contain 16x16, 32x32, and 48x48 PNG frames")
}

function checkStatic() {
  const src = fs.readFileSync(TRACK_PATH, "utf8")
  const bytes = Buffer.byteLength(src, "utf8")
  assert.ok(bytes < 2900, `track.js must be < 2900 bytes, got ${bytes}`)
  assert.doesNotMatch(src, /document\.cookie|localStorage|sessionStorage/, "track.js must not reference cookies or browser storage")
  const m = src.match(/export\s+const\s+GOATCOUNTER_SITE_CODE\s*=\s*"([^"]*)"/)
  assert.ok(m, "GOATCOUNTER_SITE_CODE export must exist")
  const siteCode = m[1]
  console.log(`PASS static: track.js=${bytes}B (< 2900B), zero storage/cookies, siteCode=${JSON.stringify(siteCode)}`)
  return siteCode
}

async function run() {
  const configuredCode = checkStatic()
  const { chromium } = await loadPlaywright()
  const srv = await startServer({ root: ROOT, port: 0, host: "127.0.0.1" })
  const base = srv.url.replace(/\/+$/, "")
  const browser = await chromium.launch({ headless: true })

  try {
    // Verify favicon.ico (16/32/48 PNG frames), llms-full.txt & track.js over HTTP
    for (const [ep, mime] of [["/favicon.ico", "image/x-icon"], ["/llms-full.txt", "text/plain"], ["/site/track.js", "text/javascript"]]) {
      const res = await fetch(base + ep)
      assert.equal(res.status, 200, `GET ${ep} status`)
      assert.ok((res.headers.get("content-type") || "").includes(mime), `GET ${ep} MIME`)
    }
    const ico = Buffer.from(await (await fetch(base + "/favicon.ico")).arrayBuffer())
    checkIcoPngFrames(ico)
    console.log(`PASS assets: favicon.ico=${ico.length}B (valid 16/32/48 PNG frames), llms-full.txt & track.js 200 OK`)

    // 1. Default load on index.html and compare/index.html
    for (const rel of ["/", "/compare/"]) {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      const gcReqs = []
      const consoleErrs = []
      const pageErrs = []
      if (configuredCode) {
        await page.route("https://gc.zgo.at/**", (route) =>
          route.fulfill({ status: 200, contentType: "text/javascript", body: "window.goatcounter.count = () => {};" }),
        )
      }
      page.on("request", (req) => {
        if (/gc\.zgo\.at|goatcounter\.com/i.test(req.url())) gcReqs.push(req.url())
      })
      page.on("console", (m) => { if (m.type() === "error") consoleErrs.push(m.text()) })
      page.on("pageerror", (e) => pageErrs.push(e.message))

      await page.goto(base + rel, { waitUntil: "networkidle" })
      await page.waitForFunction(() => performance.getEntriesByType("resource").some((e) => e.name.includes("track.js")))

      const cookies = await ctx.cookies()
      const lsLen = await page.evaluate(() => localStorage.length)
      const gcScripts = await page.locator("script[data-goatcounter]").count()
      const gcGlobal = await page.evaluate(() => typeof window.goatcounter)
      assert.equal(cookies.length, 0, `${rel}: zero cookies`)
      assert.equal(lsLen, 0, `${rel}: zero localStorage writes`)
      assert.deepEqual(consoleErrs, [], `${rel}: zero console errors`)
      assert.deepEqual(pageErrs, [], `${rel}: zero page errors`)

      if (!configuredCode) {
        assert.equal(gcReqs.length, 0, `${rel}: zero goatcounter network requests`)
        assert.equal(gcScripts, 0, `${rel}: zero goatcounter script tags`)
        assert.equal(gcGlobal, "undefined", `${rel}: zero globals mutated when site code is empty`)
      }

      const timing = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0]
        const res = performance.getEntriesByType("resource").find((e) => e.name.includes("track.js"))
        return {
          hasStaticTag: Boolean(document.querySelector('script[src*="track.js"]')),
          fetched: Boolean(res),
          afterDomInteractive: res ? res.startTime >= nav.domContentLoadedEventStart : false,
        }
      })
      assert.equal(timing.hasStaticTag, false, `${rel}: must not have static track.js script tag`)
      assert.equal(timing.fetched, true, `${rel}: track.js dynamically fetched after load`)
      assert.equal(timing.afterDomInteractive, true, `${rel}: track.js must not block first view`)
      await ctx.close()
    }

    // 1b. Strict no-op check even with pre-existing mock window.goatcounter
    if (!configuredCode) {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      await page.addInitScript(() => {
        window.__events = []
        window.goatcounter = { count(ev) { window.__events.push(ev) } }
      })
      await page.goto(base + "/?utm_source=x&utm_campaign=oi-launch-v1", { waitUntil: "networkidle" })
      await page.waitForFunction(() => performance.getEntriesByType("resource").some((e) => e.name.includes("track.js")))
      await page.locator("[data-copy-install]").click()
      const noop = await page.evaluate(async () => {
        const m = await import("./site/track.js")
        const ret = m.initTracking()
        return { ret, hasPath: typeof window.goatcounter.path === "function", events: window.__events.length }
      })
      assert.equal(noop.ret, false, "initTracking() returns false when site code is empty")
      assert.equal(noop.hasPath, false, "empty site code must not mutate window.goatcounter.path")
      assert.equal(noop.events, 0, "empty site code must emit 0 events even with pre-existing mock")
      await ctx.close()
    }
    console.log("PASS default-load: strict no-op, post-load dynamic import on / and /compare/, zero cookies/storage/errors")

    // 2. Instrumented active-mode test on index.html
    {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      await page.route("https://gc.zgo.at/**", (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }))
      await page.clock.install()
      await page.addInitScript(() => {
        window.__events = []
        window.goatcounter = { count(ev) { window.__events.push(ev) } }
      })
      const q = "?utm_source=x&utm_campaign=oi-launch-v1&utm_medium=social&utm_content=hero&extra=drop"
      await page.goto(base + "/" + q, { waitUntil: "load" })
      const started = await page.evaluate(async () => {
        const m = await import("./site/track.js")
        return m.initTracking({ siteCode: "smoke-test", engageMs: 30000 })
      })
      assert.equal(started, true, "initTracking with explicit siteCode returns true")
      await page.waitForFunction(() => window.__events.some((e) => e.path === "source:x"))

      await page.evaluate(() => {
        document.addEventListener("click", (e) => {
          if (e.target.closest("a[href]")) e.preventDefault()
        })
      })

      const normPath = await page.evaluate(() => window.goatcounter.path(location.pathname))
      assert.equal(normPath, "/?utm_source=x&utm_medium=social&utm_campaign=oi-launch-v1&utm_content=hero")

      // Scroll 50% then 90% BEFORE clicking below-the-fold elements
      await page.evaluate(() => {
        const y55 = Math.max(0, Math.round(document.documentElement.scrollHeight * 0.55 - window.innerHeight))
        window.scrollTo({ top: y55, behavior: "instant" })
        window.dispatchEvent(new Event("scroll"))
      })
      const midEvents = await page.evaluate(() => window.__events.map((e) => e.path))
      assert.ok(midEvents.includes("scroll:50"), "scroll:50 fires at >= 50%")
      assert.ok(!midEvents.includes("scroll:90"), "scroll:90 must not fire at 55%")

      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })
        window.dispatchEvent(new Event("scroll"))
        window.dispatchEvent(new Event("scroll"))
        window.scrollTo({ top: 0, behavior: "instant" })
      })

      // Passive clicks (hero whitespace, demo section, preview, quickstart copy, Tab/Escape) must NOT fire demo:interaction
      await page.evaluate(() => {
        document.querySelector("#hero-stage").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
        document.getElementById("demo").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
        document.getElementById("demo-preview").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
        document.querySelector(".steps-centered .copy").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
        const btn = document.getElementById("hero-run")
        btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }))
        btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
      })
      assert.equal(await page.evaluate(() => window.__events.filter((e) => e.path === "demo:interaction").length), 0, "passive clicks/Tab/Escape must not trigger demo:interaction")

      // Real interactive illustration control (twice -> fires once)
      await page.locator("#hero-run").click()
      await page.locator("#hero-run").click()

      // Real page links and buttons (including rapid double-click on clone button to verify aria-label="Copied" immunity)
      await page.locator(`a[href="https://github.com/${REPO_SLUG}"]`).first().click()
      await page.locator(`a[href^="https://github.com/${REPO_SLUG}/issues"]`).first().click()
      await page.locator(`a[href^="https://github.com/${REPO_SLUG}/blob/"]`).first().click()
      await page.locator('a[href="./compare/"]').first().click()
      await page.locator('a[href="./setup.md"]').first().click()
      await page.locator("[data-copy-install]").click()
      // The page has no clone command now, but the tracker still counts one, so the test brings its own button.
      await page.evaluate(() => {
        const box = document.createElement("div")
        box.innerHTML = '<code>git clone</code><button type="button" id="smoke-clone" data-copy-cmd>Copy</button>'
        document.querySelector(".steps-centered").after(box)
      })
      const cloneBtn = await page.locator("#smoke-clone").elementHandle()
      await cloneBtn.click()
      await cloneBtn.click()
      await page.locator("[data-copy-text]").first().click()

      // Synthetic anchors for download:dmg, download:zip, download:tarball, click:releases, and #readme exclusion
      await page.evaluate((slug) => {
        const box = document.createElement("div")
        for (const href of [
          `https://github.com/${slug}/releases/download/v0.1.0/app.dmg`,
          `https://github.com/${slug}/releases/download/v0.1.0/app.zip`,
          `https://codeload.github.com/${slug}/tar.gz/d4b97c3`,
          `https://github.com/${slug}/releases/tag/v0.1.0`,
          `https://github.com/${slug}#readme`,
        ]) {
          const a = document.createElement("a")
          a.href = href
          a.textContent = href
          box.append(a)
        }
        document.body.append(box)
        for (const a of box.querySelectorAll("a")) a.click()
      }, REPO_SLUG)

      // Engaged 30s with visibility pause/resume
      await page.clock.runFor(15000)
      assert.equal(await page.evaluate(() => window.__events.filter((e) => e.path === "engaged:30s").length), 0)
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" })
        document.dispatchEvent(new Event("visibilitychange"))
      })
      await page.clock.runFor(25000)
      assert.equal(await page.evaluate(() => window.__events.filter((e) => e.path === "engaged:30s").length), 0, "must pause while hidden")
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" })
        document.dispatchEvent(new Event("visibilitychange"))
      })
      await page.clock.runFor(15000)
      await page.clock.runFor(15000)

      const events = await page.evaluate(() => window.__events)
      const count = (name) => events.filter((e) => e.path === name && e.event === true).length
      assert.equal(count("source:x"), 1)
      assert.equal(count("campaign:oi-launch-v1"), 1)
      assert.equal(count("click:github-repo"), 1)
      assert.equal(count("click:releases"), 1)
      assert.equal(count("click:compare"), 1)
      assert.equal(count("click:docs"), 1)
      assert.equal(count("download:dmg"), 1)
      assert.equal(count("download:zip"), 1)
      assert.equal(count("download:tarball"), 1)
      assert.equal(count("copy:install-commands"), 1)
      assert.equal(count("copy:clone-commands"), 2)
      assert.equal(count("copy:snippet"), 1)
      assert.equal(count("demo:interaction"), 1)
      assert.equal(count("scroll:50"), 1)
      assert.equal(count("scroll:90"), 1)
      assert.equal(count("engaged:30s"), 1)
      await ctx.close()
    }
    console.log("PASS instrumented index.html: UTM, scroll, passive/real demo, clicks, rapid copy, engaged:30s verified")

    // 3. Instrumented active-mode test on compare/index.html
    {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      await page.route("https://gc.zgo.at/**", (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }))
      await page.addInitScript(() => {
        window.__events = []
        window.goatcounter = { count(ev) { window.__events.push(ev) } }
      })
      await page.goto(base + "/compare/?utm_source=hn&utm_campaign=cmp-smoke&utm_medium=community&utm_content=table", { waitUntil: "load" })
      await page.evaluate(async () => {
        const m = await import("../site/track.js")
        m.initTracking({ siteCode: "smoke-test" })
      })
      await page.waitForFunction(() => window.__events.some((e) => e.path === "source:hn"))
      await page.evaluate(() => {
        document.addEventListener("click", (e) => { if (e.target.closest("a[href]")) e.preventDefault() })
      })
      const normPath = await page.evaluate(() => window.goatcounter.path(location.pathname))
      assert.equal(normPath, "/compare/?utm_source=hn&utm_medium=community&utm_campaign=cmp-smoke&utm_content=table")
      await page.evaluate(() => {
        document.querySelector('a[href="#main"]')?.click()
        const selfLink = document.createElement("a")
        selfLink.href = "./"
        document.body.append(selfLink)
        selfLink.click()
      })
      await page.locator(`a[href="https://github.com/${REPO_SLUG}"]`).first().click()
      await page.locator('a[href="../setup.md"]').first().click()
      const names = await page.evaluate(() => window.__events.map((e) => e.path))
      assert.ok(names.includes("source:hn") && names.includes("campaign:cmp-smoke"))
      assert.ok(names.includes("click:github-repo") && names.includes("click:docs"))
      assert.ok(!names.includes("click:compare"), "skip-link and self-link on /compare/ must not emit click:compare")
      await ctx.close()
    }
    // 3b. Same-host internal navigation (/ -> /compare/ without UTM) must NOT emit source:*
    {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      await page.route("https://gc.zgo.at/**", (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }))
      await page.addInitScript(() => {
        window.__events = []
        window.goatcounter = { count(ev) { window.__events.push(ev) } }
      })
      await page.goto(base + "/", { waitUntil: "load" })
      await page.locator('a[href="./compare/"]').first().click()
      await page.waitForURL(base + "/compare/")
      await page.evaluate(async () => {
        const m = await import("../site/track.js")
        m.initTracking({ siteCode: "smoke-test" })
      })
      const srcEvents = await page.evaluate(() => window.__events.filter((e) => e.path.startsWith("source:")))
      assert.equal(srcEvents.length, 0, "same-host internal nav must not inflate source:direct")
      await ctx.close()
    }
    console.log("PASS instrumented compare/index.html: UTM path, clicks, skip-link & internal-nav exclusions verified")

    // 4. Privacy signals: BOTH DNT=1 AND GPC=true
    for (const signal of ["dnt", "gpc"]) {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      await page.addInitScript((sig) => {
        if (sig === "dnt") Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true })
        else Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true })
        window.__events = []
        window.goatcounter = { count(ev) { window.__events.push(ev) } }
      }, signal)
      await page.goto(base + "/?utm_source=x&utm_campaign=privacy-test", { waitUntil: "networkidle" })
      const res = await page.evaluate(async () => {
        const m = await import("./site/track.js")
        const started = m.initTracking({ siteCode: "smoke-test" })
        const injected = m.injectGoatCounter("smoke-test")
        document.querySelector("[data-copy-install]").click()
        return {
          started,
          injected,
          hasPath: typeof window.goatcounter.path === "function",
          scripts: document.querySelectorAll("script[data-goatcounter]").length,
          events: window.__events.length,
        }
      })
      assert.equal(res.started, false, `${signal}: initTracking returns false`)
      assert.equal(res.injected, false, `${signal}: injectGoatCounter returns false`)
      assert.equal(res.hasPath, false, `${signal}: window.goatcounter.path untouched`)
      assert.equal(res.scripts, 0, `${signal}: 0 scripts`)
      assert.equal(res.events, 0, `${signal}: 0 events`)
      await ctx.close()
    }
    console.log("PASS privacy: 0 events, 0 scripts, 0 global mutations under DNT=1 and GPC=true")

    // 5. Script injection: single-inject, onerror cleanup + retry, onload queue flush
    {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      const pageErrs = []
      page.on("pageerror", (e) => pageErrs.push(e.message))
      let shouldAbort = true
      await page.route("https://gc.zgo.at/**", (route) =>
        shouldAbort
          ? route.abort()
          : route.fulfill({ status: 200, contentType: "text/javascript", body: "window.__retried = true;" }),
      )
      await page.goto(base + "/", { waitUntil: "networkidle" })
      const res = await page.evaluate(async () => {
        const m = await import("./site/track.js")
        const first = m.injectGoatCounter("smoke-test")
        const second = m.injectGoatCounter("smoke-test")
        const scripts = [...document.querySelectorAll("script[data-goatcounter]")]
        return {
          first,
          second,
          count: scripts.length,
          defer: scripts[0]?.defer,
          src: scripts[0]?.src,
          gc: scripts[0]?.dataset.goatcounter,
        }
      })
      assert.equal(res.first, true)
      assert.equal(res.second, false)
      assert.equal(res.count, 1)
      assert.equal(res.defer, true)
      assert.equal(res.src, "https://gc.zgo.at/count.js")
      assert.equal(res.gc, "https://smoke-test.goatcounter.com/count")
      await page.waitForFunction(() => document.querySelectorAll("script[data-goatcounter]").length === 0)
      shouldAbort = false
      const retried = await page.evaluate(async () => {
        const m = await import("./site/track.js")
        return m.injectGoatCounter("smoke-test")
      })
      assert.equal(retried, true, "retry after onerror cleanup succeeds")
      await page.waitForFunction(() => window.__retried === true)
      assert.deepEqual(pageErrs, [])
      await ctx.close()
    }
    {
      const ctx = await browser.newContext()
      const page = await ctx.newPage()
      await page.route("https://gc.zgo.at/count.js", (route) =>
        route.fulfill({
          status: 200,
          contentType: "text/javascript",
          body: "window.__flushed = []; window.goatcounter.count = (e) => window.__flushed.push(e);",
        }),
      )
      await page.goto(base + "/", { waitUntil: "networkidle" })
      await page.evaluate(async () => {
        const m = await import("./site/track.js")
        m.initTracking({ siteCode: "smoke-flush" })
        document.querySelector("[data-copy-install]").click()
      })
      await page.waitForFunction(
        () => Array.isArray(window.__flushed) &&
          window.__flushed.some((e) => e.path === "source:direct") &&
          window.__flushed.some((e) => e.path === "copy:install-commands"),
      )
      await ctx.close()
    }
    console.log("PASS injection: single script, onerror cleanup + retry, onload queue flush OK")
    console.log("TRACK SMOKE: PASS")
  } finally {
    await browser.close()
    await srv.close()
  }
}

await run()
