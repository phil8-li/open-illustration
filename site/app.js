// Open Illustration landing page. The scenes play with the engine that the package ships.
import { initFamily } from "./family-motion.js";

const $ = (selector) => document.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const FILES = "./styles/ink-illustration/variants/svg/";

/* ---------- Play one turn of a scene ---------- */
let player;
const getPlayer = () =>
  (player ??= import("../animation/lazy.mjs")
    .then(({ createLazyIllustrationPlayer }) => createLazyIllustrationPlayer({ baseUrl: "." }))
    .catch((error) => {
      player = undefined; // The next press tries again.
      throw error;
    }));

const bindings = new Map(); // slot -> { scene, unbind }
function release(slot) {
  bindings.get(slot)?.unbind();
  bindings.delete(slot);
}

const turns = new WeakMap(); // status line -> the latest turn
async function play(slot, scene, status, playing) {
  const turn = {};
  turns.set(status, turn);
  const say = (text) => { if (turns.get(status) === turn) status.textContent = text; };
  if (reduce.matches) return say("Reduced motion is on, so the scene stays still");
  if (navigator.connection?.saveData) return say("Data saver is on, so the scene stays still");
  say("Loading the animation");
  let run = null;
  try {
    const engine = await getPlayer();
    if (turns.get(status) !== turn) return;
    if (bindings.get(slot)?.scene !== scene) {
      release(slot);
      bindings.set(slot, { scene, unbind: engine.bindHost(slot, slot, `ink/${scene}`, { playOnClick: false }) });
    }
    run = await engine.playSlot(slot, { releaseAfterHold: true });
  } catch (error) {
    console.warn("[open-illustration] The animation did not load:", error);
  }
  if (!run) return say("The animation did not load. Press the button to try again");
  say(playing);
  run.onDone(() => say("Scene finished"));
}

/* ---------- Hero ---------- */
$("#hero-run").addEventListener("click", () => play($("#hero-slot"), "welcome", $("#hero-status"), "Playing the welcome scene"));

/* ---------- Demo: one choice sets the preview, the copied SVG and the last frame ---------- */
const slot = $("#demo-slot");
const status = $("#demo-status");
const source = $("#scene-source");
const copyButtons = [$("#demo-copy"), $("#footer-run")];
const thumbs = [...document.querySelectorAll("#demo-index button[data-value]")];
let shown = thumbs.find((button) => button.getAttribute("aria-pressed") === "true");
let asked = 0;

async function readSvg(file) {
  const response = await fetch(FILES + file);
  const text = response.ok ? await response.text() : "";
  // A server can answer a missing file with a page and status 200.
  if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/.test(text)) throw new Error(`Not a drawing: ${file}`);
  return text;
}

async function choose(button) {
  const ask = ++asked;
  const { value, file, title, about, size } = button.dataset;
  turns.delete(status);
  let text;
  try {
    text = await readSvg(file);
  } catch {
    if (ask !== asked) return;
    for (const item of thumbs) item.setAttribute("aria-pressed", String(item === shown));
    status.textContent = `${title} did not load. Choose it again to retry`;
    return;
  }
  if (ask !== asked) return;
  if (button !== shown) {
    release(slot);
    for (const use of [slot.querySelector("use"), $("#last-art .ink use")]) use.setAttribute("href", `${FILES}${file}#ink`);
    const last = $("#last-art");
    last.dataset.scene = value;
    last.setAttribute("aria-label", `${about.replace(/\.$/, "")}, in white ink on black.`);
    const disc = last.querySelector(".disc");
    const [cx, cy, r] = value === "welcome" ? [659, 494, 268] : [724, 520, 268];
    for (const [name, n] of Object.entries({ cx, cy, r })) disc.setAttribute(name, n);
    shown = button;
  }
  source.textContent = text;
  for (const copy of copyButtons) copy.disabled = false;
  status.textContent = `${title}. ${size}`;
}

for (const copy of copyButtons) copy.disabled = true;
$("#demo-index").addEventListener("index:change", (event) => choose(thumbs.find((button) => button.dataset.value === event.detail.value)));
$("#demo-play").addEventListener("click", () => play(slot, shown.dataset.value, status, `Playing: ${shown.dataset.title}`));

const preview = $("#demo-preview");
const grounds = [...preview.querySelectorAll("button[data-ground]")];
for (const button of grounds) {
  button.addEventListener("click", () => {
    preview.dataset.ground = button.dataset.ground;
    for (const item of grounds) item.setAttribute("aria-pressed", String(item === button));
  });
}

initFamily();
choose(shown);
window.__oiReady = true;

/* ---------- Counting, after the page is ready. It does nothing without a site code. ---------- */
const track = () => import("./track.js").then((module) => module.initTracking?.()).catch(() => {});
if (document.readyState === "complete") track();
else addEventListener("load", track, { once: true });
