// Open Illustration landing page. The scenes play with the engine that the package ships.
import { announce, initFamily, roll } from "./family-motion.js";

const $ = (selector) => document.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const phone = matchMedia("(max-width: 719px)");
const saves = () => navigator.connection?.saveData === true;
const FILES = "./styles/ink-illustration/variants/svg/";
const OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const THROUGH = "cubic-bezier(0.65, 0, 0.35, 1)";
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

/* ---------- Zero-CLS two-tier hydration for the outer Hero constellation & Footer universe ---------- */
const isOgCapture = () => document.documentElement.dataset.capture === "og";
function hydratePiece(slot) {
  if (!slot.dataset.src || slot.firstElementChild) return;
  if (getComputedStyle(slot).display === "none") return;
  const img = document.createElement("img");
  img.alt = "";
  img.decoding = "async";
  const micro = slot.dataset.value.endsWith("-micro");
  img.width = micro ? 128 : 320;
  img.height = micro ? 96 : 240;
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
async function drawn(svg, ms) {
  for (const end = performance.now() + ms; performance.now() < end; await nextFrame()) {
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
let asked = 0, turn = 0, rate = 1, closing = false, seekTo = null, resume = false;

function showTime(ms, all) {
  scrub.max = all;
  scrub.value = ms;
  scrub.parentElement.style.setProperty("--p", (ms / all).toFixed(4));
  time.textContent = `${(ms / 1000).toFixed(2)} / ${(all / 1000).toFixed(2)} s`;
}
const lengthOf = (tile) => parseFloat(tile.dataset.size.split(", ")[1]) * 1000;
function setPlaying(on) {
  if (playButton.dataset.on === String(on)) return;
  playButton.dataset.on = on;
  label(playButton, on ? "Pause" : "Play");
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
playButton.addEventListener("click", () => {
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

/* The footer ensemble keeps the last scene in the middle, and never shows it twice across all 17 slots. */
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
  turn += 1;
  seekTo = null;
  release(demoSlot); // before the drawing changes under the animation
  if (demoSlot.firstChild) demoSlot.querySelector("use").setAttribute("href", `${FILES}${file}#ink`);
  else demoSlot.append(drawing(file));
  demoSlot.toggleAttribute("data-micro", value.endsWith("-micro"));
  $("#stage-note").hidden = !value.endsWith("-micro");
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

const insetOf = (r) => `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px)`;
const fromEl = (el) => {
  const a = el.getBoundingClientRect(), b = demoSlot.getBoundingClientRect();
  return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`;
};
const furniture = () => [...stage.children].filter((el) => el !== preview);

/* Flood: the ground grows from the edges of the origin (gallery tile or Hero companion), and the drawing travels with it. */
async function flood(tile, originEl = null) {
  const boxEl = originEl ?? tile;
  const artEl = originEl ?? artOf(tile);
  stage.showModal();
  playButton.focus({ preventScroll: true });
  for (const el of furniture()) void move(el, { opacity: [0, 1] }, { duration: 200, delay: originEl ? 310 : 260, fill: "backwards" });
  void move(stage, { clipPath: [insetOf(boxEl.getBoundingClientRect()), "inset(0)"] }, { duration: 420, easing: THROUGH });
  await move(demoSlot, { transform: [fromEl(artEl), "none"] }, { duration: 480, easing: OUT });
}
async function closeStage() {
  if (!stage.open || closing) return;
  closing = true;
  asked += 1;
  turn += 1;
  wanted = shown;
  release(demoSlot);
  const back = returnEl && onScreen(returnEl) ? returnEl : null;
  const tileVisible = Boolean(shown && !shown.hidden);
  if (!back) {
    returnEl = null;
    if (tileVisible) shown.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  const boxEl = back ?? (tileVisible ? shown : null);
  const artEl = back ?? (tileVisible ? artOf(shown) : null);
  for (const el of furniture()) void move(el, { opacity: [1, 0] }, { duration: 90, fill: "forwards" });
  if (boxEl && artEl && boxEl.getBoundingClientRect().width > 0) {
    await Promise.all([
      move(stage, { clipPath: ["inset(0)", insetOf(boxEl.getBoundingClientRect())] }, { duration: 260, easing: THROUGH, fill: "forwards" }),
      move(demoSlot, { transform: ["none", fromEl(artEl)] }, { duration: 260, easing: THROUGH, fill: "forwards" }),
    ]);
  } else {
    await move(stage, { opacity: [1, 0] }, { duration: 200, easing: THROUGH, fill: "forwards" });
  }
  stage.close();
  closing = false;
}
stage.addEventListener("close", () => {
  release(demoSlot);
  for (const el of [stage, demoSlot, ...furniture()]) for (const old of el.getAnimations()) old.cancel();
  player?.then((engine) => engine.setPlaybackRate(1)).catch(() => {});
  const target =
    returnEl && onScreen(returnEl) && !returnEl.disabled
      ? returnEl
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
  if (!opened) await flood(tile, originEl);
  else if (ghost && !reduce.matches) await travel(way, ghost);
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
function step(way) {
  const row = tiles.filter((tile) => !tile.hidden);
  if (!row.length) return;
  const at = row.indexOf(wanted);
  const next = at < 0 ? (way > 0 ? 0 : row.length - 1) : (at + way + row.length) % row.length;
  void choose(row[next], way);
}
$("#stage-prev").addEventListener("click", () => step(-1));
$("#stage-next").addEventListener("click", () => step(1));
$("#stage-close").addEventListener("click", closeStage);
stage.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (way && event.target !== scrub) { event.preventDefault(); step(way); }
  if (event.key === " " && !event.target.closest("button, input")) { event.preventDefault(); playButton.click(); }
});
let swipe = null;
preview.addEventListener("pointerdown", (event) => { swipe = event.pointerType === "mouse" ? null : event; });
preview.addEventListener("pointerup", (event) => {
  const dx = swipe ? event.clientX - swipe.clientX : 0, dy = swipe ? event.clientY - swipe.clientY : 0;
  swipe = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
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
for (const button of [heroRun, waveButton, playButton, ...tiles, ...document.querySelectorAll(".bar button")]) button.disabled = false;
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
