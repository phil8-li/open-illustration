---
version: alpha
name: Open Illustration
hero_archetype: H4
footer_archetype: F5
closing_device: "Warm handmade paper closing specimen and install strip hard-cut along a razor-sharp horizontal seam into a sumi-black colophon with a vermilion hanko seal badge and SHA-256 provenance digest"
ground_temp: warm
description: "Warm archival handmade paper (Light default with pre-paint Sumi Dark toggle) paired with deep sumi ink, muted stone editorial serif display wordmark, vermilion hanko seal accents, Instrument Sans headings, Inter UI copy, and bare fude-ink SVG artwork seated directly on flat paper with zero WebGL shaders, gradients, or shadows behind illustrations. Tokens below mirror site/styles.css 1:1."
colors:
  bg: "#fbf9f5"
  surface: "#f2ede4"
  surface-2: "#eae4d8"
  surface-hover: "#e7e0d2"
  text: "#191816"
  text-2: "#5c564d"
  text-3: "#686157"
  wordmark: "#ddd6c8"
  seal: "#e65c00"
  seal-on: "#141210"
  accent: "#e65c00"
  accent-text: "#b34300"
  accent-fill: "#c04800"
  accent-on: "#fbf9f5"
  line: "rgb(25 24 22 / 0.12)"
  line-strong: "rgb(25 24 22 / 0.22)"
  btn-primary-bg: "#191816"
  btn-primary-fg: "#fbf9f5"
  btn-primary-hover: "#2d2a26"
  btn-secondary-bg: "rgb(242 237 228 / 0.72)"
  btn-secondary-hover: "#eae4d8"
  nav-pill-bg: "rgb(25 24 22 / 0.92)"
  nav-pill-text: "#f5f1e8"
  nav-pill-muted: "#c6beb0"
  nav-pill-border: "rgb(245 241 232 / 0.14)"
  nav-pill-hover: "rgb(245 241 232 / 0.12)"
  footer-upper-bg: "#fbf9f5"
  footer-bg: "#141210"
  footer-surface: "#1e1b18"
  footer-text: "#f5f1e8"
  footer-text-2: "#bdb5a7"
  footer-text-3: "#9b9385"
  footer-line: "rgb(245 241 232 / 0.14)"
  footer-line-strong: "rgb(245 241 232 / 0.24)"
  cmd-bg: "#eae4d8"
  polarity-light-bg: "#fbf9f5"
  polarity-light-ink: "#191816"
  polarity-dark-bg: "#191816"
  polarity-dark-ink: "#f5f1e8"
  add: "#274a32"
colors-dark:
  bg: "#191816"
  surface: "#22201d"
  surface-2: "#141210"
  surface-hover: "#2c2925"
  text: "#f5f1e8"
  text-2: "#bfb7a8"
  text-3: "#a39b8d"
  wordmark: "#33302a"
  seal: "#e65c00"
  seal-on: "#141210"
  accent: "#f27a2e"
  accent-text: "#f58e4c"
  accent-fill: "#f27a2e"
  accent-on: "#141210"
  line: "rgb(245 241 232 / 0.14)"
  line-strong: "rgb(245 241 232 / 0.24)"
  btn-primary-bg: "#f5f1e8"
  btn-primary-fg: "#141210"
  btn-primary-hover: "#ffffff"
  btn-secondary-bg: "rgb(34 32 29 / 0.78)"
  btn-secondary-hover: "#2c2925"
  nav-pill-bg: "rgb(34 32 29 / 0.92)"
  nav-pill-text: "#f5f1e8"
  nav-pill-muted: "#c6beb0"
  nav-pill-border: "rgb(245 241 232 / 0.18)"
  nav-pill-hover: "rgb(245 241 232 / 0.12)"
  footer-upper-bg: "#22201d"
  footer-bg: "#0e0d0b"
  footer-surface: "#171512"
  footer-text: "#f5f1e8"
  footer-text-2: "#bdb5a7"
  footer-text-3: "#9b9385"
  footer-line: "rgb(245 241 232 / 0.14)"
  footer-line-strong: "rgb(245 241 232 / 0.24)"
  cmd-bg: "#141210"
  polarity-light-bg: "#fbf9f5"
  polarity-light-ink: "#191816"
  polarity-dark-bg: "#191816"
  polarity-dark-ink: "#f5f1e8"
  add: "#8cc79c"
rounded:
  radius-control: "10px"
  radius-shot: "14px"
  frame-inset: "6px"
  radius-frame: "20px"
  radius-tab-rail: "12px"
  radius-tab: "9px"
  radius-pill: "999px"
spacing:
  wrap: "1120px"
  wrap-wide: "1240px"
  gutter: "clamp(16px, 4vw, 40px)"
  section: "clamp(72px, 9vw, 128px)"
  head-gap: "clamp(28px, 3.6vw, 44px)"
  tabs-gap: "clamp(18px, 2vw, 26px)"
  nav-h: "48px"
typography:
  font: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
  display: '"Instrument Sans", var(--font)'
  serif: '"Georgia", "Iowan Old Style", "Palatino Linotype", "Liberation Serif", serif'
  mono: 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace'
---

# Open Illustration — Design System

Warm archival handmade paper, deep sumi ink, and a single vermilion printmaker seal frame bold fude-ink SVG drawings without competing with their brush weight. The page opens with an **H4 Z-Axis Interleaved Wordmark** (live physics-rigged fude-ink SVG over edge-to-edge muted stone serif type) and closes with an **F5 Hard-Split Paper-to-Ink Band** (zero WebGL shaders).

## Visual Thesis

- **Hero (`H4`):** 3-plane Z-axis stack on flat archival paper (`#fbf9f5`): warm paper ground, edge-to-edge muted stone serif wordmark (`OPEN` / `ILLUSTRATION`, `#ddd6c8`), and foreground live interactive fude-ink SVG (`welcome-v3.svg`) wired to `IllustrationMotionPlayer` with critically-damped pointer spring response and a `44×44px` Replay button, constrained to `<= 25%` glyph stem occlusion.
- **Navigation:** Floating dark-ink pill nav centered at top (`height: 48px`, `<= 4` items: Mark, `Scenes`, `Skills`, `GitHub`) so links stay legible over paper and artwork without unbacked overlays.
- **Middle Specimen Sheet:** Interactive 30-scene catalog (`#browse`) with Paper/Sumi theme toggle, live search, format tabs, Story Inspector, the three optical sizes (`#families`), 3 reusable agent skills (`#skills`), facts (`#facts`), setup (`#start`), and contributing (`#contribute`).
- **Footer (`F5`):** Razor-sharp horizontal two-tone split: warm handmade paper upper specimen & install strip cutting cleanly into a sumi-black (`#141210`) asymmetric colophon with a vermilion (`#e65c00`) hanko seal badge, verified SHA-256 provenance digest, 3 link columns (`Catalog & Engine`, `Agent Skills`, `Community & MIT`), and native links to the 3 public Open Craft sibling repositories.

## Do's and Don'ts

### Palette & Artwork Presentation

- **Rule:** Keep zero raw hex literals outside `:root` and `html[data-theme="dark"]` in `site/styles.css`. **Why:** Enforces a single token owner synced 1:1 with this file and guarantees instant Light/Dark polarity flips. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** Never place gradients, WebGL shaders, pastel card tints, or drop shadows behind illustration artwork slots (`.hero-art-slot`, `.fx-slot`, `.family-art`, `.footer-specimen-slot`). **Why:** Transparent monochrome brush-ink SVGs depend on flat paper contrast and crisp silhouette edges. **Scope:** All illustration rendering containers. **Escape:** None.
- **Rule:** Never use `#D97757`, `#FAF9F5`, starburst glyphs, neon splashes, rainbow waves, or cursive script. **Why:** Keeps Open Illustration visually independent from unrelated third-party brand palettes referenced in the repo's lineage notes. **Scope:** Landing page, favicon, and docs. **Escape:** None.
- **Rule:** Keep foreground H4 artwork stem occlusion `<= 25%` against the stone wordmark, and break the wordmark cleanly into two lines (`OPEN` / `ILLUSTRATION`) inside `overflow-x: clip` with zero mid-word wraps. **Why:** Preserves instant brand readability across desktop and `320px`/`390px` mobile viewports. **Scope:** `#top` hero stage. **Escape:** None.
- **Rule:** Show each scene in `#families` at the size that it was drawn for (`64 × 48`, `224 × 168`, up to `520 × 390`). **Why:** The section explains optical sizes, and a scaled micro-spot hides the difference. **Scope:** `.family-art`. **Escape:** None.

- **Rule:** Frame each gallery size so that its median stroke is 2.7 to 2.8 px on the page: micro-spots five in a row under a strip at true `64 × 48`, compact four in a row, canvas one wide feature and then two in a row at up to `513px`. **Why:** One brush then reads as one brush across the three sizes. **Scope:** `.gallery` at the full wrap width in `Fit` scale. **Escape:** Narrow viewports reflow, and `Actual size` shows the drawn sizes.

### Playback States

- **Rule:** A playing card is a small screening room: its paper changes from `--surface` to `--bg`, a 2px line follows the clock with one tick for each beat, the label of the current beat takes the place of the description, and the play mark turns into a stop mark after a click. **Why:** A resting card and a playing one looked the same. **Scope:** `.card[data-playing="true"]`. **Escape:** The space is reserved, so nothing moves (`CLS = 0`), and the line uses the clock of the run, never a frame loop of its own.
- **Rule:** House lights: a click or `Loop showcase` fades the artwork of the other cards to `0.32`, never their text or an error. A hover fades nothing. **Why:** Attention goes to the film, captions stay readable, and the page does not flicker under a moving pointer. **Scope:** `#ink-subgroups`. **Escape:** A browser without `:has()` skips the fade.
- **Rule:** The Story Inspector opens on the side away from its card and marks the current beat with `aria-current="step"`. **Why:** It must not cover the scene that it describes. **Scope:** `.inspector`. **Escape:** At `720px` and below the card scrolls to the top and the panel takes at most `52dvh`.
- **Rule:** An entrance draws a scene's ink contours in place once, when it first comes into view: 35 ms apart, eight at most, with no transform, no fade, no scale, no synthetic shadow and no lit card. An entrance that is not ready in time is skipped and the drawing shows at once. **Why:** Ink arrives as pen-on-paper drawing, and artwork can never stay hidden. **Scope:** Hero, gallery cards, and F5 specimen. **Escape:** Print, no JavaScript, `prefers-reduced-motion: reduce`, and `Static` mode show the drawing immediately; under data saving the hero reveals as soon as `app.js` runs (with a 700 ms CSS failsafe).

### Motion, Accessibility & Typography

- **Rule:** Render pristine static SVG markup (`0.00%` rest delta) before and after an entrance, after playback finishes, and under `prefers-reduced-motion: reduce`. **Why:** Dignified stillness is the default; motion clarifies meaning on hover or click, and a loop runs only while a pointer or a click keeps it. **Scope:** Hero centerpiece, 30 browser cards, and F5 closing specimen. **Escape:** None.
- **Rule:** Disable `#hero-replay-btn`, `.beat-seek-btn`, scrubbers, speed toggles, `Play visible`, `Loop showcase`, `Replay entrances`, and `Replay` whenever `prefers-reduced-motion: reduce` or `Static` mode is active. **Why:** Guarantees zero running animations and prevents controls from mutating timeline readouts when playback is suppressed. **Scope:** Hero, Story Inspector, and browser toolbar. **Escape:** None.
- **Rule:** Keep all F5 footer text `>= 13px` and mobile footer tap targets `>= 44px`. **Why:** Ensures scannable utility and accessible touch targets across narrow viewports. **Scope:** `#footer`. **Escape:** None.
- **Rule:** Set `text-rendering: geometricPrecision` on the landing `body`, with `button, input, select, textarea { text-rendering: inherit; }`. **Why:** Linux Chromium hints Inter Variable advances to whole pixels, opening uneven glyph gaps. **Scope:** `site/styles.css` landing chrome only. **Escape:** Authentic product specimens and embedded catalogs keep their own rendering if they set it explicitly.

### Packaging & Paths

- **Rule:** Keep `package.json#files` untouched (`["animation","styles","skills","dist"]`) and place landing-only assets under `site/`. **Why:** Leaves the published npm tarball unaffected by landing-page fonts or verification scripts. **Scope:** Repository root and `site/`. **Escape:** None.
- **Rule:** Use strictly relative `./` paths for all local assets and module imports. **Why:** Works identically on `http://127.0.0.1:8095/` and `https://phil8-li.github.io/open-illustration/`. **Scope:** `index.html`, `site/*`, `compare/*`. **Escape:** Canonical, `og:url`, `og:image`, and `twitter:image` meta tags use absolute HTTPS URLs.

## Settled Trade-offs

- **npm tarball install:** `@phil8-li/open-illustration` is not yet published on `registry.npmjs.org`, so the hero install pill, F5 upper strip, and `#start` copy the pinned GitHub tarball URL in `tools/entity.json` instead of a bare registry specifier.
- **Lazy story loading:** Initial page load reads `animation/manifest.json` (~70 KB) and dynamically imports individual story `.mjs` modules on hover/click/seek instead of eagerly pulling all 30 stories (~589 KB).
- **Elevation discipline:** Only the floating dark-ink pill nav (`.pill-bar`) and the floating Story Inspector (`.inspector`) carry elevation shadows (`--shadow-pill`, `--shadow-inspector`); all artwork containers remain flat on paper.
