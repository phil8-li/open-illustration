/**
 * The entrance of a scene: the anchor lands, the hero arcs in, then the accents flick, and the drawing is left exactly
 * as it rests. Ink is never scaled, and there is no WAAPI, filter or second clock. Loads only when an entrance is asked
 * for, and fetches no story. Every failure leaves the static picture in view.
 */

import { IllustrationRun } from "./player.mjs";
import { StageOverlay, fetchJsonCached, fetchTextCached } from "./svg-rig.mjs";
import { clamp01, smooth } from "./timeline.mjs";

export const FORMAT_DURATIONS = { "micro-spot": 520, compact: 740, canvas: 940 };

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

const outQuart = (u) => 1 - (1 - u) ** 4;
const brush = (u) => 0.25 * u + 0.75 * (1 - (1 - u) ** 2.6);

/** A damped spring that is exactly 0 at 0 and 1 at 1, with one small overshoot on the way. */
export function easeSettle(b) {
  if (b <= 0) return 0;
  if (b >= 1) return 1;
  const raw = 1 - Math.exp(-3.7 * b) * (Math.cos(4.4 * b) + 0.84 * Math.sin(4.4 * b));
  return raw + (1 - raw) * smooth((b - 0.88) / 0.12);
}

/** The part of `box` that a slanted brush has passed at progress `p`. */
function swept([x0, y0, x1, y1], direction, p) {
  const flat = direction === "ltr" || direction === "rtl";
  const back = direction === "rtl" || direction === "btt";
  const [from, to, side0, side1] = flat ? [x0 - 4, x1 + 4, y0 - 4, y1 + 4] : [y0 - 4, y1 + 4, x0 - 4, x1 + 4];
  const slant = (side1 - side0) / 8;
  const edge = -slant + p * (to - from + 2 * slant);
  return [[-slant - 4, side0], [edge + slant, side0], [edge - slant, side1], [-slant - 4, side1]]
    .map(([a, c]) => {
      const along = round(back ? to - a : from + a);
      return flat ? `${along},${c}` : `${c},${along}`;
    })
    .join(" ");
}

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

const pose = (x, y, turn = 0, [px, py] = [0, 0]) => {
  const [a, b, c] = [round(x), round(y), round(turn)];
  return (a || b ? `translate(${a} ${b})` : "") + (c ? `rotate(${c} ${px} ${py})` : "");
};

/** The `d` of the drawing that the host already shows, or of the lightest file that has it. */
async function drawing(picture, root, name, topology) {
  const svg = /^svg$/i.test(picture?.tagName) ? picture : picture?.querySelector?.("svg");
  const fits = (d) => {
    const parts = d && splitSubpaths(d);
    return parts?.length === topology.subpathCount && parts;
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
      const parts = fits((await fetchTextCached(url)).match(/\sd="([^"]+)"/)?.[1]);
      if (parts) return parts;
    } catch (err) {
      failure = err;
    }
  }
  throw failure ?? new Error(`No SVG matches the topology of ${name}`);
}

/**
 * The stage of one entrance, with at most 10 animated groups. `stage.story` is what an `IllustrationRun` plays.
 * `story` is the loaded story of the scene, if any: only its `format` and `entrance` are read.
 */
export async function buildEntranceStage(storyKey, { baseUrl = ".", picture, story, override } = {}) {
  const name = storyKey.slice(storyKey.indexOf("/") + 1);
  const root = `${baseUrl.replace(/\/$/, "")}/styles/ink-illustration`;
  const topology = await fetchJsonCached(`${root}/animation/topology/${name}.json`);
  if (!topology?.islands?.length) throw new Error(`Invalid topology for ${name}`);
  const parts = await drawing(picture, root, name, topology);
  const options = { ...story?.entrance, ...override };
  const format = story?.format ?? (name.endsWith("-micro") ? "micro-spot" : name.endsWith("-canvas") ? "canvas" : "compact");
  const duration = options.duration ?? FORMAT_DURATIONS[format] ?? FORMAT_DURATIONS.compact;
  const size = format === "micro-spot" ? 0 : format === "canvas" ? 1 : 0.5;
  const travel = 12 + 8 * size;
  const tilt = 2 + 1.2 * size;
  const { width: W, height: H } = topology;
  const plan = classifyTopology(topology, options);
  const { mode, brushDir } = plan;

  const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", "data-rig-story": name, "data-entrance": "" });
  const defs = node("defs", {}, svg);
  const ink = node("g", { fill: "currentColor" }, svg);
  const steps = []; // (u, ms) => void

  const clipFor = (box) => {
    const id = `ent${++uid}`;
    const shape = node("polygon", {}, node("clipPath", { id }, defs));
    return { id, box, set: writer(shape, "points") };
  };
  const group = (beat, islands, clip) => {
    const outer = node("g", { "data-ent": beat }, ink);
    const d = islands.flatMap((island) => island.subpaths.map((i) => parts[i])).join(" ");
    node("path", { "fill-rule": "evenodd", "clip-path": `url(#${clip.id})`, d }, outer);
    return writer(outer, "transform");
  };

  const { box, x } = measure(plan.hero);
  const pivot = [round((box[0] + box[2]) / 2), round(box[3])];
  const ground = plan.anchor.length ? measure(plan.anchor).box : box;

  if (options.shadow !== false) {
    const shadow = node("g", { fill: "none", stroke: "currentColor", "stroke-width": 7, "stroke-linecap": "round" }, ink);
    const half = 0.275 * (ground[2] - ground[0]);
    const middle = (ground[0] + ground[2]) / 2;
    for (let i = 0; i < 3; i++) {
      const reach = half * (1 - 0.25 * i);
      node("path", { d: `M ${round(middle - reach + 12 * i)} ${round(ground[3] + 10 + 14 * i)}q ${round(reach)} 5 ${round(2 * reach)} 0` }, shadow);
    }
    const show = writer(shadow, "opacity");
    shadow.setAttribute("opacity", "0");
    steps.push((u) => show(String(round(0.22 * smooth((u - 0.08) / 0.12) * (1 - smooth((u - 0.32) / 0.4))))));
  }

  if (plan.anchor.length) {
    const clip = clipFor(ground);
    const move = group("anchor", plan.anchor, clip);
    steps.push((u) => {
      const b = clamp01(u / 0.35);
      clip.set(swept(clip.box, brushDir, brush(b)));
      move(pose(0, (4 + 3 * size) * (1 - outQuart(b))));
    });
  }

  // The secondary ink shares the brush of the hero, so the brush covers both.
  const body = measure([...plan.hero, ...plan.secondary]).box;
  const clip = clipFor(body);
  const hero = group("hero", plan.hero, clip);
  const side = x < W / 2 ? 1 : -1;
  const arc = options.heroArc ?? {};
  const at = (u) => {
    const b = clamp01((u - 0.18) / 0.57);
    const left = 1 - easeSettle(b);
    return pose(
      (arc.dx ?? -side * travel * 0.6) * left + side * 4 * 4 * b * (1 - b),
      (arc.dy ?? travel * 0.8) * left,
      (arc.tilt ?? -side * tilt) * left,
      arc.pivot ?? pivot
    );
  };
  // One contour is one body: the brush first unrolls its base, then the rest while it arrives.
  const sweep =
    mode === "multi-island"
      ? (u) => swept(body, brushDir, brush(clamp01((u - 0.18) / 0.33)))
      : (u) => swept(body, options.direction ?? "btt", 0.36 * brush(clamp01(u / 0.35)) + 0.64 * brush(clamp01((u - 0.18) / 0.44)));
  steps.push((u) => {
    clip.set(sweep(u));
    hero(at(u));
  });

  if (plan.secondary.length) {
    const move = group("secondary", plan.secondary, clip);
    steps.push((u) => {
      const late = u - 65 / duration;
      move(at(late) + pose(0, (5 + 3 * size) * (1 - easeSettle(clamp01((late - 0.18) / 0.57)))));
    });
  }

  const gap = Math.min(80 / duration, 0.2 / Math.max(1, plan.accents.length - 1));
  plan.accents.forEach((islands, i) => {
    const { box: own, x: cx, y: cy } = measure(islands);
    const flick = clipFor(own);
    const move = group("accent", islands, flick);
    const start = 0.58 + i * gap;
    const span = Math.min(170 / duration, 0.98 - start);
    const axis = own[2] - own[0] > own[3] - own[1] ? (cx < W / 2 ? "rtl" : "ltr") : "btt";
    const away = Math.hypot(cx - W / 2, cy - H / 2) || 1;
    const dx = ((cx - W / 2) / away) * 6;
    const dy = ((cy - H / 2) / away) * 6;
    steps.push((u) => {
      const b = clamp01((u - start) / span);
      const left = 1 - outQuart(b);
      flick.set(swept(flick.box, axis, brush(b)));
      move(pose(dx * left, dy * left, (i % 2 ? -2.6 : 2.6) * left, [round(cx), round(cy)]));
    });
  });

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
          onUpdate(_u, ms) {
            for (const step of steps) step(ms / duration, ms);
          },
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
export async function playEntrance(player, slot, { seekMs = null, delay = 0, replay = true, duration, direction } = {}) {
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
    if (direction) override.direction = direction;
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
function cascade(jobs, { staggerMs = 65, maxConcurrent = 8 } = {}) {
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
