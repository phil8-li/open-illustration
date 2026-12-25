# Set up Open Illustration

For AI coding agents (Claude Code, Cursor, Codex, Gemini CLI, VS Code / GitHub Copilot, Antigravity, OpenCode) and developers. Someone asked you to follow this file. Run the steps in order, show each command before running it, ask before anything that requires credentials, writes outside the target workspace, or costs money, and never invent API keys or package names.

**Important packaging rule:** `@phil8-li/open-illustration` is **not published on `registry.npmjs.org` yet** (returns `E404`). Do **not** run `npm install @phil8-li/open-illustration`. Install from the pinned GitHub tarball URL below or clone the repository.

- Website: https://phil8-li.github.io/open-illustration/
- Repository (MIT): https://github.com/phil8-li/open-illustration
- Owner: [Phil Li](https://www.haoyangli.com) (Haoyang (Phil) Li, `phil8-li`)
- Pinned commit: `3ae2d56418d1cb18940a6e5e345baa75c9c731ab` (2026-12-24)
- Runtime dependencies: 0 (packed tarball: 10.0 MB, 14.1 MB unpacked, 564 files)
- Last updated: 2026-12-25

## 1. Check prerequisites

```sh
node --version    # required: >= 24 for build and test scripts
npm --version     # if installing via tarball
git --version     # if cloning the repository
python3 --version # optional: for local HTTP preview (or use node serve.mjs)
```

- **React 18+** is an optional peer dependency, needed only if you import `./react` or `./react/filled`.
- **Same-origin HTTP server** is required in the browser because Ink SVGs use `<use href="...#ink"/>` and the animation engine uses `fetch()`. Opening HTML via `file://` will fail.

## 2. Install the package or clone the repository

Pick **one** option below.

### Option A: Install into an existing JavaScript or React project

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/3ae2d56418d1cb18940a6e5e345baa75c9c731ab
```

### Option B: Clone locally to inspect, test, or contribute

```sh
git clone https://github.com/phil8-li/open-illustration.git
cd open-illustration
npm ci
npm test
```

Start the local preview server from the repository root:

```sh
python3 -m http.server 8095 --bind 127.0.0.1
```

Then open `http://localhost:8095/` (all 35 scenes) or `http://localhost:8095/animation/lab.html` (filmstrip harness).

## 3. Serve static SVG files from a same-origin path (Option A)

Copy the Ink SVGs and their smaller variants from `node_modules` into your app's public static directory (replace `public` with your framework's static folder):

```sh
mkdir -p public/illustrations
cp node_modules/@phil8-li/open-illustration/styles/command-space-ink/artwork/*.svg public/illustrations/
cp -R node_modules/@phil8-li/open-illustration/styles/command-space-ink/variants public/illustrations/
```

`delivery: "mask"`, `"picture"`, `"img"`, `"svg-optimized"` and email read the `variants` folder. The default `"svg"` reads the SVG files. Do not serve the 1448 x 1086 PNG masters in `artwork/` by default: they are opaque and up to 665 KB.

## 4. Render an illustration

### Plain HTML (zero build step)

```html
<svg viewBox="0 0 1448 1086" width="224" height="168" aria-hidden="true" style="color: currentColor">
  <use href="/illustrations/welcome-v3.svg#ink" />
</svg>
```

Use `aria-hidden="true"` for decorative illustrations. Pass a descriptive `role="img"` and `aria-label="..."` when the illustration carries standalone meaning.

### React (Command Space Ink)

```tsx
import { Illustration, MicroSpotIllustration } from "@phil8-li/open-illustration/react";

export function EmptyState() {
  return (
    <>
      <Illustration name="welcome" size="spot" delivery="mask" assetBase="/illustrations" />
      <MicroSpotIllustration action="add-note" delivery="mask" assetBase="/illustrations" />
    </>
  );
}
```

Valid Ink `size` tokens: `micro-spot` (64 px, micro-spot assets only), `inline` (112 px), `compact` (160 px), `spot` (224 px default), `hero` (400 px), `canvas` (520 px). `Illustration` applies `color: var(--foreground)` automatically. `mask` downloads 4.5 KB for this scene instead of 31 KB. Leave it out on pages that people print or save as a PDF on macOS.

### React (archived Command Space Filled)

```tsx
import { LegacyIllustration } from "@phil8-li/open-illustration/react/filled";

export function LegacyWelcome() {
  return (
    <div style={{ "--workspace-theme-color": "#33563e" } as React.CSSProperties}>
      <LegacyIllustration name="welcome" size="spot" />
    </div>
  );
}
```

Archived Filled names: `welcome`, `first-project`, `artifacts`, `team`. Valid sizes: `compact` (160 px), `spot` (224 px), `hero` (400 px). Note that standalone SVGs in `styles/command-space-filled/archive/*.svg` require `--workspace-theme-color` or `--sem-background-inverse` to be defined on a parent because they omit a fallback hex color.

### Hover animation

The player loads files when a pointer arrives, so serve the folders `styles/` and `animation/`:

```sh
mkdir -p public/open-illustration
cp -R node_modules/@phil8-li/open-illustration/styles node_modules/@phil8-li/open-illustration/animation public/open-illustration/
```

On a page without a bundler, put this in a `<script type="module">`:

```js
import { attachIllustrationAnimation } from "/open-illustration/animation/lazy.mjs";

// host reacts to the pointer; slot is the element that directly holds the picture
const host = document.querySelector("[data-fx-host]");
const slot = document.querySelector("[data-fx-slot]");
const detach = attachIllustrationAnimation(host, slot, "ink/welcome", {
  baseUrl: "/open-illustration",
});
```

With a bundler such as Vite or esbuild, copy only `styles/`, import from the package, and add `storyLoader`, because a bundler cannot see a computed path:

```js
import { attachIllustrationAnimation } from "@phil8-li/open-illustration/animation/lazy";

const storyLoader = () => import("@phil8-li/open-illustration/styles/command-space-ink/animation/stories/welcome.mjs");
attachIllustrationAnimation(host, slot, "ink/welcome", { baseUrl: "/open-illustration", storyLoader });
```

Call `detach()` when the element goes away. The scene starts after the pointer rests for 50 ms. Touch does not start it. A scene that holds its last pose goes back at 1.4x speed when the pointer leaves. Nothing loads or plays with `prefers-reduced-motion: reduce`.

## 5. Optional: load the bundled AI agent skills

Point your coding or design agent at these Markdown files inside the installed package or clone:

- `skills/open-illustration/SKILL.md` — Unified Part A (visual grammar, face canon, anti-repetition, tracing) and Part B (motion tiers, physics, rigging, blind-eval rubric).
- `skills/command-space-illustrations/SKILL.md` — Command Space Ink rules, optical size review checklist, Potrace tracing flags, and catalog/provenance registration.
- `skills/command-space-illustration-animation/SKILL.md` — 12-principles choreography, spring preset mapping, hierarchical SVG rigging, and 7-frame filmstrip verification.

For example, add a pointer line to your project's local agent instructions file (such as `CLAUDE.local.md` or `AGENTS.md` — ask the user which file to edit):

```text
When creating, reviewing, or animating illustrations, follow node_modules/@phil8-li/open-illustration/skills/open-illustration/SKILL.md.
```

## 6. Verify the installation

For an installed package (Option A):

```sh
node -e 'const fs=require("node:fs"); const c=JSON.parse(fs.readFileSync("node_modules/@phil8-li/open-illustration/styles/command-space-ink/catalog.json","utf8")); const m=JSON.parse(fs.readFileSync("node_modules/@phil8-li/open-illustration/animation/manifest.json","utf8")); console.log({ink:Object.keys(c).length,stories:m.count,reactDist:fs.existsSync("node_modules/@phil8-li/open-illustration/dist/ink.js")});'
```

Expected output: `{ ink: 30, stories: 35, reactDist: true }`. Also confirm `public/illustrations/welcome-v3.svg` exists if you copied static assets.

For a cloned repository (Option B): confirm `npm test` exits with code 0 and reports 0 failures.

## 7. Package exports reference

| Export subpath | Target | Runtime | Contents |
| --- | --- | --- | --- |
| `./catalog` | `./dist/ink-catalog.js (+ .d.ts)` | Any JS runtime, no React | Versioned v1.1.0 catalog, aliases, semantic guide (illustrationGuide, findIllustrations), explicit state resolver (illustrationStates, resolveStateIllustration), selectIllustrationVariant (with saveData), buildIllustrationSrcSet, getCatalogManifest, illustrationSizeFor |
| `./html` | `./dist/html.js (+ .d.ts)` | Any JS runtime, no React | renderIllustrationHtml for static SVG, optimized SVG, CSS mask (currentColor WebP), responsive <picture>, and <img> in a reserved 4:3 frame, with saveData |
| `./email` | `./dist/email.js (+ .d.ts)` | Any JS runtime, no React | renderEmailIllustrationHtml for an HTML table with one transparent 2x PNG (1 to 19 KB up to size spot, up to 35 KB for hero and canvas) with explicit dimensions and inline styles |
| `./react` | `./dist/ink.js (+ .d.ts)` | React 18+ (optional peer) | Illustration (svg, svg-optimized, mask, picture, img, saveData, retryKey, fallback, onError), MicroSpotIllustration, IllustrationFrame, catalog helpers |
| `./react/filled` | `./dist/filled/filled.js (+ .d.ts)` | React 18+ (optional peer) | LegacyIllustration, IllustrationFrame, illustrationNames (supports optional texture prop) |
| `./animation` | `./animation/index.mjs (+ .d.mts)` | Browser ES modules, zero deps | storyList and storiesByKey barrel for all 35 animation stories |
| `./animation/lazy` | `./animation/lazy.mjs (+ .d.ts)` | Browser ES modules, zero deps | loadIllustrationStory, createLazyIllustrationPlayer, attachIllustrationAnimation with lowPower mode for single-scene on-demand playback |
| `./animation/*` | `./animation/*` | Browser ES modules, zero deps | engine/player.mjs (+ .d.mts), engine/physics.mjs, engine/timeline.mjs, engine/svg-rig.mjs, engine/cache.mjs, manifest.json, lab.html |
| `./styles/*` | `./styles/*` | Any static HTTP host or bundler | Original SVGs, PNG masters, prebuilt SVG/PNG/WebP variants, styles/integrity.json, catalog.json, guide.json, provenance.json, topology JSON, story modules |
| `./package.json` | `./package.json` | Node.js / bundlers | Package metadata and version lookup |

## 8. If a step fails

- **`npm error 404` for `@phil8-li/open-illustration`:** The package is not published on npmjs.org. Use the full `https://codeload.github.com/phil8-li/open-illustration/tar.gz/3ae2d56418d1cb18940a6e5e345baa75c9c731ab` URL instead.
- **Blank SVG when opening an HTML file directly:** `<use href="...#ink"/>` is blocked over `file://` due to browser origin rules. Serve over `http://127.0.0.1` or `http://localhost`.
- **Ink SVG appears invisible or wrong color in React:** `Illustration` sets `color: var(--foreground)`. Define `--foreground` on `:root` or a parent element.
- **Standalone Filled archive SVG looks missing or transparent:** Define `--workspace-theme-color` (or `--sem-background-inverse`) on a parent element; archive SVGs use CSS Color 5 `oklch(from ...)` with no fallback hex.
- **`ERR_MODULE_NOT_FOUND: Cannot find package 'react'` during `npm test`:** Run `npm ci` first (most tests have zero deps; React renderer tests import `react`).
- **`verify-animations.mjs` reports missing `playwright-core`:** `playwright-core` is intentionally omitted from `devDependencies`. Install it separately or pass `PLAYWRIGHT_CORE_PATH=/path/to/playwright-core`.
- **Anything else:** Stop and show the user the exact failing command and its last lines of stderr. Do not guess alternative package names or unverified APIs.

## Related links

- [Open Illustration homepage (Markdown)](https://phil8-li.github.io/open-illustration/index.md)
- [Compare Open Illustration with peer tools](https://phil8-li.github.io/open-illustration/compare/index.md)
- [LLM index (llms.txt)](https://phil8-li.github.io/open-illustration/llms.txt)
- [Contributing guide](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md)
- [GitHub Issues](https://github.com/phil8-li/open-illustration/issues)
