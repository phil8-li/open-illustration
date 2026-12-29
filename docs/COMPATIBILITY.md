# Compatibility: what was tested and what was not

Tested means that a person or a script ran it on the code of commit `89128d7`, on one Mac (macOS 27.2, Apple silicon). A row that names CI ran on GitHub. Nothing else is claimed.

## Runtimes and frameworks

| Item | Status | What was run |
| --- | --- | --- |
| Node.js 24.24.0 | Tested, primary (`engines` says `>=24`) | Clean install, build, types, asset proof, all tests, the packed archive in an empty project |
| Node.js 22.24.0 | Tested, but below `engines`, so npm shows a warning | The same |
| Node.js 26.8.2 (Homebrew) | Tested | The same |
| React 19.2.4 | Tested | The test suite, and the archive with React installed |
| React 18.3.1 | Tested once by hand, not in the test suite | Server render, hydration in strict mode, and a scene change at rest and during playback, for all five deliveries |
| No React | Tested | `./catalog`, `./html`, `./email` and `./animation/lazy` load; only `./react` needs it |
| TypeScript 5.9.3, strict, `NodeNext` | Tested | A consumer written for 0.1, one for 0.2, and the README examples |
| Vite 7.0.6, esbuild 0.28.1 | Tested once by hand | The hover example with `storyLoader` and the React example of [Motion](MOTION.md#play-one-scene) play from the built files |
| Other bundlers, Next.js, Vue, Svelte, CommonJS `require` | **Not tested** | |
| Linux x64, Windows x64, macOS 15 on Apple silicon | Tested in CI for 0.2.0 | The asset proof on all three, with Node.js 22, 24 and 26 on Linux. All tests, the browser checks and the dry run of the package on Linux only |

## Browsers and clients

| Item | Static scenes | Player |
| --- | --- | --- |
| Chromium (headless shell 1243) and Chrome 160 | Tested | Tested, 85 of 85 stage cases |
| WebKit in a macOS web view (`WKWebView`) | Only as part of the stage cases | Tested, 85 of 85 stage cases |
| The Safari app, Firefox, phones and touch screens | **Not tested** | **Not tested** |
| Screen readers | **Not tested**. Names and roles were read from the page | **Not tested** |
| Mail clients (Outlook, Apple Mail, Gmail) | **Not tested**. Mail was drawn in headless Chromium without JavaScript | Not used |
| Paper | **Not tested**. PDF files were made and opened on macOS | Not used |
| No JavaScript | Tested in Chromium | Nothing plays |
| `lottie-web` 5.13.0 (`svg` and `canvas` renderers) | — | Tested on all 5 compiled scenes (`search`, `missing-page`, `all-done`, `add-link-micro`, `invite-micro`) plus synthetic parity fixtures in Chrome 159 headless (`<= 1.44%` ink error); other Lottie runtimes **not tested** |
| Swift (iOS 16+ / macOS 13+) | **Not built or tested** | Spec only in [SWIFT.md](SWIFT.md) |

The code needs ES modules, the Web Animations API, CSS `mask-image` and `aspect-ratio`.

Whether every browser refetches a failed external `<use href>` file after a React `retryKey` remount is unverified across engines; use `delivery="picture"` or `"img"` for retryable art, and preload `load-error` / `offline` art with the same delivery before a failure occurs.

## Not included

- **Icons.** The drawings are too detailed for 16 to 24 px. Use [Open Icon Library](https://phil8-li.github.io/open-icon-library/) there.
- **Hosting.** There is no CDN. You copy the files and serve them over HTTP or HTTPS.
- **Design files.** There are no Figma, Sketch or Rive sources. The SVG (or declarative `scenes/*.mjs` program for compiled scenes) is the source. Compiled scenes ship Lottie JSON exports under `styles/ink-illustration/lottie/`.

## Themes

The contrast of the drawing with the page, measured in Chromium for the scene `welcome`, at 1x and 2x, in HTML and React:

| Delivery | Page and system have the same theme | They differ | Forced colours |
| --- | --- | --- | --- |
| `mask` | At least 14.18:1 | At least 14.18:1 | 21:1 |
| `svg`, `svg-optimized` | Text colour of the page | Text colour of the page | 21:1 |
| `picture` | 14.2:1 | **1.17:1, almost invisible** | The file keeps its colour: 17.9:1 on a dark and 14.3:1 on a light palette |
| `picture` with `darkTone: "none"`, `img` | The chosen `tone`, always | The same | The file keeps its colour: **1.47:1 for `ink` on a dark palette, 1.17:1 for `light-ink` on a light one** |

Forced colours were measured with a dark and a light palette, for HTML with and without a class that sets a colour, for React, for both tones, at rest and while a scene plays. If your own CSS sets a colour on the `<svg>` of an HTML call without `className` and `id`, add `forced-color-adjust: auto` there.

So use `picture` only when the page follows the system, or with `darkTone: "none"` on a page that is always light, or with `tone: "light-ink"` on a page that is always dark. These numbers describe a drawing. They are not an accessibility certificate for your page.

## Mail

The default paints `#fdfbf6` behind dark ink. For a dark layout, use `tone: "light-ink"` with a dark `backgroundColor` or `surface: "transparent"`. A client that changes colours by itself can still change the background; this was not tested.
