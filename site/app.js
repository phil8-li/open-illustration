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
  if (slot === demoSlot) follow(run);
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
      if (stage.open || closing || !host.matches(":hover")) return;
      onIntent?.(host);
      const slot = slotOf(host), scene = host.dataset.value;
      if (!slot.firstElementChild || bindings.get(slot)?.scene === scene) return;
      const engine = await getPlayer().catch(() => null);
      if (!engine || stage.open || closing || !host.matches(":hover")) return;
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

/* ---------- Stage: one drawing on the whole screen ---------- */
const preview = $("#demo-preview"), demoSlot = $("#demo-slot"), status = $("#demo-status");
const playButton = $("#demo-play"), scrub = $("#demo-scrub"), time = $("#demo-time");
let shown = tiles.find((tile) => tile.getAttribute("aria-pressed") === "true");
let wanted = shown; // the newest choice, also while its file loads
let activeSet = "ink"; // "ink" or "quiet"
let quietShown = null;
let quietStageMount = null;
let quietStageTimer = 0;
let asked = 0, turn = 0, rate = 1, closing = false, seekTo = null, resume = false;

function showTime(ms, all) {
  scrub.max = all;
  scrub.value = ms;
  scrub.parentElement.style.setProperty("--p", (ms / all).toFixed(4));
  time.textContent = `${(ms / 1000).toFixed(2)} / ${(all / 1000).toFixed(2)} s`;
}
const lengthOf = (tile) => parseFloat(tile.dataset.size.split(", ")[1]) * 1000;
function setPlaying(on) {
  const key = `${activeSet}:${on}`;
  if (playButton.dataset.on === key) return;
  playButton.dataset.on = key;
  label(playButton, activeSet === "quiet" ? (on ? "Stop" : "Play") : (on ? "Pause" : "Play"));
}
function follow(run) {
  run.onTime((ms, all, state) => {
    showTime(ms, all);
    setPlaying(state === "running" || (state === "seeking" && resume));
  });
  run.onDone(() => {
    if (live.has(demoSlot)) return;
    setPlaying(false);
    if (shown) showTime(0, lengthOf(shown));
  });
}
async function playStage() {
  if (whyStill()) return say(status, whyStill(), true);
  const mine = ++turn;
  const run = await turnOf(demoSlot, shown.dataset.value, undefined, rate);
  if (mine !== turn) return;
  if (!run) return say(status, FAILED, true);
  if (seekTo !== null) { run.seek(seekTo); if (resume) run.resume(); }
  seekTo = null;
}
function stopQuietStage() {
  clearTimeout(quietStageTimer);
  quietStageTimer = 0;
  if (quietStageMount) {
    quietStageMount.detach();
    quietStageMount = null;
  }
}

playButton.addEventListener("click", () => {
  if (activeSet === "quiet") {
    if (quietStageMount) {
      quietStageMount.exit();
      quietStageMount = null;
      setPlaying(false);
    } else if (quietShown) {
      void playQuietStage(quietShown);
    }
    return;
  }
  const run = live.get(demoSlot);
  if (run?.state === "running") run.pause();
  else if (run) run.resume();
  else void playStage();
});
/* The drawing follows the finger. Afterwards it goes on only if it was playing. */
scrub.addEventListener("input", () => {
  const run = live.get(demoSlot), ms = Number(scrub.value);
  scrub.setAttribute("aria-valuetext", `${(ms / 1000).toFixed(1)} of ${(scrub.max / 1000).toFixed(1)} seconds`);
  if (run) {
    if (run.state !== "seeking") resume = run.state === "running";
    return run.seek(ms);
  }
  showTime(ms, Number(scrub.max));
  if (seekTo === null) { resume = false; seekTo = ms; void playStage(); } else seekTo = ms;
});
scrub.addEventListener("change", () => { if (resume) live.get(demoSlot)?.resume(); resume = false; });
$("#demo-rate").addEventListener("tabs:change", async ({ detail }) => {
  rate = Number(detail.value);
  (await getPlayer().catch(() => null))?.setPlaybackRate(rate);
});

/* Lowest ink of each scene in its box of 1086 units, measured in Chrome. It puts every scene on the line in the footer. */
const FLOOR = { "add-link-micro": 923, "add-note-micro": 930, "all-done": 992, artifacts: 963, automations: 943, "automations-canvas": 985, chats: 907, "chats-canvas": 978, collaboration: 903, context: 905, "document-writing": 1009, empty: 914, "first-project": 942, "first-project-micro": 922, "invite-micro": 1004, "legal-work": 1010, "load-error": 911, "load-error-micro": 805, loading: 969, "loading-micro": 945, memory: 970, "missing-page": 976, "note-taking": 1010, notifications: 942, "notifications-canvas": 967, offline: 826, "offline-micro": 888, recents: 970, "recents-canvas": 929, search: 1051, share: 949, "sign-in": 970, team: 961, welcome: 970, "welcome-canvas": 952 };
const last = $("#last-art");
const fileOf = new Map(tiles.map((t) => [t.dataset.value, t.dataset.file]));
const footerCast = [...document.querySelectorAll("#footer-stage :is(.figure, .u-piece)[data-value]:not(#last-art)")].map((el) => ({
  el,
  base: el.dataset.value,
  fallback: el.dataset.fallback || "sign-in",
  hasFloor: el.style.getPropertyValue("--floor") !== "",
}));

/* The footer ensemble keeps the last scene in the middle, and never shows it twice across all 7 slots. */
function takeAlong(tile, text) {
  const { value, file, about } = tile.dataset;
  release(last);
  last.dataset.scene = last.dataset.value = value;
  last.style.setProperty("--floor", FLOOR[value]);
  last.setAttribute("aria-label", about);
  last.querySelector("use").setAttribute("href", `${FILES}${file}#ink`);
  for (const item of footerCast) {
    const { el, base, fallback, hasFloor } = item;
    const name = base === value ? fallback : base;
    if (el.dataset.value === name) continue;
    release(el);
    const old = el.dataset.value;
    const swap = (s) => (s ? s.replaceAll(`/${old}-`, `/${name}-`) : s);
    if (el.dataset.src) el.dataset.src = swap(el.dataset.src);
    if (el.dataset.srcset) el.dataset.srcset = swap(el.dataset.srcset);
    const img = el.querySelector("img");
    if (img) {
      if (img.hasAttribute("srcset")) img.srcset = swap(img.getAttribute("srcset"));
      if (img.hasAttribute("src")) img.setAttribute("src", swap(img.getAttribute("src")));
    }
    el.dataset.value = name;
    if (fileOf.has(name)) el.dataset.file = fileOf.get(name);
    if (hasFloor) el.style.setProperty("--floor", FLOOR[name]);
  }
  $("#footer-source").textContent = text;
  const copy = $("#footer-run");
  copy.style.minWidth = "";
  copy.querySelector("span").textContent = `Copy ${value.replaceAll("-", " ")} SVG`;
  copy.disabled = false;
}

/* Everything that names the scene changes in one task. */
function commit(tile, text) {
  const { value, file, title, about, size } = tile.dataset;
  activeSet = "ink";
  quietShown = null;
  stopQuietStage();
  stage.dataset.set = "ink";
  stage.dataset.surface = demo.dataset.surface;
  stage.dataset.scheme = demo.dataset.scheme;
  turn += 1;
  seekTo = null;
  release(demoSlot); // before the drawing changes under the animation
  if (demoSlot.firstChild && !demoSlot.hasAttribute("data-spot")) demoSlot.querySelector("use")?.setAttribute("href", `${FILES}${file}#ink`);
  else demoSlot.replaceChildren(drawing(file));
  demoSlot.removeAttribute("data-spot");
  demoSlot.toggleAttribute("data-micro", value.endsWith("-micro"));
  $("#stage-note").textContent = "Drawn for 64px";
  $("#stage-note").hidden = !value.endsWith("-micro");
  for (const el of [scrub.parentElement, time, $("#demo-rate")]) el.hidden = false;
  playButton.hidden = false;
  playButton.disabled = false;
  $("#demo-react").querySelector("[data-copy-label]").textContent = "Copy React";
  demoSlot.setAttribute("aria-label", about);
  shown = tile;
  for (const item of tiles) item.setAttribute("aria-pressed", String(item === tile));
  $("#scene-source").textContent = text;
  $("#stage-title").textContent = title;
  $("#demo-react").dataset.copy = `import { Illustration } from "@phil8-li/open-illustration/react";\n\n<Illustration name="${value}" delivery="mask" label="${about.replace(/\.$/, "")}" />`;
  for (const id of ["#demo-copy", "#demo-react"]) $(id).disabled = false;
  showTime(0, lengthOf(tile));
  setPlaying(false);
  say(status, `${title}. ${size}`);
  if (reduce.matches) {
    // People already see the title. They need only the reason.
    const quiet = document.createElement("span");
    quiet.className = "sr-only";
    quiet.textContent = `${status.textContent}. `;
    status.replaceChildren(quiet, whyStill());
    status.classList.add("is-shown");
  }
  takeAlong(tile, text);
}

let returnEl = null; // non-null only when opened from a Hero companion and not stepped away

/* ---------- Zoom: the drawing in the page is the drawing on the stage. One spring moves the card, the ink, the scrim and the sheet behind ---------- */
const OPEN = { response: 0.5, damping: 0.9 }, CLOSE = { response: 0.36, damping: 0.9 };
const FULL = { l: 0, t: 0, r: 0, b: 0, x: 0, y: 0, k: 1, turn: 0, lift: 1 };
const stageTop = stage.querySelector(".stage-top"), stageBar = stage.querySelector(".stage-bar");
const furniture = [...stage.children, $("#stage-note")].filter((el) => el !== preview);
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const ramp = (a, b, n) => { const t = clamp01((n - a) / (b - a)); return t * t * (3 - 2 * t); };
let pose = null; // where the card is now; null while the stage is closed, or open and at rest
let chrome = 1, leg = null, origin = null, sheet = [];
let arrival = null; // A step must not animate the picture sideways while it is still zooming.

/* A damped spring, t seconds in. Carry each axis's speed separately so even a flick
   away from the tile continues in that direction for a moment before coming home. */
function springAt(t, { response, damping }) {
  const w = (2 * Math.PI) / response, a = damping * w, d = w * Math.sqrt(1 - damping ** 2);
  const e = Math.exp(-a * t), cos = e * Math.cos(d * t), carry = e * Math.sin(d * t) / d;
  return { at: 1 - cos - a * carry, v: w * w * carry, carry, carryRate: cos - a * carry };
}

/* A picture in the page, as a place of the card. Everything is read at rest, so call it with the sheet at full size. */
function placeOf(el) {
  const held = demoSlot.style.transform;
  demoSlot.style.transform = "";
  const a = el.getBoundingClientRect(), b = demoSlot.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(el).transform);
  demoSlot.style.transform = held;
  return {
    l: a.left, t: a.top, r: innerWidth - a.right, b: innerHeight - a.bottom,
    x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2,
    // Undo the extra width of the rotated 4:3 bounding box, keeping the press scale.
    k: (a.width * Math.hypot(m.a, m.b)) / ((Math.abs(m.a) + 0.75 * Math.abs(m.b)) * b.width),
    turn: (Math.atan2(m.b, m.a) * 180) / Math.PI, lift: 0,
  };
}
/* Choose the picture that the card leaves from or goes home to. The sheet is the part of the page that steps back. */
function aim(el) {
  origin?.classList.remove("is-lifted");
  for (const part of sheet) { part.style.scale = part.style.transformOrigin = ""; part.classList.remove("is-behind"); }
  origin = el;
  const quietSheet = quietSection?.querySelector(".sheet");
  sheet = !el ? [] : hero.contains(el) ? [...hero.querySelectorAll(".hero-art, .hero-copy")] : quietSection?.contains(el) && quietSheet ? [quietSheet] : [index];
  if (sheet[0] === index || sheet[0] === quietSheet) sheet[0].style.transformOrigin = `50% ${innerHeight / 2 - sheet[0].getBoundingClientRect().top}px`;
  for (const part of sheet) part.classList.add("is-behind");
}
function show(next) {
  pose = next;
  if (!stage.classList.contains("is-flying")) stage.classList.add("is-flying");
  const { l, t, r, b, x, y, k, turn: angle, lift } = pose;
  const dark = origin && hero.contains(origin); // a white card on the black hero fades in under its own ink
  const round = 28 * ramp(0, 0.12, lift) * (1 - ramp(0.8, 1, lift)); // square in the grid, round in the air, square on the screen
  stage.style.clipPath = `inset(${t.toFixed(2)}px ${r.toFixed(2)}px ${b.toFixed(2)}px ${l.toFixed(2)}px round ${round.toFixed(2)}px)`;
  stage.style.opacity = dark ? ramp(0, 0.1, lift) : "";
  stage.style.setProperty("--lift", clamp01(lift).toFixed(4));
  demoSlot.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${angle.toFixed(3)}deg) scale(${k.toFixed(5)})`;
  for (const part of sheet) part.style.scale = (1 - 0.035 * clamp01(lift)).toFixed(5);
  origin?.classList.toggle("is-lifted", !dark || lift > 0.1);
  for (const el of furniture) el.style.opacity = chrome.toFixed(3);
  stageTop.style.transform = `translateY(${(-10 * (1 - chrome)).toFixed(2)}px)`;
  stageBar.style.transform = `translateY(${(14 * (1 - chrome)).toFixed(2)}px)`;
}
/* The stage at rest carries no inline style, so nothing of the flight can break a layout later. */
function settle() {
  leg?.end(false);
  leg = pose = null;
  chrome = 1;
  aim(null);
  for (const el of [stage, demoSlot, ...furniture]) el.style.clipPath = el.style.opacity = el.style.transform = "";
  stage.style.removeProperty("--lift");
  stage.classList.remove("is-flying");
}
/* True: it has landed. False: something newer took the card, from exactly where it was. */
function fly(to, spring, speed = {}) {
  const from = pose, opening = to === FULL;
  leg?.end(false);
  return new Promise((done) => {
    const mine = (leg = { end: done, speed: {} });
    let last, clock = 0;
    const frame = (now) => {
      if (leg !== mine) return;
      const step = Math.min(40, now - (last ?? now - 1000 / 60)); // a long frame must not turn into a jump
      last = now;
      clock += step;
      const { at, v, carry, carryRate } = springAt(clock / 1000, spring);
      const next = {};
      for (const key in FULL) {
        const distance = to[key] - from[key], initial = speed[key] ?? 0;
        next[key] = from[key] + distance * at + initial * carry;
        mine.speed[key] = distance * v + initial * carryRate;
      }
      // A cancelled pull restores the controls immediately, without first fading them out.
      if (!opening || from.lift > 0 || at > 0.55) {
        chrome += ((opening ? 1 : 0) - chrome) * (1 - Math.exp(-step / (opening ? 70 : 28)));
      }
      if (reduce.matches || (Math.abs(1 - at) < 0.002 && Math.abs(v) < 0.6)) {
        leg = null;
        show(to);
        done(true);
      } else {
        show(next);
        requestAnimationFrame(frame);
      }
    };
    requestAnimationFrame(frame);
  });
}

async function zoomOpen(tile, originEl) {
  const el = originEl ?? artOf(tile);
  stage.showModal();
  playButton.focus({ preventScroll: true });
  // Leave the source visible until the actual stage <use> has ink, even with a cold SVG cache.
  stage.classList.add("is-flying");
  stage.style.opacity = "0";
  const current = () => stage.open && !closing && shown === tile;
  const ready = await drawn(demoSlot.firstChild, 4000, current);
  if (!current()) return;
  stage.style.opacity = "";
  if (!ready) {
    stage.close();
    announce("The drawing did not load. Choose it again to retry");
    return;
  }
  if (reduce.matches) {
    stage.classList.remove("is-flying");
    stage.animate({ opacity: [0, 1] }, 120);
    return;
  }
  const start = placeOf(el);
  aim(el);
  chrome = 0;
  show(start);
  if (await fly(FULL, OPEN)) settle();
}
async function closeStage(speed = leg?.speed ?? {}) {
  if (!stage.open || closing) return;
  closing = true;
  asked += 1;
  turn += 1;
  wanted = shown;
  pull = null;
  release(demoSlot);
  stopQuietStage();
  for (const old of demoSlot.getAnimations()) old.cancel();
  preview.querySelector(".ghost")?.remove();
  const back = returnEl && onScreen(returnEl) ? returnEl : null;
  if (!back) returnEl = null;
  const tile = activeSet === "ink" && !back && shown && !shown.hidden ? shown : null;
  const quietEl = activeSet === "quiet" && !back && quietShown && !quietShown.hidden ? quietShown.querySelector(".q-art, .q-spot-art") : null;
  if (!pose && stage.style.opacity === "0") {
    settle();
    stage.close();
    closing = false;
    return;
  }
  const now = pose ?? FULL;
  aim(null); // the sheet is back at full size for the measure, and this task paints nothing before show()
  const el = back ?? (tile && artOf(tile)) ?? quietEl;
  // A partial tile is still its own destination. Never jump the sheet on a reversal.
  if (tile && !onScreen(el)) tile.scrollIntoView({ block: "nearest", behavior: "instant" });
  if (reduce.matches || !el || el.getBoundingClientRect().width === 0) {
    await stage.animate({ opacity: [getComputedStyle(stage).opacity, 0] }, { duration: 120, fill: "forwards" }).finished.catch(() => {});
  } else {
    const home = placeOf(el);
    aim(el);
    show(now);
    await fly(home, CLOSE, speed);
  }
  settle();
  stage.close();
  closing = false;
}
stage.addEventListener("close", () => {
  if (stage.open) return; // A new choice arrived before the queued close event.
  release(demoSlot);
  stopQuietStage();
  settle();
  for (const el of [stage, demoSlot]) for (const old of el.getAnimations()) old.cancel();
  player?.then((engine) => engine.setPlaybackRate(1)).catch(() => {});
  const target =
    returnEl && onScreen(returnEl) && !returnEl.disabled
      ? returnEl
      : activeSet === "quiet" && quietShown && !quietShown.hidden
        ? quietShown
        : shown && !shown.hidden
          ? shown
          : heroRun;
  returnEl = null;
  target.focus({ preventScroll: true });
});
stage.addEventListener("cancel", (event) => { event.preventDefault(); void closeStage(); });

/* The old drawing leaves in the direction of travel, and the new one follows. */
async function travel(way, ghost) {
  ghost.classList.add("ghost");
  ghost.removeAttribute("id");
  ghost.removeAttribute("role");
  ghost.setAttribute("aria-hidden", "true");
  preview.append(ghost);
  void move(ghost, { transform: ["none", `translateX(${-24 * way}px)`], opacity: [1, 0] }, { duration: 120, easing: "ease-in", fill: "forwards" }).then(() => ghost.remove());
  await move(demoSlot, { transform: [`translateX(${24 * way}px)`, "none"], opacity: [0, 1] }, { duration: 260, delay: 120, easing: OUT, fill: "backwards" });
}

/* A choice opens the stage, or changes the drawing on it. An old answer never replaces a newer choice. */
async function choose(tile, way = 1, originEl = null) {
  const ask = ++asked;
  wanted = tile;
  const { file, title } = tile.dataset;
  let text;
  try { text = await readSvg(file); } catch {
    if (ask !== asked) return;
    wanted = shown;
    const problem = `${title} did not load. Choose it again to retry`;
    say(status, problem, true);
    if (!stage.open) {
      announce(problem);
      const line = tile.querySelector(".tile-title");
      line.textContent = "Did not load. Press to try again";
      setTimeout(() => { line.textContent = title; }, 4000);
    }
    return;
  }
  // The file is in the cache now. Let <use> draw it once before it is on the stage.
  if (tile !== shown || !demoSlot.firstChild) {
    const probe = drawing(file);
    probe.setAttribute("class", "sr-only");
    document.body.append(probe);
    await drawn(probe, 300);
    setTimeout(() => probe.remove(), 1000);
  }
  if (ask !== asked || closing) return;
  endWave();
  const opened = stage.open;
  const changed = tile !== shown;
  const ghost = opened && changed && demoSlot.cloneNode(true);
  ghost && ghost.querySelector("[data-fx-active]")?.remove();
  ghost && ghost.firstChild?.removeAttribute("style");
  if (!opened) returnEl = originEl;
  else if (changed) returnEl = null;
  commit(tile, text);
  const mine = turn;
  if (!opened) {
    const flight = (arrival = zoomOpen(tile, originEl));
    await flight;
    if (arrival === flight) arrival = null;
  } else if (ghost && !reduce.matches) await travel(way, ghost);
  if (mine !== turn || !stage.open || closing || whyStill()) return;
  void playStage();
}
index.addEventListener("click", (event) => {
  const tile = event.target.closest("button[data-value]");
  if (tile) void choose(tile);
});
hero.addEventListener("click", (event) => {
  const piece = event.target.closest(".u-piece[data-interactive]");
  if (!piece || !piece.firstElementChild) return;
  const tile = tiles.find((t) => t.dataset.value === piece.dataset.value);
  if (tile) {
    release(piece);
    void choose(tile, 1, piece);
  }
});
async function step(way) {
  if (arrival) await arrival;
  if (closing || !stage.open || pose) return;
  if (activeSet === "quiet") {
    const row = quietTiles.filter((tile) => !tile.hidden && !tile.closest("[hidden]"));
    if (!row.length) return;
    const at = row.indexOf(quietShown);
    const next = at < 0 ? (way > 0 ? 0 : row.length - 1) : (at + way + row.length) % row.length;
    void chooseQuiet(row[next], way);
    return;
  }
  const row = tiles.filter((tile) => !tile.hidden);
  if (!row.length) return;
  const at = row.indexOf(wanted);
  const next = at < 0 ? (way > 0 ? 0 : row.length - 1) : (at + way + row.length) % row.length;
  void choose(row[next], way);
}
$("#stage-prev").addEventListener("click", () => step(-1));
$("#stage-next").addEventListener("click", () => step(1));
$("#stage-close").addEventListener("click", () => void closeStage());
stage.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (way && event.target !== scrub) { event.preventDefault(); step(way); }
  if (event.key === " " && !event.target.closest("button, input")) { event.preventDefault(); playButton.click(); }
});
/* A finger that goes sideways steps. A finger that goes down takes the card along, and lets it fly home or spring back. */
let pull = null;
preview.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0 || closing || stage.classList.contains("is-flying") || stage.scrollTop || pull) return;
  preview.setPointerCapture(event.pointerId);
  pull = {
    id: event.pointerId, touch: event.pointerType !== "mouse", x: event.clientX, y: event.clientY,
    way: "", trail: [[event.timeStamp, 0, 0]],
  };
});
preview.addEventListener("pointermove", (event) => {
  if (!pull || event.pointerId !== pull.id) return;
  const dx = event.clientX - pull.x, dy = event.clientY - pull.y;
  if (!pull.way) {
    if (Math.hypot(dx, dy) < 8) return;
    pull.way = dy > Math.abs(dx) ? "down" : "side";
    if (pull.way === "down" && !reduce.matches) {
      for (const old of demoSlot.getAnimations()) old.cancel();
      preview.querySelector(".ghost")?.remove();
      const b = demoSlot.getBoundingClientRect();
      pull.cx = b.left + b.width / 2;
      pull.cy = b.top + b.height / 2;
      const back = returnEl && onScreen(returnEl)
        ? returnEl
        : activeSet === "quiet" && quietShown && !quietShown.hidden
          ? quietShown.querySelector(".q-art, .q-spot-art")
          : shown && !shown.hidden
            ? artOf(shown)
            : null;
      aim(back);
    }
  }
  if (pull.way !== "down") return;
  // Keep only the recent samples, including one just outside the velocity window.
  while (pull.trail.length > 1 && event.timeStamp - pull.trail[1][0] >= 80) pull.trail.shift();
  pull.trail.push([event.timeStamp, dx, dy]);
  if (reduce.matches || pull.cx === undefined) return;
  const far = dy > 0 ? dy : dy / (1 - dy / 90); // up is a rubber band
  const part = clamp01(far / (innerHeight * 0.6)), k = 1 - 0.18 * part, gx = pull.x, gy = pull.y;
  chrome = 1 - ramp(0, 0.3, part);
  show({
    l: gx * (1 - k) + dx, r: (innerWidth - gx) * (1 - k) - dx, t: gy * (1 - k) + far, b: (innerHeight - gy) * (1 - k) - far,
    x: (gx - pull.cx) * (1 - k) + dx, y: (gy - pull.cy) * (1 - k) + far, k, turn: 0, lift: 1 - 0.4 * ramp(0, 0.7, part),
  });
});
async function drop(event) {
  if (!pull || event.pointerId !== pull.id) return;
  const { way, trail, touch, x, y } = pull, dx = event.clientX - x, dy = event.clientY - y;
  pull = null;
  const released = event.type === "pointerup";
  if (way === "side" && released && touch && Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  if (way !== "down") return;
  // A finger that rests before it lets go has no speed. Cancellation always returns the card.
  const [t0, x0, y0] = trail.findLast(([at]) => event.timeStamp - at >= 80) ?? trail[0];
  const ms = Math.max(8, event.timeStamp - t0);
  const velocity = (distance) => released ? Math.max(-3000, Math.min(3000, 1000 * distance / ms)) : 0;
  const vx = velocity(dx - x0), vy = velocity(dy - y0);
  const speed = { l: vx, r: -vx, t: vy, b: -vy, x: vx, y: vy };
  if (released && (dy > 96 || vy > 450)) return void closeStage(speed);
  if (pose && (reduce.matches || await fly(FULL, OPEN, speed))) settle();
}
preview.addEventListener("pointerup", drop);
preview.addEventListener("pointercancel", drop);
preview.addEventListener("lostpointercapture", (event) => { if (event.target === preview) void drop(event); });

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

/* ---------- Quiet Ink: lazy currentColor hydration, interruptible one-shot motion, and stage view ---------- */
const quietSection = $("#quiet-ink");
const quietFilter = $("#quiet-filter");
const quietSurface = $("#quiet-surface");
const quietWaveBtn = $("#quiet-wave");
const quietSpotsWrap = $("#quiet-spots-wrap");
const quietTiles = quietSection ? [...quietSection.querySelectorAll("button[data-quiet]")] : [];
const quietVisualTiles = quietTiles.filter((t) => t.dataset.kind !== "spot");
const quietSvgCache = new Map();
const quietMotionCache = new Map();
const quietLive = new Map(); // tile -> { mount, timer }
let interruptibleMod;

const getInterruptible = () =>
  (interruptibleMod ??= import("../animation/engine/interruptible.mjs").catch((err) => {
    interruptibleMod = undefined;
    throw err;
  }));

async function readQuietSvg(url) {
  if (quietSvgCache.has(url)) return quietSvgCache.get(url);
  const res = await fetch(url);
  const text = res.ok ? await res.text() : "";
  if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/.test(text)) throw new Error(`Not a drawing: ${url}`);
  quietSvgCache.set(url, text);
  return text;
}

async function readQuietMotion(url) {
  if (quietMotionCache.has(url)) return quietMotionCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`motion: ${res.status}`);
  const data = await res.json();
  quietMotionCache.set(url, data);
  return data;
}

function makeQuietSvg(url, isSpot) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", isSpot ? "0 0 1086 1086" : "0 0 1448 1086");
  svg.setAttribute("aria-hidden", "true");
  const g = document.createElementNS(NS, "g");
  g.setAttribute("fill", "currentColor");
  const use = document.createElementNS(NS, "use");
  use.setAttribute("href", `${url}#ink`);
  g.append(use);
  svg.append(g);
  return svg;
}

function hydrateQuietArt(slot) {
  if (!slot || slot.firstElementChild || !slot.dataset.svg) return;
  const isSpot = slot.classList.contains("q-spot-art");
  slot.append(makeQuietSvg(slot.dataset.svg, isSpot));
}

function stopQuietTile(tile, { exit = false } = {}) {
  const active = quietLive.get(tile);
  if (!active) return;
  clearTimeout(active.timer);
  quietLive.delete(tile);
  if (exit) active.mount.exit();
  else active.mount.detach();
}

async function playQuietTile(tile) {
  if (whyStill() || !tile.dataset.motion) return null;
  const art = tile.querySelector(".q-art");
  hydrateQuietArt(art);
  const svg = art?.querySelector("svg");
  const base = svg?.firstElementChild;
  if (!svg || !base) return null;
  stopQuietTile(tile);
  try {
    const [{ createInterruptibleStory }, motion] = await Promise.all([
      getInterruptible(),
      readQuietMotion(tile.dataset.motion),
    ]);
    if (!svg.isConnected || stage.open) return null;
    const opts = { reducedMotion: reduce.matches };
    if (tile.dataset.exclusive) opts.exclusiveGroup = tile.dataset.exclusive;
    const story = createInterruptibleStory(motion, opts);
    const mount = story.mount(svg, base);
    const timer = setTimeout(() => {
      if (quietLive.get(tile)?.mount === mount) {
        quietLive.delete(tile);
        mount.detach();
      }
    }, motion.durationMs + 250);
    quietLive.set(tile, { mount, timer });
    return { mount, durationMs: motion.durationMs };
  } catch (err) {
    console.warn("[open-illustration] Quiet Ink motion did not load:", err);
    return null;
  }
}

async function playQuietStage(tile) {
  if (whyStill() || !tile?.dataset.motion) return;
  stopQuietStage();
  const svg = demoSlot.querySelector("svg");
  const base = svg?.firstElementChild;
  if (!svg || !base) return;
  try {
    const [{ createInterruptibleStory }, motion] = await Promise.all([
      getInterruptible(),
      readQuietMotion(tile.dataset.motion),
    ]);
    if (activeSet !== "quiet" || quietShown !== tile || !stage.open || closing) return;
    const story = createInterruptibleStory(motion, { reducedMotion: reduce.matches });
    quietStageMount = story.mount(svg, base);
    setPlaying(true);
    quietStageTimer = setTimeout(() => {
      if (quietStageMount) {
        quietStageMount.detach();
        quietStageMount = null;
        setPlaying(false);
      }
    }, motion.durationMs + 250);
  } catch {
    say(status, FAILED, true);
    setPlaying(false);
  }
}

async function chooseQuiet(tile, way = 1) {
  const ask = ++asked;
  const { quiet: name, kind, title, about, size, svg: svgUrl, motion: motionUrl } = tile.dataset;
  let text;
  try { text = await readQuietSvg(svgUrl); } catch {
    if (ask !== asked) return;
    say(status, `${title} did not load. Choose it again to retry`, true);
    return;
  }
  if (ask !== asked || closing) return;
  endWave();
  endQuietWave();
  for (const active of [...quietLive.keys()]) stopQuietTile(active);
  const opened = stage.open;
  const changed = activeSet !== "quiet" || quietShown !== tile;
  const ghost = opened && changed && demoSlot.cloneNode(true);
  activeSet = "quiet";
  quietShown = tile;
  returnEl = null;
  stopQuietStage();
  release(demoSlot);
  stage.dataset.set = "quiet";
  stage.dataset.surface = quietSection.dataset.surface;
  stage.dataset.scheme = quietSection.dataset.scheme;
  const isSpot = kind === "spot";
  demoSlot.replaceChildren(makeQuietSvg(svgUrl, isSpot));
  demoSlot.removeAttribute("data-micro");
  demoSlot.toggleAttribute("data-spot", isSpot);
  $("#stage-note").textContent = "Drawn for 40px · still list spot";
  $("#stage-note").hidden = !isSpot;
  demoSlot.setAttribute("aria-label", about || title);
  $("#scene-source").textContent = text;
  $("#stage-title").textContent = title;
  $("#demo-react").querySelector("[data-copy-label]").textContent = "Copy HTML";
  $("#demo-react").dataset.copy = isSpot
    ? `<span class="oi-list-spot" data-size="list-spot" role="img" aria-label="${title}" style="display:inline-block;width:40px;height:40px;background-color:currentColor;-webkit-mask:url(&quot;/quiet-ink/spot/${name}.svg&quot;) center/contain no-repeat;mask:url(&quot;/quiet-ink/spot/${name}.svg&quot;) center/contain no-repeat"></span>`
    : `<svg viewBox="0 0 1448 1086" width="${kind === "sheet" ? 176 : 220}" height="${kind === "sheet" ? 132 : 165}" role="img" aria-label="${title}" style="color:currentColor"><use href="/quiet-ink/${svgUrl.replace("./styles/quiet-ink/", "")}#ink"/></svg>`;
  for (const id of ["#demo-copy", "#demo-react"]) $(id).disabled = false;
  for (const el of [scrub.parentElement, time, $("#demo-rate")]) el.hidden = true;
  playButton.hidden = !motionUrl;
  playButton.disabled = !motionUrl || reduce.matches;
  setPlaying(false);
  say(status, `${title}. ${size}`);
  if (!opened) {
    const originSlot = tile.querySelector(".q-art, .q-spot-art");
    hydrateQuietArt(originSlot);
    stage.showModal();
    (playButton.hidden ? $("#demo-copy") : playButton).focus({ preventScroll: true });
    if (!reduce.matches && originSlot && originSlot.getBoundingClientRect().width > 0) {
      const start = placeOf(originSlot);
      aim(originSlot);
      chrome = 0;
      show(start);
      if (await fly(FULL, OPEN)) settle();
    }
  } else if (ghost && !reduce.matches) {
    await travel(way, ghost);
  }
  if (activeSet === "quiet" && quietShown === tile && stage.open && !closing && motionUrl && !whyStill()) {
    void playQuietStage(tile);
  }
}

let quietWave = null;
function endQuietWave() {
  if (!quietWave) return;
  clearTimeout(quietWave.timer);
  quietWave = null;
  for (const tile of [...quietLive.keys()]) stopQuietTile(tile, { exit: true });
  if (quietWaveBtn) label(quietWaveBtn, "Play visible");
}

async function playQuietWave() {
  if (saves()) return announce("Data saver is on, so the drawings stay still");
  const mine = (quietWave = { timer: 0 });
  const queue = quietVisualTiles.filter((t) => !t.hidden && t.dataset.motion && onScreen(t));
  if (!queue.length) { quietWave = null; return; }
  label(quietWaveBtn, "Stop");
  try { await getInterruptible(); } catch {
    if (quietWave === mine) { endQuietWave(); announce("The animation did not load. Press Play visible to try again"); }
    return;
  }
  let idx = 0;
  const runNext = async () => {
    if (quietWave !== mine) return;
    if (idx >= queue.length) {
      quietWave = null;
      label(quietWaveBtn, "Play visible");
      return;
    }
    const tile = queue[idx++];
    void playQuietTile(tile);
    mine.timer = setTimeout(runNext, 220);
  };
  void runNext();
}

if (quietSection) {
  // Zero first-paint requests: hydrate Quiet Ink SVGs only when scrolled near them.
  const qObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            qObserver.unobserve(entry.target);
            hydrateQuietArt(entry.target);
          }
        }
      }, { rootMargin: "320px 0px" })
    : null;
  for (const slot of quietSection.querySelectorAll(".q-art[data-svg], .q-spot-art[data-svg]")) {
    if (qObserver) qObserver.observe(slot);
    else hydrateQuietArt(slot);
  }

  // Hover-to-play one-shot motion on Quiet Ink pages, sheets, and remakes (50 ms intent).
  let qHoverTimer;
  quietSection.addEventListener("pointerover", (event) => {
    const tile = event.target.closest("button[data-quiet][data-motion]");
    if (!tile || event.pointerType === "touch" || whyStill() || tile.contains(event.relatedTarget)) return;
    clearTimeout(qHoverTimer);
    qHoverTimer = setTimeout(() => {
      if (stage.open || closing || !tile.matches(":hover")) return;
      void playQuietTile(tile);
    }, 50);
  });
  quietSection.addEventListener("pointerout", (event) => {
    const tile = event.target.closest("button[data-quiet][data-motion]");
    if (!tile || tile.contains(event.relatedTarget)) return;
    clearTimeout(qHoverTimer);
    stopQuietTile(tile, { exit: true });
  });
  quietSection.addEventListener("click", (event) => {
    const tile = event.target.closest("button[data-quiet]");
    if (tile) void chooseQuiet(tile);
  });

  // Surface toggle for Quiet Ink (pure white / pure black).
  quietSurface?.addEventListener("tabs:change", ({ detail: { value } }) => {
    quietSection.dataset.surface = value;
    quietSection.dataset.scheme = GROUNDS[value];
    dispatchEvent(new Event("scroll"));
  });

  // Kind filter tabs for Quiet Ink.
  quietFilter?.addEventListener("tabs:change", ({ detail: { value } }) => {
    endQuietWave();
    for (const tile of quietVisualTiles) {
      tile.hidden = value !== "all" && tile.dataset.kind !== value;
    }
    const gridEl = $("#quiet-index");
    if (gridEl) gridEl.hidden = value === "spot";
    if (quietSpotsWrap) quietSpotsWrap.hidden = value !== "all" && value !== "spot";
    const visibleCount = value === "all"
      ? quietTiles.length
      : quietTiles.filter((t) => t.dataset.kind === value).length;
    announce(`${visibleCount} Quiet Ink drawings`);
  });

  quietWaveBtn?.addEventListener("click", () => (quietWave ? endQuietWave() : playQuietWave()));
  if (quietFilter) slide(quietFilter);
  for (const button of [...quietTiles, ...quietSection.querySelectorAll(".bar button")]) button.disabled = false;
}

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
for (const button of [heroRun, waveButton, playButton, ...tiles, ...document.querySelectorAll("#demo .bar button")]) button.disabled = false;
readMotion();
if (quietWaveBtn) {
  const syncQuietMotion = () => {
    quietWaveBtn.disabled = reduce.matches;
    if (reduce.matches) endQuietWave();
    quietWaveBtn.querySelector("[data-label]").textContent = reduce.matches ? "Reduced motion is on" : "Play visible";
  };
  syncQuietMotion();
  reduce.addEventListener("change", syncQuietMotion);
}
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
