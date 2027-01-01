# Open Illustration

73 editable SVG drawings in two monochrome ink sets, for empty, loading, offline and error states, onboarding and feature pages. The 35 Ink scenes loop while you hover or after a click. Of the 38 Quiet Ink drawings, 26 play once and 12 stay still. 26 of the 73 were drawn by program; 47 were generated with an image model and traced to vectors. The package has renderers for HTML, email and React, a search by meaning, an optional motion engine, portable exports for compiled scenes, and 3 agent skills. It has no runtime dependencies. MIT license, v0.2.0, by [Phil Li](https://www.haoyangli.com) (Haoyang Li, `phil8-li`).

[Browse all scenes](https://phil8-li.github.io/open-illustration/) · [Setup guide for coding agents](https://phil8-li.github.io/open-illustration/setup.md) · [llms.txt](https://phil8-li.github.io/open-illustration/llms.txt) · [Comparison and FAQ](https://phil8-li.github.io/open-illustration/compare/) · [Animation lab](https://phil8-li.github.io/open-illustration/animation/lab.html)

## Who it is for

Product teams and coding agents that need the same drawing on a web page, where it follows light and dark themes, and in an email. Frames go from 40 × 40 to 520 × 390 CSS pixels.

It does not do this:

- It is not an icon set. For 16 to 24 px glyphs use [Open Icon Library](https://phil8-li.github.io/open-icon-library/).
- It has no hosted service. You copy the files and serve them.
- It has no Figma, Sketch or Rive files. Compiled scenes include `motion.json`, zero-import offline SVG modules (`styles/ink-illustration/offline/<name>.mjs`), and Lottie JSON (`styles/ink-illustration/lottie/<name>.json`, verified in `lottie-web` 5.13.0); see [Motion](https://github.com/phil8-li/open-illustration/blob/main/docs/MOTION.md#portable-formats-motionjson-offline-svg-lottie-swift).
- It does not infer network or request state. Pass the state to `resolveStateIllustration` from `./catalog`. For example, `"loading"` selects a sand timer, `"error"` a cart with a loose wheel, and `"offline"` tin-can telephones with a loose line (each with compact and micro-spot art). A `null` name means show text instead.

## Install

The package is not on the npm registry. Install the pinned commit, then copy the pictures to the folder that your server publishes:

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/0ac846cca2ce8c79dd585812816371f51f224976
mkdir -p public/illustrations
cp -R node_modules/@phil8-li/open-illustration/styles/ink-illustration/variants public/illustrations/
```

## Quick start

Save this as `welcome.mjs`:

```js
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html";

const { html } = renderIllustrationHtml({
  name: "welcome",
  delivery: "mask",
  alt: "A person opens a door that a large pencil holds open",
});
console.log(`<!doctype html><title>Welcome</title>${html}`);
```

Then make a page and look at it on `http://localhost:8095/welcome.html`:

```sh
node welcome.mjs > public/welcome.html
python3 -m http.server 8095 --bind 127.0.0.1 --directory public
```

`mask` paints a 4.5 KB picture in the text colour of your page, so one file is right in light mode, dark mode and forced colours. **Do not use `mask` on a page that people print or save as a PDF on macOS**: Preview shows a dark box. Use `picture` there.

## Choose a scene

```ts
import { findIllustrations } from "@phil8-li/open-illustration/catalog";

const matches = findIllustrations({ context: "empty", intent: "write", targetWidth: 320, text: "notes" });
// [{ name: "note-taking", score: 7, reasons: [...] }, { name: "document-writing", score: 5, reasons: [...] }]
```

`context`, `intent`, `emotion`, `maxDensity`, `targetWidth` and `placement` remove scenes (`menu`, `table-row`, `dialog`, `settings`, `search-field` and `search-no-results` always return `[]`; see [Micro-spots](https://github.com/phil8-li/open-illustration/blob/main/docs/MICRO-SPOTS.md)). `text` only ranks them; alone, it returns only scenes that match a word. Read `reasons` before you trust a result. An empty list means that no drawing fits.

## Choose a delivery

Bytes on the network for the scene `welcome` at 224 px, at density 1 / 2:

| Use it for | `delivery` | Bytes | Colour | Other origin | Lazy | Reports a failed file |
| --- | --- | --- | --- | --- | --- | --- |
| A page with its own theme | `"mask"` | 4,500 B / 6,866 B | Text colour | With CORS headers | No | No |
| A page that follows the system theme, or print | `"picture"` | 4,500 B / 6,866 B | System theme | Yes | Yes | Yes |
| One fixed theme, one file | `"img"` | 5,341 B / 5,341 B | Fixed by `tone` | Yes | Yes | Yes |
| Sharp at every zoom | `"svg-optimized"` | 12,019 B / 12,019 B | Text colour | No | No | In some browsers |
| Hosts that copied only the master files, or print | `"svg"` (default) | 31,320 B / 31,320 B | Text colour | No | No | In some browsers |

`picture` knows only the *system* theme. If your page has another theme than the system, the drawing is almost invisible (contrast 1.17:1): use `mask`, or `darkTone: "none"` on a page that is always light. `svg` stays the default so that pages made with 0.1 do not change.

## React

`react >= 18` is an optional peer. Only `./react` needs it.

```tsx
import { Illustration } from "@phil8-li/open-illustration/react";

export function WelcomeCard() {
  return <Illustration name="welcome" delivery="mask" label="A person opens a door" />;
}
```

The drawing has the colour `var(--foreground)`. Without that variable it has the text colour.

## Email

```ts
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email";

const mail = renderEmailIllustrationHtml({
  name: "welcome",
  assetBase: "https://cdn.example.org/illustrations",
  alt: "A person opens a door",
});
```

`mail.html` is a table with one transparent PNG: 1 to 19 KB up to the size `spot`, and up to 35 KB for `hero` and `canvas`. Keep a published picture online as long as old mail links to it.

## Play a scene on hover and click

The player loads files when a pointer arrives, so serve the folders `styles/` and `animation/` too:

```sh
mkdir -p public/open-illustration
cp -R node_modules/@phil8-li/open-illustration/styles node_modules/@phil8-li/open-illustration/animation public/open-illustration/
```

In the `welcome.mjs` of the quick start, replace the last line. The page then has a host and a slot around the picture:

```js
console.log(`<!doctype html><title>Welcome</title>
<div data-fx-host style="width: 300px"><div data-fx-slot>${html}</div></div>
<script type="module" src="hover.mjs"></script>`);
```

Save this as `public/hover.mjs`, make the page again, and move the pointer over the picture or click it:

```js
import { attachIllustrationAnimation } from "/open-illustration/animation/lazy.mjs";

const host = document.querySelector("[data-fx-host]"); // the card that reacts to the pointer
const slot = document.querySelector("[data-fx-slot]"); // the element that directly holds the picture
if (host && slot) {
  const detach = attachIllustrationAnimation(host, slot, "ink/welcome", {
    baseUrl: "/open-illustration",
  });
  // Call detach() when the card goes away.
}
```

**With a bundler such as Vite or esbuild, change two things.** You do not need to copy `animation/`:

1. Import from `"@phil8-li/open-illustration/animation/lazy"`. A browser cannot read such a name without a bundler.
2. Add the option `storyLoader`. Without it the browser asks for a story file that the bundler did not copy, and nothing plays:

   ```js
   storyLoader: () => import("@phil8-li/open-illustration/styles/ink-illustration/animation/stories/welcome.mjs"),
   ```

Your picture stays in the page, and the animation lies on top of it. A click or a tap starts the scene, and the next one brings it to rest; `clickToReplay: false` turns that off. Nothing loads or plays with `prefers-reduced-motion: reduce` or when the browser asks to save data. [Motion](https://github.com/phil8-li/open-illustration/blob/main/docs/MOTION.md) has the rules, the options and React code.

## The ideas

| Word | Meaning |
| --- | --- |
| Scene | One drawing with a name, for example `welcome`. An alias such as `doorway` gives the same scene |
| Composition | `micro-spot` (7 scenes, up to 96 px), `compact` (23) or `canvas` (5). A micro scene and a full scene cannot swap frames |
| Size | The frame: `micro-spot` 64, `inline` 112, `compact` 160, `spot` 224 (default), `hero` 400, `canvas` 520 px wide, always 4:3. `targetWidth` sets another width |
| Master and variant | The master is the reviewed drawing and never changes. A variant is a smaller file made from it, and each picture is checked pixel by pixel against its master |
| Delivery | How the page shows the file, see above |
| Tone | `ink` (`#262c28`) or `light-ink` (`#f4ecde`) for files with a fixed colour |
| Guide | What a scene says and where it fits. `findIllustrations` reads it |
| Story | The animation of one scene |

## Limits

- Pictures stop at 192 px (micro), 800 px (compact) and 1,040 px (canvas). When width × density is more, they are scaled up. Use `svg-optimized` there.
- SVG and `mask` need `http://` or `https://`. They do not work from `file://`.
- Checked in Chromium, and the motion stage also in a macOS web view. Firefox, the Safari app, phones, mail clients and screen readers were not tested. See [Compatibility](https://github.com/phil8-li/open-illustration/blob/main/docs/COMPATIBILITY.md).

## Documentation

| Read this | To |
| --- | --- |
| [API](https://github.com/phil8-li/open-illustration/blob/main/docs/API.md) | See every export and option of `./catalog`, `./html`, `./email` and `./react` |
| [Motion](https://github.com/phil8-li/open-illustration/blob/main/docs/MOTION.md) | Play scenes, with every export of `./animation` and `./animation/lazy`, plus `motion.json`, offline SVG and Lottie |
| [Micro-spots](https://github.com/phil8-li/open-illustration/blob/main/docs/MICRO-SPOTS.md) | Where 64 × 48 micro-spots fit, where `placement` refuses them, and spacing rules |
| [Sets](https://github.com/phil8-li/open-illustration/blob/main/docs/SETS.md) and [List spots](https://github.com/phil8-li/open-illustration/blob/main/docs/LIST-SPOTS.md) | Generated `quiet-ink` recipe limits, `set:check`/`set:sheet`/`set:icons`, and the 40 × 40 `list-spot` family |
| [Make your own set](https://github.com/phil8-li/open-illustration/blob/main/docs/MAKE-YOUR-OWN-SET.md) and [Image pipeline](https://github.com/phil8-li/open-illustration/blob/main/docs/IMAGE-PIPELINE.md) | One-page guide from first sentence to merged picture (program and image-model routes) |
| [Swift](https://github.com/phil8-li/open-illustration/blob/main/docs/SWIFT.md) | Swift package, portable parity checks and an iOS / macOS sample awaiting device verification |
| [Troubleshooting](https://github.com/phil8-li/open-illustration/blob/main/docs/TROUBLESHOOTING.md) | Find an error message or a symptom, and what to do |
| [Migration](https://github.com/phil8-li/open-illustration/blob/main/docs/MIGRATION.md) | Go from 0.1 to 0.2, or back |
| [Compatibility](https://github.com/phil8-li/open-illustration/blob/main/docs/COMPATIBILITY.md) and [Performance](https://github.com/phil8-li/open-illustration/blob/main/docs/PERFORMANCE.md) | See what was tested and measured, and what was not |
| [Architecture](https://github.com/phil8-li/open-illustration/blob/main/docs/ARCHITECTURE.md) and [Assets](https://github.com/phil8-li/open-illustration/blob/main/docs/ASSETS.md) | Understand the code and the picture build |
| [Contributing](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md), [Testing](https://github.com/phil8-li/open-illustration/blob/main/docs/TESTING.md) and [Handoff](https://github.com/phil8-li/open-illustration/blob/main/docs/HANDOFF.md) | Change, check and release it |
| [Changelog](https://github.com/phil8-li/open-illustration/blob/main/CHANGELOG.md), [Requirements](https://github.com/phil8-li/open-illustration/blob/main/docs/REQUIREMENTS.md) and [Roadmap](https://github.com/phil8-li/open-illustration/blob/main/docs/ROADMAP.md) | See what changed and what is open |

Three Markdown skills in [`skills/`](skills/open-illustration/SKILL.md) teach a coding agent to draw, trace and animate a matching scene.

## License

[MIT](LICENSE), Copyright (c) 2026 Haoyang (Phil) Li. The asset and export-check scripts use `potrace` (GPL-2.0), `sharp` (Apache-2.0), `pako` (MIT and Zlib) and `lottie-web` (MIT) during development; the package contains none of them. The website hosts subsets of Instrument Sans and Fragment Mono under the [SIL Open Font License 1.1](https://github.com/phil8-li/open-illustration/blob/main/site/fonts/OFL-InstrumentSans.txt).
