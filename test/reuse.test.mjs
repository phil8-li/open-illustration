import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { IllustrationMotionPlayer } from "../animation/engine/player.mjs";
import { buildStage, clearAssetCaches, markOf } from "../animation/engine/svg-rig.mjs";

/** An inline picture that is the unchanged master saves the request for the master. Everything else is fetched as before. */

const ROOT = new URL("../", import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, ROOT), "utf8");
const INK = "styles/command-space-ink/";
const catalog = JSON.parse(read(`${INK}catalog.json`));
const scenes = Object.keys(catalog);
const topologyOf = (name) => JSON.parse(read(`${INK}animation/topology/${name}.json`));
const pathIn = (svg) => /\bd="([^"]+)"/.exec(svg)[1];
const masterOf = (name) => read(INK + catalog[name].src);
const optimizedOf = (name) => read(`${INK}variants/svg/${catalog[name].src.replace("artwork/", "")}`);
const story = async (name, folder = "command-space-ink") => (await import(new URL(`styles/${folder}/animation/stories/${name}.mjs`, ROOT))).default;

/** As much of a DOM as a stage needs. `dataset` and the attributes are one store, as in a browser. */
class Node {
  constructor(tagName, attributes = {}, children = []) {
    Object.assign(this, { tagName, attributes: new Map(), style: {}, children: [], parentNode: null, ownerDocument: globalThis.document });
    this.dataset = new Proxy({}, {
      get: (_, key) => this.getAttribute(`data-${String(key).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`) ?? undefined,
      set: (_, key, value) => (this.setAttribute(`data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value), true),
    });
    for (const [name, value] of Object.entries(attributes)) this.setAttribute(name, value);
    this.append(...children);
  }
  get firstChild() { return this.children[0] ?? null; }
  get firstElementChild() { return this.firstChild; }
  get isConnected() { return true; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  remove() {
    this.parentNode?.children.splice(this.parentNode.children.indexOf(this), 1);
    this.parentNode = null;
  }
  insertBefore(node, ref) {
    node.remove();
    this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, node);
    node.parentNode = this;
  }
  append(...nodes) { for (const node of nodes) this.insertBefore(node, null); }
  querySelectorAll(selector) {
    const tags = selector.split(",").map((tag) => tag.trim());
    return this.children.flatMap((child) => [...(tags.includes(child.tagName) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  animate() { return { currentTime: 0, pause() {}, cancel() {} }; }
  addEventListener() {}
  removeEventListener() {}
  get outerHTML() {
    return `<${this.tagName}${[...this.attributes].map(([name, value]) => ` ${name}="${value}"`).join("")}>${this.children.map((child) => child.outerHTML).join("")}</${this.tagName}>`;
  }
}

/** Serves the files of the repository, and `files` instead of them. */
async function withPage(body, files = {}) {
  const names = ["document", "DOMParser", "fetch", "requestAnimationFrame", "cancelAnimationFrame"];
  const before = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  const requests = [];
  const globals = {
    document: { createElementNS: (_ns, tagName) => new Node(tagName), importNode: (node) => node },
    DOMParser: class { parseFromString() { return { documentElement: new Node("svg") }; } },
    fetch: async (url, options) => {
      assert.ok(options?.signal, "every request can time out");
      requests.push(url.replace(/^\.?\//, ""));
      const text = files[requests.at(-1)] ?? read(requests.at(-1));
      return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) };
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  clearAssetCaches();
  try {
    await body(requests);
  } finally {
    clearAssetCaches();
    for (const [name, descriptor] of before) descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name];
  }
}

const inline = (svg, attributes = {}) => {
  const viewBox = /viewBox="([^"]+)"/.exec(svg)[1];
  return new Node("svg", { viewBox, ...attributes }, [new Node("g", { fill: "currentColor" }, [new Node("path", { d: pathIn(svg) })])]);
};
const masterRequests = (requests) => requests.filter((url) => url.includes("/artwork/")).length;
/** Ids count up over the life of the module. */
const markup = (stage) => stage.svg.outerHTML.replace(/rig\d+/g, "rig").replace(/-\d+"/g, '"').replace(/-\d+\)/g, ")");

test("the topology of every scene has the mark of its master, and no other file or edit has it", () => {
  const marks = new Set();
  for (const name of scenes) {
    const text = read(`${INK}animation/topology/${name}.json`);
    const { mark } = JSON.parse(text);
    assert.equal(text, `${JSON.stringify(JSON.parse(text))}\n`, `${name}: written without spaces`);
    const d = pathIn(masterOf(name));
    assert.equal(mark, markOf(d), `${name}: run node scripts/analyze-ink-topology.mjs`);
    assert.match(mark, new RegExp(`^${d.length}\\.[0-9a-z]+\\.[0-9a-z]+$`));
    marks.add(mark);

    assert.notEqual(markOf(pathIn(optimizedOf(name))), mark, `${name}: the optimized file`);
    // Same length, one digit changed: at the start, in the middle and at the end.
    for (const at of [0.01, 0.5, 0.99].map((share) => d.slice(0, Math.floor(d.length * share)).search(/\d\D*$/))) {
      const edited = d.slice(0, at) + ((Number(d[at]) + 1) % 10) + d.slice(at + 1);
      assert.equal(edited.length, d.length);
      assert.notEqual(markOf(edited), mark, `${name}: a digit at ${at}`);
    }
  }
  assert.equal(marks.size, scenes.length, "every scene has a mark of its own");
});

test("an inline master needs no request for the master, and gives the same stage as a fetched one", () =>
  withPage(async (requests) => {
    for (const name of scenes) {
      const scene = await story(name);
      clearAssetCaches();
      requests.length = 0;
      const reused = await buildStage(scene, { baseUrl: ".", picture: inline(masterOf(name)) });
      assert.deepEqual(requests, [`${INK}animation/topology/${name}.json`], name);
      const fetched = await buildStage(scene, { baseUrl: "." });
      assert.equal(masterRequests(requests), 1, `${name}: without a picture the master is fetched`);
      assert.ok(markup(reused).length > 1000);
      assert.equal(markup(reused), markup(fetched), name);
    }
  }));

test("a figure, a frame and matching names do not get in the way of an inline master", () =>
  withPage(async (requests) => {
    const scene = await story("chats");
    const art = (attributes) => inline(masterOf("chats"), attributes);
    for (const picture of [
      new Node("figure", {}, [art(), new Node("figcaption")]),
      new Node("div", { "data-illustration": "chats" }, [art()]),
      art({ "data-illustration": "chats", "data-rig-story": "chats" }),
    ]) {
      clearAssetCaches();
      requests.length = 0;
      await buildStage(scene, { picture });
      assert.equal(masterRequests(requests), 0, picture.outerHTML.slice(0, 80));
    }
  }));

test("every other picture fetches the master exactly once, and the stage shows the master", () =>
  withPage(async (requests) => {
    const scene = await story("chats");
    const master = masterOf("chats");
    const expected = markup(await buildStage(scene));
    const d = pathIn(master);
    const withPath = (other) => (assert.notEqual(other, d), inline(master.replace(d, other)));
    const extraPath = inline(master);
    extraPath.append(new Node("path", { d: "M 0 0 L 9 9 Z" }));
    const withUse = inline(master);
    withUse.append(new Node("use", { href: "#x" }));
    const pictures = {
      "no picture": undefined,
      "an image": new Node("img", { src: "/chats.png" }),
      "a reference": new Node("svg", { viewBox: "0 0 1448 1086" }, [new Node("use", { href: "/chats-v3.svg#ink" })]),
      "an empty svg": new Node("svg", { viewBox: "0 0 1448 1086" }),
      "a path without d": new Node("svg", { viewBox: "0 0 1448 1086" }, [new Node("path")]),
      "the optimized file": inline(optimizedOf("chats")),
      "another scene": inline(masterOf("welcome")),
      "an edited path": withPath(d.replace(/\d(?=\D*$)/, (digit) => (Number(digit) + 1) % 10)),
      "a subpath less": withPath(d.slice(0, d.lastIndexOf("M")).trim()),
      "a drawing of the host": new Node("svg", { viewBox: "0 0 1448 1086" }, [new Node("path", { d: "M 0 0 L 9 9 Z" })]),
      "another view box": inline(master, { viewBox: "0 0 724 543" }),
      "a second path": extraPath,
      "a reference beside the path": withUse,
      "the name of another scene": inline(master, { "data-illustration": "welcome" }),
      "a frame with the name of another scene": new Node("div", { "data-illustration": "welcome" }, [inline(master)]),
      "the stage of another scene": inline(master, { "data-rig-story": "welcome" }),
    };
    for (const [what, picture] of Object.entries(pictures)) {
      clearAssetCaches();
      requests.length = 0;
      const stage = await buildStage(scene, { picture });
      assert.equal(masterRequests(requests), 1, what);
      assert.equal(requests.length, 2, `${what}: one request for each file`);
      assert.equal(markup(stage), expected, what);
      await buildStage(scene, { picture });
      assert.equal(requests.length, 2, `${what}: the next play takes both files from the cache`);
    }
  }));

test("a topology file without a mark, or with an old one, fetches the master", async () => {
  const scene = await story("chats");
  const { mark, ...old } = topologyOf("chats");
  for (const [what, topology, expected] of [["none", old, 1], ["old", { ...old, mark: `${mark}0` }, 1], ["same", { ...old, mark }, 0]]) {
    await withPage(
      async (requests) => {
        await buildStage(scene, { picture: inline(masterOf("chats")) });
        assert.equal(masterRequests(requests), expected, what);
      },
      { [`${INK}animation/topology/chats.json`]: JSON.stringify(topology) }
    );
  }
});

test("the filled scenes and the study always fetch their file", () =>
  withPage(async (requests) => {
    for (const [name, folder] of [["team", "command-space-filled"], ["banner-in-context", "interface-studies"]]) {
      const scene = await story(name, folder);
      const file = `styles/${folder}/${scene.src}`;
      const picture = new Node("svg", { viewBox: /viewBox="([^"]+)"/.exec(read(file))[1], "data-illustration": name }, [new Node("path", { d: pathIn(read(file)) })]);
      requests.length = 0;
      await buildStage(scene, { picture });
      assert.deepEqual(requests, [file]);
    }
  }));

test("the player hands over the picture that is in the slot when the scene starts", () =>
  withPage(async (requests) => {
    const scene = await story("welcome");
    const slot = new Node("div", {}, [inline(masterOf("welcome"))]);
    const player = new IllustrationMotionPlayer({ [scene.key]: scene });
    player.bindHost(slot, slot, scene.key);
    const run = await player.playSlot(slot);
    assert.equal(run.state, "running");
    assert.deepEqual(requests, [`${INK}animation/topology/welcome.json`]);
    run.cancel();

    // The host swaps the file at rest: the check runs again for the new picture.
    slot.firstChild.remove();
    slot.append(inline(optimizedOf("welcome")));
    (await player.playSlot(slot)).cancel();
    assert.equal(masterRequests(requests), 1);
    player.destroy();
  }));
