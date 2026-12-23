// Open Illustration landing page & 28-scene interactive browser.
// Zero dependencies, strictly relative paths for GitHub Pages subpath safety.
// Reuses ../animation/engine/player.mjs directly with lazy per-story ESM loading.

import {
  IllustrationMotionPlayer,
  prefersReducedMotion,
  LEAVE_RATE,
} from "../animation/engine/player.mjs";
import { createHeroShader, createFooterShader } from "./shader.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const THEME_STORAGE_KEY = "open-illustration-theme";
const INK_BASE = "./styles/command-space-ink/";
const INK_ARTWORK_SVG_BASE = INK_BASE + "artwork/";
const INK_VARIANT_SVG_BASE = INK_BASE + "variants/svg/";
const FILLED_BASE = "./styles/command-space-filled/";
const STUDY_BASE = "./styles/interface-studies/";

// Auto-detect optimized variant SVGs from the hero <use> href (or explicit data attribute),
// avoiding eager 404 probes before variant generation while switching seamlessly once enabled.
function detectInkDisplayBase() {
  const explicit = document.documentElement.dataset.inkSvgBase;
  if (explicit) return explicit;
  const heroHref = document.querySelector(".hero-plate-slot use")?.getAttribute("href") || "";
  if (heroHref.includes("/variants/svg/")) return INK_VARIANT_SVG_BASE;
  return INK_ARTWORK_SVG_BASE;
}

const INK_DISPLAY_SVG_BASE = detectInkDisplayBase();

// Cached text fetcher with reject eviction so Retry and variant fallback always recover cleanly.
const svgTextCache = new Map();
async function fetchSvgText(url) {
  if (!svgTextCache.has(url)) {
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .catch((err) => {
        svgTextCache.delete(url);
        throw err;
      });
    svgTextCache.set(url, promise);
  }
  return svgTextCache.get(url);
}

async function fetchInkDisplaySvg(basename) {
  const primaryUrl = INK_DISPLAY_SVG_BASE + basename;
  try {
    return await fetchSvgText(primaryUrl);
  } catch (err) {
    if (INK_DISPLAY_SVG_BASE !== INK_ARTWORK_SVG_BASE) {
      return await fetchSvgText(INK_ARTWORK_SVG_BASE + basename);
    }
    throw err;
  }
}

const RUNG_LABELS = {
  1: "Rung 1 · Act",
  2: "Rung 2 · Add marks",
  3: "Rung 3 · Draw",
};

const FORMAT_LABELS = {
  "micro-spot": "Micro-spot",
  compact: "Compact",
  canvas: "Canvas",
  filled: "Filled archive",
  study: "Interface study",
};

const INK_GROUPS = [
  { format: "micro-spot", title: "Micro-spot", meta: "2 · 64 × 48", gridClass: "gallery" },
  { format: "compact", title: "Compact", meta: "16 · 4:3", gridClass: "gallery" },
  { format: "canvas", title: "Canvas", meta: "5 · 520 × 390", gridClass: "gallery gallery--canvas" },
];

const FILLED_ITEMS = [
  { name: "welcome", id: "F01", title: "Welcome", description: "Two hands unfold a shared working plane with a first contribution card." },
  { name: "first-project", id: "F02", title: "First project", description: "An offering hand sets a contribution card onto an open folded plane." },
  { name: "artifacts", id: "F03", title: "Artifacts", description: "A gathering hand lifts a drafted sheet from a receiving folio pocket." },
  { name: "team", id: "F04", title: "Team", description: "Two hands open a shared brochure with three cascaded workspace panels." },
];

const STUDY_ITEM = {
  name: "banner-in-context",
  id: "S01",
  title: "Banner in context",
  description: "An in-app banner resting above the first feed item on a phone screen.",
  src: STUDY_BASE + "banner-in-context.svg",
};

// All 6 editorial press-ink presets pass WCAG AA (>= 6.1:1 accent, >= 8.0:1 text, >= 7.1:1 on-fill).
const INK_PALETTES = {
  forest: {
    label: "Forest",
    light: { accent: "#33563e", text: "#274a32", fill: "#2c5238", on: "#fdfbf6", glow: "rgb(51 86 62 / 0.16)", shaderA: "#33563e", shaderB: "#2c5238" },
    dark: { accent: "#78b38c", text: "#8cc79c", fill: "#78b38c", on: "#111a14", glow: "rgb(120 179 140 / 0.2)", shaderA: "#78b38c", shaderB: "#8cc79c" },
  },
  slate: {
    label: "Slate",
    light: { accent: "#2f4860", text: "#253c52", fill: "#2a4258", on: "#fdfbf6", glow: "rgb(47 72 96 / 0.16)", shaderA: "#2f4860", shaderB: "#2a4258" },
    dark: { accent: "#84a9cc", text: "#99bce0", fill: "#84a9cc", on: "#0f1720", glow: "rgb(132 169 204 / 0.2)", shaderA: "#84a9cc", shaderB: "#99bce0" },
  },
  indigo: {
    label: "Indigo",
    light: { accent: "#3b4999", text: "#2f3c87", fill: "#35428f", on: "#fdfbf6", glow: "rgb(59 73 153 / 0.16)", shaderA: "#3b4999", shaderB: "#35428f" },
    dark: { accent: "#8fa0f0", text: "#a3b2f5", fill: "#8fa0f0", on: "#101428", glow: "rgb(143 160 240 / 0.2)", shaderA: "#8fa0f0", shaderB: "#a3b2f5" },
  },
  ochre: {
    label: "Ochre",
    light: { accent: "#7c5318", text: "#664310", fill: "#6e4914", on: "#fdfbf6", glow: "rgb(124 83 24 / 0.16)", shaderA: "#7c5318", shaderB: "#6e4914" },
    dark: { accent: "#d4a862", text: "#e0b97a", fill: "#d4a862", on: "#1c1408", glow: "rgb(212 168 98 / 0.2)", shaderA: "#d4a862", shaderB: "#e0b97a" },
  },
  plum: {
    label: "Plum",
    light: { accent: "#6c3b5b", text: "#5a2f4b", fill: "#623452", on: "#fdfbf6", glow: "rgb(108 59 91 / 0.16)", shaderA: "#6c3b5b", shaderB: "#623452" },
    dark: { accent: "#c991b5", text: "#d8a6c6", fill: "#c991b5", on: "#1e1019", glow: "rgb(201 145 181 / 0.2)", shaderA: "#c991b5", shaderB: "#d8a6c6" },
  },
  teal: {
    label: "Teal",
    light: { accent: "#1f5c5b", text: "#174c4b", fill: "#1b5453", on: "#fdfbf6", glow: "rgb(31 92 91 / 0.16)", shaderA: "#1f5c5b", shaderB: "#1b5453" },
    dark: { accent: "#73b8b5", text: "#8ac9c6", fill: "#73b8b5", on: "#0d1c1b", glow: "rgb(115 184 181 / 0.2)", shaderA: "#73b8b5", shaderB: "#8ac9c6" },
  },
};

const FAMILY_SPECS = {
  ink: {
    kind: "ink",
    file: "document-writing-v1.svg",
    src: INK_BASE + "artwork/document-writing-v1.svg",
    viewBox: "0 0 1448 1086",
    specs: [
      ["Canvas", "1448 × 1086 (4:3)"],
      ["Color model", "<g id=\"ink\" fill=\"currentColor\">"],
      ["Topology", "3,575 subpaths → 1,064 islands"],
      ["Rest identity", "0.00% delta, zero extra DOM"],
    ],
  },
  filled: {
    kind: "filled",
    src: FILLED_BASE + "archive/artifacts.svg",
    specs: [
      ["Canvas", "400 × 300 (4:3)"],
      ["Color model", "oklch(from --workspace-theme-color)"],
      ["React export", "@phil8-li/open-illustration/react/filled"],
      ["Layers", "Semantic data-layer SVG groups"],
    ],
  },
  study: {
    kind: "study",
    src: STUDY_ITEM.src,
    specs: [
      ["Canvas", "1600 × 900 (16:9)"],
      ["Color model", "Fixed light surface (#F5F5F7)"],
      ["Motion", "Banner dismiss + feed card reflow"],
      ["Dependencies", "0 runtime packages"],
    ],
  },
};

const SUN_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M12.4 3.6l-1.05 1.05M4.65 11.35L3.6 12.4"/></svg>';
const MOON_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.7 9.8A5.2 5.2 0 0 1 6.2 3.3a5.4 5.4 0 1 0 6.5 6.5Z"/></svg>';

// Shared live announcement helper
const liveStatus = document.querySelector("#live-status");
let statusClearTimer = null;
function announce(message) {
  if (!liveStatus) return;
  window.clearTimeout(statusClearTimer);
  liveStatus.textContent = "";
  window.requestAnimationFrame(() => {
    liveStatus.textContent = message;
  });
  statusClearTimer = window.setTimeout(() => {
    liveStatus.textContent = "";
  }, 3500);
}

async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.append(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.remove();
  return ok;
}

// Keyboard focus jumps instantly instead of lagging behind smooth scroll
document.addEventListener("keydown", (e) => {
  if (e.key === "Tab") document.documentElement.style.scrollBehavior = "auto";
});
const restoreSmoothScroll = () => {
  if (document.documentElement.style.scrollBehavior === "auto") {
    document.documentElement.style.scrollBehavior = "";
  }
};
window.addEventListener("pointerdown", restoreSmoothScroll, { passive: true });
window.addEventListener("wheel", restoreSmoothScroll, { passive: true });

// ============================================================================
// Lazy manifest + per-story loader + IllustrationMotionPlayer wrapper
// ============================================================================
const storiesMeta = {};
const storyDict = {};
const loadedStories = new Map();
const loadingPromises = new Map();

// Fail-open gallery state: manifest, Ink catalog, or individual story modules.
// Any failure keeps static artwork visible and shows an inline error with Retry.
const loadFailures = new Map();
const MANIFEST_FAILURE = "Animation data could not load, so every illustration stays static.";
let manifestLoaded = false;
let manifestPromise = null;

function ensureStoryStub(key) {
  if (!storyDict[key]) storyDict[key] = { key, lazyStub: true };
}

function renderLoadFailures() {
  const panel = document.querySelector("#browse-error");
  const msg = document.querySelector("#browse-error-msg");
  if (!panel || !msg) return;
  if (loadFailures.size === 0) {
    panel.hidden = true;
    return;
  }
  msg.textContent = [...loadFailures.values()].join(" ");
  panel.hidden = false;
}

function reportFailure(id, message) {
  loadFailures.set(id, message);
  renderLoadFailures();
}

function clearFailure(id) {
  if (loadFailures.delete(id)) renderLoadFailures();
}

async function loadManifest() {
  const res = await fetch("./animation/manifest.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data || !Array.isArray(data.stories) || data.stories.length === 0) {
    throw new Error("Malformed animation manifest");
  }
  for (const story of data.stories) {
    storiesMeta[story.key] = story;
    if (!loadedStories.has(story.key)) storyDict[story.key] = story;
  }
  manifestLoaded = true;
  clearFailure("manifest");
}

async function ensureManifestLoaded() {
  if (manifestLoaded) return true;
  if (manifestPromise) return manifestPromise;
  manifestPromise = loadManifest()
    .then(() => {
      manifestPromise = null;
      drainPendingBinds();
      return true;
    })
    .catch((err) => {
      manifestPromise = null;
      console.warn("[open-illustration] Animation manifest unavailable:", err);
      reportFailure("manifest", MANIFEST_FAILURE);
      return false;
    });
  return manifestPromise;
}

function storyModuleUrl(storyKey) {
  const [style, name] = storyKey.split("/");
  if (style === "ink") return `../styles/command-space-ink/animation/stories/${name}.mjs`;
  if (style === "filled") return `../styles/command-space-filled/animation/stories/${name}.mjs`;
  if (style === "study") return `../styles/interface-studies/animation/stories/${name}.mjs`;
  return null;
}

async function ensureStoryLoaded(storyKey) {
  if (loadedStories.has(storyKey)) return loadedStories.get(storyKey);
  if (loadingPromises.has(storyKey)) return loadingPromises.get(storyKey);
  const url = storyModuleUrl(storyKey);
  if (!url) return null;
  const p = import(url)
    .then((mod) => {
      const story = mod.default;
      if (!story || typeof story.animate !== "function") throw new Error("Story module has no animate()");
      loadedStories.set(storyKey, story);
      storiesMeta[storyKey] = story;
      storyDict[storyKey] = story;
      loadingPromises.delete(storyKey);
      clearFailure(`story:${storyKey}`);
      return story;
    })
    .catch((err) => {
      loadingPromises.delete(storyKey);
      console.warn(`[open-illustration] Story "${storyKey}" could not load:`, err);
      const title = storiesMeta[storyKey]?.title ?? storyKey;
      reportFailure(`story:${storyKey}`, `The animation for \u201c${title}\u201d could not load, so it stays static.`);
      return null;
    });
  loadingPromises.set(storyKey, p);
  return p;
}

class LazyIllustrationPlayer extends IllustrationMotionPlayer {
  async playSlot(slot, opts = {}) {
    const seekMs = opts.seekMs ?? null;
    const hidden = () => Boolean(typeof document !== "undefined" && document.hidden);
    if (this._destroyed || !this.enabled || (seekMs === null && prefersReducedMotion())) return null;
    if (seekMs === null && this.respectVisibility && hidden()) return null;
    if (seekMs === null && this.pauseOffscreen && this._offscreenSlots.has(slot)) return null;
    const storyKey = slot?._oiStoryKey;
    if (!storyKey || !slot?.isConnected) return null;

    if (typeof slot._oiHydrate === "function") {
      const hydrated = await slot._oiHydrate();
      if (!hydrated) return null;
      if (this._destroyed || !this.enabled || (seekMs === null && prefersReducedMotion())) return null;
      if (seekMs === null && this.respectVisibility && hidden()) return null;
      if (seekMs === null && this.pauseOffscreen && this._offscreenSlots.has(slot)) return null;
      if (!slot.isConnected) return null;
      if (opts.intent === "hover" && !this._isSlotHovered(slot)) return null;
    }

    const needsStory = !loadedStories.has(storyKey);
    const needsManifest = !manifestLoaded;
    if (needsStory || needsManifest) {
      const [, story] = await Promise.all([
        needsManifest ? ensureManifestLoaded() : Promise.resolve(true),
        needsStory ? ensureStoryLoaded(storyKey) : Promise.resolve(loadedStories.get(storyKey)),
      ]);
      if (!story) return null;
      this.stories[storyKey] = story;
      if (this._destroyed || !this.enabled || (seekMs === null && prefersReducedMotion())) return null;
      if (seekMs === null && this.respectVisibility && hidden()) return null;
      if (seekMs === null && this.pauseOffscreen && this._offscreenSlots.has(slot)) return null;
      if (!slot.isConnected) return null;
      if (opts.intent === "hover" && !this._isSlotHovered(slot)) return null;
    } else if (typeof this.stories[storyKey]?.animate !== "function") {
      this.stories[storyKey] = loadedStories.get(storyKey);
    }
    return super.playSlot(slot, opts);
  }
}

// ============================================================================
// Inline SVG parsing, ID scoping & zero-CLS slot placeholders/fallbacks
// ============================================================================
function parseInlineSvg(svgText, { scopeIdPrefix = null, stripInkId = false } = {}) {
  let source = svgText;
  if (scopeIdPrefix) {
    source = source
      .replaceAll('id="phone"', `id="${scopeIdPrefix}-phone"`)
      .replaceAll("url(#phone)", `url(#${scopeIdPrefix}-phone)`);
  }
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  if (doc.querySelector("parsererror")) {
    throw new Error("Invalid SVG markup");
  }
  const svg = document.importNode(doc.documentElement, true);
  if (stripInkId) {
    svg.querySelector("#ink")?.removeAttribute("id");
  }
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("aria-hidden", "true");
  return svg;
}

function makeSlotPlaceholder() {
  const ph = document.createElement("span");
  ph.className = "fx-placeholder";
  ph.setAttribute("aria-hidden", "true");
  return ph;
}

function renderSlotError(slot, { label = "Artwork unavailable", onRetry = null } = {}) {
  if (!slot) return;
  slot.dataset.slotState = "error";
  const inButton = Boolean(slot.closest?.("button"));
  const box = document.createElement(inButton ? "span" : "div");
  box.className = "slot-fallback";
  box.setAttribute("role", "status");

  const msg = document.createElement("span");
  msg.className = "slot-fallback-msg";
  msg.textContent = label;
  box.append(msg);

  if (typeof onRetry === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot-retry-btn";
    btn.textContent = "Retry";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onRetry();
    });
    box.append(btn);
  }

  slot.replaceChildren(box);
}

// ============================================================================
// Theme (Light default + persisted toggle) & live press-ink accent system
// ============================================================================
const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
// The single theme control lives in the sticky nav and keeps the #theme-toggle hook
// used by scripts/verify-animations.mjs and the shared capture verifier.
const themeToggleBtn = null;
const themeIcon = null;
const themeLabels = [];
const navThemeToggleBtn = document.querySelector("#theme-toggle");
const filledSection = document.querySelector("#filled");
const filledColorInput = document.querySelector("#filled-color-input");
const filledColorHex = document.querySelector("#filled-color-hex");
const allSwatchBtns = [...document.querySelectorAll(".swatch-btn[data-ink]")];
const footerInkVal = document.querySelector("#footer-ink-val");

let activeInkKey = "forest";
let customFilledHex = null;
let heroShader = null;
let footerShader = null;

function effectiveTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function readShaderPalette() {
  const isDark = effectiveTheme() === "dark";
  const preset = INK_PALETTES[activeInkKey] || INK_PALETTES.forest;
  const set = isDark ? preset.dark : preset.light;
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || (isDark ? "#201e1a" : "#f7f4ed");
  return {
    colorA: set.shaderA,
    colorB: set.shaderB,
    bg,
    isDark,
  };
}

function syncThemeMeta() {
  const isDark = effectiveTheme() === "dark";
  const bg = isDark ? "#201e1a" : "#f7f4ed";
  let meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = bg;
}

function applyInkPalette(key, { announceChange = false } = {}) {
  const preset = INK_PALETTES[key];
  if (!preset) return;
  activeInkKey = key;
  customFilledHex = null;
  const isDark = effectiveTheme() === "dark";
  const set = isDark ? preset.dark : preset.light;
  const root = document.documentElement.style;
  root.setProperty("--accent", set.accent);
  root.setProperty("--accent-text", set.text);
  root.setProperty("--accent-fill", set.fill);
  root.setProperty("--accent-on", set.on);
  root.setProperty("--accent-glow", set.glow);
  root.setProperty("--add", set.text);
  root.setProperty("--workspace-theme-color", set.accent);

  if (filledSection) filledSection.style.removeProperty("--workspace-theme-color");
  if (filledColorInput) filledColorInput.value = set.accent;
  if (filledColorHex) filledColorHex.textContent = set.accent;
  if (footerInkVal) footerInkVal.textContent = preset.label;

  for (const btn of allSwatchBtns) {
    btn.setAttribute("aria-pressed", String(btn.dataset.ink === key));
  }

  const sp = readShaderPalette();
  heroShader?.setPalette({ ...sp, intensity: sp.isDark ? 0.38 : 0.4 });
  footerShader?.setPalette({ ...sp, intensity: sp.isDark ? 0.56 : 0.58 });

  if (announceChange) announce(`Theme ink set to ${preset.label}.`);
}

function applyCustomFilledHex(hex) {
  customFilledHex = hex.toLowerCase();
  if (filledSection) filledSection.style.setProperty("--workspace-theme-color", customFilledHex);
  const footerStage = document.querySelector(".footer-centerpiece");
  if (footerStage) footerStage.style.setProperty("--workspace-theme-color", customFilledHex);
  if (filledColorHex) filledColorHex.textContent = customFilledHex;
  for (const btn of allSwatchBtns) {
    if (btn.closest("#filled")) btn.setAttribute("aria-pressed", "false");
  }
}

function currentFilledColor() {
  if (customFilledHex) return customFilledHex;
  const preset = INK_PALETTES[activeInkKey] || INK_PALETTES.forest;
  return effectiveTheme() === "dark" ? preset.dark.accent : preset.light.accent;
}

function syncThemeControls() {
  const active = effectiveTheme();
  const iconMarkup = active === "dark" ? MOON_SVG : SUN_SVG;
  const label = active === "dark" ? "Theme: Dark. Switch to light theme" : "Theme: Light. Switch to dark theme";
  if (themeIcon) themeIcon.innerHTML = iconMarkup;
  if (themeToggleBtn) {
    themeToggleBtn.setAttribute("aria-label", label);
    themeToggleBtn.setAttribute("aria-pressed", String(active === "dark"));
  }
  for (const span of themeLabels) {
    span.setAttribute("aria-hidden", String(span.dataset.themeLabel !== active));
  }
  if (navThemeToggleBtn) {
    navThemeToggleBtn.innerHTML = iconMarkup;
    navThemeToggleBtn.setAttribute("aria-label", label);
    navThemeToggleBtn.setAttribute("aria-pressed", String(active === "dark"));
  }
  syncThemeMeta();
}

function toggleTheme() {
  const next = effectiveTheme() === "dark" ? "light" : "dark";
  document.documentElement.classList.add("theme-switching");
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {}
  syncThemeControls();
  applyInkPalette(activeInkKey);
  const footerStage = document.querySelector(".footer-centerpiece");
  if (footerStage) footerStage.style.removeProperty("--workspace-theme-color");
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document.documentElement.classList.remove("theme-switching");
    });
  });
  announce(`Switched to ${next} theme.`);
}

themeToggleBtn?.addEventListener("click", toggleTheme);
navThemeToggleBtn?.addEventListener("click", toggleTheme);

for (const btn of allSwatchBtns) {
  btn.addEventListener("click", () => {
    const footerStage = document.querySelector(".footer-centerpiece");
    if (footerStage) footerStage.style.removeProperty("--workspace-theme-color");
    applyInkPalette(btn.dataset.ink, { announceChange: true });
  });
}

filledColorInput?.addEventListener("input", () => {
  applyCustomFilledHex(filledColorInput.value);
});

syncThemeControls();

// ============================================================================
// Shaders (Hero immediate, Footer deferred) + Synchronized Hero Reveal
// ============================================================================
const heroEl = document.querySelector("#top");
const footerEl = document.querySelector("#footer");
const heroShaderHost = document.querySelector(".hero-shader");
const footerShaderHost = document.querySelector(".footer-shader");

const initPalette = readShaderPalette();
heroShader = createHeroShader(heroShaderHost, initPalette);
footerShader = createFooterShader(footerShaderHost, initPalette);

const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
const heroReadyTimeout = new Promise((r) => window.setTimeout(r, 420));
Promise.race([
  Promise.all([fontsReady, heroShader.ready]),
  heroReadyTimeout,
]).then(() => {
  document.documentElement.classList.add("hero-settled");
});

// ============================================================================
// Post-hero sticky nav lifecycle (inert over hero and footer)
// ============================================================================
const stickyNav = document.querySelector("header.nav");
const navBrandLink = document.querySelector(".nav-brand");
let navVisible = false;

function updateStickyNav() {
  if (!stickyNav || !heroEl || !footerEl) return;
  const heroRect = heroEl.getBoundingClientRect();
  const footerRect = footerEl.getBoundingClientRect();
  const pastHero = navVisible ? heroRect.bottom <= 112 : heroRect.bottom <= 96;
  const beforeFooter = footerRect.top > 96;
  const next = pastHero && beforeFooter;
  if (next !== navVisible) {
    navVisible = next;
    stickyNav.dataset.visible = String(next);
    stickyNav.classList.toggle("is-shown", next);
    stickyNav.inert = !next;
  }
}

navBrandLink?.addEventListener("click", () => {
  const h1 = document.querySelector("h1");
  if (h1) {
    h1.setAttribute("tabindex", "-1");
    window.setTimeout(() => h1.focus({ preventScroll: true }), 80);
  }
});

// ============================================================================
// Fail-open section reveals (strictly scoped in CSS behind .js-ready + motion ok)
// ============================================================================
const revealEls = [...document.querySelectorAll(".reveal")];
if (revealEls.length) {
  const showAllReveals = () => revealEls.forEach((el) => el.classList.add("is-visible"));
  if (reducedMedia.matches || !("IntersectionObserver" in window)) {
    showAllReveals();
  } else {
    const revIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revIo.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px -24px 0px" }
    );
    for (const el of revealEls) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
        el.classList.add("is-visible");
      } else {
        revIo.observe(el);
      }
    }
    window.setTimeout(showAllReveals, 2500);
  }
}

// ============================================================================
// Copyable command blocks & skill paths
// ============================================================================
for (const btn of document.querySelectorAll("[data-copy-cmd]")) {
  btn.addEventListener("click", async () => {
    const box = btn.closest(".path-cmd");
    if (!box) return;
    const lines = [...box.querySelectorAll(".t-cmd")].map((el) => el.textContent.trim()).filter(Boolean);
    const text = lines.join("\n");
    const ok = await copyText(text);
    if (!ok) return;
    btn.dataset.copied = "true";
    const prevLabel = btn.getAttribute("aria-label") || "Copy command";
    btn.setAttribute("aria-label", "Copied");
    announce("Command copied to clipboard.");
    window.setTimeout(() => {
      delete btn.dataset.copied;
      btn.setAttribute("aria-label", prevLabel);
    }, 1600);
  });
}

for (const btn of document.querySelectorAll("[data-copy-text]")) {
  btn.addEventListener("click", async () => {
    const text = btn.dataset.copyText;
    const ok = await copyText(text);
    if (!ok) return;
    const orig = btn.textContent;
    btn.textContent = "Copied";
    announce(`Copied ${text}.`);
    window.setTimeout(() => {
      btn.textContent = orig;
    }, 1600);
  });
}

// ============================================================================
// Scroll-linked passive family selector (#families) & 3-layer footer parallax
// ============================================================================
const familyRows = [...document.querySelectorAll(".family-row[data-family-select]")];
const familyArt = document.querySelector("#family-art");
const familySpecsEl = document.querySelector("#family-specs");
let activeFamily = "ink";
let familyUserPinned = false;
let familyRenderToken = 0;
let familiesHydrated = false;

async function renderFamily(key, { fromUser = false, force = false } = {}) {
  const spec = FAMILY_SPECS[key];
  if (!spec || !familyArt || !familySpecsEl) return;
  if (fromUser) familyUserPinned = true;
  if (!force && activeFamily === key && familyArt.dataset.rendered === key && familyArt.dataset.slotState === "ready") {
    return;
  }
  familiesHydrated = true;
  activeFamily = key;
  const token = ++familyRenderToken;

  for (const row of familyRows) {
    row.setAttribute("aria-pressed", String(row.dataset.familySelect === key));
  }

  familySpecsEl.replaceChildren();
  for (const [label, value] of spec.specs) {
    const wrap = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    wrap.append(dt, dd);
    familySpecsEl.append(wrap);
  }

  familyArt.dataset.kind = spec.kind;
  familyArt.dataset.rendered = key;
  familyArt.dataset.slotState = "loading";

  try {
    const txt = spec.kind === "ink" ? await fetchInkDisplaySvg(spec.file) : await fetchSvgText(spec.src);
    if (token !== familyRenderToken) return;
    const svg = parseInlineSvg(txt, {
      scopeIdPrefix: spec.kind === "study" ? `family-${key}` : null,
      stripInkId: spec.kind === "ink",
    });
    familyArt.dataset.slotState = "ready";
    familyArt.replaceChildren(svg);
  } catch {
    if (token === familyRenderToken) {
      renderSlotError(familyArt, {
        label: "Preview unavailable",
        onRetry: () => renderFamily(key, { fromUser: true, force: true }),
      });
    }
  }
}

for (const row of familyRows) {
  row.addEventListener("click", () => renderFamily(row.dataset.familySelect, { fromUser: true }));
  row.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch") renderFamily(row.dataset.familySelect, { fromUser: true });
  });
  row.addEventListener("focus", () => renderFamily(row.dataset.familySelect, { fromUser: true }));
}

const familiesSection = document.querySelector("#families");
const footerCenterpiece = document.querySelector(".footer-centerpiece");
const footerTweak = document.querySelector(".tweak");
const footerBand = document.querySelector(".footer-band");

if (familiesSection && familyArt) {
  if ("IntersectionObserver" in window) {
    const famIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            famIo.disconnect();
            if (!familiesHydrated) renderFamily(activeFamily);
            break;
          }
        }
      },
      { rootMargin: "200px 0px" }
    );
    famIo.observe(familiesSection);
  } else {
    renderFamily(activeFamily);
  }
}

let scrollRaf = 0;
function onScrollFrame() {
  scrollRaf = 0;
  updateStickyNav();

  // Passive scroll progression through #families (yields once hovered/clicked/focused)
  if (familiesHydrated && !familyUserPinned && familiesSection && !reducedMedia.matches) {
    const r = familiesSection.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const p = Math.max(0, Math.min(1, (vh * 0.55 - r.top) / Math.max(1, r.height * 0.65)));
    const next = p < 0.34 ? "ink" : p < 0.7 ? "filled" : "study";
    if (next !== activeFamily) renderFamily(next);
  }

  // Gentle 3-layer scroll parallax on #footer (strictly 0px on reduced motion or <= 1120px)
  if (footerEl && footerCenterpiece && footerTweak && footerBand) {
    const isWide = window.innerWidth > 1120;
    if (reducedMedia.matches || !isWide) {
      footerCenterpiece.style.transform = "";
      footerTweak.style.transform = "";
      footerBand.style.transform = "";
      return;
    }
    const r = footerEl.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const p = Math.max(0, Math.min(1, (vh - r.top) / Math.max(1, r.height)));
    const lag = p >= 0.994 ? 0 : 1 - p;
    footerCenterpiece.style.transform = lag === 0 ? "" : `translate3d(${(-lag * 18).toFixed(1)}px, ${(lag * 32).toFixed(1)}px, 0)`;
    footerTweak.style.transform = lag === 0 ? "" : `translate3d(0, ${(-lag * 22).toFixed(1)}px, 0)`;
    footerBand.style.transform = lag === 0 ? "" : `translate3d(0, ${(lag * 28).toFixed(1)}px, 0)`;
  }
}

function scheduleScrollFrame() {
  if (!scrollRaf) scrollRaf = window.requestAnimationFrame(onScrollFrame);
}

window.addEventListener("scroll", scheduleScrollFrame, { passive: true });
window.addEventListener("resize", scheduleScrollFrame, { passive: true });
onScrollFrame();

// ============================================================================
// Wire Hero, Browser (28 scenes), and Footer players (manifest loads lazily)
// ============================================================================
const heroPlayer = new LazyIllustrationPlayer(storyDict, { baseUrl: "." });
const player = new LazyIllustrationPlayer(storyDict, { baseUrl: "." });
const footerPlayer = new LazyIllustrationPlayer(storyDict, { baseUrl: "." });

// Hosts whose story metadata is missing wait here and bind after a successful Retry.
const pendingBinds = new Set();
function safeBind(targetPlayer, host, slot, key) {
  if (storyDict[key]) return targetPlayer.bindHost(host, slot, key);
  const rec = { targetPlayer, host, slot, key, unbind: null };
  pendingBinds.add(rec);
  return () => {
    pendingBinds.delete(rec);
    rec.unbind?.();
  };
}
function drainPendingBinds() {
  for (const rec of [...pendingBinds]) {
    if (storyDict[rec.key] && rec.slot.isConnected && rec.slot.firstElementChild) {
      rec.unbind = rec.targetPlayer.bindHost(rec.host, rec.slot, rec.key);
      pendingBinds.delete(rec);
    }
  }
}

// --- Hero 3-plate live trio ---
for (const plate of document.querySelectorAll(".hero-plate[data-hero-fx-host]")) {
  const key = plate.dataset.heroStoryKey;
  const slot = plate.querySelector(".hero-plate-slot");
  if (!key || !slot) continue;
  ensureStoryStub(key);
  safeBind(heroPlayer, plate, slot, key);
  plate.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch" && heroPlayer.enabled && !prefersReducedMotion()) {
      ensureManifestLoaded();
    }
  });
  plate.addEventListener("focusin", () => {
    if (heroPlayer.enabled && !prefersReducedMotion()) ensureManifestLoaded();
  });
  plate.addEventListener("click", () => {
    if (!heroPlayer.enabled || prefersReducedMotion()) return;
    ensureManifestLoaded();
    heroPlayer.playSlot(slot, { restart: true, releaseAfterHold: true });
  });
}

// ============================================================================
// 28-Illustration Interactive Browser + Story Inspector
// ============================================================================
const cardsByKey = new Map();
const orderedCards = [];
let inkCatalogData = {};

let motionMode = "animated";
let activeCollection = "all";
let activeFormat = "all";
let searchQuery = "";
let waveTimers = [];
let showcaseActive = false;
let showcaseTimer = null;
let showcaseIndex = 0;
let inspectedKey = null;

const playAllBtn = document.querySelector("#play-all-btn");
const showcaseBtn = document.querySelector("#showcase-btn");
const speedBtns = [...document.querySelectorAll("[data-speed]")];
const motionBtns = [...document.querySelectorAll("[data-motion]")];
const scaleBtns = [...document.querySelectorAll("[data-scale]")];
const reviewToggleBtn = document.querySelector("#review-toggle");
const reducedMotionNote = document.querySelector("#reduced-motion-note");
const browseCount = document.querySelector("#browse-count");
const browseEmpty = document.querySelector("#browse-empty");
const clearFiltersBtn = document.querySelector("#clear-filters-btn");
const filterBtns = [...document.querySelectorAll(".filter-btn[data-filter]")];
const formatSelect = document.querySelector("#format-select");
const searchInput = document.querySelector("#scene-search");
const searchClear = document.querySelector("#search-clear");

const inspector = document.querySelector("#story-inspector");
const inspectorEyebrow = document.querySelector("#inspector-eyebrow");
const inspectorTitle = document.querySelector("#inspector-title");
const inspectorClose = document.querySelector("#inspector-close");
const inspectorMeta = document.querySelector("#inspector-meta");
const inspectorScrubber = document.querySelector("#inspector-scrubber");
const inspectorTime = document.querySelector("#inspector-time");
const inspectorPolarity = document.querySelector("#inspector-polarity");
const inspectorPolarityBtn = document.querySelector("#inspector-polarity-btn");
const polarityLightSlot = document.querySelector("#polarity-light-slot");
const polarityDarkSlot = document.querySelector("#polarity-dark-slot");
const inspectorMeans = document.querySelector("#inspector-means");
const inspectorSays = document.querySelector("#inspector-says");
const inspectorBeats = document.querySelector("#inspector-beats");
const inspectorReduced = document.querySelector("#inspector-reduced");
const inspectorReplay = document.querySelector("#inspector-replay");
const inspectorDownloads = document.querySelector("#inspector-downloads");

function buildJsxSnippet(entry) {
  if (entry.style === "ink") {
    const sizeAttr =
      entry.format === "micro-spot"
        ? ' size="micro-spot"'
        : entry.format === "canvas"
          ? ' size="canvas"'
          : "";
    return `import { Illustration } from "@phil8-li/open-illustration/react";\n\n<Illustration name="${entry.name}"${sizeAttr} assetBase="/illustrations" />`;
  }
  if (entry.style === "filled") {
    const hex = currentFilledColor();
    return `import { LegacyIllustration } from "@phil8-li/open-illustration/react/filled";\n\n<div style={{ "--workspace-theme-color": "${hex}" }}>\n  <LegacyIllustration name="${entry.name}" />\n</div>`;
  }
  return `<img src="/illustrations/banner-in-context.svg" alt="" width={1600} height={900} />`;
}

async function getCopyableSvg(entry) {
  const raw = await fetchSvgText(entry.svgHref);
  if (entry.style === "filled") {
    const hex = currentFilledColor();
    return raw.replaceAll(
      "var(--workspace-theme-color, var(--sem-background-inverse))",
      `var(--workspace-theme-color, var(--sem-background-inverse, ${hex}))`
    );
  }
  return raw;
}

function flashLabel(btn, nextText) {
  if (!btn) return;
  if (!btn.dataset.origText) btn.dataset.origText = btn.textContent;
  btn.textContent = nextText;
  window.clearTimeout(Number(btn.dataset.flashTid || 0));
  const tid = window.setTimeout(() => {
    btn.textContent = btn.dataset.origText;
    delete btn.dataset.flashTid;
  }, 1500);
  btn.dataset.flashTid = String(tid);
}

function clearWaveTimers() {
  for (const tid of waveTimers) window.clearTimeout(tid);
  waveTimers = [];
}

function stopShowcase() {
  showcaseActive = false;
  if (showcaseTimer !== null) {
    window.clearTimeout(showcaseTimer);
    showcaseTimer = null;
  }
  if (showcaseBtn) {
    showcaseBtn.setAttribute("aria-pressed", "false");
    showcaseBtn.textContent = "Loop showcase";
  }
}

function getVisibleCards() {
  const vh = window.innerHeight || 900;
  const shown = orderedCards.filter(({ host }) => !host.hidden && !host.closest("[hidden]"));
  const inView = shown.filter(({ host }) => {
    const r = host.getBoundingClientRect();
    return r.bottom > 32 && r.top < vh - 32;
  });
  return inView.length ? inView : shown.slice(0, 8);
}

function syncBeatButtons(canAnimate) {
  for (const btn of document.querySelectorAll(".beat-seek-btn")) {
    btn.disabled = !canAnimate;
  }
}

function syncMotionControls() {
  const reduced = prefersReducedMotion();
  const canAnimate = !reduced && motionMode === "animated";
  if (reducedMotionNote) reducedMotionNote.hidden = !reduced;
  player.setEnabled(canAnimate);
  heroPlayer.setEnabled(canAnimate);
  footerPlayer.setEnabled(canAnimate);

  if (!canAnimate) {
    clearWaveTimers();
    stopShowcase();
  }

  if (playAllBtn) playAllBtn.disabled = !canAnimate;
  if (showcaseBtn) showcaseBtn.disabled = !canAnimate;
  if (inspectorReplay) inspectorReplay.disabled = !canAnimate;
  if (inspectorScrubber) inspectorScrubber.disabled = !canAnimate;
  syncBeatButtons(canAnimate);

  const footerScrub = document.querySelector("#footer-scrub");
  const footerReplay = document.querySelector("#footer-replay");
  if (footerScrub) footerScrub.disabled = !canAnimate;
  if (footerReplay) footerReplay.disabled = !canAnimate;

  for (const btn of speedBtns) btn.disabled = !canAnimate;
  for (const btn of motionBtns) {
    const isActive = reduced ? btn.dataset.motion === "static" : btn.dataset.motion === motionMode;
    btn.setAttribute("aria-pressed", String(isActive));
    btn.disabled = reduced;
  }
}

playAllBtn?.addEventListener("click", () => {
  if (!player.enabled || prefersReducedMotion()) return;
  stopShowcase();
  clearWaveTimers();
  const targets = getVisibleCards();
  ensureManifestLoaded();
  targets.forEach((entry) => {
    hydrateCard(entry);
  });
  targets.forEach((entry, index) => {
    const tid = window.setTimeout(() => {
      if (!player.enabled || prefersReducedMotion() || document.hidden) return;
      player.playSlot(entry.slot, { restart: true, releaseAfterHold: true });
    }, index * 180);
    waveTimers.push(tid);
  });
});

async function stepShowcase() {
  if (!showcaseActive || !player.enabled || prefersReducedMotion() || document.hidden) {
    stopShowcase();
    return;
  }
  const list = getVisibleCards();
  if (!list.length) {
    stopShowcase();
    return;
  }
  const entry = list[showcaseIndex % list.length];
  showcaseIndex = (showcaseIndex + 1) % list.length;

  await Promise.all([ensureManifestLoaded(), hydrateCard(entry)]);
  if (!showcaseActive || !player.enabled || prefersReducedMotion() || document.hidden) {
    stopShowcase();
    return;
  }

  const story = storiesMeta[entry.key];
  player.playSlot(entry.slot, { restart: true, releaseAfterHold: true });

  const playMs = Math.round((story?.duration ?? 1400) / player.playbackRate);
  const settleMs = story?.holds ? 700 + Math.round(playMs / LEAVE_RATE) : 0;
  showcaseTimer = window.setTimeout(stepShowcase, playMs + settleMs + 360);
}

showcaseBtn?.addEventListener("click", () => {
  if (!player.enabled || prefersReducedMotion()) return;
  if (showcaseActive) {
    stopShowcase();
    announce("Showcase loop paused.");
    return;
  }
  clearWaveTimers();
  showcaseActive = true;
  showcaseBtn.setAttribute("aria-pressed", "true");
  showcaseBtn.textContent = "Pause showcase";
  announce("Showcase loop started.");
  stepShowcase();
});

for (const btn of speedBtns) {
  btn.addEventListener("click", () => {
    const rate = Number(btn.dataset.speed);
    player.setPlaybackRate(rate);
    heroPlayer.setPlaybackRate(rate);
    footerPlayer.setPlaybackRate(rate);
    for (const peer of speedBtns) peer.setAttribute("aria-pressed", String(peer === btn));
  });
}

for (const btn of motionBtns) {
  btn.addEventListener("click", () => {
    if (prefersReducedMotion()) return;
    motionMode = btn.dataset.motion;
    syncMotionControls();
  });
}

for (const btn of scaleBtns) {
  btn.addEventListener("click", () => {
    document.body.dataset.scale = btn.dataset.scale;
    for (const peer of scaleBtns) peer.setAttribute("aria-pressed", String(peer === btn));
  });
}

reviewToggleBtn?.addEventListener("click", () => {
  const blind = document.body.dataset.review !== "blind";
  document.body.dataset.review = blind ? "blind" : "";
  reviewToggleBtn.setAttribute("aria-pressed", String(blind));
  reviewToggleBtn.textContent = blind ? "Show captions" : "Hide captions";
  for (const entry of orderedCards) {
    entry.titleBtn.textContent = blind ? `Inspect ${entry.id || entry.key}` : entry.title;
  }
});

// --- Filter & search ---
const pluralScene = new Intl.PluralRules("en-US");
function formatShownCount(shown, total) {
  const form = pluralScene.select(shown);
  return form === "one"
    ? `Showing ${shown} of ${total} illustration`
    : `Showing ${shown} of ${total} illustrations`;
}

function applyFilters({ hydrateInView = false } = {}) {
  const q = searchQuery.trim().toLowerCase();
  let visibleTotal = 0;

  for (const entry of orderedCards) {
    const matchCollection = activeCollection === "all" || entry.style === activeCollection;
    const matchFormat = activeFormat === "all" || entry.format === activeFormat;
    const matchQuery = !q || entry.searchText.includes(q);
    const show = matchCollection && matchFormat && matchQuery;
    entry.host.hidden = !show;
    if (show) visibleTotal += 1;
  }

  for (const sub of document.querySelectorAll("#ink-subgroups .subgroup")) {
    const hasVisible = Boolean(sub.querySelector(".card:not([hidden])"));
    sub.hidden = !hasVisible;
  }

  for (const col of document.querySelectorAll(".collection[data-family]")) {
    const fam = col.dataset.family;
    const hasVisible = Boolean(col.querySelector(".card:not([hidden])"));
    const matchFam = activeCollection === "all" || activeCollection === fam;
    col.hidden = !matchFam || !hasVisible;
  }

  if (browseCount) browseCount.textContent = formatShownCount(visibleTotal, 28);
  if (browseEmpty) browseEmpty.hidden = visibleTotal > 0 || orderedCards.length === 0;
  if (searchClear) searchClear.hidden = searchQuery.length === 0;

  if (hydrateInView) {
    const vh = window.innerHeight || 900;
    for (const entry of orderedCards) {
      if (entry.hydrated || entry.host.hidden || entry.host.closest("[hidden]")) continue;
      const r = entry.host.getBoundingClientRect();
      if (r.bottom > -160 && r.top < vh + 160) {
        hydrateCard(entry);
      }
    }
  }
}

for (const btn of filterBtns) {
  btn.addEventListener("click", () => {
    activeCollection = btn.dataset.filter;
    for (const peer of filterBtns) peer.setAttribute("aria-pressed", String(peer === btn));
    if (activeCollection !== "all" && activeCollection !== "ink") {
      activeFormat = "all";
      if (formatSelect) formatSelect.value = "all";
    }
    applyFilters({ hydrateInView: true });
  });
}

formatSelect?.addEventListener("change", () => {
  activeFormat = formatSelect.value;
  if (activeFormat !== "all" && activeFormat !== "filled" && activeFormat !== "study") {
    if (activeCollection !== "all" && activeCollection !== "ink") {
      activeCollection = "ink";
      for (const peer of filterBtns) peer.setAttribute("aria-pressed", String(peer.dataset.filter === "ink"));
    }
  }
  applyFilters({ hydrateInView: true });
});

searchInput?.addEventListener("input", () => {
  searchQuery = searchInput.value;
  applyFilters({ hydrateInView: true });
});

searchClear?.addEventListener("click", () => {
  searchQuery = "";
  if (searchInput) {
    searchInput.value = "";
    searchInput.focus();
  }
  applyFilters({ hydrateInView: true });
});

clearFiltersBtn?.addEventListener("click", () => {
  activeCollection = "all";
  activeFormat = "all";
  searchQuery = "";
  for (const peer of filterBtns) peer.setAttribute("aria-pressed", String(peer.dataset.filter === "all"));
  if (formatSelect) formatSelect.value = "all";
  if (searchInput) searchInput.value = "";
  applyFilters({ hydrateInView: true });
});

// --- Story Inspector ---
let inspectorOpenToken = 0;

function syncPolarityPreview(key) {
  const entry = cardsByKey.get(key);
  if (!entry || entry.style !== "ink") return;
  const staticSvg = entry.slot?._oiStaticNode;
  if (!staticSvg || staticSvg.tagName?.toLowerCase() !== "svg") {
    polarityLightSlot.replaceChildren();
    polarityDarkSlot.replaceChildren();
    return;
  }
  const lightClone = staticSvg.cloneNode(true);
  const darkClone = staticSvg.cloneNode(true);
  lightClone.style?.removeProperty("opacity");
  darkClone.style?.removeProperty("opacity");
  polarityLightSlot.replaceChildren(lightClone);
  polarityDarkSlot.replaceChildren(darkClone);
}

function syncInspectorClock(run, duration) {
  if (!run) return;
  run.onTime((t, dur) => {
    if (inspectedKey !== run.story.key) return;
    const ms = Math.round(t);
    inspectorScrubber.max = String(dur);
    inspectorScrubber.value = String(ms);
    inspectorTime.textContent = `${ms} / ${dur} ms`;
  });
  run.onDone(() => {
    if (inspectedKey !== run.story.key) return;
    inspectorScrubber.value = "0";
    inspectorTime.textContent = `0 / ${duration} ms`;
  });
}

async function openInspector(key) {
  const entry = cardsByKey.get(key);
  if (!entry) return false;
  const token = ++inspectorOpenToken;

  await Promise.all([ensureManifestLoaded(), hydrateCard(entry)]);
  if (token !== inspectorOpenToken) return false;

  let story = storiesMeta[key];
  if (!story) {
    story = await ensureStoryLoaded(key);
    if (token !== inspectorOpenToken || !story) return false;
  }

  if (inspectedKey && inspectedKey !== key && cardsByKey.has(inspectedKey)) {
    const prev = cardsByKey.get(inspectedKey);
    prev.host.dataset.selected = "false";
    prev.titleBtn.setAttribute("aria-expanded", "false");
    const prevRun = player.activeRuns.get(prev.slot);
    if (prevRun && (prevRun.state === "seeking" || prevRun.state === "paused")) {
      player.stopSlot(prev.slot);
    }
  }

  inspectedKey = key;
  entry.host.dataset.selected = "true";
  entry.titleBtn.setAttribute("aria-expanded", "true");

  const formatLabel = FORMAT_LABELS[story.format] ?? story.format;
  inspectorEyebrow.textContent = `${formatLabel} · ${story.id} · ${story.key}`;
  inspectorTitle.textContent = story.title;

  const rungLabel = RUNG_LABELS[story.rung] ?? `Rung ${story.rung}`;
  const holdLabel = story.holds ? "Holds on hover" : "Once";
  inspectorMeta.replaceChildren();
  [rungLabel, holdLabel, `${story.duration} ms`].forEach((value, idx) => {
    if (idx > 0) {
      const sep = document.createElement("span");
      sep.className = "inspector-meta-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "·";
      inspectorMeta.append(sep);
    }
    const strong = document.createElement("strong");
    strong.textContent = value;
    inspectorMeta.append(strong);
  });

  inspectorMeans.textContent = story.means;
  inspectorSays.textContent = story.says;

  const canAnimate = !prefersReducedMotion() && motionMode === "animated";
  inspectorScrubber.max = String(story.duration);
  inspectorScrubber.value = "0";
  inspectorScrubber.disabled = !canAnimate;
  inspectorTime.textContent = `0 / ${story.duration} ms`;

  // Scope Compare polarity strictly to monochrome Ink scenes
  const isInk = entry.style === "ink";
  inspectorPolarityBtn.hidden = !isInk;
  if (!isInk) {
    inspectorPolarity.hidden = true;
    inspectorPolarityBtn.setAttribute("aria-pressed", "false");
  } else if (!inspectorPolarity.hidden) {
    syncPolarityPreview(key);
  }

  inspectorBeats.replaceChildren();
  for (const beat of story.beats) {
    const li = document.createElement("li");
    const timeBtn = document.createElement("button");
    timeBtn.type = "button";
    timeBtn.className = "beat-seek-btn";
    timeBtn.textContent = `${beat.at} ms`;
    timeBtn.disabled = !canAnimate;
    timeBtn.setAttribute("aria-label", `Jump to ${beat.at} milliseconds`);
    timeBtn.addEventListener("click", () => {
      if (!player.enabled || prefersReducedMotion()) return;
      inspectorScrubber.value = String(beat.at);
      inspectorTime.textContent = `${beat.at} / ${story.duration} ms`;
      player.seekKey(key, beat.at);
    });
    const desc = document.createElement("span");
    desc.textContent = beat.label;
    li.append(timeBtn, desc);
    inspectorBeats.append(li);
  }

  inspectorReduced.textContent = story.reducedMotion;

  inspectorDownloads.replaceChildren();
  const copySvgBtn = document.createElement("button");
  copySvgBtn.type = "button";
  copySvgBtn.className = "card-act";
  copySvgBtn.textContent = "Copy SVG";
  copySvgBtn.setAttribute("aria-label", `Copy SVG for ${story.title}`);
  copySvgBtn.addEventListener("click", async () => {
    try {
      const svg = await getCopyableSvg(entry);
      if (await copyText(svg)) {
        flashLabel(copySvgBtn, "Copied");
        announce(`Copied SVG for ${story.title}.`);
      }
    } catch {}
  });
  inspectorDownloads.append(copySvgBtn);

  const copyJsxBtn = document.createElement("button");
  copyJsxBtn.type = "button";
  copyJsxBtn.className = "card-act";
  copyJsxBtn.textContent = "Copy JSX";
  copyJsxBtn.setAttribute("aria-label", `Copy React JSX for ${story.title}`);
  copyJsxBtn.addEventListener("click", async () => {
    if (await copyText(buildJsxSnippet(entry))) {
      flashLabel(copyJsxBtn, "Copied");
      announce(`Copied React JSX for ${story.title}.`);
    }
  });
  inspectorDownloads.append(copyJsxBtn);

  for (const [label, href] of entry.files) {
    const a = document.createElement("a");
    a.className = "card-act";
    a.href = href;
    a.download = "";
    a.textContent = label;
    a.setAttribute("aria-label", `Download ${story.title} ${label}`);
    inspectorDownloads.append(a);
  }

  inspectorReplay.disabled = !canAnimate;
  inspector.hidden = false;
  return true;
}

function closeInspector({ returnFocus = false } = {}) {
  if (!inspectedKey) return;
  const prev = cardsByKey.get(inspectedKey);
  if (prev) {
    prev.host.dataset.selected = "false";
    prev.titleBtn.setAttribute("aria-expanded", "false");
    const prevRun = player.activeRuns.get(prev.slot);
    if (prevRun && (prevRun.state === "seeking" || prevRun.state === "paused")) {
      player.stopSlot(prev.slot);
    }
    if (returnFocus) prev.titleBtn.focus();
  }
  inspectedKey = null;
  inspector.hidden = true;
}

inspectorScrubber?.addEventListener("input", () => {
  if (!inspectedKey || !player.enabled || prefersReducedMotion()) return;
  const ms = Number(inspectorScrubber.value);
  const dur = storiesMeta[inspectedKey]?.duration ?? Number(inspectorScrubber.max);
  inspectorTime.textContent = `${ms} / ${dur} ms`;
  player.seekKey(inspectedKey, ms);
});

inspectorPolarityBtn?.addEventListener("click", () => {
  const open = inspectorPolarity.hidden;
  inspectorPolarity.hidden = !open;
  inspectorPolarityBtn.setAttribute("aria-pressed", String(open));
  if (open && inspectedKey) syncPolarityPreview(inspectedKey);
});

inspectorClose?.addEventListener("click", () => closeInspector({ returnFocus: true }));

inspectorReplay?.addEventListener("click", async () => {
  if (!inspectedKey || !player.enabled || prefersReducedMotion()) return;
  const entry = cardsByKey.get(inspectedKey);
  const story = storiesMeta[inspectedKey];
  if (!entry || !story) return;
  stopShowcase();
  entry.host.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
  const run = await player.playSlot(entry.slot, { restart: true, releaseAfterHold: true });
  syncInspectorClock(run, story.duration);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && inspector && !inspector.hidden) {
    const focusInside = inspector.contains(document.activeElement);
    closeInspector({ returnFocus: focusInside });
  }
});

// --- Lazy card hydration + Card builder ---
const cardsByElement = new WeakMap();

async function hydrateCard(entry, { force = false } = {}) {
  if (!entry) return false;
  if (entry.hydrated && !force) return true;
  if (entry.hydratePromise && !force) return entry.hydratePromise;

  entry.slot.dataset.slotState = "loading";
  const job = (async () => {
    try {
      const txt =
        entry.style === "ink"
          ? await fetchInkDisplaySvg(entry.svgBasename)
          : await fetchSvgText(entry.svgHref);
      const svg = parseInlineSvg(txt, {
        scopeIdPrefix: entry.style === "study" ? "rest-study" : null,
        stripInkId: entry.style === "ink",
      });
      entry.slot._oiStaticNode = svg;
      entry.slot.dataset.slotState = "ready";
      entry.hydrated = true;
      if (!player.activeRuns.get(entry.slot)) {
        entry.slot.replaceChildren(svg);
      }
      if (inspectedKey === entry.key && !inspectorPolarity.hidden) {
        syncPolarityPreview(entry.key);
      }
      return true;
    } catch (err) {
      entry.hydrated = false;
      console.warn(`[open-illustration] Artwork "${entry.key}" could not load:`, err);
      renderSlotError(entry.slot, {
        label: "Artwork unavailable",
        onRetry: () => hydrateCard(entry, { force: true }),
      });
      return false;
    } finally {
      if (entry.hydratePromise === job) entry.hydratePromise = null;
    }
  })();

  entry.hydratePromise = job;
  return job;
}

const cardObserver =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          for (const ioEntry of entries) {
            if (!ioEntry.isIntersecting) continue;
            cardObserver.unobserve(ioEntry.target);
            const cardEntry = cardsByElement.get(ioEntry.target);
            if (cardEntry) hydrateCard(cardEntry);
          }
        },
        { rootMargin: "160px 0px" }
      )
    : null;

function createCard({ key, style, name, format, id, title, description, svgHref, svgBasename = null, files, extraClass = "" }) {
  const figure = document.createElement("figure");
  figure.className = extraClass ? `card ${extraClass}` : "card";
  figure.dataset.fxHost = "";
  figure.dataset.storyKey = key;
  figure.dataset.format = format;
  figure.dataset.selected = "false";

  const slot = document.createElement("div");
  slot.className = "fx-slot";
  slot.dataset.fxSlot = key;
  slot.dataset.slotState = "pending";
  slot.append(makeSlotPlaceholder());

  const caption = document.createElement("figcaption");
  const head = document.createElement("div");
  head.className = "card-head";

  const titleBtn = document.createElement("button");
  titleBtn.type = "button";
  titleBtn.className = "card-title-btn";
  titleBtn.textContent = title;
  titleBtn.setAttribute("aria-controls", "story-inspector");
  titleBtn.setAttribute("aria-expanded", "false");
  head.append(titleBtn);

  if (id) {
    const code = document.createElement("span");
    code.className = "card-id";
    code.textContent = id;
    head.append(code);
  }
  caption.append(head);

  if (description) {
    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = description;
    caption.append(desc);
  }

  const entry = {
    key,
    style,
    name,
    format,
    id,
    title,
    svgHref,
    svgBasename,
    files,
    host: figure,
    slot,
    titleBtn,
    hydrated: false,
    hydratePromise: null,
    searchText: `${title} ${name} ${id} ${style} ${format} ${description || ""}`.toLowerCase(),
  };

  slot._oiHydrate = () => hydrateCard(entry);

  const links = document.createElement("div");
  links.className = "card-links";

  const copySvg = document.createElement("button");
  copySvg.type = "button";
  copySvg.className = "card-act";
  copySvg.textContent = "Copy SVG";
  copySvg.setAttribute("aria-label", `Copy SVG for ${title}`);
  copySvg.addEventListener("click", async () => {
    try {
      const svg = await getCopyableSvg(entry);
      if (await copyText(svg)) {
        flashLabel(copySvg, "Copied");
        announce(`Copied SVG for ${title}.`);
      }
    } catch {}
  });
  links.append(copySvg);

  const copyJsx = document.createElement("button");
  copyJsx.type = "button";
  copyJsx.className = "card-act";
  copyJsx.textContent = "Copy JSX";
  copyJsx.setAttribute("aria-label", `Copy React JSX for ${title}`);
  copyJsx.addEventListener("click", async () => {
    if (await copyText(buildJsxSnippet(entry))) {
      flashLabel(copyJsx, "Copied");
      announce(`Copied React JSX for ${title}.`);
    }
  });
  links.append(copyJsx);

  for (const [label, url] of files) {
    const link = document.createElement("a");
    link.className = "card-act";
    link.href = url;
    link.download = "";
    link.textContent = label;
    link.setAttribute("aria-label", `Download ${title} ${label}`);
    links.append(link);
  }

  caption.append(links);
  figure.append(slot, caption);

  cardsByKey.set(key, entry);
  cardsByElement.set(figure, entry);
  orderedCards.push(entry);

  ensureStoryStub(key);
  safeBind(player, figure, slot, key);

  if (cardObserver) {
    cardObserver.observe(figure);
  } else {
    hydrateCard(entry);
  }

  figure.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch" && showcaseActive) stopShowcase();
    hydrateCard(entry);
    if (e.pointerType !== "touch" && player.enabled && !prefersReducedMotion()) {
      ensureManifestLoaded();
    }
  });

  figure.addEventListener("focusin", () => {
    hydrateCard(entry);
    if (player.enabled && !prefersReducedMotion()) ensureManifestLoaded();
  });

  titleBtn.addEventListener("click", async () => {
    stopShowcase();
    const opened = await openInspector(key);
    if (opened && player.enabled && !prefersReducedMotion()) {
      const run = await player.playSlot(slot, { restart: true, releaseAfterHold: true });
      const story = storiesMeta[key];
      if (story) syncInspectorClock(run, story.duration);
    }
  });

  return entry;
}

// --- Mount Ink (23), Filled (4), and Study (1) shells lazily ---
const statusEl = document.querySelector("#status");
const inkSection = document.querySelector("#ink");
const inkSubgroups = document.querySelector("#ink-subgroups");
const filledGallery = document.querySelector("#filled-gallery");
const studyGallery = document.querySelector("#study-gallery");

if ("IntersectionObserver" in window) {
  const browseManifestIo = new IntersectionObserver(
    (entries) => {
      for (const ioEntry of entries) {
        if (ioEntry.isIntersecting) {
          browseManifestIo.disconnect();
          if (player.enabled && !prefersReducedMotion()) ensureManifestLoaded();
          break;
        }
      }
    },
    { threshold: 0.01, rootMargin: "0px" }
  );
  for (const el of [inkSubgroups, filledGallery, studyGallery]) {
    if (el) browseManifestIo.observe(el);
  }
}

const filledEntries = [];
for (const item of FILLED_ITEMS) {
  const key = `filled/${item.name}`;
  const svgHref = `${FILLED_BASE}archive/${item.name}.svg`;
  const entry = createCard({
    key,
    style: "filled",
    name: item.name,
    format: "filled",
    id: item.id,
    title: item.title,
    description: item.description,
    svgHref,
    files: [["SVG", svgHref]],
  });
  filledGallery?.append(entry.host);
  filledEntries.push(entry);
}

const studyKey = `study/${STUDY_ITEM.name}`;
const studyEntry = createCard({
  key: studyKey,
  style: "study",
  name: STUDY_ITEM.name,
  format: "study",
  id: STUDY_ITEM.id,
  title: STUDY_ITEM.title,
  description: STUDY_ITEM.description,
  svgHref: STUDY_ITEM.src,
  files: [["SVG", STUDY_ITEM.src]],
  extraClass: "card--study",
});
studyGallery?.append(studyEntry.host);

const CATALOG_FAILURE = "The Ink catalog could not load, so the 23 Ink scenes are missing.";
async function loadInkCatalog() {
  try {
    const response = await fetch(INK_BASE + "catalog.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    inkCatalogData = await response.json();
    if (!inkCatalogData || typeof inkCatalogData !== "object") throw new Error("Malformed catalog");
    inkSubgroups?.replaceChildren();

    const inferFormat = (name) => {
      if (storiesMeta[`ink/${name}`]?.format) return storiesMeta[`ink/${name}`].format;
      if (name.endsWith("-micro")) return "micro-spot";
      if (name.endsWith("-canvas")) return "canvas";
      return "compact";
    };

    const inkEntries = [];
    for (const group of INK_GROUPS) {
      const assets = Object.entries(inkCatalogData).filter(([name]) => inferFormat(name) === group.format);
      if (!assets.length) continue;

      const wrapper = document.createElement("div");
      wrapper.className = "subgroup";

      const heading = document.createElement("h4");
      heading.className = "subgroup-head";
      heading.textContent = group.title;
      const meta = document.createElement("span");
      meta.className = "subgroup-meta";
      meta.textContent = group.meta;
      heading.append(" ", meta);

      const grid = document.createElement("div");
      grid.className = group.gridClass;

      for (const [name, asset] of assets) {
        const key = `ink/${name}`;
        const svgHref = INK_BASE + asset.src;
        const svgBasename = asset.src.replace(/^artwork\//, "");
        const entry = createCard({
          key,
          style: "ink",
          name,
          format: group.format,
          id: asset.id,
          title: asset.title,
          description: asset.description,
          svgHref,
          svgBasename,
          files: [
            ["SVG", svgHref],
            ["PNG", INK_BASE + asset.rasterSrc],
          ],
        });
        grid.append(entry.host);
        inkEntries.push(entry);
      }

      wrapper.append(heading, grid);
      inkSubgroups?.append(wrapper);
    }

    // Keep document order: Ink (23) -> Filled (4) -> Study (1)
    orderedCards.length = 0;
    orderedCards.push(...inkEntries, ...filledEntries, studyEntry);

    if (statusEl) statusEl.hidden = true;
    if (inkSection) inkSection.dataset.loaded = "ok";
    clearFailure("catalog");
    applyFilters();
  } catch (err) {
    console.warn("[open-illustration] Ink catalog unavailable:", err);
    if (inkSection) inkSection.dataset.loaded = "error";
    if (statusEl) statusEl.hidden = true;
    reportFailure("catalog", CATALOG_FAILURE);
    applyFilters();
  }
}
const inkPromise = loadInkCatalog();

// ============================================================================
// Footer "Try it on this page" interactive playground (lazily hydrated)
// ============================================================================
const footerArtBtn = document.querySelector("#footer-art-btn");
const footerArtSlot = document.querySelector("#footer-art-slot");
const footerSelTag = document.querySelector("#footer-sel-tag");
const footerSceneBtns = [...document.querySelectorAll(".tweak-scene-btn[data-footer-scene]")];
const footerSceneVal = document.querySelector("#footer-scene-val");
const footerScrub = document.querySelector("#footer-scrub");
const footerScrubWrap = document.querySelector("#footer-scrub-wrap");
const footerScrubVal = document.querySelector("#footer-scrub-val");
const footerReplayBtn = document.querySelector("#footer-replay");

const FOOTER_SCENES = {
  "ink/document-writing": { label: "Writer", style: "ink", file: "document-writing-v1.svg" },
  "ink/collaboration": { label: "Duo", style: "ink", file: "collaboration-v3.svg" },
  "ink/artifacts": { label: "Paperclip", style: "ink", file: "artifacts-v3.svg" },
  "ink/welcome": { label: "Doorway", style: "ink", file: "welcome-v3.svg" },
  "filled/welcome": { label: "Welcome", style: "filled", src: FILLED_BASE + "archive/welcome.svg" },
  "filled/team": { label: "Team", style: "filled", src: FILLED_BASE + "archive/team.svg" },
};

for (const key of Object.keys(FOOTER_SCENES)) ensureStoryStub(key);

let activeFooterKey = "ink/document-writing";
let unbindFooterHost = () => {};
let footerMountToken = 0;
let footerHydrated = false;
let footerMountInFlight = null; // { key, token, promise }

function setFooterScrubUi(pct, ms = 0) {
  const clamped = Math.max(0, Math.min(100, pct));
  if (footerScrub) footerScrub.value = String(Math.round(clamped));
  if (footerScrubWrap) footerScrubWrap.style.setProperty("--scrub-frac", String(clamped / 100));
  if (footerScrubVal) footerScrubVal.textContent = `${Math.round(clamped)}% · ${Math.round(ms)} ms`;
}

function attachFooterClock(run) {
  if (!run) return;
  run.onTime((t, dur) => {
    if (run.story.key !== activeFooterKey) return;
    setFooterScrubUi(dur > 0 ? (t / dur) * 100 : 0, t);
  });
  run.onDone(() => {
    if (run.story.key !== activeFooterKey) return;
    setFooterScrubUi(0, 0);
  });
}

function mountFooterScene(key, { force = false } = {}) {
  const cfg = FOOTER_SCENES[key];
  if (!cfg || !footerArtSlot || !footerArtBtn) return Promise.resolve(false);
  if (!force && footerHydrated && activeFooterKey === key && footerArtSlot.dataset.slotState === "ready") {
    return Promise.resolve(true);
  }
  if (!force && footerMountInFlight && footerMountInFlight.key === key) {
    return footerMountInFlight.promise;
  }

  activeFooterKey = key;
  const token = ++footerMountToken;
  const isSwitch = footerArtSlot._oiStoryKey !== key;

  if (isSwitch || force) {
    unbindFooterHost();
    unbindFooterHost = () => {};
    footerPlayer.stopSlot(footerArtSlot);
    setFooterScrubUi(0, 0);
  }

  if (footerSelTag) footerSelTag.textContent = key;
  if (footerSceneVal) footerSceneVal.textContent = cfg.label;
  for (const btn of footerSceneBtns) {
    btn.setAttribute("aria-pressed", String(btn.dataset.footerScene === key));
  }

  footerArtSlot.dataset.slotState = "loading";
  const promise = (async () => {
    try {
      const txt = cfg.style === "ink" ? await fetchInkDisplaySvg(cfg.file) : await fetchSvgText(cfg.src);
      if (token !== footerMountToken) return false;
      const svg = parseInlineSvg(txt, { stripInkId: cfg.style === "ink" });
      footerArtSlot.dataset.slotState = "ready";
      footerHydrated = true;
      if (!footerPlayer.activeRuns.get(footerArtSlot)) {
        footerArtSlot.replaceChildren(svg);
      }
      // Guarantee the winning mount always owns a valid binding for `key` and its real static SVG.
      if (footerArtSlot._oiStoryKey !== key || footerPlayer.getStats().boundSlots === 0) {
        unbindFooterHost = safeBind(footerPlayer, footerArtBtn, footerArtSlot, key);
      }
      footerArtSlot._oiStaticNode = svg;
      return true;
    } catch {
      if (token === footerMountToken) {
        footerHydrated = false;
        renderSlotError(footerArtSlot, { label: "Artwork unavailable · Click to retry" });
      }
      return false;
    } finally {
      if (footerMountInFlight?.token === token) footerMountInFlight = null;
    }
  })();

  footerMountInFlight = { key, token, promise };
  return promise;
}

function ensureFooterHydrated() {
  if (footerHydrated && footerArtSlot?.dataset.slotState === "ready") return Promise.resolve(true);
  if (footerMountInFlight && footerMountInFlight.key === activeFooterKey) {
    return footerMountInFlight.promise;
  }
  return mountFooterScene(activeFooterKey);
}

if (footerArtSlot && footerArtBtn) {
  footerArtSlot.replaceChildren(makeSlotPlaceholder());
  footerArtSlot._oiHydrate = ensureFooterHydrated;
  unbindFooterHost = safeBind(footerPlayer, footerArtBtn, footerArtSlot, activeFooterKey);

  footerArtBtn.addEventListener("pointerenter", (e) => {
    ensureFooterHydrated();
    if (e.pointerType !== "touch" && footerPlayer.enabled && !prefersReducedMotion()) {
      ensureManifestLoaded();
    }
  });
  footerArtBtn.addEventListener("focusin", () => {
    ensureFooterHydrated();
    if (footerPlayer.enabled && !prefersReducedMotion()) ensureManifestLoaded();
  });

  if (footerEl && "IntersectionObserver" in window) {
    const footerIo = new IntersectionObserver(
      (entries) => {
        for (const ioEntry of entries) {
          if (ioEntry.isIntersecting) {
            footerIo.disconnect();
            ensureFooterHydrated();
            break;
          }
        }
      },
      { rootMargin: "200px 0px" }
    );
    footerIo.observe(footerEl);
  } else {
    ensureFooterHydrated();
  }
}

for (const btn of footerSceneBtns) {
  btn.addEventListener("click", () => {
    ensureManifestLoaded();
    mountFooterScene(btn.dataset.footerScene);
    announce(`Footer scene switched to ${FOOTER_SCENES[btn.dataset.footerScene]?.label || "scene"}.`);
  });
}

footerScrub?.addEventListener("input", async () => {
  if (!footerPlayer.enabled || prefersReducedMotion()) return;
  const pct = Number(footerScrub.value);
  await Promise.all([ensureFooterHydrated(), ensureManifestLoaded()]);
  const dur = storiesMeta[activeFooterKey]?.duration ?? 1500;
  const ms = Math.round((pct / 100) * dur);
  setFooterScrubUi(pct, ms);
  footerPlayer.seekKey(activeFooterKey, ms === 0 ? "rest" : ms);
});

async function replayFooterScene() {
  if (!footerArtSlot) return;
  if (footerArtSlot.dataset.slotState === "error") {
    const ok = await mountFooterScene(activeFooterKey, { force: true });
    if (!ok) return;
  }
  if (!footerPlayer.enabled || prefersReducedMotion()) return;
  const ok = await ensureFooterHydrated();
  if (!ok) return;
  const run = await footerPlayer.playSlot(footerArtSlot, { restart: true, releaseAfterHold: true });
  attachFooterClock(run);
}

footerReplayBtn?.addEventListener("click", replayFooterScene);
footerArtBtn?.addEventListener("click", replayFooterScene);

reducedMedia.addEventListener("change", () => {
  syncMotionControls();
  scheduleScrollFrame();
});

// Stop showcase and wave timers when the tab is hidden; players pause/resume their own rAF clocks.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearWaveTimers();
    stopShowcase();
  }
});

// Inline Retry for every recorded failure (the page-level watchdog reloads if this module never ran).
let retrying = false;
window.__oiRetry = async () => {
  if (retrying) return;
  retrying = true;
  const retryBtn = document.querySelector("#browse-retry");
  if (retryBtn) {
    retryBtn.setAttribute("aria-disabled", "true");
    retryBtn.textContent = "Retrying\u2026";
  }
  const jobs = [];
  if (loadFailures.has("manifest")) {
    jobs.push(
      ensureManifestLoaded().then(() => {
        syncMotionControls();
      })
    );
  }
  if (loadFailures.has("catalog")) jobs.push(loadInkCatalog());
  for (const id of [...loadFailures.keys()]) {
    if (id.startsWith("story:")) jobs.push(ensureStoryLoaded(id.slice(6)));
  }
  for (const entry of orderedCards) {
    if (entry.slot.dataset.slotState === "error") {
      jobs.push(hydrateCard(entry, { force: true }));
    }
  }
  if (familyArt?.dataset.slotState === "error") {
    jobs.push(renderFamily(activeFamily, { force: true }));
  }
  if (footerArtSlot?.dataset.slotState === "error") {
    jobs.push(mountFooterScene(activeFooterKey, { force: true }));
  }
  await Promise.all(jobs);
  if (retryBtn) {
    retryBtn.removeAttribute("aria-disabled");
    retryBtn.textContent = "Retry";
  }
  retrying = false;
  announce(loadFailures.size ? "Some items still could not load." : "Gallery loaded.");
};

applyInkPalette("forest");
syncMotionControls();
await inkPromise;
window.__oiReady = true;
