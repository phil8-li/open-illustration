import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import test from "node:test";

import { clearAssetCaches } from "../animation/engine/svg-rig.mjs";
import { IllustrationMotionPlayer, INTENT_MS } from "../animation/engine/player.mjs";
import { attachIllustrationAnimation, clearStoryCache, createLazyIllustrationPlayer } from "../animation/lazy.mjs";

/**
 * A small DOM with inline style priorities, inherited colour, mutation records and live counts of everything that a
 * run can leave behind. It has no layout: `scripts/verify-browser-cdp.mjs --only stage` measures boxes in a browser.
 */
function createPage({ reducedMotion = false, saveData } = {}) {
  const names = ["window", "document", "navigator", "getComputedStyle", "MutationObserver", "ResizeObserver", "IntersectionObserver", "fetch"];
  const before = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const vars = { "--foreground": "rgb(20, 20, 20)" };
  const observers = { mutation: new Set(), resize: new Set(), intersection: new Set() };
  const timers = new Map();
  const frames = new Map();
  let listeners = 0;
  let nextId = 1;
  let now = 0;
  let reduced = reducedMotion;

  const record = (target, entry) => {
    for (const observer of observers.mutation) observer.see(target, entry);
  };

  class Style {
    constructor(owner) {
      this.owner = owner;
      this.rules = new Map();
    }
    getPropertyValue(name) {
      return this.rules.get(name)?.[0] ?? "";
    }
    getPropertyPriority(name) {
      return this.rules.get(name)?.[1] ?? "";
    }
    setProperty(name, value, priority = "") {
      if (value === "") this.rules.delete(name);
      else this.rules.set(name, [String(value), priority]);
      this.owner.attributes.set("style", this.cssText);
      record(this.owner, { type: "attributes", attributeName: "style" });
    }
    get cssText() {
      return [...this.rules].map(([name, [value, priority]]) => `${name}: ${value}${priority ? " !important" : ""};`).join(" ");
    }
    set cssText(text) {
      this.rules.clear();
      for (const rule of text.split(";").filter((part) => part.trim())) {
        const [name, value] = rule.split(/:(.*)/s).map((part) => part.trim());
        const important = value.endsWith("!important");
        this.rules.set(name, [value.replace(/\s*!important$/, ""), important ? "important" : ""]);
      }
      this.owner.attributes.set("style", this.cssText);
      record(this.owner, { type: "attributes", attributeName: "style" });
    }
  }

  class Element {
    constructor(tagName, css = {}) {
      this.tagName = tagName;
      this.css = css; // what the host's style sheet says
      this.ownerDocument = document;
      this.attributes = new Map();
      this.style = new Style(this);
      this.dataset = {};
      this.children = [];
      this.parentNode = null;
      this.listeners = new Map();
      this.connected = false;
    }
    get firstChild() {
      return this.children[0] ?? null;
    }
    get firstElementChild() {
      return this.firstChild;
    }
    get parentElement() {
      return this.parentNode;
    }
    get isConnected() {
      return this.connected || Boolean(this.parentNode?.isConnected);
    }
    getAttribute(name) {
      return this.attributes.get(name) ?? null;
    }
    hasAttribute(name) {
      return this.attributes.has(name);
    }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      record(this, { type: "attributes", attributeName: name });
    }
    removeAttribute(name) {
      this.attributes.delete(name);
      record(this, { type: "attributes", attributeName: name });
    }
    remove() {
      const parent = this.parentNode;
      if (!parent) return;
      parent.children.splice(parent.children.indexOf(this), 1);
      this.parentNode = null;
      record(parent, { type: "childList" });
    }
    insertBefore(node, ref) {
      node.remove();
      const at = ref ? this.children.indexOf(ref) : this.children.length;
      if (at < 0) throw new Error("NotFoundError: the reference node is not a child of this node");
      this.children.splice(at, 0, node);
      node.parentNode = this;
      record(this, { type: "childList" });
    }
    /** As a framework does it: throws when the node is not where the framework left it. */
    removeChild(node) {
      if (node.parentNode !== this) throw new Error("NotFoundError: the node to be removed is not a child of this node");
      node.remove();
    }
    append(...nodes) {
      for (const node of nodes) this.insertBefore(node, null);
    }
    replaceChildren(...nodes) {
      for (const child of [...this.children]) child.remove();
      this.append(...nodes);
    }
    contains(node) {
      for (let cur = node; cur; cur = cur.parentNode) if (cur === this) return true;
      return false;
    }
    closest() {
      return null;
    }
    querySelectorAll(selector) {
      const tags = selector.split(",").map((part) => part.trim());
      return this.children.flatMap((child) => [...(tags.includes(child.tagName) ? [child] : []), ...child.querySelectorAll(selector)]);
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }
    animate() {
      return { currentTime: 0, pause() {}, cancel() {} };
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      if (!this.listeners.get(type).has(fn)) listeners += 1;
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      if (this.listeners.get(type)?.delete(fn)) listeners -= 1;
    }
    emit(type, event = {}) {
      for (const fn of [...(this.listeners.get(type) ?? [])]) fn({ type, ...event });
    }
  }

  class Watcher {
    constructor(kind, callback) {
      this.kind = kind;
      this.callback = callback;
      this.targets = new Map();
      this.records = [];
    }
    observe(target, options = {}) {
      this.targets.set(target, options);
      observers[this.kind].add(this);
    }
    unobserve(target) {
      this.targets.delete(target);
      if (!this.targets.size) observers[this.kind].delete(this);
    }
    disconnect() {
      this.targets.clear();
      this.records = [];
      observers[this.kind].delete(this);
    }
    see(target, entry) {
      const seen = [...this.targets].some(([root, options]) => {
        if (target !== root && !(options.subtree && root.contains(target))) return false;
        if (entry.type === "childList") return options.childList;
        return options.attributes && (!options.attributeFilter || options.attributeFilter.includes(entry.attributeName));
      });
      if (!seen) return;
      if (this.records.push({ target, ...entry }) === 1) {
        queueMicrotask(() => {
          const records = this.records;
          this.records = [];
          if (records.length) this.callback(records, this);
        });
      }
    }
  }

  const document = {
    hidden: false,
    onHide: new Set(),
    createElementNS: (_ns, tagName) => new Element(tagName),
    addEventListener: (_type, fn) => document.onHide.add(fn),
    removeEventListener: (_type, fn) => document.onHide.delete(fn),
  };
  const media = { onChange: new Set(), addEventListener: (_t, fn) => media.onChange.add(fn), removeEventListener: (_t, fn) => media.onChange.delete(fn) };
  Object.defineProperty(media, "matches", { get: () => reduced });
  const window = {
    matchMedia: () => media,
    setTimeout: (fn, ms) => (timers.set(nextId, { fn, at: now + ms }), nextId++),
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame: (fn) => (frames.set(nextId, fn), nextId++),
    cancelAnimationFrame: (id) => frames.delete(id),
  };

  const resolved = (value) => value.replace(/var\((--[\w-]+)\)/, (_, name) => vars[name]);
  const computed = (node, name, initial, inherits) => {
    const own = node.style.getPropertyValue(name) || node.css[name];
    if (own && own !== "inherit") return resolved(own);
    return (inherits || own) && node.parentNode ? computed(node.parentNode, name, initial, inherits) : initial;
  };
  const globals = {
    window,
    document,
    navigator: saveData === undefined ? {} : { connection: { saveData } },
    getComputedStyle: (node) => ({
      get color() {
        return computed(node, "color", "rgb(0, 0, 0)", true);
      },
      get opacity() {
        return computed(node, "opacity", "1", false);
      },
      get position() {
        return computed(node, "position", "static", false);
      },
      get transitionDuration() {
        return node.style.getPropertyValue("transition") === "none" ? "0s" : computed(node, "transition-duration", "0s", false);
      },
    }),
    MutationObserver: class extends Watcher {
      constructor(callback) {
        super("mutation", callback);
      }
    },
    ResizeObserver: class extends Watcher {
      constructor(callback) {
        super("resize", callback);
      }
    },
    IntersectionObserver: class extends Watcher {
      constructor(callback) {
        super("intersection", callback);
      }
    },
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

  // The files of a scene arrive when the test says so.
  const waiting = [];
  const requests = [];
  const page = {
    holdFiles: false,
    vars,
    document,
    waiting,
    requests,
    Element,
    el: (tagName, { css, children = [], ...attributes } = {}) => {
      const node = new Element(tagName, css);
      for (const [name, value] of Object.entries(attributes)) {
        if (name === "style") node.style.cssText = value;
        else node.setAttribute(name, value);
      }
      node.append(...children);
      return node;
    },
    tile(art = page.el("svg", { children: [page.el("use", { href: "/welcome.svg#ink" })] }), slotCss = {}) {
      const slot = page.el("div", { css: { color: "rgb(20, 20, 20)", ...slotCss }, children: [art] });
      const host = page.el("div", { children: [slot] });
      host.connected = true;
      return { host, slot, art };
    },
    deliver(ok) {
      clearAssetCaches();
      for (const { resolve, reject } of waiting.splice(0)) ok ? resolve() : reject(new Error("offline"));
    },
    tick(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at > now || !timers.has(id)) continue;
        timers.delete(id);
        timer.fn();
      }
      const due = [...frames.values()];
      frames.clear();
      for (const fn of due) fn(now);
    },
    intersect(slot, isIntersecting) {
      for (const observer of [...observers.intersection]) if (observer.targets.has(slot)) observer.callback([{ target: slot, isIntersecting }]);
    },
    hide(hidden) {
      document.hidden = hidden;
      for (const fn of [...document.onHide]) fn();
    },
    reduceMotion(value) {
      reduced = value;
      for (const fn of [...media.onChange]) fn({ matches: value });
    },
    left: () => ({
      frames: frames.size,
      timers: timers.size,
      listeners: listeners + document.onHide.size + media.onChange.size,
      observers: observers.mutation.size + observers.resize.size + observers.intersection.size,
    }),
    restore() {
      clearAssetCaches();
      clearStoryCache();
      for (const [name, descriptor] of before) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else delete globalThis[name];
      }
    },
  };
  globalThis.fetch = async (url) => {
    requests.push(url);
    if (page.holdFiles) await new Promise((resolve, reject) => waiting.push({ resolve, reject }));
    const islands = [0, 1].map((id) => ({ id, subpaths: [id], centroid: [5, 5], inkArea: 10 }));
    return { ok: true, text: async () => '<svg><path d="M 0 0 L 9 9 Z M 2 2 L 3 3 Z"/></svg>', json: async () => ({ width: 100, height: 75, islands }) };
  };
  return page;
}

const NOTHING_LEFT = { frames: 0, timers: 0, listeners: 0, observers: 0 };
const KEY = "ink/sample";

function makeStory(animate = () => {}, key = KEY) {
  return {
    key,
    style: "ink",
    name: "sample",
    src: "artwork/sample.svg",
    holds: true,
    duration: 100,
    rig: { actors: [{ name: "mover", islands: [1], pivot: [5, 5] }] },
    animate(stage, run) {
      run.track("mover", { x: (ms) => ms / 10 }, 100);
      animate(stage, run);
    },
  };
}

const makePlayer = (story = makeStory(), options) => new IllustrationMotionPlayer({ [story.key]: story }, options);
const stagesIn = (slot) => slot.children.filter((node) => node.dataset.fxActive === "true");

async function withPage(options, body) {
  const page = createPage(options);
  try {
    await body(page);
  } finally {
    page.restore();
  }
}

/** Collect `console.error` calls of an expected failure. */
async function errorsOf(body) {
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.map(String).join(" "));
  try {
    await body();
  } finally {
    console.error = original;
  }
  return errors;
}

test("the host's picture stays in its slot in every state, under one hidden stage", () =>
  withPage({}, async (page) => {
    const { host, slot, art } = page.tile();
    const player = makePlayer();
    const unbind = player.bindHost(host, slot, KEY);
    const rest = art.getAttribute("style");
    const states = [];
    const look = (run) => {
      states.push(run.state);
      assert.equal(art.parentNode, slot, `the picture left the slot while ${run.state}`);
      assert.equal(slot.children.length, 2);
      assert.equal(slot.firstElementChild.dataset.fxActive, "true");
      assert.equal(slot.firstElementChild.getAttribute("aria-hidden"), "true");
      assert.equal(slot.firstElementChild.style.getPropertyValue("pointer-events"), "none");
      assert.equal(art.style.getPropertyValue("opacity"), "0");
      assert.equal(art.hasAttribute("aria-hidden"), false, "the picture keeps its place in the accessibility tree");
    };

    const run = await player.playSlot(slot);
    look(run);
    run.pause();
    look(run);
    run.resume();
    page.tick(1);
    page.tick(200);
    look(run);
    run.seek(40);
    look(run);
    run.release({ force: true });
    look(run);
    page.tick(1);
    page.tick(200);
    assert.deepEqual(states, ["running", "paused", "held", "seeking", "reversing"]);

    assert.equal(run.state, "finished");
    assert.deepEqual(slot.children, [art]);
    assert.equal(art.getAttribute("style"), rest, "no empty style attribute stays behind");
    assert.equal(slot.getAttribute("style"), null);
    unbind();
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("inline opacity, priority and position come back exactly, and a value that the host writes during playback wins", () =>
  withPage({}, async (page) => {
    const art = page.el("img", { src: "/x.png", style: "opacity: 0.6 !important; width: 100%" });
    const { host, slot } = page.tile(art, { position: "static" });
    slot.style.cssText = "position: static; gap: 4px";
    const [artStyle, slotStyle] = [art.style.cssText, slot.style.cssText];
    const player = makePlayer();
    player.bindHost(host, slot, KEY);

    let run = await player.playSlot(slot);
    assert.equal(art.style.getPropertyValue("opacity"), "0");
    assert.equal(stagesIn(slot)[0].style.getPropertyValue("opacity"), "0.6", "the stage is as strong as the picture was");
    assert.equal(slot.style.getPropertyValue("position"), "relative");
    run.cancel();
    assert.deepEqual([art.style.cssText.split("; ").sort(), slot.style.cssText.split("; ").sort()].join(), [artStyle.split("; ").sort(), slotStyle.split("; ").sort()].join());

    run = await player.playSlot(slot);
    art.style.setProperty("opacity", "0.3");
    slot.style.setProperty("position", "sticky");
    await nextTurn();
    assert.equal(run.state, "running", "a style change does not end the run");
    assert.equal(art.style.getPropertyValue("opacity"), "0", "the picture is hidden again under the stage");
    assert.equal(stagesIn(slot)[0].style.getPropertyValue("opacity"), "0.3");
    run.cancel();
    assert.equal(art.style.getPropertyValue("opacity"), "0.3");
    assert.equal(slot.style.getPropertyValue("position"), "sticky");

    // The host hides its own picture with the value that the player uses too.
    run = await player.playSlot(slot);
    art.style.setProperty("opacity", "0");
    await nextTurn();
    assert.equal(stagesIn(slot)[0].style.getPropertyValue("opacity"), "0");
    run.cancel();
    assert.equal(art.style.cssText.includes("opacity: 0;"), true);
    player.destroy();
  }));

test("a host transition does not fade the picture in or out", () =>
  withPage({}, async (page) => {
    const art = page.el("img", { src: "/x.png", css: { "transition-duration": "0s, 0.3s" } });
    const { host, slot } = page.tile(art);
    const player = makePlayer();
    player.bindHost(host, slot, KEY);
    const run = await player.playSlot(slot);
    assert.equal(art.style.getPropertyValue("transition"), "none");
    run.cancel();
    assert.equal(art.getAttribute("style"), null);
    player.destroy();
  }));

test("the stage takes the colour of the picture and keeps following the page", () =>
  withPage({}, async (page) => {
    const png = (src) => page.el("img", { src });
    const cases = [
      ["inherited colour", page.el("svg"), "inherit"],
      ["inline variable", page.el("svg", { style: "color: var(--accent)" }), "var(--accent)"],
      ["inline variable that has the slot's colour today", page.el("svg", { style: "color: var(--foreground)" }), "var(--foreground)"],
      ["inline colour", page.el("svg", { style: "color: #f4ecde" }), "#f4ecde"],
      ["colour from a class", page.el("svg", { css: { color: "rgb(1, 2, 3)" } }), "rgb(1, 2, 3)"],
      ["mask that inherits", page.el("span", { style: "mask-image: url(a.webp)" }), "inherit"],
      ["dark raster", png("/v/welcome-448w-dark.webp?v=2"), "#f4ecde"],
      ["dark raster in a picture", page.el("picture", { children: [page.el("source"), png("/v/welcome-448w-dark.png")] }), "#f4ecde"],
      ["ink raster", png("/v/welcome-448w.png#a"), "#262c28"],
      ["SVG file in an image", png("/a/welcome-v3.svg"), "#000"],
      ["file with another name", png("/a/welcome.1a2b.png"), "inherit"],
    ];
    page.vars["--accent"] = "rgb(200, 0, 0)";
    for (const [name, art, ink] of cases) {
      const { host, slot } = page.tile(art);
      const player = makePlayer();
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      assert.equal(stagesIn(slot)[0].style.getPropertyValue("color"), ink, name);
      assert.equal(art.style.getPropertyValue("opacity"), "0", name);
      run.cancel();

      // `currentSrc` is what the browser chose. It changes with the system theme, without a change in the DOM.
      const img = art.tagName === "img" ? art : art.querySelector("img");
      if (img && ink === "#262c28") {
        const again = await player.playSlot(slot);
        img.currentSrc = "/v/welcome-448w-dark.webp";
        img.emit("load");
        assert.equal(stagesIn(slot)[0].style.getPropertyValue("color"), "#f4ecde");
        again.cancel();
      }
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a caption beside the picture is not hidden", () =>
  withPage({}, async (page) => {
    const art = page.el("svg");
    const caption = page.el("figcaption");
    const figure = page.el("figure", { children: [art, caption] });
    const { host, slot } = page.tile(figure);
    const player = makePlayer();
    player.bindHost(host, slot, KEY);
    const run = await player.playSlot(slot);
    assert.equal(figure.getAttribute("style"), null);
    assert.equal(caption.getAttribute("style"), null);
    assert.equal(art.style.getPropertyValue("opacity"), "0");

    // A framework that swaps only the picture inside the figure ends the run too.
    art.remove();
    await nextTurn();
    assert.equal(run.state, "cancelled");
    assert.equal(art.getAttribute("style"), null);
    player.destroy();
  }));

test("two players on one slot show one stage, and one can leave without breaking the other", () =>
  withPage({}, async (page) => {
    const { host, slot, art } = page.tile();
    const other = "ink/other";
    const a = makePlayer();
    const b = makePlayer(makeStory(undefined, other));
    a.bindHost(host, slot, KEY);
    const first = await a.playSlot(slot);
    // The second player binds while a stage is up: it must find the picture, not the stage.
    b.bindHost(host, slot, other);
    const second = await b.playSlot(slot);
    assert.equal(first.state, "cancelled");
    assert.equal(second.state, "running");
    assert.equal(second.staticNode, art);
    assert.deepEqual([a.getStats().activeRuns, b.getStats().activeRuns, stagesIn(slot).length], [0, 1, 1]);

    const third = await a.playSlot(slot);
    assert.equal(third.story.key, KEY, "each player keeps its own story for the slot");
    b.destroy();
    assert.equal(third.state, "running");
    third.cancel();
    assert.ok(await a.playSlot(slot), "a player still works after another player left the slot");
    a.destroy();
    assert.deepEqual(slot.children, [art]);
    assert.equal(art.getAttribute("style"), null);
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("low power: no download and no playback, and an explicit seek still shows one frame", () =>
  withPage({ saveData: true }, async (page) => {
    const loaded = [];
    const storyLoader = async (key) => (loaded.push(key), makeStory());
    const { host, slot } = page.tile();

    const byDefault = createLazyIllustrationPlayer({ storyLoader });
    byDefault.bindHost(host, slot, KEY);
    host.emit("pointerenter", { pointerType: "mouse" });
    page.tick(INTENT_MS);
    assert.equal(await byDefault.playSlot(slot), null);
    assert.deepEqual([loaded, page.requests, page.left().timers], [[], [], 0], "Save-Data is on");
    const run = await byDefault.seekKey(KEY, 50);
    assert.equal(run.currentTime, 50);
    byDefault.destroy();

    for (const [lowPower, plays] of [
      [false, true],
      [() => false, true],
      [() => { throw new Error("no battery API"); }, true],
      [true, false],
      [() => true, false],
    ]) {
      const player = makePlayer(makeStory(), { lowPower });
      player.bindHost(host, slot, KEY);
      assert.equal(Boolean(await player.playSlot(slot)), plays, String(lowPower));
      player.destroy();
    }

    const detach = attachIllustrationAnimation(host, slot, KEY, { storyLoader, lowPower: true, clickToReplay: true });
    const count = loaded.length;
    host.emit("click");
    await nextTurn();
    assert.equal(loaded.length, count);
    detach();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a picture that the host replaced at rest is used by the next play", () =>
  withPage({}, async (page) => {
    const { host, slot, art } = page.tile();
    page.holdFiles = true;
    const player = makePlayer();
    player.bindHost(host, slot, KEY);
    const second = page.el("img", { src: "/second.png" });
    slot.removeChild(art);
    slot.append(second);

    const playing = player.playSlot(slot);
    await nextTurn();
    // Between the build and the mount, the host changes the picture once more.
    const third = page.el("img", { src: "/third.png" });
    slot.replaceChildren(third);
    page.deliver(true);
    const run = await playing;
    assert.equal(run.staticNode, third);
    assert.equal(second.getAttribute("style"), null);
    run.cancel();

    const empty = player.playSlot(slot);
    await nextTurn();
    slot.replaceChildren();
    page.deliver(true);
    assert.equal(await empty, null, "no picture, no playback");
    assert.deepEqual(slot.children, []);
    player.destroy();
  }));

test("a host that takes the picture away at a bad moment never gets it back, and nothing stays alive", () =>
  withPage({}, async (page) => {
    const attempt = async (animate, after) => {
      const { host, slot, art } = page.tile();
      const story = makeStory((_stage, run) => animate?.({ slot, art, run, detach }));
      const player = makePlayer(story);
      const detach = () => player.destroy();
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      await after?.({ slot, art, run, detach });
      await nextTurn();
      const left = { stages: stagesIn(slot).length, pictures: slot.children.length, style: art.getAttribute("style"), runs: player.getStats().activeRuns };
      detach();
      return { run, left };
    };
    const gone = { stages: 0, pictures: 0, style: null, runs: 0 };
    const kept = { ...gone, pictures: 1 };

    assert.deepEqual((await attempt(({ slot, art }) => slot.removeChild(art))).left, gone, "inside animate");
    const inside = await attempt(({ detach }) => detach());
    assert.deepEqual([inside.run, inside.left], [null, kept], "detach inside animate");

    const inDone = await attempt(null, ({ slot, art, run }) => {
      run.onDone(() => slot.removeChild(art));
      run.cancel();
    });
    assert.deepEqual(inDone.left, gone, "inside a done callback");

    const inClock = await attempt(null, ({ run }) => {
      run.onTime(() => run.cancel());
      page.tick(1);
      page.tick(20);
    });
    assert.deepEqual([inClock.left, inClock.run.state], [kept, "cancelled"], "inside a time listener");

    const late = await attempt(null, ({ run }) => {
      let done = 0;
      run.onDone(() => done++);
      run.cancel();
      run.seek(50);
      run.start();
      run.resume();
      run.cancel();
      assert.deepEqual([run.state, done], ["cancelled", 1], "a finished run does not start again");
    });
    assert.deepEqual(late.left, kept);

    const errors = await errorsOf(async () => {
      const half = await attempt(() => {
        throw new Error("half way");
      });
      assert.deepEqual([half.run, half.left], [null, kept], "animate throws");
      const cleanup = await attempt(({ run }) => run.cleanups.push(() => { throw new Error("cleanup"); }), ({ run }) => run.cancel());
      assert.deepEqual(cleanup.left, kept, "a cleanup throws");
      const frame = await attempt(({ run }) => run.tween({ duration: 100, onUpdate: (u) => { if (u > 0.1) throw new Error("frame"); } }), () => {
        page.tick(1);
        page.tick(50);
      });
      assert.deepEqual([frame.left, frame.run.state], [kept, "cancelled"], "a frame throws");
    });
    assert.equal(errors.length, 3);
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

/** Repeatable random numbers (mulberry32). */
function randomFrom(seed) {
  let a = seed;
  return (n) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

test("2,000 random interleavings of the host, the pointer, the network and the player", () =>
  withPage({}, async (page) => {
    page.holdFiles = true;
    const seen = {};
    const cut = { host: 0, player: 0 };
    const makeArt = {
      svg: (url) => page.el("svg", { children: [page.el("use", { href: url })] }),
      img: (url) => page.el("img", { src: url, style: "opacity: 0.8" }),
      picture: (url) => page.el("picture", { children: [page.el("source", { srcset: url }), page.el("img", { src: url })] }),
    };
    const errors = await errorsOf(async () => {
      for (let seed = 1; seed <= 2000; seed++) {
        const pick = randomFrom(seed);
        const newArt = () => makeArt[["svg", "img", "picture"][pick(3)]](`/art-${pick(1000)}.svg`);
        const tile = page.tile(newArt());
        const { host, slot } = tile;
        let art = tile.art;
        let style = art.getAttribute("style");
        const attached = [];
        const story = { ...makeStory(), holds: pick(4) > 0 };
        const attach = () => {
          if (attached.length < 2) attached.push(attachIllustrationAnimation(host, slot, KEY, { storyLoader: async () => story, clickToReplay: true }));
        };
        const each = (fn) => attached.forEach(({ player }) => player && fn(player, player.activeRuns.get(slot))); // no player without a picture
        const place = (next) => {
          if (art) slot.removeChild(art);
          if (next) slot.append(next);
          art = next;
          style = next?.getAttribute("style") ?? null;
        };
        const steps = {
          enter: () => host.emit("pointerenter", { pointerType: "mouse" }),
          leave: () => host.emit("pointerleave"),
          click: () => host.emit("click"),
          play: () => each((player) => void player.playSlot(slot)),
          seek: () => each((player) => void player.seekKey(KEY, pick(120))),
          pause: () => each((_, run) => run?.pause()),
          resume: () => each((_, run) => run?.resume()),
          tick: () => page.tick(pick(90)),
          buildResolves: () => page.deliver(true),
          buildFails: () => page.deliver(false),
          hostRemoves: () => place(null),
          hostReplaces: () => place(newArt()),
          hostChangesUrl: () => art && (art.querySelector("use, img") ?? art).setAttribute(art.tagName === "svg" ? "href" : "src", `/new-${pick(1000)}`),
          offscreen: () => page.intersect(slot, false),
          onscreen: () => page.intersect(slot, true),
          hides: () => page.hide(true),
          shows: () => page.hide(false),
          reducedMotion: () => page.reduceMotion(pick(3) === 0),
          detach: () => attached.splice(pick(2), 1).forEach((detach) => detach()),
          attach,
        };
        // Steps that lead to playback come more often, so that the others meet a stage.
        const often = ["play", "enter", "seek", "buildResolves", "attach", "shows", "onscreen"];
        const names = [...Object.keys(steps), ...often, ...often, "play", "buildResolves", "buildResolves"];
        const trace = [];
        attach();

        for (let i = 0; i < 20; i++) {
          const name = names[pick(names.length)];
          trace.push(name);
          const playing = stagesIn(slot).length > 0;
          try {
            steps[name]();
            await nextTurn();
            const stages = stagesIn(slot);
            assert.deepEqual(slot.children.filter((node) => !stages.includes(node)), art ? [art] : [], "the slot holds the newest picture of the host");
            assert.ok(stages.length <= 1, "at most one stage");
            assert.ok(art || !stages.length, "no stage without a picture");
            if (playing && !stages.length) cut[name.startsWith("host") ? "host" : "player"] += 1;
            if (stages.length) seen[name] = (seen[name] ?? 0) + 1;
            else if (art) assert.equal(art.getAttribute("style"), style, "the picture looks as the host left it");
          } catch (err) {
            err.message = `seed ${seed}, ${trace.join(" > ")}: ${err.message}`;
            throw err;
          }
        }

        page.deliver(true);
        for (const detach of attached) detach();
        page.hide(false);
        page.reduceMotion(false);
        await nextTurn();
        assert.deepEqual(page.left(), NOTHING_LEFT, `seed ${seed}: ${trace.join(" > ")}`);
        assert.deepEqual(slot.children, art ? [art] : [], `seed ${seed}`);
        assert.equal(slot.getAttribute("style"), null, `seed ${seed}`);
      }
    });
    assert.ok(errors.every((text) => text.includes("offline")), errors.find((text) => !text.includes("offline")));
    // The sequences are worth something only when playback was on screen in all kinds of steps.
    for (const name of ["enter", "seek", "pause", "tick", "buildResolves", "buildFails", "attach"]) assert.ok(seen[name] > 50, `${name}: ${seen[name]}`);
    assert.ok(cut.host > 200 && cut.player > 200, `runs that ended early: ${JSON.stringify(cut)}`);
  }));
