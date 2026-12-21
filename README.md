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
- **23** matching PNG masters with SHA-256 digests recorded in `styles/command-space-ink/provenance.json`
- **23** lossless ink topology maps (**3,575** subpaths across **1,064** atomic islands)
- **3** MIT-licensed Markdown agent skills across **9** files
- **0** runtime dependencies in the engine (`react >= 18` is an optional peer dependency; `node >= 24` is required for build and test scripts)
- **7** package subpath exports (`./catalog`, `./react`, `./react/filled`, `./animation`, `./animation/*`, `./styles/*`, `./package.json`; no root `.` export)

## Install and quick start

Download individual assets from the style catalogs or install `@phil8-li/open-illustration` from the pinned GitHub tarball below. The package is not published on `registry.npmjs.org` yet.

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/0148d82ca2eb418e8dff98b464300d04a886742a
```

For the web, serve the chosen SVG from a same-origin HTTP URL (not `file://`) and use an empty `alt` attribute or `aria-hidden="true"` for decorative artwork. Embed the SVG inline or via `<use href="...#ink" />` so it inherits the host's `currentColor`. Use the PNG master when an email client needs a raster image.

For full agent-ready setup instructions, see [setup.md](https://phil8-li.github.io/open-illustration/setup.md).

## React and interface studies

The `./react` export includes the ink renderer (`Illustration`), `MicroSpotIllustration`, `IllustrationFrame`, catalog metadata, and size helpers (`micro-spot` 64 px, `inline` 112 px, `compact` 160 px, `spot` 224 px default, `hero` 400 px, `canvas` 520 px). Serve the SVGs together at a same-origin URL and pass that URL as `assetBase`. `Illustration` applies `color: var(--foreground)` automatically.

```tsx
import { Illustration } from "@phil8-li/open-illustration/react";

<Illustration name="welcome" assetBase="/illustrations" />
```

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

`npm test` runs 8 tests verifying catalog coverage, SHA-256 provenance, lossless Ink topology, story dry-runs, physics primitives, the React-free `./catalog` sizing contract, and both React renderers.

## Maintainer handoff

The `./catalog` entry exposes metadata, width roles, raster alternatives and small-format rules without importing React. The `./react` entry remains available for interactive rendering.

Read the [handoff](docs/HANDOFF.md), [requirements](docs/REQUIREMENTS.md), [architecture](docs/ARCHITECTURE.md), [roadmap](docs/ROADMAP.md) and [test guide](docs/TESTING.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding a style, scene, or animated story, or open an issue on [GitHub Issues](https://github.com/phil8-li/open-illustration/issues).

## License and attributions

- [MIT license](LICENSE), Copyright (c) 2026 Haoyang Li.
- The Command Space name and marks identify the source project.
- Development-only tracing and inspection scripts depend on `potrace` (GPL-2.0) and `sharp` (Apache-2.0); neither is bundled into `dist/` or the published npm tarball.
- The GitHub Pages landing site self-hosts `Instrument Sans` and `Inter` under the SIL Open Font License 1.1.
