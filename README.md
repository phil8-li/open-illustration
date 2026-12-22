# Open Illustration

Open-source library of 28 editable, animated SVG illustrations: 23 transparent fude-ink scenes, 4 archived color scenes, 1 interface study, a zero-dependency motion engine, React renderers, and 3 MIT agent skills.

Created by [Haoyang (Phil) Li](https://github.com/phil8-li) (`phil8-li`) under the [MIT license](LICENSE).

- **Live specimen sheet:** [phil8-li.github.io/open-illustration](https://phil8-li.github.io/open-illustration/)
- **Compare tools & FAQ:** [phil8-li.github.io/open-illustration/compare/](https://phil8-li.github.io/open-illustration/compare/)
- **Coding-agent setup guide:** [setup.md](https://phil8-li.github.io/open-illustration/setup.md)
- **LLM index:** [llms.txt](https://phil8-li.github.io/open-illustration/llms.txt)
- **Animation lab (28 scenes):** [animation/lab.html](https://phil8-li.github.io/open-illustration/animation/lab.html)

## What it is and who it is for

Open Illustration provides editable illustration families from Command Space with source artwork, SHA-256 provenance, interactive hover stories, and reusable Markdown creation skills. It is built for product designers, design-system engineers, frontend and React developers, and builders using AI coding or design agents who need unbranded empty-state, onboarding, or feature-explainer illustrations that adapt to light and dark surfaces.

Open Illustration covers editorial scenes from `64 × 48` micro-spots up to `520 × 390` canvases. For `16–24 px` interface glyphs, use [Open Icon Library](https://github.com/phil8-li/open-icon-library). Open Illustration supplies artwork to [Open Design System](https://github.com/phil8-li/open-design-system).

## Families and catalog

| Style | Status | Count | Canvas | Artwork and sources |
| --- | --- | --- | --- | --- |
| [Command Space Ink](styles/command-space-ink/README.md) | Active | 23 scenes | `1448 × 1086` (`4:3`) | 23 transparent `currentColor` SVG scenes (2 micro-spot, 16 compact, 5 canvas), 23 PNG masters, and 23 lossless topology JSON maps |
| [Command Space Filled](styles/command-space-filled/README.md) | Archived | 4 scenes | `400 × 300` (`4:3`) | 4 theme-aware color compositions (`welcome`, `first-project`, `artifacts`, `team`) and their editable React TSX source |
| [Interface studies](styles/interface-studies/README.md) | Active | 1 scene | `1600 × 900` (`16:9`) | `banner-in-context.svg`, a fixed light-mode mobile feed study (`#F5F5F7`) with no embedded text |

### Verified counts

- **28** editable SVG scenes and **28** interactive animation stories (**97** beats, **1,080–1,760 ms**; 25 Rung 1, 3 Rung 2; 24 held, 4 one-shot)
- **23** matching PNG masters with SHA-256 digests recorded in `styles/command-space-ink/provenance.json`, plus **291** deterministic responsive delivery variants (`styles/command-space-ink/variants/`: 23 optimized SVGs, 134 transparent 4-bit indexed PNGs, 134 lossless WebPs across `ink` `#262c28` and `light-ink` `#f4ecde` tones, indexed in `variants/manifest.json`)
- **23** lossless ink topology maps (**3,575** subpaths across **1,064** atomic islands)
- **3** MIT-licensed Markdown agent skills across **9** files
- **0** runtime dependencies in the engine (`react >= 18` is an optional peer dependency; `node >= 24` is required for build and test scripts)
- **10** package subpath exports (`./catalog`, `./html`, `./email`, `./react`, `./react/filled`, `./animation`, `./animation/lazy`, `./animation/*`, `./styles/*`, `./package.json`; no root `.` export)

## Install and quick start

Download individual assets from the style catalogs or install `@phil8-li/open-illustration` from the pinned GitHub tarball below. The package is not published on `registry.npmjs.org` yet.

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/0148d82ca2eb418e8dff98b464300d04a886742a
```

For the web, serve the chosen SVG from a same-origin HTTP URL (not `file://`) and use an empty `alt` attribute or `aria-hidden="true"` for decorative artwork. Embed the SVG inline or via `<use href="...#ink" />` so it inherits the host's `currentColor`. Use the PNG master when an email client needs a raster image.

For full agent-ready setup instructions, see [setup.md](https://phil8-li.github.io/open-illustration/setup.md).

## Plain HTML, Email, React, and interface studies

All three consumers share the versioned `v1.1.0` catalog (`@phil8-li/open-illustration/catalog`), which resolves compatible aliases (`create-project`, `add-note`, `empty-notes`, `empty-project`, `doorway`), rejects micro-spot vs non-micro frame mismatches, and picks prebuilt width/DPR variants (`128w`/`192w` for micro-spot, `320w`/`448w`/`800w` for compact, `320w`/`640w`/`1040w` for canvas) without loading the rest of the library:

```ts
// Plain HTML (zero React): static SVG, optimized SVG, responsive <picture>, or <img>
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html";

const { html } = renderIllustrationHtml({
  name: "welcome",
  size: "spot",
  delivery: "picture",
  assetBase: "/illustrations",
  alt: "Open doorway with a pencil",
});

// Static Email (zero React, zero SVG/JS): table-safe transparent 2x PNG with explicit width/height
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email";

const mail = renderEmailIllustrationHtml({
  name: "welcome",
  size: "spot",
  assetBase: "https://cdn.example.org/illustrations",
  alt: "Welcome doorway illustration",
});
```

> **Email dark-mode note:** `surface: "paper-card"` (default) sets `bgcolor="#fdfbf6"` behind a transparent `#262c28` PNG. Email clients that force-invert cell backgrounds without inverting images may reduce contrast; for dark email templates, pass `surface: "transparent"` (or a dark `backgroundColor`) with `tone: "light-ink"`.

The `./react` export includes the ink renderer (`Illustration`), `MicroSpotIllustration`, `IllustrationFrame`, catalog metadata, and size helpers (`micro-spot` 64 px, `inline` 112 px, `compact` 160 px, `spot` 224 px default, `hero` 400 px, `canvas` 520 px). Serve the SVGs together at a same-origin URL and pass that URL as `assetBase`. `Illustration` applies `color: var(--foreground)` automatically and supports optional `delivery` (`"svg" | "svg-optimized" | "picture" | "img"`), `tone`, `darkTone`, `dpr`, `variantBase`, `loading`, `decoding`, `fallback`, and `onError` props.

```tsx
import { Illustration } from "@phil8-li/open-illustration/react";

<Illustration name="welcome" assetBase="/illustrations" />
```

For single-scene interactive animation without bundling all 28 stories or `animation/manifest.json`, import `@phil8-li/open-illustration/animation/lazy`:

```js
import { attachIllustrationAnimation } from "@phil8-li/open-illustration/animation/lazy";

const detach = attachIllustrationAnimation(hostEl, slotEl, "ink/welcome", { baseUrl: "/open-illustration" });
// Later on unmount:
detach();
```

`IllustrationMotionPlayer` and `LazyIllustrationPlayer` respect `prefers-reduced-motion: reduce` (skipping story module loads entirely), pause cleanly on `document.visibilitychange` without time-jump on return, cancel/restore offscreen runs via `IntersectionObserver`, evict failed fetches so retries recover, and provide `destroy()`/`dispose()` for zero-leak teardown.

Import `LegacyIllustration` from `@phil8-li/open-illustration/react/filled` for the four archived editable color compositions (`compact` 160 px, `spot` 224 px, `hero` 400 px). Set `--workspace-theme-color` on a parent and pass a local `texture` recipe when needed. Note that standalone snapshot SVGs in `styles/command-space-filled/archive/` omit a fallback hex color, so define `--workspace-theme-color` or `--sem-background-inverse` on an ancestor when embedding them inline; they use CSS Color 5 relative `oklch` and `oklab` color mixing.

[Interface studies](styles/interface-studies/README.md) contains the `banner-in-context` mobile viewport illustration.

## Animation

All 28 illustrations carry an interactive story module beside their style under `styles/*/animation/`:

- **Command Space Ink** (`styles/command-space-ink/animation/`): 23 stories (`stories/*.mjs`) paired with lossless subpath island maps (`topology/*.json`).
- **Command Space Filled** (`styles/command-space-filled/animation/`): 4 stories animating semantic `data-layer` groups while inheriting `--workspace-theme-color`.
- **Interface studies** (`styles/interface-studies/animation/`): 1 story (`banner-in-context.mjs`) animating the banner dismissal and feed reflow inside the phone frame.

Root metadata and playback live in `animation/manifest.json`, `animation/index.mjs`, and `animation/engine/player.mjs` (alongside `physics.mjs` and `svg-rig.mjs`; see the [animation engine contract](animation/engine/README.md)).

- **Static fallback:** every card mounts its unmodified static SVG at rest with zero extra DOM or transforms (`0.00%` rest delta), and restores exact rest when playback ends.
- **Hover trigger:** pointer hover plays after a 50 ms intent delay (never hover-triggered on touch). Held poses stay while hovered and reverse at `1.4×` on leave; one-shot stories settle back to rest on their own. Click a card (or press Enter/Space) to replay and open the Story Inspector.
- **Reduced motion:** when `prefers-reduced-motion: reduce` is active, all playback is disabled automatically and static artwork stays visible. The specimen sheet also includes an **Animated / Static** toggle.

## Agent skills

The unified [Open Illustration Design System skill](skills/open-illustration/SKILL.md) (`v1.1.0`, 5 files, MIT) captures both **Part A (Illustration Design)** (Sutter Health Scout and Claude.ai distilled lineage for structural study only, visual grammar, cross-domain anti-repetition, and animation-ready construction) and **Part B (Illustration Animation)** (subtle editorial motion paired with Disney 12-principles choreography, physics, skeletal rigging, and filmstrip review). It is complemented by the style-specific [command-space-illustrations skill](skills/command-space-illustrations/SKILL.md) (1 file, MIT) and [command-space-illustration-animation skill](skills/command-space-illustration-animation/SKILL.md) (3 files, MIT). Lineage references carry no third-party endorsement.

## Specimen sheet and local development

Run the local tests and serve the repository root over HTTP (requires Node.js 24+):

```sh
git clone https://github.com/phil8-li/open-illustration.git
cd open-illustration && npm ci && npm test
python3 -m http.server 8095 --bind 127.0.0.1
```

Open `http://localhost:8095/` (or use the hosted [specimen sheet](https://phil8-li.github.io/open-illustration/)) to inspect all 28 illustrations (and `/animation/lab.html` for the 28-scene filmstrip capture view) with **Play visible**, **Loop showcase**, speed (`1×`, `0.5×`, `0.25×`), **Animated / Static**, **Fit / Actual size**, **Hide captions**, light/dark theme toggle, and the Story Inspector.

`npm test` runs 35 tests across 7 test files verifying catalog coverage, SHA-256 provenance, lossless Ink topology, story dry-runs, physics primitives, deterministic variant integrity and zero-fringe transparency, the React-free `./catalog`, `./html`, and `./email` contracts, React delivery/fallback modes, and leak-free animation lifecycle/lazy loading. Run `npm run variants:check` to verify byte-for-byte variant determinism and `npm run check:static` for the landing page static quality gate.

## Maintainer handoff

The `./catalog` entry exposes metadata, width roles, raster alternatives and small-format rules without importing React. The `./react` entry remains available for interactive rendering.

Read the [handoff](docs/HANDOFF.md), [requirements](docs/REQUIREMENTS.md), [architecture](docs/ARCHITECTURE.md), [roadmap](docs/ROADMAP.md) and [test guide](docs/TESTING.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding a style, scene, or animated story, or open an issue on [GitHub Issues](https://github.com/phil8-li/open-illustration/issues).

## License and attributions

- [MIT license](LICENSE), Copyright (c) 2026 Haoyang Li.
- The Command Space name and marks identify the source project.
- Development-only tracing, variant-generation, and inspection scripts depend on `potrace` (GPL-2.0) and `sharp` (Apache-2.0); neither is bundled into `dist/` or the published npm tarball.
- The GitHub Pages landing site self-hosts `Instrument Sans` and `Inter` under the SIL Open Font License 1.1.
