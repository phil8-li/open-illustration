# Open Illustration

Editable illustration families from Command Space, with source artwork, provenance and a reusable creation skill.

| Style | Artwork |
| --- | --- |
| [Command Space Ink](styles/command-space-ink/README.md) | 23 transparent SVG scenes and their 23 PNG masters |
| [Command Space Filled](styles/command-space-filled/README.md) | Four archived color compositions and their editable React source |

Download individual assets from the style catalogs or install the package at this revision.

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/0bd9c46857e0454b9a35a3f8941d368b778333a1
```

For the web, serve the chosen SVG at a local URL and use an empty alt attribute for decorative artwork. Use the PNG master when an email client needs a raster image. Embed the SVG inline to inherit the host's ink color.

The unified [Open Illustration Design System skill](skills/open-illustration/SKILL.md) captures both **Part A — Illustration Design** (Sutter Health Scout + Claude.ai distilled lineage, visual grammar, cross-domain anti-repetition, and animation-ready construction) and **Part B — Illustration Animation** (Anthropic subtle editorial motion harmonized with Disney 12-principles choreography, physics, skeletal rigging, and filmstrip review), complemented by the style-specific [illustration design skill](skills/command-space-illustrations/SKILL.md) and [illustration animation skill](skills/command-space-illustration-animation/SKILL.md). Run `npm test` to check artwork, provenance, and animation invariants. See [contributing](CONTRIBUTING.md) for adding a style or animated artwork.

Open Illustration supplies artwork to [Open Design System](https://github.com/phil8-li/open-design-system). Interface glyphs live in [Open Icon Library](https://github.com/phil8-li/open-icon-library).

[MIT license](LICENSE). The Command Space name and marks identify the source project.

## React and interface studies

[Interface studies](styles/interface-studies/README.md) contains the banner-in-context illustration. The `./react` export includes Command Space's ink renderer, frame, size selection and micro-spots. Serve the SVGs together at a same-origin URL and pass that URL as `assetBase`.

```tsx
import { Illustration } from "@phil8-li/open-illustration/react"

<Illustration name="welcome" assetBase="/illustrations" />
```

Import `LegacyIllustration` from `@phil8-li/open-illustration/react/filled` for the four editable color compositions. Set `--workspace-theme-color` on a parent and pass a local `texture` recipe when needed.

## Animation

All 28 illustrations carry a calm interactive story module beside their style under `styles/*/animation/`:

- **Command Space Ink** (`styles/command-space-ink/animation/`): 23 stories (`stories/*.mjs`) paired with lossless subpath island maps (`topology/*.json`).
- **Command Space Filled** (`styles/command-space-filled/animation/`): 4 stories animating semantic `data-layer` groups while inheriting `--workspace-theme-color`.
- **Interface studies** (`styles/interface-studies/animation/`): 1 story (`banner-in-context.mjs`) animating the banner dismissal and feed reflow inside the phone frame.

Root metadata and playback live in `animation/manifest.json`, `animation/index.mjs`, and `animation/engine/player.mjs`.

- **Static fallback:** every card mounts its unmodified static SVG at rest with zero extra DOM or transforms, and restores exact rest when playback ends.
- **Hover trigger:** pointer hover plays after a 50 ms intent delay (never hover-triggered on touch). Held poses stay while hovered and reverse at 1.4× on leave; one-shot stories settle back to rest on their own. Click a card (or press Enter/Space) to replay and open the Story Inspector.
- **Reduced motion:** when `prefers-reduced-motion: reduce` is active, all playback is disabled automatically and static artwork stays clear. The specimen sheet also includes an **Animated / Static** toggle.

## Specimen sheet

Run `python3 -m http.server 8095 --bind 127.0.0.1` from the repository root and open the [illustration specimen sheet](http://localhost:8095/) to inspect the 24 specimen scenes (and `animation/lab.html` for all 28 stories) with **Play all**, **Loop showcase**, speed (`1×`, `0.5×`, `0.25×`), motion, theme, and Story Inspector controls.

## Maintainer handoff

The /catalog entry exposes metadata, width roles, raster alternatives and small-format rules without importing React. The /react entry remains available for interactive rendering.

Read the [handoff](docs/HANDOFF.md), [requirements](docs/REQUIREMENTS.md) and [test guide](docs/TESTING.md).
