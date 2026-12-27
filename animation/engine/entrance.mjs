/**
 * The entrance of a scene: a pen follows the real contours of the drawing, long outlines first, then the inner lines,
 * then the details, and the ink floods the solid shapes from their edges. Nothing moves, turns, scales or fades, and
 * there is no WAAPI, filter or second clock. Loads only when an entrance is asked for, and fetches no story. Every
 * failure leaves the static picture in view.
 */

import { IllustrationRun } from "./player.mjs";
import { StageOverlay, fetchJsonCached, fetchTextCached } from "./svg-rig.mjs";
import { clamp01, smooth } from "./timeline.mjs";

export const FORMAT_DURATIONS = { "micro-spot": 300, compact: 380, canvas: 460 };

const NS = "http://www.w3.org/2000/svg";
const SEGMENT = /([MZLHVCSQTA])([^MZLHVCSQTA]*)/gi;
const NUMBER = /-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/gi;
/** Numbers for each step of a command. The last two of a step are its end point. */
const STEP = { H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 };
const round = (v) => Math.round(v * 100) / 100;
let uid = 0;
let active = 0;

/** The subpaths of a path, each with an absolute `M`. Optimized files open later subpaths with a relative `m`. */
export function splitSubpaths(d) {
  const parts = [];
  let part = "";
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  for (const [text, command, args] of d.matchAll(SEGMENT)) {
    const name = command.toUpperCase();
    const relative = command !== name;
    const values = args.match(NUMBER)?.map(Number) ?? [];
    const step = STEP[name] ?? 2;
    let first = step - 1;
    if (name === "M") {
      if (part) parts.push(part.trim());
      startX = x = (relative ? x : 0) + values[0];
      startY = y = (relative ? y : 0) + values[1];
      // Pairs after an `m` are relative lines, and stay so.
      part = `M ${round(x)} ${round(y)}${values.length > 2 ? (relative ? "l" : "L") + values.slice(2).join(" ") : ""}`;
      first = 3;
    } else part += text;
    if (name === "Z") {
      x = startX;
      y = startY;
    }
    for (let i = first; i < values.length; i += step) {
      if (name === "H") x = (relative ? x : 0) + values[i];
      else if (name === "V") y = (relative ? y : 0) + values[i];
      else {
        x = (relative ? x : 0) + values[i - 1];
        y = (relative ? y : 0) + values[i];
      }
    }
  }
  if (part) parts.push(part.trim());
  return parts;
}

/** Control polygon length of one ink contour. Its lines and Bézier curves fit inside one dash, without a layout read. */
export function contourLength(part) {
  let x = 0, y = 0;
  let startX = 0, startY = 0;
  let controlX = 0, controlY = 0;
  let previous = "";
  let length = 0;
  const to = (nextX, nextY) => {
    length += Math.hypot(nextX - x, nextY - y);
    x = nextX;
    y = nextY;
  };
  for (const [, command, args] of part.matchAll(SEGMENT)) {
    const name = command.toUpperCase();
    const relative = command !== name;
    const values = args.match(NUMBER)?.map(Number) ?? [];
    const step = STEP[name] ?? 2;
    if (name === "Z") {
      to(startX, startY);
      previous = name;
    }
    for (let i = 0; i < values.length; i += step) {
      const baseX = relative ? x : 0;
      const baseY = relative ? y : 0;
      if (name === "H") to(baseX + values[i], y);
      else if (name === "V") to(x, baseY + values[i]);
      else if (name === "M" && !i) {
        startX = x = baseX + values[i];
        startY = y = baseY + values[i + 1];
      } else {
        // Optimized files omit the first control of a smooth curve. Reflect the previous one in the joint.
        if ((name === "S" && /[CS]/.test(previous)) || (name === "T" && /[QT]/.test(previous))) {
          to(2 * x - controlX, 2 * y - controlY);
        }
        for (let k = 0; k < step - 2 && name !== "A"; k += 2) to(baseX + values[i + k], baseY + values[i + k + 1]);
        controlX = x;
        controlY = y;
        to(baseX + values[i + step - 2], baseY + values[i + step - 1]);
      }
      previous = name;
    }
  }
  return length;
}

/** Ink box and ink-weighted centre of some islands. */
function measure(islands) {
  const box = [1e9, 1e9, -1e9, -1e9];
  let x = 0;
  let y = 0;
  let ink = 0;
  for (const { bbox, centroid, inkArea } of islands) {
    for (let i = 0; i < 4; i++) box[i] = (i < 2 ? Math.min : Math.max)(box[i], bbox?.[i] ?? centroid[i % 2]);
    x += centroid[0] * inkArea;
    y += centroid[1] * inkArea;
    ink += inkArea;
  }
  return { box, x: x / ink, y: y / ink };
}

/** Give each island to one beat. `override` may name the `anchor`, `hero` and `accents` islands, and a `direction`. */
export function classifyTopology(topology, override = {}) {
  const { islands, width = 1448, height = 1086 } = topology;
  const byId = new Map(islands.map((island) => [island.id, island]));
  const total = islands.reduce((sum, island) => sum + island.inkArea, 0) || 1;
  const share = (island) => island.inkArea / total;
  const rootOf = (island) => {
    while (island.depth > 0 && byId.has(island.enclosingIsland)) island = byId.get(island.enclosingIsland);
    return island;
  };
  const top = islands.filter((island) => !(island.depth > 0)).sort((a, b) => b.inkArea - a.inkArea);
  const major = top.filter((island) => share(island) >= 0.025);
  if (!major.length) major.push(top[0]);
  const mode = major.length > 1 && share(major[1]) >= 0.08 ? "multi-island" : "monolith-sweep";
  const few = top.length - major.length < 3;
  const beat = new Map();

  if (mode === "multi-island") {
    const grounded = ({ bbox, centroid }) => (0.65 * centroid[1]) / height + (0.35 * (bbox[2] - bbox[0])) / width + (bbox[3] > 0.8 * height ? 0.15 : 0);
    const ranked = [...major].sort((a, b) => grounded(b) - grounded(a));
    for (const island of ranked) {
      const low = island === ranked[0] || (grounded(ranked[0]) - grounded(island) <= 0.08 && island.centroid[1] > 0.58 * height);
      beat.set(island.id, low ? "anchor" : "hero");
    }
    if (![...beat.values()].includes("hero")) beat.set(ranked.at(-1).id, "hero");
  } else major.forEach((island, i) => beat.set(island.id, i ? "secondary" : "hero"));
  for (const island of top) if (!beat.has(island.id)) beat.set(island.id, "accents");

  let promoted = 0;
  for (const island of islands) {
    if (!(island.depth > 0)) continue;
    const size = share(island);
    const follows = beat.get(rootOf(island).id);
    let own = follows;
    if (mode === "multi-island") {
      if (few && follows !== "accents" && size >= 0.001 && size < 0.018 && promoted++ < 8) own = "accents";
    } else if (island.depth >= 2 && size >= 0.02) own = "secondary";
    else if (few && island.depth >= 2 && size >= 0.001 && promoted++ < 8) own = "accents";
    beat.set(island.id, own);
  }
  for (const name of ["anchor", "hero", "accents"]) for (const id of override[name] ?? []) if (byId.has(id)) beat.set(id, name);
  if (![...beat.values()].includes("hero")) beat.set(major[0].id, "hero");

  const of = (name) => islands.filter((island) => beat.get(island.id) === name);
  const hero = of("hero");
  const { x } = measure(hero);
  const brushDir = override.direction ?? (x > width * 0.54 ? "ltr" : x < width * 0.46 ? "rtl" : "btt");
  const along = ({ centroid: [cx, cy] }) => (brushDir === "rtl" ? -cx : brushDir === "ttb" ? cy : brushDir === "ltr" ? cx - 0.3 * cy : -cy);
  const loose = of("accents").sort((a, b) => along(a) - along(b));
  const buckets = Math.min(6, loose.length);
  const accents = Array.from({ length: buckets }, (_, i) => loose.slice(Math.round((i * loose.length) / buckets), Math.round(((i + 1) * loose.length) / buckets)));
  return { mode, anchor: of("anchor"), hero, secondary: of("secondary"), accents, brushDir };
}

/** Rises from exactly 0 to exactly 1 and never passes it. */
export const easeSettle = (u) => 1 - (1 - clamp01(u)) ** 3;

function node(tag, attrs, parent) {
  const element = document.createElementNS(NS, tag);
  for (const name in attrs) element.setAttribute(name, attrs[name]);
  parent?.append(element);
  return element;
}

/** Set an attribute when it changed, and take it off when the value is empty. */
function writer(element, name) {
  let last = "";
  return (value) => {
    if (value === last) return;
    last = value;
    if (value) element.setAttribute(name, value);
    else element.removeAttribute(name);
  };
}

/** The `d` of the drawing that the host already shows, or of the lightest file that has it. */
async function drawing(picture, root, name, topology) {
  const svg = /^svg$/i.test(picture?.tagName) ? picture : picture?.querySelector?.("svg");
  const fits = (d) => {
    const parts = d && splitSubpaths(d);
    return parts?.length === topology.subpathCount && { d, parts };
  };
  const ours = [name, undefined].includes(picture?.dataset?.illustration) && svg?.getAttribute("viewBox") === `0 0 ${topology.width} ${topology.height}`;
  const inline = ours && fits(svg.querySelector("path")?.getAttribute("d"));
  if (inline) return inline;
  const use = svg?.querySelector("use");
  const linked = (use?.getAttribute("href") ?? use?.getAttribute("xlink:href"))?.split("#")[0];
  const file = topology.src.replace("artwork/", "");
  let failure;
  for (const url of [linked, `${root}/variants/svg/${file}`, `${root}/artwork/${file}`]) {
    if (!url) continue;
    try {
      const match = fits((await fetchTextCached(url)).match(/\sd="([^"]+)"/)?.[1]);
      if (match) return match;
    } catch (err) {
      failure = err;
    }
  }
  throw failure ?? new Error(`No SVG matches the topology of ${name}`);
}

/** The pen: `[share of the longest contour or units, first u, last u]`. Tiny specks arrive with the fill. */
const PASSES = [[0.35, 0, 0.6], [260, 0.14, 0.7], [90, 0.32, 0.8]];
const FLOOD = [0.5, 0.88];
const LINE = 26;
const SOLID = 230;

/**
 * The stage of one entrance: the drawing, and up to 3 strokes of it that only show inside its own ink.
 * `stage.story` is what an `IllustrationRun` plays. `story` is the loaded story of the scene, if any: only its `format`
 * and `entrance.duration` are read.
 */
export async function buildEntranceStage(storyKey, { baseUrl = ".", picture, story, override } = {}) {
  const name = storyKey.slice(storyKey.indexOf("/") + 1);
  const root = `${baseUrl.replace(/\/$/, "")}/styles/ink-illustration`;
  const topology = await fetchJsonCached(`${root}/animation/topology/${name}.json`);
  if (!topology?.islands?.length) throw new Error(`Invalid topology for ${name}`);
  const { d, parts } = await drawing(picture, root, name, topology);
  const format = story?.format ?? (name.endsWith("-micro") ? "micro-spot" : name.endsWith("-canvas") ? "canvas" : "compact");
  const duration = override?.duration ?? story?.entrance?.duration ?? FORMAT_DURATIONS[format] ?? FORMAT_DURATIONS.compact;
  const { width: W, height: H } = topology;

  const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", "data-rig-story": name, "data-entrance": "" });
  const defs = node("defs", {}, svg);
  const id = `ent${++uid}`;
  node("path", { d, "clip-rule": "evenodd" }, node("clipPath", { id }, defs));
  const fill = node("path", { d, fill: "currentColor", "fill-rule": "evenodd" }, svg);
  const pen = node("g", { fill: "none", stroke: "currentColor", "stroke-linejoin": "round", "clip-path": `url(#${id})` }, svg);
  const showFill = writer(fill, "display");
  const showPen = writer(pen, "display");
  const widen = writer(pen, "stroke-width");

  const lengths = parts.map(contourLength);
  const longest = Math.max(...lengths);
  let above = Infinity;
  const strokes = PASSES.flatMap(([least, from, to]) => {
    const floor = least < 1 ? least * longest : Math.min(least, above);
    const ids = lengths.flatMap((length, i) => length >= floor && length < above ? [i] : []);
    above = floor;
    if (!ids.length) return [];
    const reach = Math.ceil(Math.max(...ids.map((i) => lengths[i])));
    const line = node("path", { "data-ent": "pen", d: ids.map((i) => parts[i]).join(" "), "stroke-dasharray": reach }, pen);
    const offset = writer(line, "stroke-dashoffset");
    return (u) => offset(String(round(reach * (1 - easeSettle((u - from) / (to - from))))));
  });

  const step = (ms) => {
    // Compare on the clock: at 334.4 ms a compact entrance is dry, though 334.4 / 380 rounds down.
    const dry = ms >= duration * FLOOD[1];
    showFill(dry ? "" : "none");
    showPen(dry ? "none" : "");
    if (dry) return;
    const u = ms / duration;
    for (const draw of strokes) draw(u);
    widen(String(round(LINE + (SOLID - LINE) * smooth((u - FLOOD[0]) / (FLOOD[1] - FLOOD[0])))));
  };

  step(0);
  return {
    svg,
    defs,
    actors: new Map(),
    extras: new Map(),
    reveals: new Map(),
    width: W,
    height: H,
    layOver: (...args) => new StageOverlay(svg, ...args),
    story: {
      key: storyKey,
      name,
      duration,
      animate(stage, run) {
        run.tween({
          duration,
          onUpdate: (_u, ms) => step(ms),
        });
      },
    },
  };
}

const later = (fn, ms) => (globalThis.window ?? globalThis).setTimeout(fn, ms);
const cancelLater = (id) => (globalThis.window ?? globalThis).clearTimeout(id);

/** Let a hover or a click finish the entrance quickly, without a cut. */
function handOff(run) {
  run.isEntrance = true;
  run.accelerateFinish = (maxMs = 130) => {
    if (run.state !== "running") run.cancel();
    else run.setRate(Math.max(run.baseRate, (run.duration - run.currentTime) / maxMs));
  };
  run.waitForSettle = (maxMs = 130) =>
    new Promise((resolve) => {
      if (run.state === "finished" || run.state === "cancelled") return resolve();
      // A page that draws no frames must not hold the scene back.
      const timer = later(() => run.cancel(), maxMs + 80);
      run.onDone(() => {
        cancelLater(timer);
        resolve();
      });
    });
  // An entrance has no way back: the pointer leaving must not un-draw it.
  run.release = ({ force } = {}) => force && run.accelerateFinish(100);
}

/**
 * Play the entrance of the scene on a slot, or show it at `seekMs`. Returns the run, or `null` when the rules of the
 * player forbid it, a scene already plays there, or the files cannot be loaded.
 */
export async function playEntrance(player, slot, { seekMs = null, delay = 0, replay = true, duration } = {}) {
  const seek = seekMs !== null;
  if (!player._mayPlay(slot, seek) || (!replay && slot._oiEntered)) return null;
  const current = player.activeRuns.get(slot);
  if (current && !current.isEntrance) return null;
  const pending = player.pendingBuilds.get(slot);
  if (pending && pending.intent !== "entrance" && !seek) return null;
  if (current && seek) {
    current.seek(seekMs);
    return current;
  }
  const storyKey = player._storyKeyOf(slot);
  if (!storyKey || !player._pictureOf(slot)) return null;
  current?.cancel();
  slot._oiEntered = true;

  const token = Symbol("entrance");
  player._setPendingBuild(slot, { token, intent: seek ? "seek" : "entrance" });
  const isCurrent = () => player.pendingBuilds.get(slot)?.token === token;
  if (delay > 0) await new Promise((resolve) => later(resolve, delay));
  if (!isCurrent()) return null;
  let stage;
  try {
    const override = {};
    if (duration) override.duration = duration;
    stage = await buildEntranceStage(storyKey, { baseUrl: player.baseUrl, picture: player._pictureOf(slot), story: player.stories[storyKey], override });
  } catch (err) {
    if (isCurrent()) {
      player._deletePendingBuild(slot);
      console.error(`[open-illustration] No entrance for "${storyKey}":`, err);
    }
    return null;
  }
  if (!isCurrent()) return null;
  player._deletePendingBuild(slot);
  const picture = player._mayPlay(slot, seek) && player._storyKeyOf(slot) === storyKey && player._pictureOf(slot);
  if (!picture) return null;

  const run = new IllustrationRun(slot, picture, stage, stage.story, player.playbackRate);
  if (run._over) return null;
  handOff(run);
  active++;
  player.activeRuns.set(slot, run);
  player._activeSlotSet.add(slot);
  // Unlike a story, an entrance that ends must leave the click pin of the slot alone.
  run.onDone(() => {
    active--;
    player._visibilityPausedSlots.delete(slot);
    if (player.activeRuns.get(slot) === run) {
      player.activeRuns.delete(slot);
      player._activeSlotSet.delete(slot);
    }
  });
  try {
    stage.story.animate(stage, run);
    player._told(run);
    if (seek) run.seek(seekMs);
    else run.start();
  } catch (err) {
    console.error(`[open-illustration] No entrance for "${storyKey}":`, err);
    run.cancel();
  }
  return run._over ? null : run;
}

/** Top to bottom, then left to right, one `staggerMs` apart, at most `maxConcurrent` at a time. The rest stay at rest. */
function cascade(jobs, { staggerMs = 35, maxConcurrent = 8 } = {}) {
  return Promise.all(
    jobs
      .map((job) => [job, job.slot.getBoundingClientRect?.() ?? { top: 0, left: 0 }])
      .sort(([, a], [, b]) => Math.round(a.top / 60) - Math.round(b.top / 60) || a.left - b.left)
      .slice(0, Math.max(0, maxConcurrent - active))
      .map(([job], i) => job.play(Math.min(i * staggerMs, 6 * staggerMs)))
  );
}

/** Slots that came into view in one turn, from any observer, enter as one wave. */
let wave = null;
function enqueue(job) {
  if (!wave) {
    const jobs = (wave = []);
    later(() => {
      wave = null;
      void cascade(jobs);
    }, 0);
  }
  wave.push(job);
}

/** The `entrance` option of `bindHost`: once on `"mount"`, or once when the slot comes into view. */
export function bindEntrance(player, host, slot, storyKey, config, binding) {
  const options = typeof config === "object" ? config : {};
  const mode = typeof config === "string" ? config : options.mode ?? "viewport";
  const job = {
    slot,
    play: (stagger) => playEntrance(player, slot, { replay: false, ...options, delay: (options.delay ?? 0) + stagger }),
  };
  if (mode === "mount" || typeof IntersectionObserver !== "function") return void enqueue(job);
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      enqueue(job);
    },
    { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
  );
  observer.observe(slot);
  binding.cleanup = () => observer.disconnect();
}

/** Play the entrances of `slots`, by default every bound one, as a staggered wave. */
export async function replayEntrances(player, slots = player._boundSlots, options) {
  await cascade(
    [...slots].map((slot) => ({ slot, play: (delay) => playEntrance(player, slot, { delay }) })),
    options
  );
}
