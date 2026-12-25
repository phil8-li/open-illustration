// Open Illustration landing page & interactive scene browser.
// Zero dependencies, strictly relative paths for GitHub Pages subpath safety.
// Reuses ../animation/engine/player.mjs directly with lazy per-story ESM loading.

import {
  IllustrationMotionPlayer,
  prefersReducedMotion,
  LEAVE_RATE,
} from "../animation/engine/player.mjs";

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
  const heroHref = document.querySelector(".hero-art-slot use, .hero-plate-slot use")?.getAttribute("href") || "";
  if (heroHref.includes("/variants/svg/")) return INK_VARIANT_SVG_BASE;
  return INK_ARTWORK_SVG_BASE;
}

const INK_DISPLAY_SVG_BASE = detectInkDisplayBase();

// Cached text fetcher with reject eviction so Retry and variant fallback always recover cleanly.
const svgTextCache = new Map();
async function fetchSvgText(url) {
  if (!svgTextCache.has(url)) {
    const promise = fetch(url, { signal: AbortSignal.timeout?.(30000) })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        // A server can answer a missing file with a page and status 200. That page must not stay in the cache.
        if (!/^\uFEFF?(?:\s|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>)*<svg\b[\s\S]*(?:\/>|<\/svg>\s*$)/i.test(text)) {
          throw new Error(`Not an SVG: ${url}`);
        }
        return text;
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
  { format: "micro-spot", title: "Micro-spot", meta: "64 × 48", gridClass: "gallery" },
  { format: "compact", title: "Compact", meta: "4:3", gridClass: "gallery" },
  { format: "canvas", title: "Canvas", meta: "520 × 390", gridClass: "gallery gallery--canvas" },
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

// Workspace theme color presets for the 4 archived Command Space Filled SVGs (live oklch derivation).
const FILLED_SWATCHES = {
  vermilion: { label: "Vermilion", light: "#e65c00", dark: "#f27a2e" },
  forest: { label: "Forest", light: "#33563e", dark: "#78b38c" },
  slate: { label: "Slate", light: "#2f4860", dark: "#84a9cc" },
  indigo: { label: "Indigo", light: "#3b4999", dark: "#8fa0f0" },
  ochre: { label: "Ochre", light: "#7c5318", dark: "#d4a862" },
  teal: { label: "Teal", light: "#1f5c5b", dark: "#73b8b5" },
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
      ["Topology", "3,858 subpaths → 1,186 islands"],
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
    const hadFocus = panel.contains(document.activeElement);
    panel.hidden = true;
    if (hadFocus) focusHeading(document.querySelector("#browse-heading"));
    return;
  }
  // The panel is an alert: writing the same text again would read it out again.
  const text = [...loadFailures.values()].join(" ");
  if (msg.textContent !== text) msg.textContent = text;
  if (panel.hidden) panel.hidden = false;
}

function focusHeading(heading) {
  if (!heading) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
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

/**
 * Show an error in a slot. It is no live region: many slots can fail at once, and `#live-status` speaks for all of them.
 * `onRetry` is the only way to load again, and gives true when the artwork is there. It never sits inside another button.
 */
function renderSlotError(slot, { label = "Artwork unavailable", title = "", onRetry = null } = {}) {
  if (!slot) return;
  const hadFocus = slot.contains(document.activeElement);
  slot.dataset.slotState = "error";
  const inButton = Boolean(slot.closest?.("button"));
  const box = document.createElement(inButton ? "span" : "div");
  box.className = "slot-fallback";

  const msg = document.createElement("span");
  msg.className = "slot-fallback-msg";
  msg.textContent = label;
  box.append(msg);

  let btn = null;
  if (typeof onRetry === "function" && !inButton) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot-retry-btn";
    btn.textContent = "Retry";
    if (title) btn.setAttribute("aria-label", `Retry ${title}`);
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const ok = await onRetry();
      if (ok !== null) announce(ok ? "Artwork loaded." : "Artwork still could not load.");
    });
    box.append(btn);
  }

  slot.replaceChildren(box);
  if (hadFocus) btn?.focus({ preventScroll: true });
}

/** Put artwork in a slot. If its Retry button had the focus, `next` gets it, because the button goes away. */
function showArtwork(slot, svg, next) {
  const hadFocus = slot.contains(document.activeElement);
  slot.replaceChildren(svg);
  if (hadFocus) next?.focus({ preventScroll: true });
}

// ============================================================================
// Theme (Warm archival paper Light default + persisted Paper/Sumi toggle)
// & Filled workspace theme color swatches (scoped to #filled)
// ============================================================================
const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
// Single Paper/Sumi theme toggle in the gallery bar; preserves #theme-toggle hook
// used by scripts/verify-animations.mjs, verify-browser-cdp.mjs, and capture-and-verify.mjs.
const themeToggleBtn = document.querySelector("#theme-toggle");
const themeIcon = document.querySelector("#theme-icon");
const themeLabels = [...document.querySelectorAll("[data-theme-label]")];
const filledSection = document.querySelector("#filled");
const filledColorInput = document.querySelector("#filled-color-input");
const filledColorHex = document.querySelector("#filled-color-hex");
const allSwatchBtns = [...document.querySelectorAll(".swatch-btn[data-ink]")];

let activeInkKey = "vermilion";
let customFilledHex = null;

function effectiveTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function syncThemeMeta() {
  const isDark = effectiveTheme() === "dark";
  const bg = isDark ? "#191816" : "#fbf9f5";
  let meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = bg;
}

function applyFilledSwatch(key, { announceChange = false } = {}) {
  const preset = FILLED_SWATCHES[key];
  if (!preset) return;
  activeInkKey = key;
  customFilledHex = null;
  const hex = effectiveTheme() === "dark" ? preset.dark : preset.light;
  if (filledSection) filledSection.style.setProperty("--workspace-theme-color", hex);
  if (filledColorInput) filledColorInput.value = hex;
  if (filledColorHex) filledColorHex.textContent = hex;

  for (const btn of allSwatchBtns) {
    btn.setAttribute("aria-pressed", String(btn.dataset.ink === key));
  }

  if (announceChange) announce(`Filled workspace ink set to ${preset.label}.`);
}

function applyCustomFilledHex(hex) {
  customFilledHex = hex.toLowerCase();
  if (filledSection) filledSection.style.setProperty("--workspace-theme-color", customFilledHex);
  if (filledColorHex) filledColorHex.textContent = customFilledHex;
  for (const btn of allSwatchBtns) {
    btn.setAttribute("aria-pressed", "false");
  }
}

function currentFilledColor() {
  if (customFilledHex) return customFilledHex;
  const preset = FILLED_SWATCHES[activeInkKey] || FILLED_SWATCHES.vermilion;
  return effectiveTheme() === "dark" ? preset.dark : preset.light;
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
  if (!customFilledHex) applyFilledSwatch(activeInkKey);
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document.documentElement.classList.remove("theme-switching");
    });
  });
  announce(`Switched to ${next} theme.`);
}

themeToggleBtn?.addEventListener("click", toggleTheme);

for (const btn of allSwatchBtns) {
  btn.addEventListener("click", () => {
    applyFilledSwatch(btn.dataset.ink, { announceChange: true });
  });
}

filledColorInput?.addEventListener("input", () => {
  applyCustomFilledHex(filledColorInput.value);
});

syncThemeControls();

// ============================================================================
// Floating pill brand focus helper
// ============================================================================
const footerEl = document.querySelector("#footer");
const navBrandLink = document.querySelector(".pill-brand");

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

for (const btn of document.querySelectorAll("[data-copy-install]")) {
  btn.addEventListener("click", async () => {
    const ok = await copyText(btn.dataset.copyInstall);
    if (!ok) return;
    btn.dataset.copied = "true";
    const prevLabel = btn.getAttribute("aria-label") || "Copy pinned npm install command";
    btn.setAttribute("aria-label", "Copied npm install command");
    announce("Pinned npm install command copied to clipboard.");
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
  if (!spec || !familyArt || !familySpecsEl) return false;
  if (fromUser) familyUserPinned = true;
  // An error stays until Retry: a pointer or a focus that passes must not load again.
  if (!force && activeFamily === key && familyArt.dataset.rendered === key && /^(ready|error)$/.test(familyArt.dataset.slotState)) {
    return familyArt.dataset.slotState === "ready";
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
    if (token !== familyRenderToken) return null;
    const svg = parseInlineSvg(txt, {
      scopeIdPrefix: spec.kind === "study" ? `family-${key}` : null,
      stripInkId: spec.kind === "ink",
    });
    familyArt.dataset.slotState = "ready";
    showArtwork(familyArt, svg, familyRows.find((row) => row.dataset.familySelect === key));
    return true;
  } catch {
    if (token !== familyRenderToken) return null;
    renderSlotError(familyArt, {
      label: "Preview unavailable",
      title: "preview",
      onRetry: () => renderFamily(key, { fromUser: true, force: true }),
    });
    return false;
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

  // Passive scroll progression through #families (yields once hovered/clicked/focused)
  if (familiesHydrated && !familyUserPinned && familiesSection && !reducedMedia.matches) {
    const r = familiesSection.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const p = Math.max(0, Math.min(1, (vh * 0.55 - r.top) / Math.max(1, r.height * 0.65)));
    const next = p < 0.34 ? "ink" : p < 0.7 ? "filled" : "study";
    if (next !== activeFamily) renderFamily(next);
  }
}

function scheduleScrollFrame() {
  if (!scrollRaf) scrollRaf = window.requestAnimationFrame(onScrollFrame);
}

window.addEventListener("scroll", scheduleScrollFrame, { passive: true });
window.addEventListener("resize", scheduleScrollFrame, { passive: true });
onScrollFrame();

// ============================================================================
// Wire Hero, Browser, and Footer players (manifest loads lazily)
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

// --- Hero H4 interactive physics-rigged fude-ink centerpiece (manifest loads lazily) ---
const heroStageEl = document.querySelector(".hero-stage");
const heroArtFrame = document.querySelector("#hero-art-frame");
const heroArtBtn = document.querySelector("#hero-art-btn");
const heroArtSlot = document.querySelector("#hero-art-slot");
const heroReplayBtn = document.querySelector("#hero-replay-btn");

if (heroArtBtn && heroArtSlot) {
  const heroKey = heroArtBtn.dataset.heroStoryKey || "ink/welcome";
  ensureStoryStub(heroKey);
  safeBind(heroPlayer, heroArtBtn, heroArtSlot, heroKey);
  heroArtBtn.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch" && heroPlayer.enabled && !prefersReducedMotion()) {
      ensureManifestLoaded();
    }
  });
  heroArtBtn.addEventListener("focusin", () => {
    if (heroPlayer.enabled && !prefersReducedMotion()) ensureManifestLoaded();
  });
  const playHero = () => {
    if (!heroPlayer.enabled || prefersReducedMotion()) return;
    ensureManifestLoaded();
    heroPlayer.playSlot(heroArtSlot, { restart: true, releaseAfterHold: true });
    announce("Replaying hero illustration.");
  };
  heroArtBtn.addEventListener("click", playHero);
  heroReplayBtn?.addEventListener("click", playHero);
}

// Critically-damped pointer spring on the H4 foreground SVG plane (zeta ~0.93, halts cleanly at rest
// and completely disabled under prefers-reduced-motion or Static mode — zero idle rAF loop).
const heroSpring = {
  x: 0, y: 0, rot: 0,
  vx: 0, vy: 0, vrot: 0,
  tx: 0, ty: 0, trot: 0,
  raf: 0, last: 0,
};

function resetHeroSpring() {
  if (heroSpring.raf) {
    window.cancelAnimationFrame(heroSpring.raf);
    heroSpring.raf = 0;
  }
  heroSpring.x = heroSpring.y = heroSpring.rot = 0;
  heroSpring.vx = heroSpring.vy = heroSpring.vrot = 0;
  heroSpring.tx = heroSpring.ty = heroSpring.trot = 0;
  if (heroArtFrame) heroArtFrame.style.transform = "";
}

function stepHeroSpring(now) {
  heroSpring.raf = 0;
  if (!heroArtFrame || prefersReducedMotion() || !heroPlayer.enabled || document.hidden) {
    resetHeroSpring();
    return;
  }
  const dt = Math.min(0.032, Math.max(0.004, (now - (heroSpring.last || now)) / 1000));
  heroSpring.last = now;
  const k = 150;
  const c = 22.8; // zeta ~= 0.93 (critically damped, zero oscillation)
  const stepAxis = (pos, vel, target) => {
    const acc = k * (target - pos) - c * vel;
    const nVel = vel + acc * dt;
    return [pos + nVel * dt, nVel];
  };
  [heroSpring.x, heroSpring.vx] = stepAxis(heroSpring.x, heroSpring.vx, heroSpring.tx);
  [heroSpring.y, heroSpring.vy] = stepAxis(heroSpring.y, heroSpring.vy, heroSpring.ty);
  [heroSpring.rot, heroSpring.vrot] = stepAxis(heroSpring.rot, heroSpring.vrot, heroSpring.trot);

  const settled =
    Math.abs(heroSpring.x - heroSpring.tx) < 0.03 &&
    Math.abs(heroSpring.y - heroSpring.ty) < 0.03 &&
    Math.abs(heroSpring.rot - heroSpring.trot) < 0.01 &&
    Math.abs(heroSpring.vx) < 0.05 &&
    Math.abs(heroSpring.vy) < 0.05 &&
    Math.abs(heroSpring.vrot) < 0.02;

  if (settled) {
    heroSpring.x = heroSpring.tx;
    heroSpring.y = heroSpring.ty;
    heroSpring.rot = heroSpring.trot;
    heroSpring.vx = heroSpring.vy = heroSpring.vrot = 0;
    heroArtFrame.style.transform =
      heroSpring.tx === 0 && heroSpring.ty === 0 && heroSpring.trot === 0
        ? ""
        : `translate3d(${heroSpring.x.toFixed(2)}px, ${heroSpring.y.toFixed(2)}px, 0) rotate(${heroSpring.rot.toFixed(2)}deg)`;
    return;
  }

  heroArtFrame.style.transform = `translate3d(${heroSpring.x.toFixed(2)}px, ${heroSpring.y.toFixed(2)}px, 0) rotate(${heroSpring.rot.toFixed(2)}deg)`;
  heroSpring.raf = window.requestAnimationFrame(stepHeroSpring);
}

function kickHeroSpring() {
  if (prefersReducedMotion() || !heroPlayer.enabled || document.hidden) {
    resetHeroSpring();
    return;
  }
  if (!heroSpring.raf) {
    heroSpring.last = performance.now();
    heroSpring.raf = window.requestAnimationFrame(stepHeroSpring);
  }
}

if (heroStageEl && heroArtFrame) {
  heroStageEl.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || prefersReducedMotion() || !heroPlayer.enabled) return;
    const r = heroStageEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    heroSpring.tx = nx * 8;
    heroSpring.ty = ny * 5;
    heroSpring.trot = nx * 1.1;
    kickHeroSpring();
  });
  heroStageEl.addEventListener("pointerleave", () => {
    heroSpring.tx = 0;
    heroSpring.ty = 0;
    heroSpring.trot = 0;
    kickHeroSpring();
  });
}

// ============================================================================
// Interactive Browser + Story Inspector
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
let showcaseGeneration = 0; // a step that waited while the loop stopped or started again ends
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
  showcaseGeneration += 1;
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
    resetHeroSpring();
  }

  if (playAllBtn) playAllBtn.disabled = !canAnimate;
  if (showcaseBtn) showcaseBtn.disabled = !canAnimate;
  if (heroReplayBtn) heroReplayBtn.disabled = !canAnimate;
  if (inspectorReplay) inspectorReplay.disabled = !canAnimate;
  if (inspectorScrubber) inspectorScrubber.disabled = !canAnimate;
  syncBeatButtons(canAnimate);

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

async function stepShowcase(generation) {
  if (generation !== showcaseGeneration) return;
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
  if (generation !== showcaseGeneration) return;
  if (!showcaseActive || !player.enabled || prefersReducedMotion() || document.hidden) {
    stopShowcase();
    return;
  }

  const story = storiesMeta[entry.key];
  player.playSlot(entry.slot, { restart: true, releaseAfterHold: true });

  const playMs = Math.round((story?.duration ?? 1400) / player.playbackRate);
  const settleMs = story?.holds ? 700 + Math.round(playMs / LEAVE_RATE) : 0;
  showcaseTimer = window.setTimeout(() => stepShowcase(generation), playMs + settleMs + 360);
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
  stepShowcase(showcaseGeneration);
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
// The page is written with the full count, so a gallery that lacks a part still says how many there are.
const publishedTotal = Number(/ of (\d+)/.exec(browseCount?.textContent ?? "")?.[1] ?? 0);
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

  if (browseCount) browseCount.textContent = formatShownCount(visibleTotal, Math.max(publishedTotal, orderedCards.length));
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

function syncInspectorClock(run, duration, key) {
  // Another scene can be open by the time this one plays.
  if (!run || inspectedKey !== key) return;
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
  const key = inspectedKey;
  const entry = cardsByKey.get(key);
  const story = storiesMeta[key];
  if (!entry || !story) return;
  stopShowcase();
  entry.host.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
  const run = await player.playSlot(entry.slot, { restart: true, releaseAfterHold: true });
  syncInspectorClock(run, story.duration, key);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && inspector && !inspector.hidden) {
    const focusInside = inspector.contains(document.activeElement);
    closeInspector({ returnFocus: focusInside });
  }
});

// --- Lazy card hydration + Card builder ---
const cardsByElement = new WeakMap();

/**
 * Load the artwork of a card. Only `force`, from a Retry, loads again after an error: a pointer or a focus that passes
 * would replace the button that has the focus. An older load that ends after a newer one changes nothing.
 */
async function hydrateCard(entry, { force = false } = {}) {
  if (!entry) return false;
  if (!force) {
    if (entry.hydrated) return true;
    if (entry.hydratePromise) return entry.hydratePromise;
    if (entry.slot.dataset.slotState === "error") return false;
  }

  const generation = ++entry.generation;
  const isCurrent = () => entry.generation === generation;
  const newest = () => entry.hydratePromise ?? entry.hydrated;
  entry.slot.dataset.slotState = "loading";
  const job = (async () => {
    try {
      const txt =
        entry.style === "ink"
          ? await fetchInkDisplaySvg(entry.svgBasename)
          : await fetchSvgText(entry.svgHref);
      if (!isCurrent()) return newest();
      const svg = parseInlineSvg(txt, {
        scopeIdPrefix: entry.style === "study" ? "rest-study" : null,
        stripInkId: entry.style === "ink",
      });
      entry.slot._oiStaticNode = svg;
      entry.slot.dataset.slotState = "ready";
      entry.hydrated = true;
      if (!player.activeRuns.get(entry.slot)) {
        showArtwork(entry.slot, svg, entry.titleBtn);
      }
      if (inspectedKey === entry.key && !inspectorPolarity.hidden) {
        syncPolarityPreview(entry.key);
      }
      return true;
    } catch (err) {
      if (!isCurrent()) return newest();
      entry.hydrated = false;
      console.warn(`[open-illustration] Artwork "${entry.key}" could not load:`, err);
      renderSlotError(entry.slot, {
        title: entry.title,
        onRetry: () => hydrateCard(entry, { force: true }),
      });
      return false;
    } finally {
      if (isCurrent()) entry.hydratePromise = null;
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
    generation: 0,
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
      if (story) syncInspectorClock(run, story.duration, key);
    }
  });

  return entry;
}

// --- Mount Ink, Filled, and Study shells lazily ---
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

const CATALOG_FAILURE = "The Ink catalog could not load, so the Ink scenes are missing.";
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
      meta.textContent = `${assets.length} · ${group.meta}`;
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

    // Keep document order: Ink -> Filled -> Study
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
// Footer F5 closing mini-specimen (lazily hydrated, live hover/click physics)
// ============================================================================
const footerSpecimenBtn = document.querySelector("#footer-specimen-btn");
const footerSpecimenSlot = document.querySelector("#footer-specimen-slot");
const FOOTER_SPECIMEN_KEY = footerSpecimenBtn?.dataset.footerStoryKey || "ink/artifacts";
const FOOTER_SPECIMEN_FILE = "artifacts-v3.svg";

ensureStoryStub(FOOTER_SPECIMEN_KEY);

const FOOTER_LABEL = footerSpecimenBtn?.getAttribute("aria-label") ?? "";

let footerHydrated = false;
let footerHydratePromise = null;
let footerGeneration = 0;

/** As `hydrateCard`. The whole specimen is one button, so it is its own Retry and its name says so. */
function hydrateFooterSpecimen({ force = false } = {}) {
  if (!footerSpecimenSlot || !footerSpecimenBtn) return Promise.resolve(false);
  if (!force) {
    if (footerHydrated && footerSpecimenSlot.dataset.slotState === "ready") return Promise.resolve(true);
    if (footerHydratePromise) return footerHydratePromise;
    if (footerSpecimenSlot.dataset.slotState === "error") return Promise.resolve(false);
  }

  const generation = ++footerGeneration;
  const isCurrent = () => generation === footerGeneration;
  const newest = () => footerHydratePromise ?? footerHydrated;
  footerSpecimenSlot.dataset.slotState = "loading";
  const job = (async () => {
    try {
      const txt = await fetchInkDisplaySvg(FOOTER_SPECIMEN_FILE);
      if (!isCurrent()) return newest();
      const svg = parseInlineSvg(txt, { stripInkId: true });
      footerSpecimenSlot._oiStaticNode = svg;
      footerSpecimenSlot.dataset.slotState = "ready";
      footerSpecimenBtn.setAttribute("aria-label", FOOTER_LABEL);
      footerHydrated = true;
      if (!footerPlayer.activeRuns.get(footerSpecimenSlot)) {
        footerSpecimenSlot.replaceChildren(svg);
      }
      return true;
    } catch {
      if (!isCurrent()) return newest();
      footerHydrated = false;
      renderSlotError(footerSpecimenSlot, { label: "Artwork unavailable · Click to retry" });
      footerSpecimenBtn.setAttribute("aria-label", "Artwork unavailable. Click to retry");
      return false;
    } finally {
      if (isCurrent()) footerHydratePromise = null;
    }
  })();

  footerHydratePromise = job;
  return job;
}

if (footerSpecimenBtn && footerSpecimenSlot) {
  footerSpecimenSlot.replaceChildren(makeSlotPlaceholder());
  footerSpecimenSlot._oiHydrate = () => hydrateFooterSpecimen();
  safeBind(footerPlayer, footerSpecimenBtn, footerSpecimenSlot, FOOTER_SPECIMEN_KEY);

  footerSpecimenBtn.addEventListener("pointerenter", (e) => {
    hydrateFooterSpecimen();
    if (e.pointerType !== "touch" && footerPlayer.enabled && !prefersReducedMotion()) {
      ensureManifestLoaded();
    }
  });
  footerSpecimenBtn.addEventListener("focusin", () => {
    hydrateFooterSpecimen();
    if (footerPlayer.enabled && !prefersReducedMotion()) ensureManifestLoaded();
  });
  footerSpecimenBtn.addEventListener("click", async () => {
    if (footerSpecimenSlot.dataset.slotState === "error") {
      const ok = await hydrateFooterSpecimen({ force: true });
      announce(ok ? "Artwork loaded." : "Artwork still could not load.");
      if (!ok) return;
    }
    if (!footerPlayer.enabled || prefersReducedMotion()) return;
    ensureManifestLoaded();
    const ok = await hydrateFooterSpecimen();
    if (!ok) return;
    footerPlayer.playSlot(footerSpecimenSlot, { restart: true, releaseAfterHold: true });
  });

  if (footerEl && "IntersectionObserver" in window) {
    const footerIo = new IntersectionObserver(
      (entries) => {
        for (const ioEntry of entries) {
          if (ioEntry.isIntersecting) {
            footerIo.disconnect();
            hydrateFooterSpecimen();
            break;
          }
        }
      },
      { rootMargin: "200px 0px" }
    );
    footerIo.observe(footerEl);
  } else {
    hydrateFooterSpecimen();
  }
}

reducedMedia.addEventListener("change", () => {
  syncMotionControls();
  scheduleScrollFrame();
});

// Stop showcase, wave timers, and hero spring when the tab is hidden; players pause/resume their own rAF clocks.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearWaveTimers();
    stopShowcase();
    resetHeroSpring();
  }
});

// Inline Retry for every recorded failure (the page-level watchdog reloads if this module never ran).
const hasFailures = () => loadFailures.size > 0 || Boolean(document.querySelector('[data-slot-state="error"]'));
let retrying = false;
window.__oiRetry = async () => {
  if (retrying) return;
  retrying = true;
  const retryBtn = document.querySelector("#browse-retry");
  const alertText = () => document.querySelector("#browse-error-msg")?.textContent;
  const alertBefore = alertText();
  if (retryBtn) {
    retryBtn.setAttribute("aria-disabled", "true");
    retryBtn.textContent = "Retrying\u2026";
  }
  try {
    const jobs = [];
    if (loadFailures.has("manifest")) jobs.push(ensureManifestLoaded().then(syncMotionControls));
    if (loadFailures.has("catalog")) jobs.push(loadInkCatalog());
    for (const id of [...loadFailures.keys()]) {
      if (id.startsWith("story:")) jobs.push(ensureStoryLoaded(id.slice(6)));
    }
    for (const entry of orderedCards) {
      if (entry.slot.dataset.slotState === "error") jobs.push(hydrateCard(entry, { force: true }));
    }
    if (familyArt?.dataset.slotState === "error") jobs.push(renderFamily(activeFamily, { force: true }));
    if (footerSpecimenSlot?.dataset.slotState === "error") jobs.push(hydrateFooterSpecimen({ force: true }));
    await Promise.allSettled(jobs);
  } finally {
    retrying = false;
    if (retryBtn) {
      retryBtn.removeAttribute("aria-disabled");
      retryBtn.textContent = "Retry";
    }
  }
  if (!hasFailures()) announce("Gallery loaded.");
  // The alert has already said a text that changed.
  else if (alertText() === alertBefore) announce("Some items still could not load.");
};

// One listener for the life of the page: the connection is back, so try what failed, and nothing else.
window.addEventListener("online", () => {
  if (hasFailures()) window.__oiRetry();
});

applyFilledSwatch("vermilion");
syncMotionControls();
await inkPromise;
window.__oiReady = true;

// Deferred cookieless marketing tracking (loaded after window load).
const loadTrack = () => {
  const mod = "./" + "track.js";
  import(mod).then((m) => m.initTracking?.()).catch(() => {});
};
if (document.readyState === "complete") loadTrack();
else window.addEventListener("load", loadTrack, { once: true });
