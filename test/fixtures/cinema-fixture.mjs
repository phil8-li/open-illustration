import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildStage, clearAssetCaches } from "../../animation/engine/svg-rig.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const STORIES = "styles/ink-illustration/animation/stories";
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

/* A DOM with the few selectors that rigs, stories and the kernel use. */
class Node {
  constructor(tagName) {
    Object.assign(this, { tagName, attributes: new Map(), style: {}, children: [], parentNode: null, writes: 0 });
    this.ownerDocument = doc;
  }
  setAttribute(name, value) {
    this.writes++;
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name) {
    return this.attributes.has(name);
  }
  removeAttribute(name) {
    this.writes++;
    this.attributes.delete(name);
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  get parentElement() {
    return this.parentNode;
  }
  get dataset() {
    return {};
  }
  remove() {
    this.parentNode?.children.splice(this.parentNode.children.indexOf(this), 1);
    this.parentNode = null;
  }
  insertBefore(node, ref) {
    node.remove();
    this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, node);
    node.parentNode = this;
    return node;
  }
  append(...nodes) {
    for (const node of nodes) this.insertBefore(node, null);
  }
  all() {
    return this.children.flatMap((child) => [child, ...child.all()]);
  }
  matches(simple) {
    const [, tag, attr, op, value] = /^([\w-]*)(?:\[([\w-]+)(?:(\^?=)"([^"]*)")?\])?$/.exec(simple);
    if (tag && tag !== this.tagName) return false;
    if (!attr) return true;
    if (!this.hasAttribute(attr)) return false;
    return !op || (op === "=" ? this.getAttribute(attr) === value : this.getAttribute(attr).startsWith(value));
  }
  querySelectorAll(selector) {
    return this.all().filter((node) =>
      selector.split(",").some((part) => {
        const chain = part.trim().split(" ");
        if (!node.matches(chain.pop())) return false;
        let up = node.parentNode;
        for (let i = chain.length - 1; i >= 0; i--, up = up.parentNode) {
          while (up && !up.matches(chain[i])) up = up.parentNode;
          if (!up) return false;
        }
        return true;
      })
    );
  }
  querySelector(selector) {
    return selector.startsWith(":scope") ? null : this.querySelectorAll(selector)[0] ?? null;
  }
  animate() {
    return { currentTime: 0, pause() {}, cancel() {} };
  }
}
const doc = { createElementNS: (_ns, tag) => new Node(tag) };

globalThis.document = doc;
globalThis.fetch = async (url) => {
  const text = read(String(url).replace(/^\.?\//, ""));
  return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) };
};

/** Just the clock of a run: tweens, a state and a time. */
function clock(story, stage) {
  const tweens = [];
  const ctx = {
    story,
    state: "seeking",
    moves: [],
    actor: (name) => stage.actors.get(name) ?? null,
    extra: (name) => stage.extras.get(name) ?? null,
    revealRect: (name) => stage.reveals.get(name) ?? null,
    tween({ duration = story.duration, delay = 0, onUpdate }) {
      tweens.push({ duration, delay, onUpdate });
      return tweens.at(-1);
    },
    track: () => null,
    waapi: () => null,
    sweepReveal: () => null,
    drawExtra: () => null,
    at(ms, state = "seeking") {
      this.state = state;
      for (const { duration, delay, onUpdate } of tweens) {
        const local = Math.max(0, Math.min(duration, ms - delay));
        onUpdate(local / duration, local);
      }
    },
    play(to, step = 1000 / 60) {
      for (let ms = 0; ms < to; ms += step) this.at(ms, "running");
      this.at(to, "running");
    },
  };
  return ctx;
}

async function staged(story) {
  clearAssetCaches();
  const stage = await buildStage(story, { baseUrl: "." });
  const ctx = clock(story, stage);
  story.animate(stage, ctx);
  return { stage, ctx };
}

const nodes = (stage) => [stage.svg, ...stage.svg.all()];

export { Node, ROOT, STORIES, clock, nodes, read, staged };
