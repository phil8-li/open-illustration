import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL, fileURLToPath } from "node:url";

import { bend, carried, flow, flowCubic, move } from "../animation/engine/cinema.mjs";
import * as fx from "../animation/engine/cinema-fx.mjs";
import { IllustrationMotionPlayer, IllustrationRun } from "../animation/engine/player.mjs";
import { buildStage, clearAssetCaches } from "../animation/engine/svg-rig.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STORIES = "styles/ink-illustration/animation/stories";
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const BEND_SCENES = ["artifacts", "collaboration", "context", "first-project", "memory", "share", "team", "welcome"];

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

/** Reference piecewise Hermite spline (quintic or cubic) with harmonic-mean monotonic tangents. */
function referenceCurve(poses, cubic) {
  const n = poses.length - 1;
  const slope = (i) => (poses[i + 1][1] - poses[i][1]) / (poses[i + 1][0] - poses[i][0]);
  const tangents = poses.map((_, i) =>
    i && i < n && slope(i - 1) * slope(i) > 0 ? (2 * slope(i - 1) * slope(i)) / (slope(i - 1) + slope(i)) : 0
  );
  return (ms) => {
    if (ms <= poses[0][0]) return poses[0][1];
    if (!(ms < poses[n][0])) return poses[n][1];
    const i = poses.findIndex((p, idx) => idx < n && ms >= p[0] && ms < poses[idx + 1][0]);
    const [t0, a] = poses[i];
    const [t1, b] = poses[i + 1];
    const h = t1 - t0;
    const u = (ms - t0) / h;
    const va = h * tangents[i];
    const vb = h * tangents[i + 1];
    if (cubic) return (a * (1 + 2 * u) + va * u) * (1 - u) ** 2 + u * u * (b * (3 - 2 * u) + vb * (u - 1));
    const c = u * u * u;
    return a + (b - a) * c * (u * (u * 6 - 15) + 10) + va * (u - c * (6 - 8 * u + 3 * u * u)) - vb * c * (4 - 7 * u + 3 * u * u);
  };
}

async function staged(story) {
  clearAssetCaches();
  const stage = await buildStage(story, { baseUrl: "." });
  const ctx = clock(story, stage);
  story.animate(stage, ctx);
  return { stage, ctx };
}

const nodes = (stage) => [stage.svg, ...stage.svg.all()];
const shapes = (stage) => nodes(stage).map((node) => [node.tagName, node.getAttribute("d") ?? node.getAttribute("points")]);
const numbers = (text) => (text ? text.match(/-?\d*\.?\d+/g) || [] : []).map(Number);
const worst = (a, b, { allowLengthDiff = false } = {}) => {
  assert.equal(a.length, b.length);
  let max = 0;
  a.forEach(([, text], i) => {
    const other = b[i][1];
    if ((text == null || text === "") && (other == null || other === "")) return;
    const [p, q] = [numbers(text), numbers(other)];
    if (p.length !== q.length) {
      if (allowLengthDiff) {
        max = Infinity;
        return;
      }
      assert.equal(p.length, q.length);
    }
    p.forEach((v, k) => (max = Math.max(max, Math.abs(v - q[k]))));
  });
  return max;
};

for (const [name, make, cubic] of [
  ["flow", flow, false],
  ["flowCubic", flowCubic, true],
]) {
  test(`${name} matches piecewise Hermite interpolation in any order of times`, () => {
    const poses = [[0, 0], [440, -1.6], [1220, 8.5], [2000, 9.6], [2700, 9.2], [2810, -2.6], [2950, 1.9], [3300, 0], [3300.5, 0], [5000, 0]];
    const [a, b] = [referenceCurve(poses, cubic), make(poses)];
    let max = 0;
    let seed = 7;
    for (let i = 0; i < 20000; i++) {
      seed = (seed * 48271) % 2147483647;
      const t = i < poses.length ? poses[i][0] : (seed % 560000) / 100 - 300;
      max = Math.max(max, Math.abs(a(t) - b(t)));
    }
    assert.ok(max < 1e-9, `error ${max}`);
  });
}

for (const name of BEND_SCENES) {
  test(`${name}: bend deforms cleanly, rests exactly, and seek does not depend on history`, async () => {
    const story = (await import(pathToFileURL(path.join(ROOT, STORIES, `${name}.mjs`)))).default;
    const { stage, ctx } = await staged(story);
    const initialArtwork = stage.svg.querySelectorAll("path[data-island]").map((n) => n.getAttribute("d"));
    ctx.at(0);
    const rest = shapes(stage);
    assert.deepEqual(
      stage.svg.querySelectorAll("path[data-island]").map((n) => n.getAttribute("d")),
      initialArtwork,
      `${name}@0: island artwork matches initial rest`
    );
    let moved = false;
    const times = [0.11, 0.37, 0.5, 0.71, 0.93].map((share) => Math.round(share * story.duration));
    for (const t of times) {
      ctx.at(t);
      const sought = shapes(stage).map((entry) => [...entry]);
      if (worst(sought, rest, { allowLengthDiff: true }) > 0.25) moved = true;
      for (const [, text] of sought) {
        if (text != null) assert.doesNotMatch(text, /NaN|Infinity/, `${name}@${t}`);
      }

      ctx.at((t * 3) % story.duration);
      ctx.at(t);
      assert.deepEqual(shapes(stage), sought, `${name}@${t}: seek after another seek`);
      ctx.play(t);
      assert.ok(worst(shapes(stage), sought) <= 0.5, `${name}@${t}: play`);
      ctx.play(Math.min(story.duration, t + 400));
      for (let ms = Math.min(story.duration, t + 400); ms > t; ms -= 23) ctx.at(ms, "reversing");
      ctx.at(t, "reversing");
      assert.ok(worst(shapes(stage), sought) <= 0.5, `${name}@${t}: reverse`);
    }
    assert.ok(moved, `${name}: at least one mid-story sample deforms away from rest`);
    for (const t of [0, story.duration]) {
      ctx.at(times[2]);
      ctx.at(t, "running");
      assert.deepEqual(shapes(stage), rest, `${name}@${t}: the written text is back`);
    }
  });
}

test("all 30 stories run on the zero-WAAPI cinema kernel (no ctx.track, ctx.waapi, or ctx.drawExtra)", async () => {
  const files = fs.readdirSync(path.join(ROOT, STORIES)).filter((f) => f.endsWith(".mjs")).sort();
  assert.equal(files.length, 30);
  for (const file of files) {
    const story = (await import(pathToFileURL(path.join(ROOT, STORIES, file)))).default;
    clearAssetCaches();
    const stage = await buildStage(story, { baseUrl: "." });
    const waapiCalls = [];
    const ctx = clock(story, stage);
    ctx.track = (target) => (waapiCalls.push(`track:${target}`), null);
    ctx.waapi = (target) => (waapiCalls.push(`waapi:${target}`), null);
    ctx.drawExtra = (target) => (waapiCalls.push(`drawExtra:${target}`), null);
    story.animate(stage, ctx);
    assert.deepEqual(waapiCalls, [], `${story.key} should use zero WAAPI`);
  }
});

/** One actor with one path, and a cut polygon that clips it. */
function fixture({ cut = false, d = "M 10 10 L 20 10 L 20 20 Z M 900 900 L 910 900 Z" } = {}) {
  const svg = new Node("svg");
  const inner = new Node("g");
  const art = new Node("path");
  art.setAttribute("d", d);
  if (cut) {
    const clip = new Node("clipPath");
    clip.setAttribute("id", "u-cut-a");
    const polygon = new Node("polygon");
    polygon.setAttribute("points", "0,0 40,0 40,40 0,40");
    clip.append(polygon);
    const holder = new Node("g");
    holder.setAttribute("clip-path", "url(#u-cut-a)");
    holder.append(art);
    inner.append(holder);
    svg.append(clip, inner);
  } else {
    inner.append(art);
    svg.append(inner);
  }
  return { stage: { svg, uid: "u", frames: new Map([["a", { inner }]]), actors: new Map(), extras: new Map(), reveals: new Map() }, art, rest: d };
}
const story = { duration: 1000 };
const shift = { amount: (ms) => (ms > 0 && ms < 1000 ? ms / 10 : 0), shape: () => [1, 0] };

test("bend: the governor drops a frame in playback only, and an unmoved frame writes nothing", () => {
  const { stage, art, rest } = fixture();
  const ctx = clock(story, stage);
  bend(stage, ctx, "a", [shift]);
  ctx.at(100, "running");
  const at100 = art.getAttribute("d");
  assert.notEqual(at100, rest);
  ctx._bendSkip = true;
  ctx.at(300, "running");
  assert.equal(art.getAttribute("d"), at100, "a skipped frame");
  ctx.at(300, "seeking");
  assert.match(art.getAttribute("d"), /^M 40 10/, "seek is never skipped");
  ctx.at(200, "running");
  assert.match(art.getAttribute("d"), /^M 30 10/, "a turn of the loop is never skipped");
  ctx.at(1000, "running");
  assert.equal(art.getAttribute("d"), rest, "the last frame is never skipped");
  ctx._bendSkip = false;
  ctx.at(100, "running");
  const writes = art.writes;
  ctx.at(101, "running");
  assert.equal(art.writes, writes, "0.1 units is under the tolerance");
});

test("bend: ink that stays hidden by its cut is pruned and the margin follows the reach of the modes", () => {
  const near = "M 10 10 L 20 10 Z M 90 10 L 95 10 Z M 900 900 L 910 900 Z";
  for (const [amp, moved] of [[5, false], [60, true]]) {
    const { stage, art } = fixture({ cut: true, d: near });
    const ctx = clock(story, stage);
    bend(stage, ctx, "a", [{ amount: (ms) => (ms > 0 && ms < 1000 ? -amp : 0), shape: () => [1, 0] }]);
    const prunedRest = art.getAttribute("d");
    assert.equal(prunedRest.includes("900 900"), false, "far outside the cut is pruned");
    ctx.at(500);
    assert.equal(art.getAttribute("d").includes("L 35 10"), moved, `amp ${amp}: ${art.getAttribute("d")}`);
    ctx.at(1000);
    assert.equal(art.getAttribute("d"), prunedRest, "rest restores exact clipped rest path");
  }
});

test("bend: a rigid carried mode turns and moves ink by its weight", () => {
  const { stage, art } = fixture({ d: "M 110 100 L 100 100 Z" });
  const ctx = clock(story, stage);
  const pose = { x: () => 0, y: () => 0, rotate: (ms) => (ms > 0 && ms < 1000 ? 90 : 0) };
  bend(stage, ctx, "a", carried([100, 100], pose, () => 1));
  ctx.at(500);
  assert.equal(art.getAttribute("d"), "M 100 110 L 100 100 Z");
});

test("bend: a { prepare, move } mode deforms prepared vertices and restores rest at both ends", () => {
  const DURATION = 4400;
  const d = "M 100 100 C 150 120 180 160 200 200 L 300.5 210.25 L 900 900 Z";
  const restPts = [[100, 100], [150, 120], [180, 160], [200, 200], [300.5, 210.25], [900, 900]];
  const prepare = (x) => (x < 500 ? { k: x / 300 } : null);
  const warp = ({ k }, x, y, ms) => [x + k * Math.sin(ms / 300) * 40, y + k * (ms / 100)];
  const node = new Node("path");
  node.setAttribute("data-island", "0");
  node.setAttribute("d", d);
  const svg = new Node("svg");
  svg.append(node);
  const b = { svg, node, actors: new Map(), frames: new Map() };
  const ctx = clock({ duration: DURATION }, b);
  bend(b, ctx, null, [{ prepare, move: warp }], [b.node]);
  for (const ms of [0, 1, 700, 2000, 4399, DURATION]) {
    ctx.at(ms);
    if (ms === 0 || ms === DURATION) {
      assert.equal(b.node.getAttribute("d"), d);
      continue;
    }
    const q = numbers(b.node.getAttribute("d"));
    const expected = restPts.flatMap(([x, y]) => {
      const p = prepare(x, y);
      return p ? warp(p, x, y, ms) : [x, y];
    });
    assert.equal(q.length, expected.length);
    expected.forEach((v, i) => assert.ok(Math.abs(v - q[i]) <= 0.056, `${ms}[${i}]: got ${q[i]}, expected ${v}`));
  }
});

test("move writes attributes, takes them off at rest, records its tracks for audit, and uses no WAAPI", () => {
  const node = new Node("g");
  const ctx = clock(story, { actors: new Map([["a", node]]) });
  const up = (ms) => Math.sin((Math.PI * ms) / 1000) ** 2;
  move(ctx, "a", { x: (ms) => 10 * up(ms), rotate: (ms) => (360 * ms) / 1000, scaleY: (ms) => 1 - 0.5 * up(ms), opacity: (ms) => 1 - up(ms) });
  ctx.at(500);
  assert.equal(node.getAttribute("transform"), "translate(10 0)rotate(180)scale(1 0.5)");
  assert.equal(node.getAttribute("opacity"), "0");
  ctx.at(1000);
  assert.deepEqual([...node.attributes], [], "a full turn is the drawing at rest");
  assert.equal(ctx.moves.length, 1);
  assert.equal(move(ctx, "missing", {}), null);
});

/* cinema-fx */

function fxStage() {
  const svg = new Node("svg");
  const layers = Object.fromEntries(["back", "base", "front"].map((name) => [name, new Node("g")]));
  svg.append(...Object.values(layers));
  const eye = new Node("g");
  svg.append(eye);
  return { svg, layers, actors: new Map([["eye", eye]]), eye };
}

const DURATION = 4000;
const orbit = (ms) => [700 + 500 * Math.sin((2 * Math.PI * ms) / 1000), 500];
const EFFECTS = {
  mountContactShadow: (s, c) => fx.mountContactShadow(s, c, { at: [700, 900], lift: (ms) => Math.sin(ms / 500) ** 2 }),
  inkStroke: (s, c) => fx.inkStroke(s, c, { points: [[100, 100], [200, 80], [300, 140], [420, 120]], at: 300 }),
  "inkStroke, fading past the end": (s, c) => fx.inkStroke(s, c, { points: [[0, 0], [90, 0]], at: 3600, dur: 300, fadeAt: 3950 }),
  smear: (s, c) => fx.smear(s, c, { of: orbit, at: 0, dur: DURATION }),
  ...Object.fromEntries(
    ["sand", "dust", "chime", "gust", "spark"].map((preset) => [`particles ${preset}`, (s, c) => fx.particles(s, c, { preset, origin: [500, 500], count: 30, birth: 100, life: 900, wind: 40 })])
  ),
  blink: (s, c) => fx.blink(c, "eye", [500, 2000]),
  eyeDart: (s, c) => fx.eyeDart(c, "eye", [[500, 9, -4], [1900, -7, 2]]),
  cameraBreath: (s, c) => fx.cameraBreath(s, c),
};

for (const [name, mount] of Object.entries(EFFECTS)) {
  test(`cinema-fx ${name}: nothing at both ends, the same frame for the same time, currentColor only`, () => {
    const stage = fxStage();
    const ctx = clock({ duration: DURATION }, stage);
    mount(stage, ctx);
    const picture = () => JSON.stringify(stage.svg.all().map((node) => [...node.attributes]));
    const blank = () => stage.svg.all().every((node) => !node.getAttribute("d") && !node.hasAttribute("transform"));
    ctx.at(0);
    assert.ok(blank(), "at 0");
    const frames = new Map();
    for (let ms = 0; ms <= DURATION; ms += 10) {
      ctx.at(ms);
      frames.set(ms, picture());
      assert.doesNotMatch(frames.get(ms), /NaN|Infinity|filter|blur/);
    }
    assert.ok(blank(), "at the end");
    assert.ok(new Set(frames.values()).size > 3, "it moves");
    for (const ms of [2000, 510, 3990, 0, 560, 1500]) {
      ctx.at(ms);
      assert.equal(picture(), frames.get(ms), `@${ms}`);
    }
    for (const node of stage.svg.all()) {
      for (const attr of ["fill", "stroke"]) assert.ok([null, "none", "currentColor"].includes(node.getAttribute(attr)));
    }
    assert.ok(stage.svg.all().filter((node) => node.tagName === "path").length <= 12);
  });
}

test("followChain is still at both ends, lags its driver and needs no state from frame to frame", () => {
  const driver = (ms) => 40 * Math.sin((2 * Math.PI * ms) / 2000);
  const [a, b, c] = fx.followChain(driver, { duration: 4000 });
  for (const track of [a, b, c]) for (const ms of [-1, 0, 4000, 4001]) assert.equal(track(ms), 0);
  assert.ok(Math.abs(c(1700)) > 1);
  const value = c(1234);
  c(3000);
  assert.equal(c(1234), value);
  for (let ms = 1; ms <= 4000; ms++) assert.ok(Math.abs(c(ms) - c(ms - 1)) < 1.5, `jump at ${ms}`);
});

test("breath is a whole number of breaths", () => {
  const mode = fx.breath(() => [0, 1], { amp: 3, period: 1700, duration: 4000 });
  assert.equal(mode.amount(0), 0);
  assert.equal(mode.amount(4000), 0);
  assert.ok(Math.abs(mode.amount(1000) - 3) < 1e-9 && mode.amount(2000) < 1e-9);
});

/* The shared clock of the player */

test("all runs share one frame request, and over budget they take turns to skip bends", () => {
  const before = { window: globalThis.window, performance: globalThis.performance };
  const frames = new Map();
  let next = 1;
  let now = 0;
  let cost = 0;
  globalThis.window = { requestAnimationFrame: (fn) => (frames.set(next, fn), next++), cancelAnimationFrame: (id) => frames.delete(id) };
  Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true, writable: true });
  try {
    const seen = [[], []];
    const runs = seen.map((list) => {
      const slot = new Node("div");
      const picture = new Node("svg");
      slot.append(picture);
      const svg = new Node("svg");
      Object.defineProperty(svg, "dataset", { value: {} });
      const stage = { svg, actors: new Map(), extras: new Map(), reveals: new Map(), layOver: () => ({ remove() {} }) };
      const run = new IllustrationRun(slot, picture, stage, { key: "k", duration: 1000, loop: true });
      run.tween({ onUpdate: () => (list.push(run._bendSkip), (now += cost)) });
      run.start();
      return run;
    });
    const step = (ts) => {
      assert.equal(frames.size, 1, "one request for two runs");
      const [[id, fn]] = frames;
      frames.delete(id);
      fn(ts);
    };
    for (let ts = 0; ts < 64; ts += 16) step(ts);
    assert.ok(seen.flat().every((skip) => skip === false), "in budget");
    cost = 8;
    for (let ts = 64; ts < 160; ts += 16) step(ts);
    const [a, b] = seen.map((list) => list.slice(-4));
    assert.deepEqual(a.map((skip, i) => skip !== b[i]), [true, true, true, true], "one of the two, each frame");
    assert.ok(a.includes(true) && a.includes(false), "in turns");
    cost = 0;
    step(160);
    step(176);
    assert.deepEqual(seen.map((list) => list.at(-1)), [false, false]);
    runs[0].seek(500);
    assert.equal(seen[0].at(-1), false);
    runs[0].cancel();
    assert.equal(frames.size, 1);
    runs[1].cancel();
    assert.equal(frames.size, 0, "the last run takes the request with it");
  } finally {
    globalThis.window = before.window;
    Object.defineProperty(globalThis, "performance", { value: before.performance, configurable: true, writable: true });
  }
});

test("onRun hears of every run that a player starts, before its first frame", async () => {
  const heard = [];
  const sample = { key: "ink/x", style: "ink", name: "x", duration: 100, animate() {} };
  const player = new IllustrationMotionPlayer({ "ink/x": sample }, { onRun: (run) => heard.push([run.story.key, run.state]) });
  assert.equal(typeof player.onRun, "function");
  assert.equal(new IllustrationMotionPlayer().onRun, null);
  player._told({ story: sample, state: "idle" });
  assert.deepEqual(heard, [["ink/x", "idle"]]);
});

test("30 Hz display with light JS work never throttles bends", () => {
  const before = { window: globalThis.window, performance: globalThis.performance };
  const frames = new Map();
  let next = 1;
  let now = 0;
  globalThis.window = { requestAnimationFrame: (fn) => (frames.set(next, fn), next++), cancelAnimationFrame: (id) => frames.delete(id) };
  Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true, writable: true });
  try {
    const { stage, art } = fixture();
    const slot = new Node("div");
    const picture = new Node("svg");
    slot.append(picture);
    Object.defineProperty(stage.svg, "dataset", { value: {} });
    stage.layOver = () => ({ remove() {} });
    const run = new IllustrationRun(slot, picture, stage, { key: "k", duration: 1000, loop: true });
    bend(stage, run, "a", [shift]);
    run.start();
    const startWrites = art.writes;
    for (let i = 1; i <= 60; i++) {
      now = i * 33.33;
      const [[id, fn]] = frames;
      frames.delete(id);
      fn(now);
    }
    const deltaWrites = art.writes - startWrites;
    assert.ok(deltaWrites >= 55, `expected near-every-frame bend writes at 30 Hz, got ${deltaWrites}`);
    assert.equal(run._bendStep, 1);
    run.cancel();
  } finally {
    globalThis.window = before.window;
    Object.defineProperty(globalThis, "performance", { value: before.performance, configurable: true, writable: true });
  }
});

test("no two bend() calls in any of the 30 stories overwrite the same path node", async () => {
  const files = fs.readdirSync(path.join(ROOT, STORIES)).filter((f) => f.endsWith(".mjs")).sort();
  for (const file of files) {
    const st = (await import(pathToFileURL(path.join(ROOT, STORIES, file)))).default;
    clearAssetCaches();
    const stage = await buildStage(st, { baseUrl: "." });
    const tweens = [];
    const ctx = clock(st, stage);
    const origTween = ctx.tween.bind(ctx);
    ctx.tween = (t) => {
      const entry = origTween(t);
      tweens.push(entry);
      return entry;
    };
    st.animate(stage, ctx);
    const writers = new Map();
    const allNodes = stage.svg.all();
    for (let ti = 0; ti < tweens.length; ti++) {
      const before = allNodes.map((n) => n.getAttribute("d"));
      for (const frac of [0.25, 0.48, 0.72]) {
        const ms = Math.round(st.duration * frac);
        tweens[ti].onUpdate(frac, ms);
        allNodes.forEach((n, idx) => {
          if (n.getAttribute("d") !== before[idx] && n.hasAttribute("data-island")) {
            if (!writers.has(n)) writers.set(n, new Set());
            writers.get(n).add(ti);
          }
        });
      }
    }
    for (const [node, set] of writers) {
      assert.equal(set.size, 1, `${file} island ${node.getAttribute("data-island")} has multiple bend writers`);
    }
  }
});
