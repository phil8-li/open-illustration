import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setTimeout as realDelay } from "node:timers/promises";
import test from "node:test";

import {
  fetchTextCached,
  fetchJsonCached,
  clearAssetCaches,
} from "../animation/engine/svg-rig.mjs";
import {
  IllustrationMotionPlayer,
  INTENT_MS,
  prefersReducedMotion,
} from "../animation/engine/player.mjs";
import {
  storyModuleRelativePath,
  loadIllustrationStory,
  clearStoryCache,
  createLazyIllustrationPlayer,
  attachIllustrationAnimation,
} from "../animation/lazy.mjs";

const REPO_ROOT = new URL("../", import.meta.url);

/**
 * Lightweight, zero-dependency DOM + browser lifecycle harness for deterministic
 * leak, visibility, reduced-motion, IntersectionObserver, timer, and rAF tests.
 */
function createMockBrowserEnv({ reducedMotion = false, hidden = false } = {}) {
  const prevGlobals = {
    window: globalThis.window,
    document: globalThis.document,
    IntersectionObserver: globalThis.IntersectionObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    fetch: globalThis.fetch,
  };

  let reducedMotionMatches = Boolean(reducedMotion);
  const rmListeners = new Set();
  const visListeners = new Set();

  let nextTimerId = 1;
  let nowMs = 0;
  const timers = new Map(); // id -> { fn, runAt }

  let nextRafId = 1;
  const rafs = new Map(); // id -> fn

  const ioInstances = new Set();

  class MockAnimation {
    constructor() {
      this.currentTime = 0;
      this.paused = false;
      this.cancelled = false;
    }
    pause() {
      this.paused = true;
    }
    cancel() {
      this.cancelled = true;
    }
  }

  class MockElement {
    constructor(tagName, ownerDocument, ns = null) {
      this.tagName = tagName;
      this.namespaceURI = ns;
      this.ownerDocument = ownerDocument;
      this.attributes = new Map();
      this.style = {};
      this.dataset = {};
      this.children = [];
      this.parentNode = null;
      this._connected = false;
      this._listeners = new Map(); // type -> Set<fn>
      this._abortCleanups = [];
      this.animations = [];
    }

    get parentElement() {
      return this.parentNode;
    }

    get firstChild() {
      return this.children[0] ?? null;
    }

    get firstElementChild() {
      return this.children[0] ?? null;
    }

    get isConnected() {
      if (this._connected) return true;
      let p = this.parentNode;
      while (p) {
        if (p._connected) return true;
        p = p.parentNode;
      }
      return false;
    }

    set isConnected(val) {
      this._connected = Boolean(val);
    }

    setAttribute(name, value) {
      this.attributes.set(name, String(value));
    }

    getAttribute(name) {
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }

    hasAttribute(name) {
      return this.attributes.has(name);
    }

    removeAttribute(name) {
      this.attributes.delete(name);
    }

    append(...nodes) {
      for (const node of nodes) {
        if (!node) continue;
        if (node.parentNode) {
          const idx = node.parentNode.children.indexOf(node);
          if (idx >= 0) node.parentNode.children.splice(idx, 1);
        }
        node.parentNode = this;
        this.children.push(node);
      }
    }

    insertBefore(newNode, refNode) {
      if (newNode.parentNode) {
        const oldIdx = newNode.parentNode.children.indexOf(newNode);
        if (oldIdx >= 0) newNode.parentNode.children.splice(oldIdx, 1);
      }
      const idx = refNode ? this.children.indexOf(refNode) : -1;
      newNode.parentNode = this;
      if (idx < 0) {
        this.children.push(newNode);
      } else {
        this.children.splice(idx, 0, newNode);
      }
      return newNode;
    }

    replaceChildren(...nodes) {
      for (const child of this.children) child.parentNode = null;
      this.children = [];
      this.append(...nodes);
    }

    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }

    closest(selector) {
      let cur = this;
      while (cur) {
        if (selector === "[data-fx-host]" && cur.hasAttribute("data-fx-host")) return cur;
        cur = cur.parentNode;
      }
      return null;
    }

    _matchesSimple(selector) {
      const attrMatch = selector.match(/^([a-z0-9_-]*)\[([^=\]]+)(?:="([^"]*)")?\]$/i);
      if (attrMatch) {
        const [, tag, attr, val] = attrMatch;
        if (tag && this.tagName.toLowerCase() !== tag.toLowerCase()) return false;
        if (!this.hasAttribute(attr)) return false;
        return val === undefined ? true : this.getAttribute(attr) === val;
      }
      return this.tagName.toLowerCase() === selector.toLowerCase();
    }

    querySelector(selector) {
      if (selector.startsWith(":scope >")) return null;
      for (const child of this.children) {
        if (child._matchesSimple(selector)) return child;
        const nested = child.querySelector(selector);
        if (nested) return nested;
      }
      return null;
    }

    querySelectorAll(selector) {
      const out = [];
      for (const child of this.children) {
        if (child._matchesSimple(selector)) out.push(child);
        out.push(...child.querySelectorAll(selector));
      }
      return out;
    }

    animate() {
      const anim = new MockAnimation();
      this.animations.push(anim);
      return anim;
    }

    addEventListener(type, fn, opts) {
      if (opts?.signal?.aborted) return;
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
      if (opts?.signal) {
        const onAbort = () => this.removeEventListener(type, fn);
        opts.signal.addEventListener("abort", onAbort, { once: true });
        this._abortCleanups.push(() => opts.signal.removeEventListener("abort", onAbort));
      }
    }

    removeEventListener(type, fn) {
      const set = this._listeners.get(type);
      if (!set) return;
      set.delete(fn);
      if (set.size === 0) this._listeners.delete(type);
    }

    dispatchEvent(type, event = {}) {
      const set = this._listeners.get(type);
      if (!set) return;
      for (const fn of [...set]) fn({ type, target: this, ...event });
    }

    listenerCount(type = null) {
      if (type) return this._listeners.get(type)?.size ?? 0;
      let total = 0;
      for (const set of this._listeners.values()) total += set.size;
      return total;
    }
  }

  class MockIntersectionObserver {
    constructor(callback, options = {}) {
      this.callback = callback;
      this.options = options;
      this.observed = new Set();
      this.disconnected = false;
      ioInstances.add(this);
    }
    observe(target) {
      if (this.disconnected) return;
      this.observed.add(target);
    }
    unobserve(target) {
      this.observed.delete(target);
    }
    disconnect() {
      this.disconnected = true;
      this.observed.clear();
    }
    trigger(entries) {
      if (this.disconnected) return;
      const relevant = entries.filter((e) => this.observed.has(e.target));
      if (relevant.length > 0) this.callback(relevant, this);
    }
  }

  const mockDocument = {
    hidden: Boolean(hidden),
    createElement(tag) {
      return new MockElement(tag, mockDocument);
    },
    createElementNS(ns, tag) {
      return new MockElement(tag, mockDocument, ns);
    },
    addEventListener(type, fn) {
      if (type === "visibilitychange") visListeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === "visibilitychange") visListeners.delete(fn);
    },
    dispatchVisibilityChange(nextHidden) {
      mockDocument.hidden = Boolean(nextHidden);
      for (const fn of [...visListeners]) fn({ type: "visibilitychange" });
    },
  };

  const rmMediaQueryList = {
    media: "(prefers-reduced-motion: reduce)",
    get matches() {
      return reducedMotionMatches;
    },
    addEventListener(type, fn) {
      if (type === "change") rmListeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === "change") rmListeners.delete(fn);
    },
  };

  const mockWindow = {
    matchMedia(query) {
      if (query === "(prefers-reduced-motion: reduce)") return rmMediaQueryList;
      return { matches: false, media: query, addEventListener() {}, removeEventListener() {} };
    },
    setTimeout(fn, ms = 0) {
      const id = nextTimerId++;
      timers.set(id, { fn, runAt: nowMs + Math.max(0, ms) });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    requestAnimationFrame(fn) {
      const id = nextRafId++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafs.delete(id);
    },
  };

  globalThis.window = mockWindow;
  globalThis.document = mockDocument;
  globalThis.IntersectionObserver = MockIntersectionObserver;
  globalThis.requestAnimationFrame = mockWindow.requestAnimationFrame;
  globalThis.cancelAnimationFrame = mockWindow.cancelAnimationFrame;

  function createTile(storyKey = "ink/welcome") {
    const host = mockDocument.createElement("figure");
    host.setAttribute("data-fx-host", "");
    host.setAttribute("data-story-key", storyKey);
    host.isConnected = true;

    const slot = mockDocument.createElement("div");
    const staticSvg = mockDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
    staticSvg.setAttribute("data-static", "true");
    slot.append(staticSvg);
    host.append(slot);
    return { host, slot, staticSvg };
  }

  function setReducedMotion(nextMatches, { emit = true } = {}) {
    reducedMotionMatches = Boolean(nextMatches);
    if (emit) {
      for (const fn of [...rmListeners]) {
        fn({ matches: reducedMotionMatches, media: rmMediaQueryList.media });
      }
    }
  }

  function advanceTimers(ms) {
    nowMs += ms;
    while (true) {
      let nextEntry = null;
      for (const [id, entry] of timers.entries()) {
        if (entry.runAt <= nowMs && (!nextEntry || entry.runAt < nextEntry.entry.runAt)) {
          nextEntry = { id, entry };
        }
      }
      if (!nextEntry) break;
      timers.delete(nextEntry.id);
      nextEntry.entry.fn();
    }
  }

  function stepRaf(ts) {
    const batch = [...rafs.entries()];
    rafs.clear();
    for (const [, fn] of batch) fn(ts);
  }

  function triggerIntersection(target, isIntersecting) {
    for (const io of ioInstances) {
      io.trigger([{ target, isIntersecting }]);
    }
  }

  function installMinimalInkFetch(svgText = '<svg viewBox="0 0 100 100"><path d="M 0 0 L 10 10 Z M 20 20 L 30 30 Z"/></svg>', topology = {
    width: 100,
    height: 100,
    islands: [
      { id: 0, subpaths: [0], centroid: [5, 5], inkArea: 10 },
      { id: 1, subpaths: [1], centroid: [25, 25], inkArea: 10 },
    ],
  }) {
    const requests = [];
    globalThis.fetch = async (url) => {
      requests.push(String(url));
      if (String(url).endsWith(".json")) {
        return { ok: true, status: 200, json: async () => topology };
      }
      return { ok: true, status: 200, text: async () => svgText };
    };
    return requests;
  }

  function installDiskFetch() {
    const requests = [];
    globalThis.fetch = async (url) => {
      const clean = String(url).replace(/^\.\//, "");
      requests.push(clean);
      const raw = await readFile(new URL(clean, REPO_ROOT), "utf8");
      return {
        ok: true,
        status: 200,
        text: async () => raw,
        json: async () => JSON.parse(raw),
      };
    };
    return requests;
  }

  function getLeakMetrics() {
    let ioObserved = 0;
    for (const io of ioInstances) ioObserved += io.observed.size;
    return {
      rmListenersLeaked: rmListeners.size,
      visListenersLeaked: visListeners.size,
      ioObserved,
      activeTimers: timers.size,
      activeRafs: rafs.size,
    };
  }

  function restore() {
    clearAssetCaches();
    clearStoryCache();
    for (const [key, val] of Object.entries(prevGlobals)) {
      if (val === undefined) {
        delete globalThis[key];
      } else {
        globalThis[key] = val;
      }
    }
  }

  return {
    document: mockDocument,
    window: mockWindow,
    createTile,
    setReducedMotion,
    advanceTimers,
    stepRaf,
    triggerIntersection,
    installMinimalInkFetch,
    installDiskFetch,
    getLeakMetrics,
    restore,
  };
}

function makeTestStory(key = "ink/sample", { holds = true, duration = 1000 } = {}) {
  const [style, name] = key.split("/");
  return {
    key,
    style,
    name,
    src: `artwork/${name}.svg`,
    holds,
    duration,
    rig: {
      actors: [{ name: "mover", islands: [1], pivot: [25, 25] }],
    },
    animate(_stage, ctx) {
      ctx.track("mover", { x: (ms) => (ms / duration) * 20 }, duration);
    },
  };
}

async function flushMicrotasks(turns = 6) {
  for (let i = 0; i < turns; i++) {
    await Promise.resolve();
  }
}

async function waitFor(predicate, { timeoutMs = 1000, intervalMs = 5 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await realDelay(intervalMs);
  }
  assert.ok(predicate(), "condition did not become true before timeout");
}

test("fetchTextCached and fetchJsonCached evict rejected promises so retry recovers", async () => {
  const env = createMockBrowserEnv();
  try {
    clearAssetCaches();

    let textAttempts = 0;
    let jsonAttempts = 0;
    globalThis.fetch = async (url) => {
      if (url === "/flaky.svg") {
        textAttempts += 1;
        if (textAttempts === 1) return { ok: false, status: 503, text: async () => "unavailable" };
        if (textAttempts === 2) throw new Error("network offline");
        return { ok: true, status: 200, text: async () => "<svg>ok</svg>" };
      }
      if (url === "/flaky.json") {
        jsonAttempts += 1;
        if (jsonAttempts === 1) return { ok: false, status: 500, json: async () => ({}) };
        if (jsonAttempts === 2) throw new Error("timeout");
        return { ok: true, status: 200, json: async () => ({ width: 100, islands: [] }) };
      }
      throw new Error(`unexpected url ${url}`);
    };

    // Text: HTTP error -> evicted -> network error -> evicted -> retry succeeds -> cached
    await assert.rejects(() => fetchTextCached("/flaky.svg"), /503/);
    await assert.rejects(() => fetchTextCached("/flaky.svg"), /network offline/);
    assert.equal(await fetchTextCached("/flaky.svg"), "<svg>ok</svg>");
    assert.equal(await fetchTextCached("/flaky.svg"), "<svg>ok</svg>");
    assert.equal(textAttempts, 3, "successful text fetch must be cached after retry recovery");

    // JSON: HTTP error -> evicted -> network error -> evicted -> retry succeeds -> cached
    await assert.rejects(() => fetchJsonCached("/flaky.json"), /500/);
    await assert.rejects(() => fetchJsonCached("/flaky.json"), /timeout/);
    assert.deepEqual(await fetchJsonCached("/flaky.json"), { width: 100, islands: [] });
    assert.deepEqual(await fetchJsonCached("/flaky.json"), { width: 100, islands: [] });
    assert.equal(jsonAttempts, 3, "successful JSON fetch must be cached after retry recovery");

    // clearAssetCaches resets both caches
    clearAssetCaches();
    assert.equal(await fetchTextCached("/flaky.svg"), "<svg>ok</svg>");
    assert.deepEqual(await fetchJsonCached("/flaky.json"), { width: 100, islands: [] });
    assert.equal(textAttempts, 4);
    assert.equal(jsonAttempts, 4);

    // Failed buildStage inside playSlot must also clear pendingBuilds cleanly and allow retry
    clearAssetCaches();
    let stageAttempt = 0;
    globalThis.fetch = async (url) => {
      stageAttempt += 1;
      if (stageAttempt <= 2) throw new Error("stage fetch down");
      if (String(url).endsWith(".json")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            width: 100,
            height: 100,
            islands: [
              { id: 0, subpaths: [0], centroid: [5, 5], inkArea: 10 },
              { id: 1, subpaths: [1], centroid: [25, 25], inkArea: 10 },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => '<svg viewBox="0 0 100 100"><path d="M 0 0 L 10 10 Z M 20 20 L 30 30 Z"/></svg>',
      };
    };
    const story = makeTestStory("ink/sample");
    const player = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
    const { host, slot } = env.createTile(story.key);
    player.bindHost(host, slot, story.key);

    const prevError = console.error;
    console.error = () => {};
    try {
      assert.equal(await player.playSlot(slot), null);
    } finally {
      console.error = prevError;
    }
    assert.equal(player.getStats().pendingBuilds, 0, "failed buildStage must clear pendingBuilds");
    const retryRun = await player.playSlot(slot);
    assert.ok(retryRun, "retry after evicted fetch failure must succeed");
    player.destroy();
  } finally {
    env.restore();
  }
});

test("a page that a server sends instead of an SVG, with status 200, does not stay in the cache", async () => {
  const env = createMockBrowserEnv();
  const prevError = console.error;
  try {
    clearAssetCaches();
    const answers = {
      "<!doctype html><title>Not here</title>": false,
      '<html><body><svg viewBox="0 0 9 9"></svg></body></html>': false,
      "<svg viewBox=\"0 0 9 9\"><path d=\"M 0 0\">": false,
      '{"error":"not found"}': false,
      "": false,
      "<svg/>": true,
      '\n  <svg viewBox="0 0 9 9"></svg>': true,
      '<?xml version="1.0" encoding="UTF-8"?><!-- ok --><svg xmlns="http://www.w3.org/2000/svg"></svg>': true,
      "<SVG></SVG>": true,
    };
    let attempts = 0;
    let body = "";
    globalThis.fetch = async (_url, { signal }) => {
      assert.ok(signal instanceof AbortSignal, "a request that hangs must end by itself");
      attempts += 1;
      return { ok: true, status: 200, text: async () => body };
    };
    for (const [answer, accepted] of Object.entries(answers)) {
      clearAssetCaches();
      attempts = 0;
      body = answer;
      for (let i = 0; i < 2; i++) {
        if (accepted) assert.equal(await fetchTextCached("/scene.svg"), answer);
        else await assert.rejects(() => fetchTextCached("/scene.svg"), /Not an SVG: \/scene\.svg/, answer);
      }
      assert.equal(attempts, accepted ? 1 : 2, `${JSON.stringify(answer)} is ${accepted ? "" : "not "}cached`);
      body = "<svg>good</svg>";
      if (!accepted) assert.equal(await fetchTextCached("/scene.svg"), body, "the next try recovers");
    }

    // The same through a player: one log, the picture stays, and the next play works without a new page load.
    clearAssetCaches();
    const story = makeTestStory("ink/sample");
    const player = new IllustrationMotionPlayer({ [story.key]: story });
    const { host, slot, staticSvg } = env.createTile(story.key);
    player.bindHost(host, slot, story.key);
    const errors = [];
    console.error = (...args) => errors.push(args.join(" "));
    env.installMinimalInkFetch("<!doctype html><title>Not here</title>");
    assert.equal(await player.playSlot(slot), null);
    assert.deepEqual([errors.length, slot.children], [1, [staticSvg]]);
    env.installMinimalInkFetch();
    assert.equal((await player.playSlot(slot))?.state, "running");
    assert.equal(errors.length, 1);
    player.destroy();
  } finally {
    console.error = prevError;
    env.restore();
  }
});

test("prefers-reduced-motion blocks playback immediately and cancels active runs on live change", async () => {
  const env = createMockBrowserEnv({ reducedMotion: true });
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/sample", { holds: true, duration: 800 });
    const player = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
    const { host, slot, staticSvg } = env.createTile(story.key);
    player.bindHost(host, slot, story.key);

    assert.equal(prefersReducedMotion(), true);

    // Blocked on hover AND direct playSlot when reduced motion is enabled
    host.dispatchEvent("pointerenter", { pointerType: "mouse" });
    env.advanceTimers(INTENT_MS + 20);
    await flushMicrotasks();
    assert.equal(player.getStats().activeRuns, 0);
    assert.equal(await player.playSlot(slot), null);
    assert.equal(slot.firstElementChild, staticSvg);
    assert.equal(env.getLeakMetrics().activeRafs, 0);

    // Disable reduced motion -> animation plays normally
    env.setReducedMotion(false);
    assert.equal(prefersReducedMotion(), false);
    const run = await player.playSlot(slot);
    assert.ok(run);
    assert.equal(run.state, "running");
    assert.equal(player.getStats().activeRuns, 1);
    assert.equal(env.getLeakMetrics().activeRafs, 1);
    assert.equal(slot.firstElementChild.dataset.fxActive, "true");

    // Schedule a pending hover intent timer on a second tile as well
    const tile2 = env.createTile(story.key);
    player.bindHost(tile2.host, tile2.slot, story.key);
    tile2.host.dispatchEvent("pointerenter", { pointerType: "mouse" });
    assert.equal(env.getLeakMetrics().activeTimers, 1);

    // Live matchMedia change to reduce immediately cancels active run, clears timers, and restores static SVG
    env.setReducedMotion(true);
    assert.equal(run.state, "cancelled");
    assert.equal(player.getStats().activeRuns, 0);
    assert.equal(slot.firstElementChild, staticSvg);
    assert.equal(env.getLeakMetrics().activeRafs, 0);
    assert.equal(env.getLeakMetrics().activeTimers, 0);

    player.destroy();
    const leaks = env.getLeakMetrics();
    assert.equal(leaks.rmListenersLeaked, 0);
    assert.equal(leaks.visListenersLeaked, 0);
    assert.equal(leaks.ioObserved, 0);
  } finally {
    env.restore();
  }
});

test("document.visibilitychange stops rAF while hidden and resumes without time-jump on return", async () => {
  const env = createMockBrowserEnv();
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/sample", { holds: true, duration: 1000 });
    const player = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
    const { host, slot } = env.createTile(story.key);
    player.bindHost(host, slot, story.key);

    const run = await player.playSlot(slot);
    assert.ok(run);
    assert.equal(run.state, "running");
    assert.equal(env.getLeakMetrics().activeRafs, 1);

    // Advance 300ms forward cleanly
    env.stepRaf(1000);
    env.stepRaf(1300);
    assert.equal(run.currentTime, 300);

    // Tab becomes hidden: rAF stops immediately, no new play starts while hidden
    env.document.dispatchVisibilityChange(true);
    assert.equal(run.state, "paused");
    assert.equal(env.getLeakMetrics().activeRafs, 0);

    const tile2 = env.createTile(story.key);
    player.bindHost(tile2.host, tile2.slot, story.key);
    assert.equal(await player.playSlot(tile2.slot), null, "must not start rAF while tab is hidden");

    // 60 seconds elapse in background tab, then tab becomes visible again
    env.document.dispatchVisibilityChange(false);
    assert.equal(run.state, "running");
    assert.equal(env.getLeakMetrics().activeRafs, 1);

    // First frame after return re-anchors at ts = 61300 -> ZERO time jump
    env.stepRaf(61300);
    assert.equal(run.currentTime, 300, "returning after 60s hidden must not time-jump");

    // Next frame advances strictly by elapsed visible delta (50ms)
    env.stepRaf(61350);
    assert.equal(run.currentTime, 350);

    // Also verify reversing run pauses on hidden and resumes reversing without time-jump
    run.release();
    assert.equal(run.state, "reversing");
    env.stepRaf(62000);
    env.stepRaf(62100);
    const timeBeforeHide = run.currentTime;
    assert.ok(timeBeforeHide < 350 && timeBeforeHide > 0);

    env.document.dispatchVisibilityChange(true);
    assert.equal(run.state, "paused");
    assert.equal(env.getLeakMetrics().activeRafs, 0);

    env.document.dispatchVisibilityChange(false);
    assert.equal(run.state, "reversing");
    env.stepRaf(122100);
    assert.equal(run.currentTime, timeBeforeHide, "reversing run must not time-jump after 60s hidden");

    player.destroy();
    const leaks = env.getLeakMetrics();
    assert.equal(leaks.activeRafs, 0);
    assert.equal(leaks.visListenersLeaked, 0);
    assert.equal(leaks.rmListenersLeaked, 0);
  } finally {
    env.restore();
  }
});

test("IntersectionObserver offscreen transition cancels pending hover timers and restores active/held runs", async () => {
  const env = createMockBrowserEnv();
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/sample", { holds: true, duration: 800 });
    const player = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
    const { host, slot, staticSvg } = env.createTile(story.key);
    player.bindHost(host, slot, story.key);

    assert.equal(env.getLeakMetrics().ioObserved, 1);

    // 1. Active running animation cancels and restores static artwork on scroll offscreen
    const run1 = await player.playSlot(slot);
    assert.ok(run1);
    assert.equal(run1.state, "running");
    assert.equal(env.getLeakMetrics().activeRafs, 1);

    env.triggerIntersection(slot, false);
    assert.equal(run1.state, "cancelled");
    assert.equal(player.getStats().activeRuns, 0);
    assert.equal(env.getLeakMetrics().activeRafs, 0);
    assert.equal(slot.firstElementChild, staticSvg);

    // Offscreen slot does not start playing until intersecting again
    assert.equal(await player.playSlot(slot), null);

    // 2. Scroll back onscreen, advance into held state, then scroll offscreen -> held run restored cleanly
    env.triggerIntersection(slot, true);
    const run2 = await player.playSlot(slot);
    assert.ok(run2);
    env.stepRaf(100);
    env.stepRaf(1000);
    assert.equal(run2.state, "held");
    assert.equal(player.getStats().activeRuns, 1);

    env.triggerIntersection(slot, false);
    assert.equal(run2.state, "cancelled");
    assert.equal(player.getStats().activeRuns, 0);
    assert.equal(slot.firstElementChild, staticSvg);

    // 3. Pending hover intent timer is cancelled when slot scrolls offscreen before INTENT_MS elapses
    env.triggerIntersection(slot, true);
    host.dispatchEvent("pointerenter", { pointerType: "mouse" });
    assert.equal(env.getLeakMetrics().activeTimers, 1);

    env.triggerIntersection(slot, false);
    assert.equal(env.getLeakMetrics().activeTimers, 0);
    env.advanceTimers(INTENT_MS + 50);
    await flushMicrotasks();
    assert.equal(player.getStats().activeRuns, 0);

    player.destroy();
    assert.equal(env.getLeakMetrics().ioObserved, 0);
  } finally {
    env.restore();
  }
});

test("multiple slots bound to the same storyKey keep slotsByKey consistent and clean up expando properties", async () => {
  const env = createMockBrowserEnv();
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/sample", { holds: true, duration: 800 });
    const player = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });

    const a = env.createTile(story.key);
    const b = env.createTile(story.key);
    const unbindA = player.bindHost(a.host, a.slot, story.key);
    const unbindB = player.bindHost(b.host, b.slot, story.key);

    assert.equal(player.getStats().boundSlots, 2);
    assert.equal(player.slotsByKey.get(story.key), b.slot);

    // Unbinding B falls back cleanly to A without losing storyKey mapping
    unbindB();
    assert.equal(player.getStats().boundSlots, 1);
    assert.equal(player.slotsByKey.get(story.key), a.slot);
    assert.equal(b.slot._oiStoryKey, undefined);
    assert.equal(b.slot._oiStaticNode, undefined);

    // seekKey still works on remaining slot A
    const run = await player.seekKey(story.key, 400);
    assert.ok(run);
    assert.equal(run.currentTime, 400);

    // Unbinding A empties slotsByKey and cleans up A
    unbindA();
    assert.equal(player.getStats().boundSlots, 0);
    assert.equal(player.slotsByKey.size, 0);
    assert.equal(player.getStats().activeRuns, 0);
    assert.equal(a.slot._oiStoryKey, undefined);
    assert.equal(a.slot._oiStaticNode, undefined);

    player.destroy();
  } finally {
    env.restore();
  }
});

test("100x mount/play/unmount cycles + 20x player create/destroy cycles leave zero leaks", async () => {
  const env = createMockBrowserEnv();
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/sample", { holds: true, duration: 800 });

    // 100x mount -> pointerenter -> play -> pointerleave -> unmount cycles on a shared player
    const sharedPlayer = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
    let clockTs = 1000;
    for (let i = 0; i < 100; i++) {
      const { host, slot, staticSvg } = env.createTile(story.key);
      const unbind = sharedPlayer.bindHost(host, slot, story.key);

      host.dispatchEvent("pointerenter", { pointerType: "mouse" });
      env.advanceTimers(INTENT_MS);
      await flushMicrotasks();

      env.stepRaf(clockTs);
      clockTs += 120;
      env.stepRaf(clockTs);
      clockTs += 16;

      host.dispatchEvent("pointerleave", {});
      env.stepRaf(clockTs);
      clockTs += 16;

      unbind();
      host.isConnected = false;

      assert.equal(host.listenerCount(), 0, `cycle ${i}: host listeners must be 0 after unbind`);
      assert.equal(slot.firstElementChild, staticSvg, `cycle ${i}: static artwork must be restored`);
      assert.equal(slot._oiStoryKey, undefined);
      assert.equal(slot._oiStaticNode, undefined);
    }

    assert.deepEqual(sharedPlayer.getStats(), {
      activeRuns: 0,
      pendingBuilds: 0,
      boundSlots: 0,
      destroyed: false,
    });
    assert.equal(sharedPlayer.slotsByKey.size, 0);
    assert.equal(env.getLeakMetrics().ioObserved, 0);
    assert.equal(env.getLeakMetrics().activeTimers, 0);
    assert.equal(env.getLeakMetrics().activeRafs, 0);

    sharedPlayer.destroy();
    assert.equal(sharedPlayer.getStats().destroyed, true);

    // 20x player create -> bind -> hover/play/pending -> destroy cycles
    for (let i = 0; i < 20; i++) {
      const p = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
      const t1 = env.createTile(story.key);
      const t2 = env.createTile(story.key);
      p.bindHost(t1.host, t1.slot, story.key);
      p.bindHost(t2.host, t2.slot, story.key);

      // Leave one pending hover timer on t1 and one active run on t2 when destroying
      t1.host.dispatchEvent("pointerenter", { pointerType: "mouse" });
      await p.playSlot(t2.slot, { releaseAfterHold: true });

      p.destroy();
      assert.deepEqual(p.getStats(), {
        activeRuns: 0,
        pendingBuilds: 0,
        boundSlots: 0,
        destroyed: true,
      });
      assert.equal(p.slotsByKey.size, 0);
      assert.equal(t1.host.listenerCount(), 0);
      assert.equal(t2.host.listenerCount(), 0);
    }

    // Global zero-leak verification across every browser subsystem
    const leaks = env.getLeakMetrics();
    assert.deepEqual(leaks, {
      rmListenersLeaked: 0,
      visListenersLeaked: 0,
      ioObserved: 0,
      activeTimers: 0,
      activeRafs: 0,
    });
  } finally {
    env.restore();
  }
});

test("animation/lazy.mjs loads only the requested story, rejects traversal, skips under reduced motion, and detaches cleanly", async () => {
  const env = createMockBrowserEnv({ reducedMotion: false });
  try {
    // 1. Path mapping & traversal rejection
    assert.equal(
      storyModuleRelativePath("ink/welcome"),
      "../styles/command-space-ink/animation/stories/welcome.mjs"
    );
    assert.equal(
      storyModuleRelativePath("filled/first-project"),
      "../styles/command-space-filled/animation/stories/first-project.mjs"
    );
    assert.equal(
      storyModuleRelativePath("study/banner-in-context"),
      "../styles/interface-studies/animation/stories/banner-in-context.mjs"
    );
    for (const badKey of [
      "ink/../etc",
      "ink/../../package",
      "../ink/welcome",
      "ink/welcome?x=1",
      "ink/..\\secret",
      "ink/%2e%2e",
      "unknown/welcome",
      "",
      null,
    ]) {
      assert.equal(storyModuleRelativePath(badKey), null, `must reject key: ${String(badKey)}`);
    }

    let badLoaderCalls = 0;
    await assert.rejects(
      () =>
        loadIllustrationStory("ink/../etc", {
          loader: () => {
            badLoaderCalls += 1;
            return {};
          },
        }),
      /Invalid illustration story key/
    );
    assert.equal(badLoaderCalls, 0, "path traversal must reject before invoking loader");

    // 2. Failure eviction + retry recovery on loadIllustrationStory
    let flakyAttempts = 0;
    const flakyLoader = async (key) => {
      flakyAttempts += 1;
      if (flakyAttempts === 1) throw new Error("transient chunk error");
      return { default: makeTestStory(key) };
    };
    await assert.rejects(() => loadIllustrationStory("ink/welcome", { loader: flakyLoader }), /transient chunk error/);
    const recovered = await loadIllustrationStory("ink/welcome", { loader: flakyLoader });
    assert.equal(recovered.key, "ink/welcome");
    // Second call hits cache
    const cached = await loadIllustrationStory("ink/welcome", { loader: flakyLoader });
    assert.equal(cached, recovered);
    assert.equal(flakyAttempts, 2);

    // 3. Real dynamic import of ONLY ink/welcome from disk (no manifest.json or other 27 stories!)
    clearStoryCache();
    const realWelcome = await loadIllustrationStory("ink/welcome");
    assert.equal(realWelcome.key, "ink/welcome");
    assert.equal(typeof realWelcome.animate, "function");

    // 4. Lazy player: skips module loading completely under prefers-reduced-motion: reduce or disabled
    const fetchedRequests = env.installDiskFetch();
    const loadedKeys = [];
    const spyLoader = async (key, relPath) => {
      loadedKeys.push(key);
      return import(new URL(relPath, new URL("../animation/lazy.mjs", import.meta.url)).href);
    };

    env.setReducedMotion(true, { emit: false });
    const lazyPlayer = createLazyIllustrationPlayer({ baseUrl: ".", storyLoader: spyLoader });
    const welcomeTile = env.createTile("ink/welcome");
    const artifactsTile = env.createTile("ink/artifacts");
    lazyPlayer.bindHost(welcomeTile.host, welcomeTile.slot, "ink/welcome");
    lazyPlayer.bindHost(artifactsTile.host, artifactsTile.slot, "ink/artifacts");

    welcomeTile.host.dispatchEvent("pointerenter", { pointerType: "mouse" });
    env.advanceTimers(INTENT_MS + 10);
    await flushMicrotasks();
    assert.equal(await lazyPlayer.playSlot(welcomeTile.slot), null);
    assert.deepEqual(loadedKeys, [], "must not load any story module under prefers-reduced-motion: reduce");
    assert.deepEqual(fetchedRequests, [], "must not fetch SVG/topology under prefers-reduced-motion: reduce");

    // Disabled player also skips module loading completely (both playSlot and seekKey)
    env.setReducedMotion(false);
    lazyPlayer.setEnabled(false);
    assert.equal(await lazyPlayer.playSlot(welcomeTile.slot), null);
    assert.equal(await lazyPlayer.seekKey("ink/welcome", 300), null);
    assert.deepEqual(loadedKeys, [], "disabled lazy player must not load any story module");

    // 5. Re-enable -> seekKey & playSlot on ink/welcome load ONLY ink/welcome (never ink/artifacts or manifest.json)
    lazyPlayer.setEnabled(true);
    const seekRun = await lazyPlayer.seekKey("ink/welcome", 320);
    assert.ok(seekRun);
    assert.equal(seekRun.state, "seeking");
    assert.equal(seekRun.currentTime, 320);
    assert.deepEqual(loadedKeys, ["ink/welcome"], "seekKey must load strictly the 1 requested story");

    const run = await lazyPlayer.playSlot(welcomeTile.slot);
    assert.ok(run);
    assert.equal(run.state, "running");
    assert.deepEqual(loadedKeys, ["ink/welcome"], "must not reload already-cached story or any other story");
    assert.ok(
      fetchedRequests.every((r) => !r.includes("manifest.json")),
      "lazy player must never fetch animation/manifest.json"
    );

    lazyPlayer.dispose();
    assert.equal(lazyPlayer.getStats().destroyed, true);

    // 6. Early pointerleave during slow lazy module import cancels cleanly without leaking pendingBuilds
    let resolveDeferred;
    const deferredPlayer = createLazyIllustrationPlayer({
      baseUrl: ".",
      storyLoader: () =>
        new Promise((resolve) => {
          resolveDeferred = resolve;
        }),
    });
    const slowTile = env.createTile("ink/welcome");
    deferredPlayer.bindHost(slowTile.host, slowTile.slot, "ink/welcome");
    slowTile.host.dispatchEvent("pointerenter", { pointerType: "mouse" });
    env.advanceTimers(INTENT_MS);
    await flushMicrotasks();
    assert.equal(deferredPlayer.getStats().pendingBuilds, 1);

    slowTile.host.dispatchEvent("pointerleave", {});
    assert.equal(deferredPlayer.getStats().pendingBuilds, 0);
    resolveDeferred(realWelcome);
    await flushMicrotasks();
    assert.equal(deferredPlayer.getStats().activeRuns, 0);
    deferredPlayer.destroy();

    // 7. attachIllustrationAnimation rejects path traversal without leaking listeners
    assert.throws(
      () => attachIllustrationAnimation(welcomeTile.host, welcomeTile.slot, "ink/../etc"),
      /Invalid illustration story key/
    );
    assert.equal(env.getLeakMetrics().rmListenersLeaked, 0);

    // 8. attachIllustrationAnimation single-call mount + hover play + clean zero-leak detach()
    const singleLoaded = [];
    const singleTile = env.createTile("ink/welcome");
    const detach = attachIllustrationAnimation(singleTile.host, singleTile.slot, "ink/welcome", {
      baseUrl: ".",
      storyLoader: async (key, relPath) => {
        singleLoaded.push(key);
        return import(new URL(relPath, new URL("../animation/lazy.mjs", import.meta.url)).href);
      },
    });

    singleTile.host.dispatchEvent("pointerenter", { pointerType: "mouse" });
    env.advanceTimers(INTENT_MS);
    await waitFor(() => detach.player.getStats().activeRuns === 1);

    assert.deepEqual(singleLoaded, ["ink/welcome"]);
    assert.equal(detach.player.getStats().activeRuns, 1);

    detach();
    // Idempotent second call
    detach();

    assert.deepEqual(detach.player.getStats(), {
      activeRuns: 0,
      pendingBuilds: 0,
      boundSlots: 0,
      destroyed: true,
    });
    assert.equal(singleTile.slot.firstElementChild, singleTile.staticSvg);
    assert.equal(singleTile.host.listenerCount(), 0);
    assert.deepEqual(env.getLeakMetrics(), {
      rmListenersLeaked: 0,
      visListenersLeaked: 0,
      ioObserved: 0,
      activeTimers: 0,
      activeRafs: 0,
    });
  } finally {
    env.restore();
  }
});

test("rebinding an active host restores static SVG before capturing staticNode, and lazy seek respects reduced motion and rejects inherited style keys", async () => {
  assert.equal(storyModuleRelativePath("constructor/welcome"), null);
  assert.equal(storyModuleRelativePath("toString/welcome"), null);

  const env = createMockBrowserEnv({ reducedMotion: false });
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/rebind-test", { holds: true, duration: 800 });
    const player = new IllustrationMotionPlayer({ "ink/rebind-test": story }, { baseUrl: "." });
    const tile = env.createTile("ink/rebind-test");
    const firstUnbind = player.bindHost(tile.host, tile.slot, "ink/rebind-test");
    const run = await player.playSlot(tile.slot, { restart: true });
    assert.ok(run);
    assert.notEqual(tile.slot.firstElementChild, tile.staticSvg, "rig stage should be mounted while playing");

    // Rebind the same host/slot during active playback — must restore staticSvg BEFORE capturing staticNode
    const secondUnbind = player.bindHost(tile.host, tile.slot, "ink/rebind-test");
    assert.equal(tile.slot.firstElementChild, tile.staticSvg);
    assert.equal(tile.slot._oiStaticNode, tile.staticSvg);

    firstUnbind();
    secondUnbind();
    player.destroy();
  } finally {
    env.restore();
  }

  const rmEnv = createMockBrowserEnv({ reducedMotion: true });
  try {
    rmEnv.installMinimalInkFetch();
    let loaderCalls = 0;
    const lazy = createLazyIllustrationPlayer({
      baseUrl: ".",
      storyLoader: async () => {
        loaderCalls += 1;
        return makeTestStory("ink/welcome");
      },
    });
    const tile = rmEnv.createTile("ink/welcome");
    lazy.bindHost(tile.host, tile.slot, "ink/welcome");
    const seekRun = await lazy.seekKey("ink/welcome", 120);
    assert.equal(seekRun, null);
    assert.equal(loaderCalls, 0, "reduced-motion seekKey must not fetch story module");
    lazy.destroy();
  } finally {
    rmEnv.restore();
  }
});

test("multi-host slot tracks hover state across ALL bound hosts in player.mjs and animation/lazy.mjs", async () => {
  const env = createMockBrowserEnv({ reducedMotion: false });
  try {
    env.installMinimalInkFetch();
    const story = makeTestStory("ink/multi-host", { holds: true, duration: 500 });

    // 1. LazyIllustrationPlayer: hovering FIRST bound host while story loads asynchronously must NOT be aborted
    let resolveStory;
    const lazy = createLazyIllustrationPlayer({
      baseUrl: ".",
      storyLoader: () =>
        new Promise((resolve) => {
          resolveStory = resolve;
        }),
    });
    const hostA = env.document.createElement("div");
    const hostB = env.document.createElement("div");
    hostA.isConnected = true;
    hostB.isConnected = true;
    const slot = env.document.createElement("div");
    slot.isConnected = true;
    const staticSvg = env.document.createElementNS("http://www.w3.org/2000/svg", "svg");
    slot.append(staticSvg);

    lazy.bindHost(hostA, slot, "ink/welcome");
    lazy.bindHost(hostB, slot, "ink/welcome");

    // Hover hostA (NOT hostB, which is last in _slotBindings!)
    hostA.dispatchEvent("pointerenter", { pointerType: "mouse" });
    env.advanceTimers(INTENT_MS);
    await flushMicrotasks();
    assert.equal(lazy.getStats().pendingBuilds, 1);

    resolveStory(story);
    await waitFor(() => lazy.getStats().activeRuns === 1);
    assert.equal(lazy.getStats().activeRuns, 1, "hover on first bound host must not be aborted after async story load");

    // Hover hostB too, then leave hostA -> run must STAY running/held while hostB is still hovered
    const lazyRun = lazy.activeRuns.get(slot);
    env.stepRaf(0);
    env.stepRaf(600);
    assert.equal(lazyRun.state, "held");
    hostB.dispatchEvent("pointerenter", { pointerType: "mouse" });
    hostA.dispatchEvent("pointerleave", {});
    assert.equal(lazyRun.state, "held", "leaving hostA while hostB is still hovered must not prematurely release");

    // Leaving hostB now releases cleanly
    hostB.dispatchEvent("pointerleave", {});
    assert.equal(lazyRun.state, "reversing");
    lazy.destroy();

    // 2. IllustrationMotionPlayer: click-hold release timer must check ALL bound hosts (not just the last host)
    const player = new IllustrationMotionPlayer({ [story.key]: story }, { baseUrl: "." });
    const h1 = env.document.createElement("div");
    const h2 = env.document.createElement("div");
    h1.isConnected = true;
    h2.isConnected = true;
    const slot2 = env.document.createElement("div");
    slot2.isConnected = true;
    slot2.append(env.document.createElementNS("http://www.w3.org/2000/svg", "svg"));

    player.bindHost(h1, slot2, story.key);
    player.bindHost(h2, slot2, story.key);

    const run = await player.playSlot(slot2, { restart: true, releaseAfterHold: true });
    assert.ok(run);
    env.stepRaf(0);
    env.stepRaf(600);
    assert.equal(run.state, "held");

    // User hovers h1 (first bound host, NOT h2!) while click-hold timer is pending
    h1.dispatchEvent("pointerenter", { pointerType: "mouse" });
    // Advance past CLICK_HOLD_AFTER_MS (700ms) -> must remain held because h1 IS hovered!
    env.advanceTimers(1000);
    assert.equal(run.state, "held", "hovering first bound host must prevent click-hold timer from releasing run");

    // 3. Unbinding a host that IS the slot while another host remains bound must NOT cancel slot-owned click-hold timer
    const slot3 = env.document.createElement("div");
    slot3.isConnected = true;
    const static3 = env.document.createElementNS("http://www.w3.org/2000/svg", "svg");
    slot3.append(static3);
    const otherHost = env.document.createElement("div");
    otherHost.isConnected = true;

    const unbindSlotAsHost = player.bindHost(slot3, slot3, story.key);
    const unbindOtherHost = player.bindHost(otherHost, slot3, story.key);

    const run3 = await player.playSlot(slot3, { restart: true, releaseAfterHold: true });
    assert.ok(run3);
    env.stepRaf(0);
    env.stepRaf(600);
    assert.equal(run3.state, "held");

    // Unbind ONLY the first binding (where host === slot3); otherHost remains bound
    unbindSlotAsHost();
    env.advanceTimers(1500);
    assert.equal(
      run3.state,
      "reversing",
      "unbinding slot-as-host while another host remains bound must not cancel slot-owned click-hold release timer"
    );
    env.stepRaf(1000);
    env.stepRaf(2000);
    assert.equal(run3.state, "finished");
    assert.equal(slot3.firstElementChild, static3);
    unbindOtherHost();

    player.destroy();
    assert.deepEqual(env.getLeakMetrics(), {
      rmListenersLeaked: 0,
      visListenersLeaked: 0,
      ioObserved: 0,
      activeTimers: 0,
      activeRafs: 0,
    });
  } finally {
    env.restore();
  }
});

test("site/app.js LazyIllustrationPlayer.playSlot guards destroyed, hidden, and offscreen slots BEFORE hydrating or fetching", async () => {
  const env = createMockBrowserEnv({ reducedMotion: false });
  try {
    env.installMinimalInkFetch();
    const appSource = await readFile(new URL("../site/app.js", import.meta.url), "utf8");
    const match = appSource.match(/class LazyIllustrationPlayer extends IllustrationMotionPlayer \{[\s\S]*?\n\}/);
    assert.ok(match, "site/app.js must define LazyIllustrationPlayer");

    let manifestFetches = 0;
    let storyFetches = 0;
    const loadedStories = new Map();
    const story = makeTestStory("ink/site-guard", { holds: true, duration: 500 });

    const SiteLazyPlayer = new Function(
      "IllustrationMotionPlayer",
      "prefersReducedMotion",
      "loadedStories",
      "manifestLoaded",
      "ensureManifestLoaded",
      "ensureStoryLoaded",
      `return (${match[0]});`
    )(
      IllustrationMotionPlayer,
      prefersReducedMotion,
      loadedStories,
      false,
      async () => {
        manifestFetches += 1;
        return true;
      },
      async () => {
        storyFetches += 1;
        loadedStories.set(story.key, story);
        return story;
      }
    );

    const player = new SiteLazyPlayer({ [story.key]: { key: story.key, lazyStub: true } }, { baseUrl: "." });
    const { host, slot } = env.createTile(story.key);
    let hydrateCalls = 0;
    slot._oiHydrate = async () => {
      hydrateCalls += 1;
      return true;
    };
    player.bindHost(host, slot, story.key);

    // 1. Offscreen slot: must abort BEFORE hydrate, manifest, or story fetches
    env.triggerIntersection(slot, false);
    assert.equal(await player.playSlot(slot), null);
    assert.deepEqual(
      { hydrateCalls, manifestFetches, storyFetches },
      { hydrateCalls: 0, manifestFetches: 0, storyFetches: 0 },
      "offscreen slot must not hydrate or fetch manifest/story"
    );

    // 2. Hidden document: must abort BEFORE hydrate, manifest, or story fetches
    env.triggerIntersection(slot, true);
    env.document.dispatchVisibilityChange(true);
    assert.equal(await player.playSlot(slot), null);
    assert.deepEqual(
      { hydrateCalls, manifestFetches, storyFetches },
      { hydrateCalls: 0, manifestFetches: 0, storyFetches: 0 },
      "hidden document must not hydrate or fetch manifest/story"
    );
    env.document.dispatchVisibilityChange(false);

    // 3. Disconnected slot: must abort BEFORE hydrate/fetch
    host.isConnected = false;
    assert.equal(await player.playSlot(slot), null);
    assert.deepEqual(
      { hydrateCalls, manifestFetches, storyFetches },
      { hydrateCalls: 0, manifestFetches: 0, storyFetches: 0 },
      "disconnected slot must not hydrate or fetch"
    );
    host.isConnected = true;

    // 4. Destroyed player: must abort BEFORE hydrate/fetch
    const destroyedPlayer = new SiteLazyPlayer({ [story.key]: { key: story.key, lazyStub: true } }, { baseUrl: "." });
    const t2 = env.createTile(story.key);
    t2.slot._oiHydrate = async () => {
      hydrateCalls += 1;
      return true;
    };
    destroyedPlayer.bindHost(t2.host, t2.slot, story.key);
    destroyedPlayer.destroy();
    assert.equal(await destroyedPlayer.playSlot(t2.slot), null);
    assert.deepEqual(
      { hydrateCalls, manifestFetches, storyFetches },
      { hydrateCalls: 0, manifestFetches: 0, storyFetches: 0 },
      "destroyed player must not hydrate or fetch"
    );

    // 5. Slot goes offscreen MID-hydrate -> must NOT fetch manifest or story after hydrate resolves
    let resolveHydrate;
    slot._oiHydrate = () =>
      new Promise((resolve) => {
        hydrateCalls += 1;
        resolveHydrate = resolve;
      });
    const midPlay = player.playSlot(slot);
    await flushMicrotasks();
    assert.equal(hydrateCalls, 1);
    env.triggerIntersection(slot, false);
    resolveHydrate(true);
    assert.equal(await midPlay, null);
    assert.deepEqual(
      { manifestFetches, storyFetches },
      { manifestFetches: 0, storyFetches: 0 },
      "scrolling offscreen during hydrate must prevent subsequent manifest/story fetches"
    );

    // 6. Visible & connected slot succeeds cleanly
    env.triggerIntersection(slot, true);
    slot._oiHydrate = async () => {
      hydrateCalls += 1;
      return true;
    };
    const okRun = await player.playSlot(slot);
    assert.ok(okRun, "visible connected slot must play cleanly");
    assert.equal(manifestFetches, 1);
    assert.equal(storyFetches, 1);

    player.destroy();
  } finally {
    env.restore();
  }
});
