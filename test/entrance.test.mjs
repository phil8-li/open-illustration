import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { buildEntranceStage, classifyTopology, easeSettle, FORMAT_DURATIONS, replayEntrances, splitSubpaths } from "../animation/engine/entrance.mjs";
import { INTENT_MS } from "../animation/engine/player.mjs";
import { clearAssetCaches } from "../animation/engine/svg-rig.mjs";
import { attachIllustrationAnimation, clearStoryCache, createLazyIllustrationPlayer } from "../animation/lazy.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INK = "styles/ink-illustration";
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const catalog = JSON.parse(read(`${INK}/catalog.json`));
const scenes = Object.keys(catalog);
const topologyOf = (name) => JSON.parse(read(`${INK}/animation/topology/${name}.json`));
const pathIn = (svg) => /\sd="([^"]+)"/.exec(svg)[1];
const masterOf = (name) => read(`${INK}/${catalog[name].src}`);
const optimizedOf = (name) => read(`${INK}/variants/svg/${catalog[name].src.replace("artwork/", "")}`);
const MULTI = ["add-note-micro", "automations", "document-writing", "legal-work", "load-error", "load-error-micro", "notifications", "offline", "offline-micro", "recents-canvas", "share", "welcome-canvas"];

/* A page: a DOM with events and observers, a clock, frames and files from the repository. */
function createPage({ reducedMotion = false, files = {} } = {}) {
  const names = ["window", "document", "fetch", "MutationObserver", "IntersectionObserver"];
  const before = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  const timers = new Map();
  const frames = new Map();
  const observers = new Set();
  const watchers = new Set();
  const requests = [];
  let next = 1;
  let now = 0;
  let listeners = 0;
  let waapi = 0;

  class Element {
    constructor(tagName) {
      Object.assign(this, { tagName, attributes: new Map(), style: {}, dataset: {}, children: [], parentNode: null, ownerDocument: document, listeners: new Map(), connected: false, rect: { top: 0, left: 0 } });
    }
    get isConnected() {
      return this.connected || Boolean(this.parentNode?.isConnected);
    }
    get firstChild() {
      return this.children[0] ?? null;
    }
    get firstElementChild() {
      return this.firstChild;
    }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      if (name === "data-illustration") this.dataset.illustration = String(value);
    }
    getAttribute(name) {
      return this.attributes.get(name) ?? null;
    }
    hasAttribute(name) {
      return this.attributes.has(name);
    }
    removeAttribute(name) {
      this.attributes.delete(name);
    }
    remove() {
      const parent = this.parentNode;
      if (!parent) return;
      parent.children.splice(parent.children.indexOf(this), 1);
      this.parentNode = null;
      tell(parent);
    }
    insertBefore(node, ref) {
      node.remove();
      this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, node);
      node.parentNode = this;
      tell(this);
    }
    append(...nodes) {
      for (const node of nodes) this.insertBefore(node, null);
    }
    contains(node) {
      for (let cur = node; cur; cur = cur.parentNode) if (cur === this) return true;
      return false;
    }
    closest() {
      return null;
    }
    all() {
      return this.children.flatMap((child) => [child, ...child.all()]);
    }
    querySelectorAll(selector) {
      const tags = selector.split(",").map((tag) => tag.trim());
      return this.all().filter((node) => tags.includes(node.tagName));
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }
    getBoundingClientRect() {
      return this.rect;
    }
    animate() {
      waapi++;
      return { currentTime: 0, pause() {}, cancel() {} };
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
      listeners++;
    }
    removeEventListener(type, fn) {
      if (this.listeners.get(type)?.delete(fn)) listeners--;
    }
    emit(type, event = {}) {
      for (const fn of [...(this.listeners.get(type) ?? [])]) fn({ type, ...event });
    }
  }
  // Only the overlay's two watchers of one run: told after the current task, like a browser.
  const tell = (target) => {
    for (const watcher of watchers) {
      if (watcher.targets.has(target) && !watcher.queued) {
        watcher.queued = true;
        queueMicrotask(() => ((watcher.queued = false), watchers.has(watcher) && watcher.callback([{ type: "childList", attributeName: null }])));
      }
    }
  };
  const document = {
    hidden: false,
    createElementNS: (_ns, tag) => new Element(tag),
    addEventListener() {},
    removeEventListener() {},
  };
  const window = {
    matchMedia: () => ({ matches: reducedMotion, addEventListener() {}, removeEventListener() {} }),
    setTimeout: (fn, ms = 0) => (timers.set(next, { fn, at: now + ms }), next++),
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame: (fn) => (frames.set(next, fn), next++),
    cancelAnimationFrame: (id) => frames.delete(id),
  };
  const globals = {
    window,
    document,
    MutationObserver: class {
      constructor(callback) {
        Object.assign(this, { callback, targets: new Set() });
      }
      observe(target) {
        this.targets.add(target);
        watchers.add(this);
      }
      disconnect() {
        watchers.delete(this);
      }
    },
    IntersectionObserver: class {
      constructor(callback) {
        Object.assign(this, { callback, targets: new Set() });
      }
      observe(target) {
        this.targets.add(target);
        observers.add(this);
      }
      unobserve(target) {
        this.targets.delete(target);
      }
      disconnect() {
        this.targets.clear();
        observers.delete(this);
      }
    },
    fetch: async (url) => {
      const clean = String(url).replace(/^\.?\//, "");
      requests.push(clean);
      const override = files[clean.split("/").pop()];
      if (override === 404) return { ok: false, status: 404 };
      const text = override ?? read(clean);
      return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) };
    },
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

  const page = {
    document,
    requests,
    Element,
    /** A slot with the master inline, or with `art`. */
    tile(name = "welcome", art) {
      if (!art) {
        art = new Element("svg");
        art.setAttribute("viewBox", "0 0 1448 1086");
        const shape = new Element("path");
        shape.setAttribute("d", pathIn(masterOf(name)));
        art.append(shape);
      }
      const slot = new Element("div");
      slot.append(art);
      const host = new Element("figure");
      host.connected = true;
      host.append(slot);
      return { host, slot, art, key: `ink/${name}` };
    },
    /** Let promises settle, then run due timers and one frame every 16 ms. */
    async advance(ms) {
      for (let done = 0; done < ms; done += 16) {
        for (let i = 0; i < 4; i++) await nextTurn();
        now += 16;
        for (const [id, timer] of [...timers]) {
          if (timer.at > now || !timers.has(id)) continue;
          timers.delete(id);
          timer.fn();
        }
        const due = [...frames.values()];
        frames.clear();
        for (const fn of due) fn(now);
      }
      for (let i = 0; i < 4; i++) await nextTurn();
    },
    show(slot) {
      for (const observer of [...observers]) if (observer.targets.has(slot)) observer.callback([{ target: slot, isIntersecting: true }]);
    },
    stages: (slot) => slot.children.filter((node) => node.dataset.fxActive === "true"),
    left: () => ({ frames: frames.size, timers: timers.size, listeners, observers: observers.size + watchers.size }),
    waapi: () => waapi,
    restore() {
      clearAssetCaches();
      clearStoryCache();
      for (const [name, descriptor] of before) descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name];
    },
  };
  return page;
}

async function withPage(options, body) {
  clearAssetCaches();
  const page = createPage(options);
  try {
    await body(page);
  } finally {
    page.restore();
  }
}

const NOTHING_LEFT = { frames: 0, timers: 0, listeners: 0, observers: 0 };

/* The files of all scenes */

/** Box of the points of one subpath, which starts with an absolute `M`. Curve controls can lie a little outside the ink. */
function startOf(part) {
  const match = /^M (-?[\d.]+) (-?[\d.]+)/.exec(part);
  assert.ok(match, `absolute start: ${part.slice(0, 30)}`);
  return [Number(match[1]), Number(match[2])];
}

for (const [kind, fileOf] of [["artwork", masterOf], ["variants/svg", optimizedOf]]) {
  test(`splitSubpaths gives every subpath of all 30 ${kind} files where the topology has it`, () => {
    assert.equal(scenes.length, 30);
    for (const name of scenes) {
      const topology = topologyOf(name);
      const parts = splitSubpaths(pathIn(fileOf(name)));
      assert.equal(parts.length, topology.subpathCount, name);
      for (const island of topology.islands) {
        const [x0, y0, x1, y1] = island.bbox;
        for (const i of island.subpaths) {
          const [x, y] = startOf(parts[i]);
          assert.ok(x >= x0 - 3 && x <= x1 + 3 && y >= y0 - 3 && y <= y1 + 3, `${name}: subpath ${i} at ${x},${y}, island ${island.id} ${island.bbox}`);
        }
      }
    }
  });
}

test("splitSubpaths keeps relative pairs relative and tracks every command", () => {
  assert.deepEqual(splitSubpaths("M10 10h5v5l1 1zm2 3 4 4c1 1 2 2 3 3zm1 1s1 1 2 2"), ["M 10 10h5v5l1 1z", "M 12 13l4 4c1 1 2 2 3 3z", "M 13 14s1 1 2 2"]);
  assert.deepEqual(splitSubpaths("M 1 2 3 4 Z M 5 6 L 7 8"), ["M 1 2L3 4Z", "M 5 6L 7 8"]);
});

test("classifyTopology gives every island of all 30 scenes exactly one beat", () => {
  const multi = [];
  for (const name of scenes) {
    const topology = topologyOf(name);
    const plan = classifyTopology(topology);
    const ids = [plan.anchor, plan.hero, plan.secondary, ...plan.accents].flat().map((island) => island.id);
    assert.deepEqual(ids.sort((a, b) => a - b), topology.islands.map((island) => island.id), name);
    assert.ok(plan.hero.length, `${name}: a hero`);
    assert.ok(plan.accents.length <= 6 && plan.accents.every((bucket) => bucket.length), name);
    assert.match(plan.brushDir, /^(ltr|rtl|btt)$/);
    if (plan.mode === "multi-island") multi.push(name);
    else assert.equal(plan.anchor.length, 0, `${name}: one body`);
  }
  assert.deepEqual(multi.sort(), MULTI);
});

test("an override moves islands between beats and sets the brush", () => {
  const plan = classifyTopology(topologyOf("share"), { direction: "rtl", hero: [1], anchor: [0] });
  assert.equal(plan.brushDir, "rtl");
  assert.ok(plan.hero.some((island) => island.id === 1) && plan.anchor.some((island) => island.id === 0));
});

test("durations by format, and a settle with one small overshoot that ends at exactly 1", () => {
  assert.deepEqual(FORMAT_DURATIONS, { "micro-spot": 520, compact: 740, canvas: 940 });
  assert.equal(easeSettle(0), 0);
  assert.equal(easeSettle(1), 1);
  const peak = Math.max(...Array.from({ length: 1000 }, (_, i) => easeSettle(i / 1000)));
  assert.ok(peak > 1.04 && peak < 1.11, `peak ${peak}`);
});

test("all 30 entrances: at most 10 groups, ink never scaled, and the last frame is the drawing at rest", () =>
  withPage({}, async () => {
    for (const name of scenes) {
      const stage = await buildEntranceStage(`ink/${name}`, {});
      assert.equal(stage.story.duration, FORMAT_DURATIONS[name.endsWith("-micro") ? "micro-spot" : name.endsWith("-canvas") ? "canvas" : "compact"], name);
      let update;
      stage.story.animate(stage, { tween: (options) => (update = options.onUpdate) });
      const all = stage.svg.all();
      const groups = all.filter((node) => node.hasAttribute("data-ent"));
      const shadow = all.find((node) => node.hasAttribute("stroke-linecap"));
      assert.ok(groups.length + 1 <= 10, `${name}: ${groups.length + 1} groups`);
      for (let i = 0; i <= 10; i++) {
        update(i / 10, (stage.story.duration * i) / 10);
        for (const node of all) assert.doesNotMatch(node.getAttribute("transform") ?? "", /scale|NaN/, name);
      }
      for (const group of groups) assert.equal(group.getAttribute("transform"), null, `${name} ${group.getAttribute("data-ent")}`);
      assert.equal(shadow.getAttribute("opacity"), "0", name);
      // Every brush has passed the whole box of its ink.
      const topology = topologyOf(name);
      const parts = splitSubpaths(pathIn(optimizedOf(name)));
      for (const group of groups) {
        const shape = group.children[0];
        const id = /#(\w+)/.exec(shape.getAttribute("clip-path"))[1];
        const polygon = all.find((node) => node.getAttribute("id") === id).children[0].getAttribute("points").split(" ").map((point) => point.split(",").map(Number));
        for (const island of topology.islands.filter((island) => island.subpaths.some((i) => shape.getAttribute("d").includes(parts[i])))) {
          const [x0, y0, x1, y1] = island.bbox;
          for (const corner of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) assert.ok(inside(polygon, corner), `${name}: island ${island.id} corner ${corner} is outside the brush ${polygon.join(" ")}`);
        }
      }
    }
  }));

/** A point in a convex polygon, its edge included. */
function inside(polygon, [x, y]) {
  const sides = polygon.map(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    return Math.sign(Math.round((bx - ax) * (y - ay) - (by - ay) * (x - ax)));
  });
  return !(sides.includes(1) && sides.includes(-1));
}

/* Playback */

test("playEntrance fetches the topology only, uses one frame request and no WAAPI, and leaves the slot as it was", () =>
  withPage({}, async (page) => {
    const { host, slot, art, key } = page.tile();
    const heard = [];
    const player = createLazyIllustrationPlayer({ onRun: (run) => heard.push(run) });
    player.bindHost(host, slot, key);
    const run = await player.playEntrance(slot);
    assert.equal(run.isEntrance, true);
    assert.deepEqual(heard, [run]);
    assert.equal(run.duration, 740);
    assert.deepEqual(page.requests, [`${INK}/animation/topology/welcome.json`], "the inline master is reused, no story and no manifest");
    assert.equal(page.stages(slot).length, 1);
    assert.equal(page.left().frames, 1);
    await page.advance(400);
    assert.equal(run.state, "running");
    await page.advance(800);
    assert.equal(run.state, "finished");
    assert.equal(run.waapis.length + page.waapi(), 0);
    assert.deepEqual(slot.children, [art]);
    assert.deepEqual(art.style, { opacity: "" });
    assert.equal(player.getStats().activeRuns, 0);
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a <use> and an <img> take their ink from the linked file, the optimized one, or else the master", async () => {
  const file = "welcome-v3.svg";
  await withPage({}, async (page) => {
    const art = new page.Element("svg");
    const use = new page.Element("use");
    use.setAttribute("href", `./${INK}/artwork/${file}#ink`);
    art.append(use);
    const stage = await buildEntranceStage("ink/welcome", { picture: art });
    assert.ok(stage.svg.all().some((node) => node.tagName === "path"));
    assert.deepEqual(page.requests.slice(1), [`${INK}/artwork/${file}`]);
    clearAssetCaches();
    page.requests.length = 0;
    await buildEntranceStage("ink/welcome", { picture: new page.Element("img") });
    assert.deepEqual(page.requests.slice(1), [`${INK}/variants/svg/${file}`]);
  });
  await withPage({ files: {} }, async (page) => {
    const serve = globalThis.fetch;
    globalThis.fetch = async (url) => (String(url).includes("/variants/") ? { ok: false, status: 404 } : serve(url));
    await buildEntranceStage("ink/welcome", { picture: new page.Element("img") });
    assert.equal(page.requests.at(-1), `${INK}/artwork/${file}`);
  });
});

test("seekMs shows one paused entrance frame", () =>
  withPage({}, async (page) => {
    const { host, slot, key } = page.tile();
    const player = createLazyIllustrationPlayer();
    player.bindHost(host, slot, key);
    const run = await player.playEntrance(slot, { seekMs: 300 });
    assert.equal(run.state, "seeking");
    assert.equal(run.currentTime, 300);
    assert.equal(await player.playEntrance(slot, { seekMs: 500 }), run);
    assert.equal(run.currentTime, 500);
    assert.equal(page.left().frames, 0);
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("reduced motion, low power, a stopped player and a hidden tab ask for no file and no frame", async () => {
  for (const [what, options, pageOptions, arrange] of [
    ["reduced motion", {}, { reducedMotion: true }],
    ["low power", { lowPower: true }, {}],
    ["disabled", {}, {}, (player) => player.setEnabled(false)],
    ["hidden", {}, {}, (_player, page) => (page.document.hidden = true)],
  ]) {
    await withPage(pageOptions, async (page) => {
      const { host, slot, key } = page.tile();
      const player = createLazyIllustrationPlayer(options);
      arrange?.(player, page);
      player.bindHost(host, slot, key, { entrance: "mount" });
      assert.equal(await player.playEntrance(slot), null, what);
      await page.advance(100);
      assert.deepEqual(page.requests, [], what);
      assert.equal(page.left().frames, 0, what);
      player.destroy();
    });
  }
});

test("without the entrance option nothing is fetched or observed", () =>
  withPage({}, async (page) => {
    const { host, slot, key } = page.tile();
    const detach = attachIllustrationAnimation(host, slot, key);
    page.show(slot);
    await page.advance(100);
    assert.deepEqual(page.requests, []);
    assert.equal(page.stages(slot).length, 0);
    detach();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("entrance: 'viewport' plays once when the slot comes into view, and 'mount' plays at once", () =>
  withPage({}, async (page) => {
    const { host, slot, key } = page.tile();
    const heard = [];
    const detach = attachIllustrationAnimation(host, slot, key, { entrance: true, onRun: (run) => heard.push(run) });
    await page.advance(100);
    assert.equal(heard.length, 0);
    page.show(slot);
    await page.advance(1000);
    page.show(slot);
    await page.advance(1000);
    assert.equal(heard.length, 1);
    assert.equal(heard[0].state, "finished");
    detach();
    assert.deepEqual(page.left(), NOTHING_LEFT);

    const second = page.tile();
    const gone = attachIllustrationAnimation(second.host, second.slot, key, { entrance: "mount", onRun: (run) => heard.push(run) });
    await page.advance(200);
    assert.equal(heard.length, 2);
    gone();
    assert.equal(heard[1].state, "cancelled");
    assert.deepEqual(second.slot.children, [second.art]);
    await page.advance(200);
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("unbind and destroy mid-entrance restore the picture and leave nothing", async () => {
  for (const end of ["unbind", "destroy", "stopAll", "before the files arrive"]) {
    await withPage({}, async (page) => {
      const { host, slot, art, key } = page.tile();
      const player = createLazyIllustrationPlayer();
      const unbind = player.bindHost(host, slot, key);
      const playing = player.playEntrance(slot);
      if (end !== "before the files arrive") await playing;
      await page.advance(100);
      if (end === "destroy") player.destroy();
      else if (end === "stopAll") player.stopAll();
      else unbind();
      if (end === "before the files arrive") unbind();
      await page.advance(100);
      assert.deepEqual(slot.children, [art], end);
      player.destroy();
      assert.deepEqual(page.left(), NOTHING_LEFT, end);
    });
  }
});

test("a host that takes its picture away ends the entrance, and the picture is not put back", () =>
  withPage({}, async (page) => {
    const { host, slot, art, key } = page.tile();
    const player = createLazyIllustrationPlayer();
    player.bindHost(host, slot, key);
    const run = await player.playEntrance(slot);
    const other = new page.Element("img");
    slot.insertBefore(other, art);
    art.remove();
    await nextTurn();
    assert.equal(run.state, "cancelled");
    assert.deepEqual(slot.children, [other]);
    player.destroy();
  }));

/** A story that loops, so that a hand-off has something to hand off to. */
const loop = (name) => ({ key: `ink/${name}`, style: "ink", name, src: catalog[name].src, duration: 2000, loop: true, rig: {}, animate: (_stage, run) => run.tween({ onUpdate() {} }) });

test("a hover during the entrance hurries it to rest and then plays the scene", () =>
  withPage({}, async (page) => {
    const { host, slot, art, key } = page.tile();
    const heard = [];
    const player = createLazyIllustrationPlayer({ stories: { [key]: loop("welcome") }, onRun: (run) => heard.push(run) });
    player.bindHost(host, slot, key);
    const entrance = await player.playEntrance(slot);
    await page.advance(100);
    host.emit("pointerenter", { pointerType: "mouse" });
    await page.advance(INTENT_MS + 16);
    assert.equal(entrance.state, "running", "not cut");
    assert.equal(heard.length, 1);
    for (let i = 0; i < 20; i++) {
      await page.advance(16);
      assert.ok(page.stages(slot).length <= 1);
    }
    assert.equal(entrance.state, "finished");
    assert.ok(entrance.currentTime === entrance.duration, "it got to its rest frame");
    assert.equal(heard.length, 2);
    assert.equal(heard[1].isEntrance, undefined);
    assert.equal(heard[1].state, "running");
    host.emit("pointerleave");
    player.destroy();
    assert.deepEqual(slot.children, [art]);
  }));

test("a pointer that leaves again during the hand-off starts nothing, and the entrance finishes", () =>
  withPage({}, async (page) => {
    const { host, slot, key } = page.tile();
    const heard = [];
    const player = createLazyIllustrationPlayer({ stories: { [key]: loop("welcome") }, onRun: (run) => heard.push(run) });
    player.bindHost(host, slot, key);
    const entrance = await player.playEntrance(slot);
    host.emit("pointerenter", { pointerType: "mouse" });
    await page.advance(INTENT_MS + 16);
    host.emit("pointerleave");
    await page.advance(600);
    assert.equal(entrance.state, "finished");
    assert.equal(heard.length, 1);
    player.destroy();
    await page.advance(400);
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a click during the entrance, or during its download, pins the looping scene", async () => {
  for (const moment of ["playing", "loading"]) {
    await withPage({}, async (page) => {
      const { host, slot, key } = page.tile();
      const heard = [];
      const player = createLazyIllustrationPlayer({ stories: { [key]: loop("welcome") }, onRun: (run) => heard.push(run) });
      player.bindHost(host, slot, key);
      const entering = player.playEntrance(slot);
      if (moment === "playing") await entering;
      host.emit("click", { target: {} });
      await page.advance(3000);
      const run = heard.at(-1);
      assert.equal(run.isEntrance, undefined, moment);
      assert.equal(run.state, "running", moment);
      assert.equal(slot.dataset.fxClickPinned, "true", moment);
      assert.equal(page.stages(slot).length, 1, moment);
      player.destroy();
      assert.deepEqual(page.left(), NOTHING_LEFT, moment);
    });
  }
});

test("a missing topology leaves the static picture and rejects nothing", async () => {
  for (const reply of [404, "{}", "not json"]) {
    await withPage({ files: { "welcome.json": reply } }, async (page) => {
      const { host, slot, art, key } = page.tile();
      const player = createLazyIllustrationPlayer();
      player.bindHost(host, slot, key);
      const error = console.error;
      const errors = [];
      console.error = (...args) => errors.push(args);
      try {
        assert.equal(await player.playEntrance(slot), null);
      } finally {
        console.error = error;
      }
      assert.equal(errors.length, 1);
      assert.deepEqual(slot.children, [art]);
      assert.equal(player.getStats().pendingBuilds, 0);
      player.destroy();
      assert.deepEqual(page.left(), NOTHING_LEFT);
    });
  }
});

test("replayEntrances goes top to bottom then left to right, at most 8 at a time", () =>
  withPage({}, async (page) => {
    const order = [];
    const player = createLazyIllustrationPlayer({ onRun: (run) => order.push(run.slot) });
    const tiles = Array.from({ length: 10 }, (_, i) => {
      const tile = page.tile("add-note-micro");
      tile.slot.rect = { top: i < 5 ? 400 : 0, left: 500 - (i % 5) * 100 };
      player.bindHost(tile.host, tile.slot, tile.key);
      return tile;
    });
    const done = replayEntrances(player);
    await page.advance(600);
    await done;
    assert.deepEqual(order, [9, 8, 7, 6, 5, 4, 3, 2].map((i) => tiles[i].slot));
    await page.advance(1500);
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));
