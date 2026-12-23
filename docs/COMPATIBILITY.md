# Compatibility Matrix and Known Limits

## Runtime support

| Runtime | Supported | Notes |
| --- | --- | --- |
| Node.js 24 | Primary | Declared in `package.json#engines`; used for builds, tests, and CI |
| Node.js 22 | Tested | Verified in CI `assets` matrix and local compatibility runs |
| Node.js 26 | Tested | Verified in CI `assets` matrix and local compatibility runs (PNG bytes match Node 22/24 via `pako` 2.1.0) |
| React 18 and 19 | Optional peer | Declared `react >= 18`; tested only with React `19.2.4` in this repository (React 18 is untested). Required only for `./react` and `./react/filled`; `./catalog`, `./html`, `./email`, and `./animation/*` run with zero React |
| Modern evergreen browsers | Chromium tested | Targets Chromium, Safari, and Firefox supporting ES modules, WAAPI, CSS `mask-image`, and `image-set()`; automated browser checks run in Chromium only (Safari and Firefox are untested) |
| No-JavaScript environments | Supported | All static HTML, email, and specimen catalog tables render without JS |

## Theme and colour-scheme matrix

Four page/system theme pairs (light page on light OS, light page on dark OS, dark page on light OS, dark page on dark OS) plus forced colours (`forced-colors: active`):

| Delivery | Light page / light OS | Light page / dark OS | Dark page / light OS | Dark page / dark OS | Forced colours |
| --- | --- | --- | --- | --- | --- |
| `"mask"` | Follows `currentColor` (`>= 14:1`) | Follows `currentColor` (`>= 14:1`) | Follows `currentColor` (`>= 14:1`) | Follows `currentColor` (`>= 14:1`) | Supported (`preserve-parent-color`) |
| `"svg"` / `"svg-optimized"` | Follows `currentColor` | Follows `currentColor` | Follows `currentColor` | Follows `currentColor` | Supported |
| `"picture"` (default `darkTone: "light-ink"`) | Dark ink (`14.2:1`) | Light ink on light page (`1.17:1` — mismatch) | Dark ink on dark page (`1.17:1` — mismatch) | Light ink (`14.2:1`) | Bitmap colour fixed |
| `"picture"` (`darkTone: "none"`) | Dark ink | Dark ink | Dark ink | Dark ink | Bitmap colour fixed |
| `"img"` (`tone: "ink"` or `"light-ink"`) | Fixed to chosen `tone` | Fixed to chosen `tone` | Fixed to chosen `tone` | Fixed to chosen `tone` | Bitmap colour fixed |

Use `"mask"`, `"svg"`, or `"svg-optimized"` whenever a page can switch themes independently of the operating system. Use `"picture"` with `darkTone: "none"` on a light-only page, or `tone: "light-ink"` on a dark-only page.

## Email clients

- Use `@phil8-li/open-illustration/email` (`renderEmailIllustrationHtml`), which outputs a table cell wrapping a transparent 2x PNG (1 to 19 KB up to size `spot`, up to 35 KB for `hero` and `canvas`) with explicit integer `width` and `height`, `border="0"`, and inline CSS.
- Default `surface: "paper-card"` paints `bgcolor="#fdfbf6"` behind dark `#262c28` ink. For dark email layouts, pass `surface: "transparent"` (or a dark `backgroundColor`) with `tone: "light-ink"`.
- Never delete published raster variant URLs while sent mail references them.

## Known limitations

- **No drawing for `loading` or `error` contexts:** None of the 23 current Ink scenes depicts waiting or failure. `findIllustrations({ context: "loading" })` and `findIllustrations({ context: "error" })` intentionally return `[]` until matching artwork is added.
- **`delivery: "mask"` constraints:** Requires same-origin variant files or CORS headers (`Access-Control-Allow-Origin`). CSS mask images do not fire DOM `error` events, do not support native `loading="lazy"`, and draw nothing if the WebP fails to load.
- **SVG `<use>` origin rule:** `delivery: "svg"` and `"svg-optimized"` require same-origin HTTP/HTTPS hosting (not `file://` and not cross-origin without inlining). Browser `<use>` error-event delivery varies across engines; use `"picture"` or `"img"` when deterministic browser `onError` callbacks are required.
- **Rotated static nodes during animation:** The motion overlay aligns to the axis-aligned bounding box of the painted node (`getBoundingClientRect()`). CSS-rotated static nodes are not supported; see [Motion engine](MOTION.md).
- **Raster width ceilings:** Prebuilt raster widths stop at `192 px` (micro-spot), `800 px` (compact), and `1040 px` (canvas). At 3x density on `hero` (`400 px`) or 2x/3x on `canvas` (`520 px`), rasters upscale slightly; use `"svg-optimized"` for sharp rendering at arbitrary zoom.
- **Filled archive CSS variables:** Standalone SVGs in `styles/command-space-filled/archive/` require `--workspace-theme-color` or `--sem-background-inverse` on an ancestor because they use CSS Color 5 `oklch(from ...)` without a fallback hex.
- **Unverified environments:**
  - **Safari and Firefox:** Automated browser checks run in headless Chromium only. Safari and Firefox were not tested.
  - **React 18:** `package.json` declares `react >= 18`, but this repository installs and tests React `19.2.4` only. React 18 was not tested.
  - **Physical mail clients:** Outlook Windows, Apple Mail, and Gmail Android dark-mode force-inversion were not tested; only headless Chromium with JavaScript disabled was tested.
  - **Linux x64 and Windows x64:** `assets:verify` runs on those platforms in GitHub Actions CI rather than on a macOS development machine.
  - **Hardware battery and energy draw:** Not measured directly; zero idle `requestAnimationFrame` frames and zero timers serve as a proxy.
