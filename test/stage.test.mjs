import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { clearAssetCaches } from "../animation/engine/svg-rig.mjs";
import { IllustrationMotionPlayer, IllustrationRun, INTENT_MS } from "../animation/engine/player.mjs";
import { attachIllustrationAnimation, clearStoryCache, createLazyIllustrationPlayer, loadIllustrationStory } from "../animation/lazy.mjs";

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
      const fits = (node) => tags.some((tag) => (tag === "figure > :not(figcaption)" ? node.parentNode.tagName === "figure" && node.tagName !== "figcaption" : tag === '[data-illustration-state="error"]' ? node.getAttribute("data-illustration-state") === "error" : tag === node.tagName));
      return this.children.flatMap((child) => [...(fits(child) ? [child] : []), ...child.querySelectorAll(selector)]);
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
  // As in a browser: a node outside the page has no computed values.
  const live = (node, name, ...rest) => (node.isConnected ? computed(node, name, ...rest) : "");
  const globals = {
    window,
    document,
    navigator: saveData === undefined ? {} : { connection: { saveData } },
    getComputedStyle: (node) => ({
      get color() {
        return live(node, "color", "rgb(0, 0, 0)", true);
      },
      get opacity() {
        return live(node, "opacity", "1", false);
      },
      get position() {
        return live(node, "position", "static", false);
      },
      get maskImage() {
        return live(node, "mask-image", "none", false);
      },
      get transitionDuration() {
        return node.style.getPropertyValue("transition") === "none" ? "0s" : live(node, "transition-duration", "0s", false);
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
      reduced = Boolean(value);
      // "silent": a browser can hold the event back while the tab is hidden.
      if (value !== "silent") for (const fn of [...media.onChange]) fn({ matches: value });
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

/** The markup of `delivery: "mask"`: a frame with the name and the colour, and a span inside it with the file. */
const maskOf = (page, url, frame = "color: var(--foreground)") =>
  page.el("span", { role: "img", style: frame, children: [page.el("span", { style: `background-color: currentColor; mask-image: url(${url})` })] });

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

    // The host takes the picture off the page: it can use it again somewhere else, so nothing of ours may stay on it.
    await player.playSlot(slot);
    art.remove();
    await nextTurn();
    assert.equal(art.getAttribute("style"), null);
    player.destroy();
  }));

test("a class that changes the opacity of the picture during playback changes the stage", () =>
  withPage({}, async (page) => {
    const art = page.el("img", { src: "/x.png", css: { opacity: "0.9", "transition-duration": "0.3s" } });
    const { host, slot } = page.tile(art);
    const player = makePlayer();
    player.bindHost(host, slot, KEY);
    const run = await player.playSlot(slot);
    const strength = () => stagesIn(slot)[0].style.getPropertyValue("opacity");
    assert.equal(strength(), "0.9");
    for (const [node, value] of [[art, "0.4"], [slot, "0.7"]]) {
      art.css.opacity = value;
      node.setAttribute("class", `dim-${value}`);
      await nextTurn();
      assert.deepEqual([strength(), art.style.getPropertyValue("opacity"), art.style.getPropertyValue("transition")], [value, "0", "none"]);
    }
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
      ["mask that inherits", maskOf(page, "a.webp", "display: block"), "inherit"],
      ["mask with a variable on its frame", maskOf(page, "a.webp"), "var(--foreground)"],
      ["mask that a host made with one element", page.el("span", { style: "mask-image: url(a.webp)" }), "inherit"],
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

test("a caption beside a mask is not hidden either", () =>
  withPage({}, async (page) => {
    const art = maskOf(page, "a.webp");
    const caption = page.el("figcaption");
    for (const children of [[art, caption], [caption, art]]) {
      const figure = page.el("figure", { children });
      const { host, slot } = page.tile(figure);
      const player = makePlayer();
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      assert.deepEqual([figure.getAttribute("style"), caption.getAttribute("style"), art.style.getPropertyValue("opacity")], [null, null, "0"]);
      run.cancel();
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("another scene in a mounted mask ends the run in the same task", () =>
  withPage({}, async (page) => {
    const changes = {
      "the framework replaces the inner span": (art) => art.replaceChildren(...maskOf(page, "chats.webp").children),
      "the framework writes the style of the inner span": ({ children: [inner] }) => inner.style.setProperty("mask-image", "url(chats.webp)"),
      "a class changes the file": ({ children: [inner] }) => {
        inner.style.setProperty("mask-image", "");
        inner.css["mask-image"] = "url(chats.webp)";
        inner.setAttribute("class", "chats");
      },
    };
    for (const [name, change] of Object.entries(changes)) {
      const art = maskOf(page, "welcome.webp");
      const { host, slot } = page.tile(art);
      const player = makePlayer();
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      art.setAttribute("aria-label", "Another name");
      await nextTurn();
      assert.equal(run.state, "running", "another name is not another picture");
      change(art);
      await nextTurn();
      assert.deepEqual([run.state, slot.children, art.style.getPropertyValue("opacity")], ["cancelled", [art], ""], name);
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a new path in a mounted inline picture ends the run in the same task, and a class does not", () =>
  withPage({}, async (page) => {
    const changes = {
      "the framework writes the path": ([path]) => path.setAttribute("d", "M 1 1 L 2 2 Z"),
      "the framework names another scene": (_paths, art) => art.setAttribute("data-illustration", "chats"),
      "one of two paths changes": ([, path]) => path.setAttribute("d", "M 1 1 L 2 2 Z"),
    };
    for (const [name, change] of Object.entries(changes)) {
      const paths = [0, 1].map((i) => page.el("path", { d: `M ${i} 0 L 9 9 Z` }));
      const art = page.el("svg", { children: [page.el("g", { children: paths })] });
      const { host, slot } = page.tile(art);
      const player = makePlayer();
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      paths[0].setAttribute("class", "thin");
      await nextTurn();
      assert.equal(run.state, "running", "a class is not another drawing");
      change(paths, art);
      await nextTurn();
      assert.deepEqual([run.state, slot.children, art.style.getPropertyValue("opacity")], ["cancelled", [art], ""], name);
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

/** The same test with stories that are loaded, and with stories that arrive when the test says so. */
async function withBothPlayers(page, body) {
  for (const kind of ["loaded", "lazy"]) {
    const stories = [];
    const story = makeStory();
    const player =
      kind === "loaded"
        ? makePlayer(story)
        : createLazyIllustrationPlayer({ storyLoader: () => new Promise((resolve, reject) => stories.push({ resolve: () => resolve(story), reject })) });
    const settle = async (ok = true) => {
      for (const { resolve, reject } of stories.splice(0)) ok ? resolve() : reject(new Error("offline"));
      await nextTurn();
      page.deliver(ok);
      await nextTurn();
    };
    page.holdFiles = true;
    await body(player, kind, settle);
    player.destroy();
    clearStoryCache();
  }
  assert.deepEqual(page.left(), NOTHING_LEFT);
}

test("a hover does not take over the build of a click or a seek, so leaving does not drop it", { timeout: 20000 }, () =>
  withPage({}, async (page) => {
    await withBothPlayers(page, async (player, kind, settle) => {
      for (const [what, start, state] of [
        ["click", (slot) => player.playSlot(slot), "running"],
        ["seek", (slot) => player.seekKey(KEY, 40), "seeking"],
      ]) {
        const { host, slot } = page.tile();
        const unbind = player.bindHost(host, slot, KEY);
        const started = start(slot);
        await nextTurn();
        const asked = page.requests.length;
        host.emit("pointerenter", { pointerType: "mouse" });
        page.tick(INTENT_MS);
        assert.equal(await player.playSlot(slot, { restart: false, intent: "hover" }), null, `${kind} ${what}: the hover waits`);
        assert.equal(page.requests.length, asked, `${kind} ${what}: and asks for no file`);
        host.emit("pointerleave");
        await settle();
        assert.equal((await started)?.state, state, `${kind} ${what}`);
        unbind();
      }

      // Control: a build that only the hover asked for ends with the hover.
      clearStoryCache();
      const { host, slot } = page.tile();
      const unbind = player.bindHost(host, slot, KEY);
      for (const stays of [false, true]) {
        host.emit("pointerenter", { pointerType: "mouse" });
        page.tick(INTENT_MS);
        await nextTurn();
        assert.equal(player.getStats().pendingBuilds, 1);
        if (!stays) host.emit("pointerleave");
        await settle();
        assert.equal(player.getStats().activeRuns, stays ? 1 : 0, `${kind}: the pointer ${stays ? "stays" : "leaves"}`);
      }
      unbind();
    });
  }));

test("a slot that gets another story during a build does not show the old one", () =>
  withPage({}, async (page) => {
    page.holdFiles = true;
    const [first, second] = [makeStory(), makeStory(undefined, "ink/other")];
    for (const rebinds of [true, false]) {
      const { host, slot } = page.tile();
      const player = new IllustrationMotionPlayer({ [first.key]: first, [second.key]: second });
      player.bindHost(host, slot, first.key);
      const old = player.playSlot(slot);
      await nextTurn();
      // A second host, so that the first binding and its build stay.
      if (rebinds) player.bindHost(page.el("div"), slot, second.key);
      page.deliver(true);
      const run = await old;
      assert.equal(run?.story ?? null, rebinds ? null : first);
      assert.deepEqual([stagesIn(slot).length, player.getStats().pendingBuilds], [rebinds ? 0 : 1, 0]);
      if (rebinds) {
        const next = player.playSlot(slot);
        await nextTurn();
        page.deliver(true);
        assert.equal((await next).story, second, "the next play shows the new story");
      }
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("nothing plays over an error with its text and its button, and the binding works again after the recovery", { timeout: 20000 }, () =>
  withPage({}, async (page) => {
    await withBothPlayers(page, async (player, kind, settle) => {
      const error = page.el("div");
      error.dataset.illustrationState = "error";
      const { host, slot } = page.tile(error);
      player.bindHost(host, slot, KEY);
      const asked = page.requests.length;
      host.emit("pointerenter", { pointerType: "mouse" });
      page.tick(INTENT_MS);
      assert.equal(await player.playSlot(slot), null, kind);
      assert.equal(await player.playSlot(slot, { seekMs: 10 }), null, kind);
      assert.deepEqual([page.requests.length, player.getStats().pendingBuilds, slot.children], [asked, 0, [error]], kind);
      assert.equal(error.hasAttribute("style"), false);

      // The picture fails while a build is under way.
      const art = page.el("svg");
      slot.replaceChildren(art);
      const late = player.playSlot(slot);
      await nextTurn();
      slot.replaceChildren(error);
      await settle();
      assert.equal(await late, null, kind);
      assert.deepEqual(slot.children, [error]);

      slot.replaceChildren(art);
      const recovered = player.playSlot(slot);
      await settle();
      assert.equal((await recovered)?.staticNode, art, `${kind}: the same binding plays again`);
    });
  }));

test("a build that nobody waits for any more fails without a log, and a current one logs once", () =>
  withPage({}, async (page) => {
    await withBothPlayers(page, async (player, kind, settle) => {
      const { host, slot } = page.tile();
      const outcomes = {
        current: [() => {}, 1],
        stopped: [() => player.stopSlot(slot), 0],
        unbound: [() => unbind(), 0],
      };
      let unbind;
      for (const [what, [change, logs]] of Object.entries(outcomes)) {
        clearStoryCache();
        unbind = player.bindHost(host, slot, KEY);
        let result;
        const errors = await errorsOf(async () => {
          const playing = player.playSlot(slot);
          await nextTurn();
          change();
          await settle(false);
          result = await playing;
        });
        assert.deepEqual([result, errors.length, player.getStats().pendingBuilds], [null, logs, 0], `${kind}, ${what}: ${errors}`);
      }
    });
  }));

test("a touch starts no timer, no download and no hover state, and a mouse and a pen start all three", () =>
  withPage({}, async (page) => {
    await withBothPlayers(page, async (player, kind, settle) => {
      for (const [pointerType, plays] of [["touch", false], ["mouse", true], ["pen", true]]) {
        const { host, slot } = page.tile();
        const unbind = player.bindHost(host, slot, KEY);
        const asked = page.requests.length;
        host.emit("pointerenter", { pointerType });
        const label = `${kind} ${pointerType}`;
        assert.deepEqual([page.left().timers, player._isSlotHovered(slot)], [plays ? 1 : 0, plays], label);
        page.tick(INTENT_MS);
        await nextTurn();
        assert.equal(player.getStats().pendingBuilds, plays ? 1 : 0, label);
        await settle();
        assert.equal(page.requests.length > asked, plays, label);
        assert.equal(player.getStats().activeRuns, plays ? 1 : 0, label);
        host.emit("pointerleave", { pointerType });
        unbind();
        page.deliver(true); // empties the file cache, so that the next pointer asks again
      }
    });
  }));

test("a time listener that throws ends only its own run, and a hidden tab still stops every other one", () =>
  withPage({}, async (page) => {
    const player = makePlayer();
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const { host, slot } = page.tile();
      player.bindHost(host, slot, KEY);
      runs.push(await player.playSlot(slot));
    }
    runs[0].onTime((_ms, _duration, state) => {
      if (state === "paused") throw new Error("a listener of the host");
    });
    const errors = await errorsOf(async () => page.hide(true));
    assert.deepEqual([runs.map((run) => run.state), page.left().frames, errors.length], [["cancelled", "paused", "paused"], 0, 1]);
    assert.deepEqual(stagesIn(runs[0].slot), [], "no frozen stage stays over the picture");
    page.hide(false);
    assert.deepEqual(runs.map((run) => run.state), ["cancelled", "running", "running"]);

    // The same for a frame that the host asks for.
    runs[1].onTime(() => {
      throw new Error("a listener of the host");
    });
    assert.equal((await errorsOf(async () => runs[1].seek(50))).length, 1);
    assert.equal(runs[1].state, "cancelled");
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a run that its first frame pauses or ends asks for no frame", () =>
  withPage({}, async (page) => {
    for (const [act, state] of [["pause", "paused"], ["cancel", "cancelled"]]) {
      const { host, slot } = page.tile();
      let run;
      const player = makePlayer(makeStory((_stage, ctx) => (run = ctx).onTime(() => ctx[act]())));
      player.bindHost(host, slot, KEY);
      const played = await player.playSlot(slot);
      assert.deepEqual([played, run.state, page.left().frames], [act === "pause" ? run : null, state, 0], act);
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a long session keeps a bounded number of files and stories, the ones that it used last", () =>
  withPage({}, async (page) => {
    const { fetchJsonCached, fetchTextCached } = await import("../animation/engine/svg-rig.mjs");
    const { CACHE_LIMIT } = await import("../animation/engine/cache.mjs");
    const asked = [];
    const storyLoader = async (key) => (asked.push(key), makeStory());
    const sources = [
      [(i) => fetchTextCached(`/a-${i}.svg`), page.requests],
      [(i) => fetchJsonCached(`/a-${i}.json`), page.requests],
      [(i) => loadIllustrationStory(`ink/scene-${i}`, { loader: storyLoader }), asked],
    ];
    for (const [load, log] of sources) {
      const loads = async (i) => {
        const before = log.length;
        await load(i);
        return log.length > before;
      };
      for (let i = 0; i < CACHE_LIMIT; i++) assert.equal(await loads(i), true);
      assert.equal(await loads(0), false, "0 is in the cache, and is now the newest");
      assert.equal(await loads(CACHE_LIMIT), true);
      assert.deepEqual([await loads(0), await loads(2), await loads(1)], [false, false, true], "only the oldest left");
      for (let i = 0; i < 1000; i++) await load(`x${i}`);
      assert.deepEqual([await loads("x999"), await loads("x0")], [false, true]);
    }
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

test("a callback of the run before can change the slot while the next run starts", () =>
  withPage({}, async (page) => {
    const other = "ink/other";
    const attempt = async (onDone) => {
      const { host, slot, art } = page.tile();
      const a = makePlayer();
      const b = makePlayer(makeStory(undefined, other));
      a.bindHost(host, slot, KEY);
      b.bindHost(host, slot, other);
      const next = page.el("img", { src: "/next.png" });
      (await a.playSlot(slot)).onDone(() => onDone({ slot, art, next, b }));
      const run = await b.playSlot(slot);
      await nextTurn();
      const seen = { plays: run?.staticNode ?? null, slot: slot.children.map((node) => (stagesIn(slot).includes(node) ? "stage" : node)), art: art.getAttribute("style") };
      a.destroy();
      b.destroy();
      assert.equal(next.getAttribute("style"), null);
      return { seen, art, next };
    };

    const removed = await attempt(({ slot, art }) => slot.removeChild(art));
    assert.deepEqual(removed.seen, { plays: null, slot: [], art: null }, "no picture, no stage");
    const replaced = await attempt(({ slot, next }) => slot.replaceChildren(next));
    assert.deepEqual(replaced.seen, { plays: replaced.next, slot: ["stage", replaced.next], art: null }, "the new picture plays");
    const stopped = await attempt(({ b }) => b.destroy());
    assert.deepEqual(stopped.seen, { plays: null, slot: [stopped.art], art: null }, "the next player was stopped");

    // Runs without a player. A callback that always starts one more run must end too.
    const { buildStage } = await import("../animation/engine/svg-rig.mjs");
    const { slot, art } = page.tile();
    const stages = await Promise.all(Array.from({ length: 4 }, () => buildStage(makeStory())));
    const runs = [];
    const play = () => {
      const run = new IllustrationRun(slot, art, stages[runs.length], makeStory());
      runs.push(run);
      run.onDone(() => runs.length < 3 && play());
      return run;
    };
    play();
    const late = new IllustrationRun(slot, art, stages[3], makeStory());
    late.start();
    assert.deepEqual([late.state, runs.map((run) => run.state), stagesIn(slot).length], ["cancelled", ["cancelled", "idle"], 1]);
    runs.forEach((run) => run.cancel());
    runs.at(-1).cancel();
    assert.deepEqual(slot.children, [art]);
    assert.equal(art.getAttribute("style"), null);
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a stage without `layOver`, and a stage that cannot be laid", () =>
  withPage({}, async (page) => {
    const { host, slot, art } = page.tile(page.el("svg", { style: "display: grid" }));
    const own = (rest) => ({ svg: page.el("svg"), actors: new Map(), extras: new Map(), reveals: new Map(), ...rest });
    const story = { key: "ink/own", duration: 200, holds: false };

    // It takes the place of the picture in the layout, and the picture stays in the slot.
    const run = new IllustrationRun(slot, art, own(), story);
    run.renderAt(100);
    assert.deepEqual([run.currentTime, slot.children[0].dataset.fxActive, slot.children[1]], [100, "true", art]);
    assert.equal(art.style.cssText, "display: none !important;");
    run.cancel();
    assert.deepEqual([slot.children, art.style.cssText], [[art], "display: grid;"]);

    const gone = new IllustrationRun(slot, art, own(), story);
    slot.removeChild(art);
    await nextTurn();
    assert.deepEqual([gone.state, slot.children, art.style.cssText], ["cancelled", [], "display: grid;"]);
    const plain = page.tile();
    new IllustrationRun(plain.slot, plain.art, own(), story).cancel();
    assert.equal(plain.art.getAttribute("style"), null);
    slot.append(art);

    // A stage that throws leaves the slot as it was, and free for the next run.
    const failure = () => {
      throw new Error("no layout");
    };
    assert.throws(() => new IllustrationRun(slot, art, own({ layOver: failure }), story), /no layout/);
    const player = makePlayer();
    player.bindHost(host, slot, KEY);
    // The stage is in the slot already when its own box is read.
    page.Element.prototype.getBoundingClientRect = function () {
      return this.dataset.fxActive ? failure() : { left: 0, top: 0, width: 100, height: 100 };
    };
    try {
      const errors = await errorsOf(async () => assert.equal(await player.playSlot(slot), null));
      assert.equal(errors.length, 1);
      assert.deepEqual([slot.children, art.style.cssText, slot.getAttribute("style"), player.getStats().activeRuns], [[art], "display: grid;", null, 0]);
    } finally {
      delete page.Element.prototype.getBoundingClientRect;
    }
    assert.equal((await player.playSlot(slot)).state, "running");
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a page with boxes but without computed styles still plays", () =>
  withPage({}, async (page) => {
    // The stage has the place and the size that its style gives it. The slot starts at 0,0.
    page.Element.prototype.getBoundingClientRect = function () {
      const px = (name) => parseFloat(this.style.getPropertyValue(name)) || 0;
      if (this.dataset.fxActive) return { left: px("left"), top: px("top"), width: px("width"), height: px("height") };
      return { left: 10, top: 20, width: 100, height: 100 };
    };
    globalThis.getComputedStyle = undefined;
    try {
      const { host, slot, art } = page.tile();
      const player = makePlayer();
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      const [stage] = stagesIn(slot);
      assert.deepEqual(["left", "top", "width", "height"].map((name) => stage.style.getPropertyValue(name)), ["10px", "20px", "100px", "100px"]);
      run.cancel();
      assert.deepEqual([slot.children, art.getAttribute("style")], [[art], null]);
      player.destroy();
    } finally {
      delete page.Element.prototype.getBoundingClientRect;
    }
  }));

test("a time that comes after the end of a run does not wake its effects", () =>
  withPage({}, async (page) => {
    const { slot } = page.tile();
    const seen = [];
    const run = new IllustrationRun(slot, slot.children[0], { svg: page.el("svg") }, { duration: 100 });
    const effect = { cancel: () => seen.push("cancel"), set currentTime(ms) { seen.push(ms); } };
    run.waapis.push(effect);
    run.onTime((ms) => seen.push(`time ${ms}`));
    run.renderAt(50);
    run.cancel();
    run.renderAt(80);
    assert.deepEqual(seen, [50, "time 50", "cancel"]);
  }));

test("a time or a rate that is not a number does not keep the page busy", () =>
  withPage({}, async (page) => {
    const { host, slot } = page.tile();
    const player = makePlayer({ ...makeStory(), holds: false });
    player.bindHost(host, slot, KEY);
    const finish = (run) => {
      for (const ms of [1, 60, 60]) page.tick(ms);
      assert.deepEqual([run.state, page.left().frames], ["finished", 0]);
    };

    player.setPlaybackRate(2);
    player.setPlaybackRate(NaN);
    assert.equal(player.playbackRate, 2, "the rate stays");
    let run = await player.playSlot(slot);
    run.setRate(undefined);
    assert.equal(run.baseRate, 2);
    finish(run);

    run = await player.playSlot(slot, { seekMs: NaN });
    assert.deepEqual([run.state, run.currentTime], ["seeking", 0]);
    run.resume();
    finish(run);
    player.destroy();

    const free = new IllustrationRun(slot, slot.children[0], { svg: page.el("svg") }, { duration: 100 }, NaN);
    free.start();
    for (const ms of [1, 60, 60]) page.tick(ms);
    assert.equal(free.state, "finished");
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a scene that a hidden tab paused ends when it may not go on", () =>
  withPage({}, async (page) => {
    for (const [name, forbid] of [
      ["nothing changed", () => {}],
      ["low power", (state) => (state.saves = true)],
      ["reduced motion", () => page.reduceMotion("silent")],
    ]) {
      const { host, slot, art } = page.tile();
      const state = { saves: false };
      const player = makePlayer(makeStory(), { lowPower: () => state.saves });
      player.bindHost(host, slot, KEY);
      const run = await player.playSlot(slot);
      page.hide(true);
      assert.deepEqual([run.state, page.left().frames], ["paused", 0], name);
      forbid(state);
      page.hide(false);
      if (name === "nothing changed") assert.equal(run.state, "running");
      else assert.deepEqual([run.state, page.left().frames, slot.children, player.getStats().activeRuns], ["cancelled", 0, [art], 0], name);

      // A frame that a tool asked for is not playback, so it stays.
      if (name === "low power") {
        await player.playSlot(slot, { seekMs: 40 });
        page.hide(true);
        page.hide(false);
        assert.equal(player.activeRuns.get(slot).currentTime, 40);
      }
      player.destroy();
      page.reduceMotion(false);
    }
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

test("the documented calls of a run and a player have types, also for a caller that makes its own run", async () => {
  const ts = (await import("typescript")).default;
  const file = fileURLToPath(new URL("types-of-a-consumer.ts", import.meta.url));
  const source = `
    import { IllustrationMotionPlayer, IllustrationRun, type IllustrationStory, type RunStage } from "@phil8-li/open-illustration/animation/engine/player.mjs";
    declare const slot: Element, stage: RunStage, story: IllustrationStory;
    const player = new IllustrationMotionPlayer({ [story.key]: story });
    const lowPower: boolean | (() => boolean) = player.lowPower;
    player.lowPower = () => true;
    const run = new IllustrationRun(slot, slot.children[0], stage, story, 0.5);
    run.start();
    run.renderAt(100);
    run.cleanups.push(() => {});
    // @ts-expect-error a rate is a number
    run.setRate("fast");
    export { lowPower };`;
  const options = { strict: true, noEmit: true, skipLibCheck: false, types: [], target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, lib: ["lib.es2022.d.ts", "lib.dom.d.ts"] };
  const host = ts.createCompilerHost(options);
  const { fileExists, getSourceFile, readFile } = host;
  host.fileExists = (name) => name === file || fileExists.call(host, name);
  host.readFile = (name) => (name === file ? source : readFile.call(host, name));
  host.getSourceFile = (name, ...rest) => (name === file ? ts.createSourceFile(name, source, ...rest) : getSourceFile.call(host, name, ...rest));
  const problems = ts.getPreEmitDiagnostics(ts.createProgram([file], options, host));
  assert.deepEqual(problems.map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, "\n")), []);
});

/** A scene of `duration` ms that starts and ends at rest. */
const makeLoop = (duration = 4000) => ({ ...makeStory(), holds: false, loop: true, duration, animate: (_stage, run) => run.track("mover", { x: (ms) => Math.sin((2 * Math.PI * ms) / duration) }) });
const mouse = { pointerType: "mouse" };

/** Hover until the scene runs, with its clock at 0. */
async function hover(page, { host, slot }, player) {
  host.emit("pointerenter", mouse);
  page.tick(INTENT_MS);
  await nextTurn();
  page.tick(0);
  return player.activeRuns.get(slot);
}

test("a loop goes on over its end with one stage, no rest between the turns and an exact clock", () =>
  withPage({}, async (page) => {
    const tile = page.tile();
    const player = makePlayer(makeLoop());
    player.bindHost(tile.host, tile.slot, KEY);
    const run = await hover(page, tile, player);
    const [stage] = stagesIn(tile.slot);
    const changes = [];
    const watcher = new MutationObserver((records) => changes.push(...records));
    watcher.observe(tile.slot, { childList: true, subtree: true, attributes: true });

    const times = [];
    run.onTime((ms) => times.push(ms));
    for (const ms of [3990, 16, 3994, 16, 4000 * 3 + 5]) page.tick(ms);
    await nextTurn();
    // 4006 is 6 ms into the second turn: the time beyond the end is not lost. A long gap skips whole turns.
    assert.deepEqual(times, [3990, 6, 0, 16, 21]);
    assert.equal(run.state, "running");
    assert.deepEqual(stagesIn(tile.slot), [stage], "the stage of the first turn is still there");
    assert.deepEqual(changes, [], "the page does not change between two turns");
    assert.equal(page.left().frames, 1);

    watcher.disconnect();
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a loop that the pointer leaves comes to rest within 1.2 seconds from every moment, on its first or last frame", () =>
  withPage({}, async (page) => {
    for (const duration of [600, 2400, 8000]) {
      for (const share of [0, 0.05, 0.09, 0.1, 0.3, 0.5, 0.7, 0.88, 0.89, 0.95, 0.999]) {
        const tile = page.tile();
        const player = makePlayer(makeLoop(duration));
        player.bindHost(tile.host, tile.slot, KEY);
        const run = await hover(page, tile, player);
        const from = Math.round(duration * share);
        page.tick(from);
        const seen = [];
        run.onTime((ms) => seen.push(ms));
        tile.host.emit("pointerleave", mouse);
        let waited = 0;
        while (run.state !== "finished" && waited < 5000) page.tick((waited += 10, 10));
        const what = `${from} of ${duration} ms`;
        assert.equal(run.state, "finished", what);
        assert.ok(waited <= 1230, `${what}: ${waited} ms`);
        if (from) assert.ok([0, duration].includes(seen.at(-1)), `${what}: the last frame is at ${seen.at(-1)}`);
        // It moves one way without a jump: at most 7 ms of the story for each ms.
        const steps = seen.slice(1).map((ms, i) => ms - seen[i]);
        assert.ok(steps.every((step) => step <= 0 && step >= -15) || steps.every((step) => step >= 0 && step <= 70), `${what}: ${steps}`);
        assert.equal(steps.every((step) => step <= 0), from <= 750, `${what}: only the first moments play backwards`);
        assert.deepEqual(tile.slot.children, [tile.art]);
        player.destroy();
      }
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a pointer that comes back keeps the loop that was about to end", () =>
  withPage({}, async (page) => {
    for (const at of [400, 2000]) {
      const tile = page.tile();
      const player = makePlayer(makeLoop());
      player.bindHost(tile.host, tile.slot, KEY);
      const run = await hover(page, tile, player);
      page.tick(at);
      tile.host.emit("pointerleave", mouse);
      page.tick(0);
      page.tick(100);
      const turn = run.currentTime;
      tile.host.emit("pointerenter", mouse);
      page.tick(0);
      page.tick(100);
      assert.equal(run.currentTime, turn + 100, "forward again, at normal speed, from where it was");
      page.tick(8000);
      assert.equal(run.state, "running");
      assert.equal(player.activeRuns.get(tile.slot), run);
      player.destroy();
    }
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a click keeps a loop after the pointer left, and the next click brings it to rest", () =>
  withPage({}, async (page) => {
    const { host, slot, art } = page.tile();
    const player = makePlayer(makeLoop());
    player.bindHost(host, slot, KEY);
    const run = await hover(page, { host, slot }, player);
    page.tick(1000);
    host.emit("click");
    await nextTurn();
    assert.equal(player.activeRuns.get(slot), run, "the click takes over the loop of the hover, without a new start");
    assert.equal(run.currentTime, 1000);
    assert.equal(slot.dataset.fxClickPinned, "true");
    host.emit("pointerleave", mouse);
    page.tick(9000);
    page.tick(9000);
    assert.equal(run.state, "running");

    host.emit("click");
    assert.equal(slot.dataset.fxClickPinned, undefined);
    for (let i = 0; i < 130; i++) page.tick(10);
    assert.equal(run.state, "finished");
    assert.deepEqual(slot.children, [art]);
    assert.deepEqual(page.left().frames, 0);

    // The pointer is still there after the second click: only a new visit starts the scene again.
    const again = await hover(page, { host, slot }, player);
    host.emit("click");
    page.tick(2000);
    host.emit("click");
    for (let i = 0; i < 130; i++) page.tick(10);
    assert.equal(again.state, "finished");
    page.tick(5000);
    assert.equal(player.getStats().activeRuns, 0);
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a tap plays a loop on a touch screen, and a click on a control inside the host does not", () =>
  withPage({}, async (page) => {
    const { host, slot } = page.tile();
    const player = makePlayer(makeLoop());
    const unbind = player.bindHost(host, slot, KEY);
    const tap = async (event) => {
      host.emit("pointerenter", { pointerType: "touch" });
      host.emit("pointerleave", { pointerType: "touch" });
      host.emit("click", event);
      await nextTurn();
      page.tick(0);
      return player.activeRuns.get(slot);
    };
    const button = page.el("button");
    host.append(button);
    button.closest = () => button;
    assert.equal(await tap({ target: button }), undefined);
    button.remove();
    assert.equal(await tap({ target: button }), undefined, "a Retry button whose own handler took it away");
    assert.equal(await tap({ defaultPrevented: true }), undefined);
    assert.deepEqual(page.requests, []);

    // The host itself can be a control.
    host.closest = () => host;
    const run = await tap({ target: host });
    page.tick(9000);
    assert.equal(run.state, "running");
    await tap({});
    for (let i = 0; i < 130; i++) page.tick(10);
    assert.equal(run.state, "finished");

    await tap({});
    unbind();
    assert.equal(slot.dataset.fxClickPinned, undefined);
    assert.equal(player.getStats().activeRuns, 0);
    assert.equal(await tap({}), undefined, "no listener stays behind");
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a second click during the download takes the first one back, and a third one plays", () =>
  withPage({}, async (page) => {
    page.holdFiles = true;
    const { host, slot, art } = page.tile();
    const detach = attachIllustrationAnimation(host, slot, KEY, { storyLoader: async () => makeLoop() });
    const settle = async () => {
      await nextTurn();
      page.deliver(true);
      await nextTurn();
      page.tick(0);
    };
    host.emit("click");
    await nextTurn();
    host.emit("click");
    await settle();
    assert.deepEqual(slot.children, [art]);
    assert.equal(slot.dataset.fxClickPinned, undefined);

    host.emit("click");
    host.emit("click");
    host.emit("click");
    await settle();
    assert.equal(stagesIn(slot).length, 1);
    assert.equal(slot.dataset.fxClickPinned, "true");
    detach();
    assert.deepEqual(slot.children, [art]);
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("what ends or pauses a clicked loop: off screen, a hidden tab, reduced motion and low power", () =>
  withPage({}, async (page) => {
    let saves = false;
    const { host, slot } = page.tile();
    const player = makePlayer(makeLoop(), { lowPower: () => saves });
    player.bindHost(host, slot, KEY);
    const click = async () => {
      host.emit("click");
      await nextTurn();
      page.tick(0);
      return player.activeRuns.get(slot);
    };

    let run = await click();
    page.tick(500);
    page.hide(true);
    assert.equal(run.state, "paused");
    assert.equal(page.left().frames, 0);
    page.tick(60_000);
    page.hide(false);
    page.tick(0);
    page.tick(100);
    assert.equal(run.currentTime, 600, "the clock does not jump");
    page.intersect(slot, false);
    assert.equal(run.state, "cancelled");
    assert.equal(slot.dataset.fxClickPinned, undefined);
    assert.equal(await click(), undefined);
    page.intersect(slot, true);

    run = await click();
    page.reduceMotion(true);
    assert.equal(run.state, "cancelled");
    assert.equal(await click(), undefined);
    assert.equal(slot.dataset.fxClickPinned, undefined);
    page.reduceMotion(false);
    saves = true;
    assert.equal(await click(), undefined);
    saves = false;
    assert.ok(await click(), "the first click that may play does so");
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a pointer that leaves while the tab is hidden does not leave an endless loop", () =>
  withPage({}, async (page) => {
    const { host, slot, art } = page.tile();
    const player = makePlayer(makeLoop());
    player.bindHost(host, slot, KEY);
    const run = await hover(page, { host, slot }, player);
    page.tick(3000);
    page.hide(true);
    host.emit("pointerleave", mouse);
    page.hide(false);
    page.tick(0);
    page.tick(1000);
    assert.equal(run.state, "finished");
    assert.deepEqual(slot.children, [art]);
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("`playSlot` repeats a loop until it is stopped, and `releaseAfterHold` plays one turn", () =>
  withPage({}, async (page) => {
    const { host, slot } = page.tile();
    const player = makePlayer(makeLoop());
    player.bindHost(host, slot, KEY);
    const endless = await player.playSlot(slot);
    page.tick(0);
    page.tick(50_000);
    assert.equal(endless.state, "running");
    const once = await player.playSlot(slot, { restart: true, releaseAfterHold: true });
    assert.equal(endless.state, "cancelled");
    page.tick(0);
    page.tick(3999);
    assert.equal(once.state, "running");
    page.tick(1);
    assert.equal(once.state, "finished");
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a click on a scene that holds or plays once, and on one that is bound for hover only", () =>
  withPage({}, async (page) => {
    for (const holds of [true, false]) {
      const { host, slot, art } = page.tile();
      const player = makePlayer({ ...makeStory(), holds });
      player.bindHost(host, slot, KEY);
      const click = async () => {
        host.emit("click");
        await nextTurn();
        page.tick(0);
        return player.activeRuns.get(slot);
      };
      const first = await click();
      page.tick(100);
      assert.equal(first.state, holds ? "held" : "finished");
      page.tick(700);
      page.tick(0);
      page.tick(100);
      assert.equal(first.state, "finished", "it ends by itself");
      assert.equal(slot.dataset.fxClickPinned, undefined);

      const second = await click();
      page.tick(50);
      assert.equal(await click(), second, "the next click ends it, without a cut");
      assert.equal(second.state, "reversing");
      page.tick(50);
      assert.equal(second.state, "finished");
      assert.deepEqual(slot.children, [art]);
      player.destroy();
    }

    const { host, slot } = page.tile();
    const player = makePlayer(makeLoop());
    player.bindHost(host, slot, KEY, { playOnClick: false });
    const detach = attachIllustrationAnimation(host, slot, KEY, { storyLoader: async () => makeLoop(), clickToReplay: false });
    host.emit("click");
    await nextTurn();
    assert.deepEqual(stagesIn(slot), []);
    detach();
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));

test("a listener that ends a turn does not start a second clock", () =>
  withPage({}, async (page) => {
    const { host, slot } = page.tile();
    const player = makePlayer(makeLoop());
    player.bindHost(host, slot, KEY);
    const run = await player.playSlot(slot);
    run.onTime((ms) => ms === 2000 && run.release());
    page.tick(0);
    page.tick(2000);
    assert.equal(page.left().frames, 1);
    player.destroy();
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
      mask: (url) => maskOf(page, url),
    };
    const errors = await errorsOf(async () => {
      for (let seed = 1; seed <= 2000; seed++) {
        const pick = randomFrom(seed);
        const newArt = () => makeArt[["svg", "img", "picture", "mask"][pick(4)]](`/art-${pick(1000)}.svg`);
        const tile = page.tile(newArt());
        const { host, slot } = tile;
        let art = tile.art;
        let style = art.getAttribute("style");
        const attached = [];
        let saves = false;
        const story = { ...makeStory(), holds: pick(4) > 0, loop: pick(3) === 0 };
        const attach = () => {
          if (attached.length < 2) attached.push(attachIllustrationAnimation(host, slot, KEY, { storyLoader: async () => story, clickToReplay: true, lowPower: () => saves }));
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
          hostChangesUrl: () => {
            const url = `/new-${pick(1000)}`;
            if (art?.tagName === "span") art.children[0].style.setProperty("mask-image", `url(${url})`);
            else if (art) (art.querySelector("use, img") ?? art).setAttribute(art.tagName === "svg" ? "href" : "src", url);
          },
          offscreen: () => page.intersect(slot, false),
          onscreen: () => page.intersect(slot, true),
          hides: () => page.hide(true),
          shows: () => page.hide(false),
          reducedMotion: () => page.reduceMotion(pick(3) === 0),
          lowPower: () => (saves = pick(3) === 0),
          hostChangesClass: () => (art && pick(2) ? art : slot).setAttribute("class", `c${pick(9)}`),
          // The host changes its picture at the moment when a run ends, also when the next run ends it.
          hostWaitsForDone: () =>
            each((_, run) => {
              const next = pick(2) ? newArt() : null;
              run?.onDone(() => art === run.staticNode && place(next));
            }),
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
        assert.equal(slot.dataset.fxClickPinned, undefined, `seed ${seed}: a click stays on the slot`);
      }
    });
    assert.ok(errors.every((text) => text.includes("offline")), errors.find((text) => !text.includes("offline")));
    // The sequences are worth something only when playback was on screen in all kinds of steps.
    for (const name of ["enter", "seek", "pause", "tick", "buildResolves", "buildFails", "attach"]) assert.ok(seen[name] > 50, `${name}: ${seen[name]}`);
    assert.ok(cut.host > 200 && cut.player > 200, `runs that ended early: ${JSON.stringify(cut)}`);
  }));

test("a lazy story import does not start a newly bound story, and nested error frames block playback", () =>
  withPage({}, async (page) => {
    const { host, slot } = page.tile();
    let resolveFirst;
    const played = [];
    const makeOne = (key) => ({
      key, style: "ink", name: key.split("/")[1], src: "artwork/welcome-v3.svg", duration: 100, holds: true, rig: {},
      animate() { played.push(key); },
    });
    const loader = (key) => (key === "ink/welcome" ? new Promise((r) => { resolveFirst = () => r(makeOne(key)); }) : Promise.resolve(makeOne(key)));
    const player = createLazyIllustrationPlayer({ storyLoader: loader });
    const unbindA = player.bindHost(host, slot, "ink/welcome");
    const pending = player.playSlot(slot);
    await nextTurn();
    // Rebind the slot while the first story import is still in flight.
    unbindA();
    const unbindB = player.bindHost(host, slot, "ink/chats");
    await player.ensureStoryLoaded("ink/chats");
    resolveFirst();
    assert.equal(await pending, null, "stale lazy load must not start the replacement story");
    assert.deepEqual(played, []);

    // A nested error frame inside a wrapper (such as <figure>) blocks playback too.
    const figure = page.el("figure");
    const errBox = page.el("div");
    errBox.dataset.illustrationState = "error";
    errBox.setAttribute("data-illustration-state", "error");
    figure.append(errBox);
    slot.replaceChildren(figure);
    assert.equal(await player.playSlot(slot), null, "nested error frame must block playback");

    unbindB();
    player.destroy();
    assert.deepEqual(page.left(), NOTHING_LEFT);
  }));
