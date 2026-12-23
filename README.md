# Open Illustration

Open-source library of 28 editable, animated SVG illustrations: 23 transparent fude-ink scenes, 4 archived color scenes, 1 interface study, a zero-dependency motion engine, optional React renderers, and 3 MIT agent skills.

Created by [Haoyang (Phil) Li](https://github.com/phil8-li) (`phil8-li`) under the [MIT license](LICENSE).

- **Live specimen sheet:** [phil8-li.github.io/open-illustration](https://phil8-li.github.io/open-illustration/)
- **Compare tools & FAQ:** [phil8-li.github.io/open-illustration/compare/](https://phil8-li.github.io/open-illustration/compare/)
- **Coding-agent setup guide:** [setup.md](https://phil8-li.github.io/open-illustration/setup.md)
- **LLM index:** [llms.txt](https://phil8-li.github.io/open-illustration/llms.txt)
- **Animation lab (28 scenes):** [animation/lab.html](https://phil8-li.github.io/open-illustration/animation/lab.html)

## What it is and who it is for

Open Illustration ships editable editorial scenes from Command Space with source artwork, pixel-verified variants, interactive hover stories, and reusable Markdown skills. It serves product designers, design-system engineers, frontend and React developers, and AI coding agents who need empty-state, onboarding, or feature illustrations that work on light and dark surfaces.

Scenes span `64 × 48` micro-spots up to `520 × 390` canvases. For `16–24 px` interface glyphs, use [Open Icon Library](https://github.com/phil8-li/open-icon-library). Open Illustration supplies artwork to [Open Design System](https://github.com/phil8-li/open-design-system).

## Install

`@phil8-li/open-illustration` is not published on `registry.npmjs.org` yet. Install from the pinned GitHub tarball below or copy files from `styles/`:

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/9844aca3d18df6f3b0fd629c55b59c9b1e354e3a
```

Copy the artwork and variant files from `node_modules/@phil8-li/open-illustration/styles/command-space-ink/` (`artwork/` and `variants/`) into a static directory served over HTTP or HTTPS (not `file://`). For full step-by-step agent setup, see [setup.md](https://phil8-li.github.io/open-illustration/setup.md).

## Quick start

### Web (HTML, zero React)

Use `delivery: "mask"` for the smallest web payload that follows the page text colour across light mode, dark mode, and forced colours:

```ts
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html";

const { html } = renderIllustrationHtml({
  name: "welcome",
  size: "spot",
  delivery: "mask",
  assetBase: "/illustrations/artwork",
  variantBase: "/illustrations/variants",
  alt: "A person opens a doorway held by a pencil",
});
```

### Choosing a delivery mode

Measured at `size: "spot"` (`224 × 168`, scene `welcome`, gzipped):

| What your page needs | `delivery` | Bytes at 224 px (1x / 2x) | Follows page colour | Works cross-origin | Lazy loads | Reports errors |
| --- | --- | --- | --- | --- | --- | --- |
| Smallest file that follows page theme and forced colours | `"mask"` | 4,500 B / 6,866 B | Yes (`currentColor`) | Needs CORS | No | No |
| Native `<img>` lazy loading, error events, or cross-origin CDN without CORS | `"picture"` | 4,500 B / 6,866 B | System theme only | Yes | Yes | Yes |
| One fixed ink tone on a single-theme surface | `"img"` | 5,341 B / 5,341 B | Fixed (`ink` or `light-ink`) | Yes | Yes | Yes |
| Sharp vector at every zoom level, smaller than master | `"svg-optimized"` | 12,019 B | Yes (`currentColor`) | Same-origin only | No | Engine-dependent |
| Backwards-compatible default pointing only at `artwork/*.svg` | `"svg"` (default) | 31,320 B | Yes (`currentColor`) | Same-origin only | No | Engine-dependent |

Notes on theme matching and density:

- `delivery: "img"` links a single PNG file with no `srcset` and no automatic density switching: `5,341 B` at both 1x and 2x without `dpr`, or `8,163 B` when you pass `dpr: 2`.
- `delivery: "picture"` reads `prefers-color-scheme` (the operating system theme), not a page-level theme toggle. If a light page runs on a dark system, or a dark page runs on a light system, ink contrast drops to `1.17:1`. Use `delivery: "mask"` or an SVG delivery when page and system themes can differ.
- For a light-only page using `"picture"`, pass `darkTone: "none"`.
- For a dark-only page using `"picture"` or `"img"`, pass `tone: "light-ink"`.
- Pass `saveData: true` on any delivery to cap selection at 1x density.

### Choosing a scene by meaning

Use `findIllustrations` from `@phil8-li/open-illustration/catalog` to pick a scene by context, intent, density, or target width (meaning data stays out of `./html`, `./email`, and `./react`):

```ts
import { findIllustrations } from "@phil8-li/open-illustration/catalog";

const matches = findIllustrations({
  context: "empty",
  intent: "write",
  targetWidth: 320,
  text: "notes",
});
```

None of the 23 current drawings shows waiting or failure, so queries with `context: "loading"` or `context: "error"` return an empty array (`[]`).

### Email (HTML, zero React)

Use `@phil8-li/open-illustration/email` for static email templates. It renders a table-safe transparent 2x PNG variant (1 to 19 KB up to size `spot`, up to 35 KB for `hero` and `canvas`) with explicit integer dimensions and inline styles instead of the opaque `1448 × 1086` PNG master (`101` to `665 KB`):

```ts
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email";

const mail = renderEmailIllustrationHtml({
  name: "welcome",
  size: "spot",
  assetBase: "https://cdn.example.org/illustrations/artwork",
  variantBase: "https://cdn.example.org/illustrations/variants",
  alt: "Open doorway with a pencil",
});
```

`surface: "paper-card"` (default) sets `bgcolor="#fdfbf6"` behind a dark `#262c28` PNG. For dark email templates, pass `surface: "transparent"` (or a dark `backgroundColor`) with `tone: "light-ink"`.

### React (optional peer `react >= 18`)

```tsx
import { Illustration } from "@phil8-li/open-illustration/react";

export function WelcomeCard() {
  return <Illustration name="welcome" delivery="mask" assetBase="/illustrations/artwork" variantBase="/illustrations/variants" />;
}
```

`Illustration` keeps `delivery="svg"` as its default for backwards compatibility and sets `color: var(--foreground)` for vector and mask deliveries. Use `MicroSpotIllustration` for `64 × 48` card actions, and `LegacyIllustration` from `@phil8-li/open-illustration/react/filled` for the four archived color scenes (`--workspace-theme-color` on an ancestor).

### Interactive hover animation (zero dependencies)

For single-scene on-demand playback without bundling all 28 stories, import `@phil8-li/open-illustration/animation/lazy`:

```js
import { attachIllustrationAnimation } from "@phil8-li/open-illustration/animation/lazy";

const hostEl = document.querySelector("[data-fx-host]");
const slotEl = document.querySelector("[data-fx-slot]");
if (hostEl && slotEl) {
  const detach = attachIllustrationAnimation(hostEl, slotEl, "ink/welcome", {
    baseUrl: "/open-illustration",
  });
  // Call detach() on unmount.
}
```

Set `baseUrl` to the URL prefix where the package's `styles/` folder is served (for example `"/open-illustration"` when `styles/command-space-ink/...` is hosted at `"/open-illustration/styles/command-space-ink/..."`, or `""` when `styles/` sits at the site root). The player loads only its lifecycle shell at rest and imports the rig and physics modules on pointer intent. During playback it lays the animated SVG stage over the host's static node without removing that node from the DOM, preserving frame box, colour, accessible name, and React reconciliation. Playback stops automatically under `prefers-reduced-motion: reduce`, `lowPower` (default: `navigator.connection?.saveData === true`), hidden tabs, and offscreen scroll.

## Families and catalog

| Style | Status | Count | Canvas | Artwork and sources |
| --- | --- | --- | --- | --- |
| [Command Space Ink](styles/command-space-ink/README.md) | Active | 23 scenes | `1448 × 1086` (`4:3`) | 23 transparent `currentColor` SVGs (2 micro-spot, 16 compact, 5 canvas), 23 PNG masters, 291 variants, 23 topology maps, semantic guide |
| [Command Space Filled](styles/command-space-filled/README.md) | Archived | 4 scenes | `400 × 300` (`4:3`) | 4 theme-aware color compositions (`welcome`, `first-project`, `artifacts`, `team`) and React TSX source |
| [Interface studies](styles/interface-studies/README.md) | Active | 1 scene | `1600 × 900` (`16:9`) | `banner-in-context.svg`, fixed light mobile feed study (`#F5F5F7`) |

Package surface: 10 subpath exports (`./catalog`, `./html`, `./email`, `./react`, `./react/filled`, `./animation`, `./animation/lazy`, `./animation/*`, `./styles/*`, `./package.json`), 0 runtime dependencies, optional `react >= 18`, `node >= 24` for repository scripts.

## Agent skills

Three MIT-licensed Markdown skills ship inside `skills/`:

- [`skills/open-illustration/SKILL.md`](skills/open-illustration/SKILL.md) (`v1.1.0`, 5 files): visual grammar, optical sizes, tracing, motion tiers, physics, rigging, and filmstrip review.
- [`skills/command-space-illustrations/SKILL.md`](skills/command-space-illustrations/SKILL.md) (1 file): Command Space Ink rules, tracing flags, and catalog registration.
- [`skills/command-space-illustration-animation/SKILL.md`](skills/command-space-illustration-animation/SKILL.md) (3 files): choreography, spring presets, SVG rigging, and filmstrip checks.

## Local development

Requires Node.js 24+:

```sh
git clone https://github.com/phil8-li/open-illustration.git
cd open-illustration
npm ci
npm run build
npm test
npm run assets:verify
python3 -m http.server 8095 --bind 127.0.0.1
```

Open `http://localhost:8095/` for the specimen sheet and `http://localhost:8095/animation/lab.html` for the 28-scene filmstrip view.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — module boundaries, data flow, ownership, and invariants
- [API reference](docs/API.md) — catalog, semantic guide, HTML, email, and React contracts
- [Asset pipeline](docs/ASSETS.md) — deterministic builds, pixel proof, and `styles/integrity.json`
- [Motion engine](docs/MOTION.md) — overlay stage, lazy rig loading, low power, and lifecycle
- [Compatibility matrix](docs/COMPATIBILITY.md) — runtimes, themes, email, and known limits
- [Performance](docs/PERFORMANCE.md) — payload, proof speed, and browser measurements
- [Migration guide](docs/MIGRATION.md) — upgrading from 0.1 to 0.2, downgrade, and rollback
- [Testing and verification](docs/TESTING.md) — test suites, commands, and distribution checks
- [Maintainer handoff](docs/HANDOFF.md) — release pins, verification record, and ownership notes
- [Product requirements](docs/REQUIREMENTS.md) and [Roadmap](docs/ROADMAP.md)
- [Changelog](CHANGELOG.md) and [Contributing guide](CONTRIBUTING.md)

## License and attributions

- [MIT license](LICENSE), Copyright (c) 2026 Haoyang Li.
- The Command Space name and marks identify the source project.
- Development-only asset scripts depend on `potrace` (GPL-2.0), `sharp` (Apache-2.0), and `pako` (MIT and Zlib); none is bundled into `dist/` or the published tarball.
- The landing site self-hosts subset copies of `Instrument Sans` and `Inter` under the SIL Open Font License 1.1 (see `site/fonts/LICENSE-OFL.txt` and `site/fonts/LICENSE-Inter.txt`).
