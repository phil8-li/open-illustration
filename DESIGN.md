---
version: alpha
name: Open Illustration
description: "Warm archival paper (Light default with pre-paint Dark toggle) paired with botanical forest press-ink accents, Instrument Sans display type over Inter UI copy, and bare fude-ink SVG artwork seated directly on flat paper with zero gradients or shadows behind illustrations. Tokens below mirror site/styles.css 1:1."
colors:
  bg: "#f7f4ed"
  surface: "#fdfbf6"
  surface-2: "#efeae0"
  surface-hover: "#f4efe4"
  text: "#262c28"
  text-2: "#575349"
  text-3: "#635e53"
  accent: "#33563e"
  accent-text: "#274a32"
  accent-fill: "#2c5238"
  accent-on: "#fdfbf6"
  accent-glow: "rgb(51 86 62 / 0.16)"
  line: "rgb(38 44 40 / 0.12)"
  line-strong: "rgb(38 44 40 / 0.22)"
  btn-primary-bg: "#262c28"
  btn-primary-fg: "#fdfbf6"
  btn-primary-hover: "#1b201d"
  btn-secondary-bg: "rgb(253 251 246 / 0.56)"
  btn-secondary-hover: "rgb(253 251 246 / 0.92)"
  nav-frost: "rgb(247 244 237 / 0.82)"
  tweak-frost: "rgb(253 251 246 / 0.88)"
  cmd-bg: "#efeae0"
  study-bg: "#f5f5f7"
  polarity-light-bg: "#fdfbf6"
  polarity-light-ink: "#262c28"
  polarity-dark-bg: "#292620"
  polarity-dark-ink: "#f4ecde"
  scrim-mid: "rgb(247 244 237 / 0.52)"
  scrim-end: "rgb(247 244 237 / 0.94)"
  add: "#274a32"
  thumb-bg: "#262c28"
  swatch-forest: "#33563e"
  swatch-slate: "#2f4860"
  swatch-indigo: "#3b4999"
  swatch-ochre: "#7c5318"
  swatch-plum: "#6c3b5b"
  swatch-teal: "#1f5c5b"
colors-dark:
  bg: "#201e1a"
  surface: "#292620"
  surface-2: "#1a1814"
  surface-hover: "#312d26"
  text: "#f4ecde"
  text-2: "#c1b7a4"
  text-3: "#a69c89"
  accent: "#78b38c"
  accent-text: "#8cc79c"
  accent-fill: "#78b38c"
  accent-on: "#111a14"
  accent-glow: "rgb(120 179 140 / 0.2)"
  line: "rgb(244 236 222 / 0.14)"
  line-strong: "rgb(244 236 222 / 0.24)"
  btn-primary-bg: "#f4ecde"
  btn-primary-fg: "#201e1a"
  btn-primary-hover: "#ffffff"
  btn-secondary-bg: "rgb(41 38 32 / 0.62)"
  btn-secondary-hover: "rgb(53 49 41 / 0.92)"
  nav-frost: "rgb(32 30 26 / 0.8)"
  tweak-frost: "rgb(34 31 26 / 0.88)"
  cmd-bg: "#1a1814"
  study-bg: "#f5f5f7"
  polarity-light-bg: "#fdfbf6"
  polarity-light-ink: "#262c28"
  polarity-dark-bg: "#292620"
  polarity-dark-ink: "#f4ecde"
  scrim-mid: "rgb(32 30 26 / 0.56)"
  scrim-end: "rgb(32 30 26 / 0.94)"
  add: "#8cc79c"
  thumb-bg: "#f4ecde"
  swatch-forest: "#78b38c"
  swatch-slate: "#84a9cc"
  swatch-indigo: "#8fa0f0"
  swatch-ochre: "#d4a862"
  swatch-plum: "#c991b5"
  swatch-teal: "#73b8b5"
rounded:
  radius-control: "10px"
  radius-shot: "14px"
  frame-inset: "6px"
  radius-frame: "20px"
  radius-tab-rail: "12px"
  radius-tab: "9px"
  radius-track: "8px"
  radius-thumb: "4px"
  radius-pill: "999px"
spacing:
  wrap: "1120px"
  wrap-wide: "1240px"
  gutter: "clamp(16px, 4vw, 40px)"
  section: "clamp(72px, 9vw, 128px)"
  head-gap: "clamp(28px, 3.6vw, 44px)"
  tabs-gap: "clamp(18px, 2vw, 26px)"
  nav-h: "64px"
typography:
  font: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
  display: '"Instrument Sans", var(--font)'
  mono: 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace'
---

# Open Illustration — Design System

Warm archival paper and botanical letterpress ink give bold fude-ink SVG drawings an editorial proof-sheet stage without competing with their line weight, paired with self-hosted `Instrument Sans` headings and `Inter` interface copy so the specimen sheet shares typography and concentric geometry with its sibling documentation sites.

## Visual Thesis

- **First read:** `Open Illustration` ships 28 editable, animated SVG scenes seated directly on flat archival paper (`#f7f4ed`), flipping cleanly to warm charcoal (`#201e1a`) on toggle.
- **Density:** Calm editorial breathing room in the hero, families split, skills ledger, and closing cadence; scannable specimen grid inside `#browse`.
- **Atmosphere:** Original pure-MIT WebGL1 press-room daylight slats appear strictly in the hero upper band (faded cleanly into `--bg` above the artwork) and the footer band (with a pointer-following spotlight and calm central clearing).

## Do's and Don'ts

### Palette & Artwork Presentation

- **Rule:** Keep zero raw hex literals outside `:root` and `html[data-theme="dark"]` in `site/styles.css`. **Why:** Enforces a single token owner synced 1:1 with this file and guarantees instant Light/Dark polarity flips. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** Never place gradients, pastel card tints, or drop shadows behind illustration artwork slots (`.hero-plate-slot`, `.fx-slot`, `.family-art`, `.footer-art-slot`). **Why:** Transparent monochrome brush-ink SVGs depend on flat paper contrast and crisp silhouette edges. **Scope:** All illustration rendering containers. **Escape:** `study/banner-in-context` keeps its fixed flat light-mode `#f5f5f7` token (`--study-bg`) in both themes because the SVG encodes a fixed light mobile screen.
- **Rule:** Never use `#D97757`, `#FAF9F5`, starburst glyphs, neon splashes, rainbow waves, or cursive script. **Why:** Keeps Open Illustration visually independent from unrelated third-party brand palettes referenced in the repo's lineage notes. **Scope:** Landing page, shaders, favicon, and docs. **Escape:** None.
- **Rule:** Scope the Story Inspector's `Compare polarity` pane strictly to `ink` scenes. **Why:** Filled compositions follow `--workspace-theme-color` and `study/banner-in-context` is a fixed `16:9` light-mode frame. **Scope:** `site/app.js`. **Escape:** None.

### Motion, Shaders & Accessibility

- **Rule:** Render pristine static SVG markup (`0.00%` rest delta) on initial load, after playback finishes, and under `prefers-reduced-motion: reduce`. **Why:** Dignified stillness is the default; motion clarifies meaning on hover or click without idle loops. **Scope:** Hero trio, 28 browser cards, and footer centerpiece. **Escape:** None.
- **Rule:** Restrict WebGL shader contexts to hero (`defer: false`) and footer (`defer: true`) bands, capped at DPR `<= 1.5`, with a 9-stop smoothstep CSS `mask-image` and a non-empty CSS `background-image` fallback. **Why:** Protects first-frame hero performance, keeps peak contexts `<= 2`, and preserves visual intent when WebGL is disabled. **Scope:** `site/shader.js`, `site/family-shader.js`, `site/styles.css`. **Escape:** None.
- **Rule:** Disable `.beat-seek-btn`, scrubbers, speed toggles, `Play visible`, `Loop showcase`, and `Replay` whenever `prefers-reduced-motion: reduce` or `Static` mode is active. **Why:** Prevents controls from mutating timeline readouts when playback is suppressed. **Scope:** Story Inspector, browser toolbar, and footer inspector. **Escape:** None.
- **Rule:** Keep `header.nav` hidden and `inert` over the hero and over `#footer`. **Why:** Keeps the hero and closing showcase unobstructed and prevents keyboard focus from landing on hidden links. **Scope:** `index.html`, `site/app.js`. **Escape:** None.
- **Rule:** Set `text-rendering: geometricPrecision` on the landing `body`, with `button, input, select, textarea { text-rendering: inherit; }`. **Why:** Linux Chromium hints Inter Variable advances to whole pixels, opening uneven glyph gaps. **Scope:** `site/styles.css` landing chrome only. **Escape:** Authentic product specimens and embedded catalogs keep their own rendering if they set it explicitly.

### Packaging & Paths

- **Rule:** Keep `package.json#files` untouched (`["animation","styles","skills","dist"]`) and place landing-only assets under `site/`. **Why:** Leaves the published npm tarball unaffected by landing-page fonts, shaders, or verification scripts. **Scope:** Repository root and `site/`. **Escape:** None.
- **Rule:** Use strictly relative `./` paths for all local assets and module imports. **Why:** Works identically on `http://127.0.0.1:8095/` and `https://phil8-li.github.io/open-illustration/`. **Scope:** `index.html`, `site/*`, `compare/*`. **Escape:** Canonical, `og:url`, `og:image`, and `twitter:image` meta tags use absolute HTTPS URLs.

## Settled Trade-offs

- **npm tarball install:** `@phil8-li/open-illustration` is not yet published on `registry.npmjs.org`, so `#start` installs from the pinned GitHub tarball URL in `tools/entity.json` instead of a bare registry specifier.
- **Lazy story loading:** Initial page load reads `animation/manifest.json` (~70 KB) and dynamically imports individual story `.mjs` modules on hover/click/seek instead of eagerly pulling all 28 stories (~589 KB).
- **Single-shadow exception:** Only the floating `"Try it on this page"` footer inspector (`.tweak`) and the floating Story Inspector (`.inspector`) carry elevation shadows (`--shadow-float`, `--shadow-inspector`), separating them from scrolled or textured layers underneath.
