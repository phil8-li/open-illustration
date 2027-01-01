// Open Illustration landing page. The scenes play with the engine that the package ships.
import { announce, initFamily, roll } from "./family-motion.js";

const $ = (selector) => document.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const phone = matchMedia("(max-width: 719px)");
const saves = () => navigator.connection?.saveData === true;
const FILES = "./styles/ink-illustration/variants/svg/";
const OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
/* An animation with a promise. With reduced motion the change is there at once. */
const move = (el, frames, options) => (reduce.matches ? Promise.resolve() : el.animate(frames, options).finished.catch(() => {}));

/* ---------- The player: loaded on the first contact with a drawing ---------- */
let player;
const getPlayer = () =>
  (player ??= import("../animation/lazy.mjs")
    .then(({ createLazyIllustrationPlayer }) => createLazyIllustrationPlayer({ baseUrl: ".", onRun: started }))
    .catch((error) => {
      player = undefined; // The next contact tries again.
      throw error;
    }));

const bindings = new Map(); // slot -> { scene, unbind }
const release = (slot) => { bindings.get(slot)?.unbind(); bindings.delete(slot); };
/* The engine plays a scene while the pointer is on its host, and brings it to rest without a cut.
   Without a host the scene plays only when this file asks for it. */
function bind(engine, slot, scene, host = document.createElement("i")) {
  if (bindings.get(slot)?.scene === scene) return;
  release(slot);
  bindings.set(slot, { scene, unbind: engine.bindHost(host, slot, `ink/${scene}`, { playOnClick: false }) });
}

const live = new Map(); // slot -> the run on it now
function started(run) {
  const { slot } = run;
  live.set(slot, run);
  run.onDone(() => {
    if (live.get(slot) === run) live.delete(slot);
    if (slot.classList.contains("tile-art")) void sharpen(slot);
  });
  if (slot === heroSlot) label(heroRun, "Stop");
  if (slot === dialog?.demoSlot) dialog.follow(run);
}

const label = (button, text) => roll(button.querySelector("[data-label]"), text, 60, 100);
/* A status line is for screen readers. People see it only when a press had no visible effect. */
function say(line, text, shown = false) {
  line.textContent = text;
  line.classList.toggle("is-shown", shown);
}
const whyStill = () => (reduce.matches ? "Reduced motion is on, so the scene stays still" : saves() ? "Data saver is on, so the scene stays still" : "");
const FAILED = "The animation did not load. Press the button to try again";

/* One turn, asked for by this file. Null: the story did not load, or something newer took the slot. */
async function turnOf(slot, scene, host, speed) {
  try {
    const engine = await getPlayer();
    if (speed !== undefined) engine.setPlaybackRate(speed);
    bind(engine, slot, scene, host);
    return await engine.playSlot(slot, { restart: false, releaseAfterHold: true });
  } catch (error) {
    console.warn("[open-illustration] The animation did not load:", error);
    return null;
  }
}

/* ---------- Hero: the drawing wakes on the first contact ---------- */
const hero = $("[data-hero]"), heroSlot = $("#hero-slot"), heroRun = $("#hero-run"), heroStatus = $("#hero-status");
let heroBusy = false;
async function playHero() {
  if (heroBusy || live.has(heroSlot)) return;
  if (whyStill()) return say(heroStatus, whyStill(), true);
  heroBusy = true;
  say(heroStatus, "Loading the animation");
  const run = await turnOf(heroSlot, "chats-canvas");
  heroBusy = false;
  if (!run) return say(heroStatus, FAILED, true);
  say(heroStatus, "Playing the talk through the work scene");
  run.onDone(() => { say(heroStatus, "Scene finished"); label(heroRun, "Play the scene"); });
}
heroRun.addEventListener("click", () => (live.has(heroSlot) ? live.get(heroSlot).release({ force: true }) : playHero()));

const wake = () => {
  for (const type of ["pointerenter", "pointermove", "touchstart"]) hero.removeEventListener(type, wake);
  if (!whyStill()) void playHero();
};
for (const type of ["pointerenter", "pointermove", "touchstart"]) hero.addEventListener(type, wake, { passive: true });

let heroIntent;
heroSlot.addEventListener("pointerenter", ({ pointerType }) => {
  if (pointerType !== "touch" && !whyStill()) heroIntent = setTimeout(playHero, 50);
});
heroSlot.addEventListener("pointerleave", () => clearTimeout(heroIntent));

/* ---------- Zero-CLS hydration after load for the four Hero companions and the two Footer edge hands ---------- */
const isOgCapture = () => document.documentElement.dataset.capture === "og";
function hydratePiece(slot) {
  if (!slot.dataset.src || slot.firstElementChild) return;
  if (getComputedStyle(slot).display === "none") return;
  const img = document.createElement("img");
  img.alt = "";
  img.decoding = "async";
  img.width = 320;
  img.height = 240;
  if (slot.dataset.sizes) img.sizes = slot.dataset.sizes;
  if (slot.dataset.srcset) img.srcset = slot.dataset.srcset;
  img.src = slot.dataset.src;
  slot.append(img);
  const reveal = () => {
    slot.classList.add("is-ready");
    if (slot.tagName === "BUTTON") slot.disabled = false;
  };
  if (isOgCapture()) reveal();
  else img.decode().then(reveal, reveal);
}
function hydrateHeroUniverse() {
  if (saves() && !isOgCapture()) return;
  for (const piece of hero.querySelectorAll(".u-piece[data-src]")) hydratePiece(piece);
}

/* ---------- Drawings: files, and the moment they are visible ---------- */
const sources = new Map();
async function readSvg(file) {
  if (sources.has(file)) return sources.get(file);
  const response = await fetch(FILES + file);
  const text = response.ok ? await response.text() : "";
  // A server can answer a missing file with a page and status 200.
  if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/.test(text)) throw new Error(`Not a drawing: ${file}`);
  sources.set(file, text);
  return text;
}
const NS = "http://www.w3.org/2000/svg";
function drawing(file) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1448 1086");
  svg.setAttribute("aria-hidden", "true");
  svg.append(document.createElementNS(NS, "use"));
  svg.firstChild.setAttribute("href", `${FILES}${file}#ink`);
  return svg;
}
/* <use> has no reliable load event, but its box is empty until the file is there. */
async function drawn(svg, ms, current = () => true) {
  for (const end = performance.now() + ms; current() && performance.now() < end; await nextFrame()) {
    try { if (svg.getBBox().width > 0) return true; } catch { return false; }
  }
  return false;
}
/* A tile starts as a small WebP. After its first turn it becomes the SVG, sharp on every screen. */
async function sharpen(slot) {
  const image = slot.querySelector("img");
  if (!image || slot.children.length > 1) return;
  const svg = drawing(slot.parentElement.dataset.file);
  svg.classList.add("is-waiting");
  slot.append(svg);
  if (!(await drawn(svg, 4000)) || live.has(slot)) return svg.remove(); // A new turn is on. The next end tries again.
  svg.classList.remove("is-waiting");
  image.remove();
}

/* The largest micro WebP is smaller than its tile, so micro scenes change to the SVG when they come into view. */
const micros = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) if (isIntersecting) { micros.unobserve(target); if (!live.has(target)) void sharpen(target); }
});
for (const slot of document.querySelectorAll('#demo-index [data-value$="-micro"] .tile-art')) micros.observe(slot);

/* ---------- Gallery ---------- */
const demo = $("#demo"), index = $("#demo-index"), waveButton = $("#demo-wave");
const tiles = [...index.querySelectorAll("button[data-value]")];
const artOf = (tile) => tile.querySelector(".tile-art");
const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };

/* Hover. The first one loads the player and binds the drawing. From then on the engine listens by itself. */
function hoverPlays(root, selector, slotOf, onIntent) {
  let timer;
  root.addEventListener("pointerover", (event) => {
    const host = event.target.closest(selector);
    if (!host || event.pointerType === "touch" || whyStill() || host.contains(event.relatedTarget)) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (stage.open || dialog?.closing || !host.matches(":hover")) return;
      onIntent?.(host);
      const slot = slotOf(host), scene = host.dataset.value;
      if (!slot.firstElementChild || bindings.get(slot)?.scene === scene) return;
      const engine = await getPlayer().catch(() => null);
      if (!engine || stage.open || dialog?.closing || !host.matches(":hover")) return;
      bind(engine, slot, scene, host);
      host.dispatchEvent(new PointerEvent("pointerenter")); // the engine missed this one
      void engine.playSlot(slot, { restart: false, intent: "hover" });
    }, 50);
  });
  root.addEventListener("pointerdown", () => clearTimeout(timer), { passive: true });
  root.addEventListener("pointerleave", () => clearTimeout(timer));
}
hoverPlays(index, "button[data-value]", artOf, (tile) => readSvg(tile.dataset.file).catch(() => {}));
hoverPlays(hero, ".u-piece[data-interactive]", (el) => el, (el) => el.dataset.file && readSvg(el.dataset.file).catch(() => {}));

/* Play all: the drawings on the screen, in reading order, 110 ms apart. */
let wave = null;
function endWave() {
  if (!wave) return;
  clearTimeout(wave.timer);
  const { runs } = wave;
  wave = null;
  for (const run of runs) run.release({ force: true });
  label(waveButton, "Play all");
}
async function playAll() {
  if (saves()) return announce("Data saver is on, so the drawings stay still");
  const mine = (wave = { runs: new Set(), waiting: 0, timer: 0 });
  const most = phone.matches ? 4 : 8;
  const queue = tiles.filter((tile) => !tile.hidden && onScreen(tile));
  label(waveButton, "Stop");
  try { await getPlayer(); } catch {
    if (wave === mine) { endWave(); announce("The animation did not load. Press Play all to try again"); }
    return;
  }
  const next = async () => {
    if (wave !== mine) return;
    clearTimeout(mine.timer);
    if (!queue.length) return void (mine.runs.size + mine.waiting === 0 && endWave());
    if (mine.runs.size + mine.waiting >= most) return; // The end of a run comes back here.
    const tile = queue.shift();
    mine.timer = setTimeout(next, 110);
    mine.waiting += 1;
    const run = await turnOf(artOf(tile), tile.dataset.value, tile);
    mine.waiting -= 1;
    if (run && wave !== mine) return run.release({ force: true });
    if (run) {
      mine.runs.add(run);
      run.onDone(() => { mine.runs.delete(run); void next(); });
    } else if (!queue.length) void next();
  };
  void next();
}
waveButton.addEventListener("click", () => (wave ? endWave() : playAll()));
function readMotion() {
  waveButton.disabled = reduce.matches;
  if (reduce.matches) endWave();
  waveButton.querySelector("[data-label]").textContent = reduce.matches ? "Reduced motion is on" : "Play all";
}

/* A finger has no hover. When a scroll comes to rest, the drawing nearest the middle plays one turn. */
let rest, inView = null;
addEventListener("scroll", () => {
  clearTimeout(rest);
  if (!matchMedia("(hover: none)").matches || whyStill()) return;
  rest = setTimeout(async () => {
    if (wave || stage.open) return;
    const middle = innerHeight / 2;
    const away = (tile) => { const r = tile.getBoundingClientRect(); return Math.hypot(r.top + r.height / 2 - middle, (r.left + r.width / 2 - innerWidth / 2) / 4); };
    const near = tiles.filter((tile) => !tile.hidden && onScreen(tile)).sort((a, b) => away(a) - away(b))[0];
    if (!near || away(near) > near.offsetHeight) return;
    if (inView && inView !== near) live.get(artOf(inView))?.release({ force: true });
    inView = near;
    await turnOf(artOf(near), near.dataset.value, near);
  }, 400);
}, { passive: true });

/* Surface: one press switches all drawings between white and black. */
const GROUNDS = { paper: "white", night: "night" };
const stage = $("#stage");
function setSurface(value) {
  const night = value === "night";
  const swap = (text) => text.replace(/(\d+w)(?:-dark)?\.webp/g, `$1${night ? "-dark" : ""}.webp`);
  demo.dataset.surface = stage.dataset.surface = value;
  demo.dataset.scheme = stage.dataset.scheme = GROUNDS[value];
  for (const image of index.querySelectorAll(".tile-art img")) {
    // Both, or a screen with two pixels per point keeps the dark ink.
    image.srcset = swap(image.getAttribute("srcset"));
    image.setAttribute("src", swap(image.getAttribute("src")));
  }
  dispatchEvent(new Event("scroll")); // The nav takes the new ground.
}
$("#demo-surface").addEventListener("tabs:change", ({ detail: { value } }) => {
  if (value === demo.dataset.surface) return;
  if (reduce.matches || !document.startViewTransition) return setSurface(value);
  document.documentElement.classList.add("is-washing");
  const wash = document.startViewTransition(async () => {
    setSurface(value);
    const seen = [...index.querySelectorAll(".tile-art img")].filter(onScreen);
    await Promise.race([Promise.all(seen.map((image) => image.decode().catch(() => {}))), wait(400)]);
  });
  wash.ready.catch(() => {});
  wash.finished.finally(() => document.documentElement.classList.remove("is-washing"));
});

/* Filters come from the contexts in the guide of the package. */
const CONTEXTS = { onboarding: ["onboarding"], empty: ["empty"], waiting: ["loading", "error"], "full-page": ["full-page"], micro: ["micro"] };
let guide;
const getGuide = () =>
  (guide ??= fetch("./styles/ink-illustration/guide.json")
    .then((response) => { if (!response.ok) throw new Error(`guide.json: ${response.status}`); return response.json(); })
    .catch((error) => { guide = undefined; throw error; }));
const filterRow = $("#demo-filter");
let filter = "all";
filterRow.addEventListener("tabs:change", async ({ detail: { value } }) => {
  const wanted = (filter = value);
  let scenes;
  try { if (value !== "all") ({ scenes } = await getGuide()); } catch {
    announce("The list of scenes did not load. Choose the filter again to retry");
    return;
  }
  if (filter !== wanted) return;
  endWave();
  // A shorter sheet must not leave the visitor below it.
  const top = demo.getBoundingClientRect().top - $("[data-nav]").offsetHeight;
  if (top < 0) scrollTo({ top: scrollY + top, behavior: "instant" });
  const before = new Map(tiles.filter((tile) => !tile.hidden).map((tile) => [tile, tile.getBoundingClientRect()]));
  for (const tile of tiles) tile.hidden = Boolean(scenes) && !CONTEXTS[value].some((name) => scenes[tile.dataset.value].contexts.includes(name));
  let order = 0;
  for (const tile of tiles) {
    if (tile.hidden || !onScreen(tile)) continue;
    const from = before.get(tile), to = tile.getBoundingClientRect();
    if (!from) { void move(tile, { opacity: [0, 1] }, { duration: 100 }); continue; }
    if (from.left === to.left && from.top === to.top) continue;
    void move(tile, { transform: [`translate(${from.left - to.left}px, ${from.top - to.top}px)`, "none"] }, { duration: 280, delay: Math.min(160, order++ * 12), easing: OUT, fill: "backwards" });
  }
  announce(`${tiles.filter((tile) => !tile.hidden).length} drawings`);
});

/* One line slides between the options of a row. */
function slide(row) {
  const mark = document.createElement("span");
  mark.className = "mark";
  row.append(mark);
  const place = () => {
    const on = row.querySelector('[aria-pressed="true"]');
    if (!on?.offsetWidth) return;
    const words = document.createRange();
    words.selectNodeContents(on);
    const box = words.getBoundingClientRect();
    mark.style.transform = `translateX(${on.offsetLeft + box.left - on.getBoundingClientRect().left}px) scaleX(${box.width / 100})`;
  };
  row.addEventListener("tabs:change", () => {
    place();
    const on = row.querySelector('[aria-pressed="true"]');
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: reduce.matches ? "instant" : "smooth" });
  });
  new ResizeObserver(place).observe(row);
  document.fonts?.ready.then(place);
}

/* No dialog or spring code until the first choice. Share the import across galleries. */
const quietSection = $("#quiet-ink"), last = $("#last-art");
let quiet, dialog, stageLoading;
const stageNotices = new WeakMap();
async function getStage(source) {
  stageLoading ??= import("./stage.js").then(({ initStage }) => {
    dialog = initStage({
      $, FILES, FAILED, OUT, reduce, whyStill, onScreen, move, say, label,
      demo, index, tiles, artOf, hero, heroRun, stage, quietSection, last,
      live, getPlayer, release, turnOf, readSvg, drawing, drawn, endWave,
      get player() { return player; },
      get quiet() { return quiet; },
    });
    return dialog;
  }).catch((error) => {
    stageLoading = undefined;
    console.warn("[open-illustration] Could not load the stage:", error);
  });
  const loaded = await stageLoading;
  if (!source) return; // pointerdown only warms the import
  const line = source.querySelector(".tile-title, .q-spot-title");
  if (line && stageNotices.has(line)) {
    clearTimeout(stageNotices.get(line));
    stageNotices.delete(line);
    line.textContent = source.dataset.title;
  }
  if (loaded) return loaded;
  const message = "Did not load. Press to try again";
  if (!line) return say(heroStatus, message, true);
  announce(message);
  line.textContent = message;
  stageNotices.set(line, setTimeout(() => {
    line.textContent = source.dataset.title;
    stageNotices.delete(line);
  }, 4000));
}
document.addEventListener("pointerdown", (event) => {
  if (!stageLoading && event.target.closest("#demo-index button, [data-quiet], .hero .u-piece[data-interactive]")) void getStage();
}, { passive: true });
async function openInk(tile, origin) {
  (await getStage(origin ?? tile))?.choose(tile, 1, origin);
}
index.addEventListener("click", (event) => {
  const tile = event.target.closest("button[data-value]");
  if (tile) void openInk(tile);
});
hero.addEventListener("click", (event) => {
  const piece = event.target.closest(".u-piece[data-interactive]");
  if (!piece || !piece.firstElementChild) return;
  const tile = tiles.find((t) => t.dataset.value === piece.dataset.value);
  if (tile) {
    release(piece);
    void openInk(tile, piece);
  }
});

/* ---------- Footer: when the page has lifted off, the scene in the middle plays one turn ---------- */
const footer = $("#footer");
hoverPlays($("#footer-stage"), ".figure, .u-piece[data-interactive]", (el) => el);

function initFooterHydration() {
  const pieces = [...footer.querySelectorAll(".u-piece[data-src]")];
  if (!pieces.length) return;
  let done = false;
  const loadAll = () => {
    if (done || saves()) return;
    done = true;
    io?.disconnect();
    for (const piece of pieces) hydratePiece(piece);
  };
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) loadAll();
      }, { rootMargin: "800px 0px" })
    : null;
  if (footer.getBoundingClientRect().top < innerHeight + 800 || footer.classList.contains("is-under")) {
    loadAll();
  } else if (io) {
    io.observe(footer);
  } else {
    loadAll();
  }
  addEventListener("resize", () => {
    if (done) for (const piece of pieces) hydratePiece(piece);
    else if (footer.classList.contains("is-under")) loadAll();
  }, { passive: true });
}

/* Start observing only after a real scroll: the next section can touch the viewport on load. */
function onContact(selector, init, margin) {
  const sections = document.querySelectorAll(selector);
  if (!sections.length) return;
  let loading, near, ready;
  const load = () => loading ??= init().then(() => {
    ready = true;
    near?.disconnect();
    for (const section of sections) {
      section.removeAttribute("data-load-error");
      section.querySelector("[data-load-notice]")?.remove();
    }
  }).catch((error) => {
    loading = undefined;
    const message = "This section did not load. Return to it to retry";
    announce(message);
    for (const section of sections) {
      if (section.hasAttribute("data-load-error")) continue;
      section.setAttribute("data-load-error", "");
      const line = document.createElement("p");
      line.className = "say is-shown";
      line.setAttribute("data-load-notice", "");
      line.textContent = message;
      (section.querySelector(".story-copy, .q-head-copy") ?? section).append(line);
    }
    console.warn(`[open-illustration] Could not load ${selector}:`, error);
  });
  for (const section of sections) {
    for (const type of ["pointerover", "pointerdown", "focusin"]) section.addEventListener(type, load);
  }
  const checkHash = () => {
    if (document.getElementById(location.hash.slice(1))?.closest(selector)) void load();
  };
  addEventListener("hashchange", checkHash);
  checkHash();
  return () => {
    if (ready) return;
    // Keep observing after a failed import so returning to a section retries it.
    near = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void load();
    }, { rootMargin: margin ?? "-1px 0px" });
    for (const section of sections) near.observe(section);
    if (!margin) void load();
  };
}
const watchQuiet = onContact("#quiet-ink", async () => {
  const { initQuiet } = await import("./quiet.js");
  quiet = initQuiet({
    $, NS, GROUNDS, FAILED, reduce, saves, whyStill, onScreen, slide, say, label,
    quietSection, stage, getStage,
  });
}, "640px 0px");
const watchChapters = onContact("[data-story]", () => import("./chapters.js").then((m) => m.initChapters?.()));
function firstScroll() {
  if (scrollY <= 0) return;
  removeEventListener("scroll", firstScroll);
  watchChapters?.();
  watchQuiet?.();
}
addEventListener("scroll", firstScroll, { passive: true });
firstScroll();

/* ---------- Start ---------- */
initFamily();
// After initFamily(), so the scroll script has written --foot when this one reads it.
let greeted = "";
addEventListener("scroll", () => requestAnimationFrame(() => {
  const scene = last.dataset.value;
  if (greeted === scene || scrollY <= 0 || whyStill() || Number(footer.style.getPropertyValue("--foot")) < 0.92) return;
  greeted = scene;
  void turnOf(last, scene, last);
}), { passive: true });
for (const row of [filterRow, $("#demo-rate")]) slide(row);
for (const button of [heroRun, waveButton, ...tiles, ...document.querySelectorAll("#demo .bar button")]) button.disabled = false;
readMotion();
reduce.addEventListener("change", readMotion);
// The copy button of the footer works before the visitor opens a scene.
const ready = () =>
  readSvg("chats-canvas-v2.svg")
    .then((text) => {
      if ($("#footer-source").textContent) return; // a scene was faster
      $("#footer-source").textContent = text;
      $("#footer-run").disabled = false;
    })
    .catch(() => {});
window.__oiReady = true;

/* ---------- Counting & post-load universe hydration. It does nothing without a site code. ---------- */
const track = () => {
  setTimeout(() => {
    hydrateHeroUniverse();
    initFooterHydration();
  }, 0);
  void ready();
  void getGuide().catch(() => {}); // so the first filter answers at once
  return import("./track.js").then((module) => module.initTracking?.()).catch(() => {});
};
if (isOgCapture()) hydrateHeroUniverse();
if (document.readyState === "complete") track();
else addEventListener("load", track, { once: true });
addEventListener("resize", () => {
  if (document.readyState === "complete") hydrateHeroUniverse();
}, { passive: true });
