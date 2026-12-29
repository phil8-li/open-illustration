# Migration between 0.1 and 0.2

## Upgrade

1. Run the install command of the [README](../README.md#install).
2. Copy `styles/ink-illustration/variants/` to your server again. All 134 PNG files have new bytes, with the same names and the same pixels. If you serve `styles/` for the player, copy the whole folder.
3. Look at the points below. Other calls of 0.1 give the same output, byte for byte.

| Changed by itself | Who must act |
| --- | --- |
| **The fallback of a light PNG.** `fallbackSrc` for `format: "png"` with `tone: "light-ink"` (also from `./email`) is now a transparent light PNG. Before, it was a dark drawing on white paper | Hosts that compare the URL. `masterRasterSrc` still has the old file |
| **The playing scene lies over your picture.** Before, your picture left the page while the scene played | Hosts with CSS or code for the slot's children during playback. The stage has `data-fx-active="true"`. A clone of the picture that you make during playback needs `clone.style.removeProperty("opacity")` |
| **The SVG in forced colours.** The React `svg` and `svg-optimized` have `forced-color-adjust: auto` in their inline style. The HTML ones have it only with `className`, `id` or `tone: "light-ink"`. Before, the drawing kept its own colour and could disappear on a forced dark background (contrast 1.32:1) | Hosts with snapshots of the markup. To keep the old colours, set `forced-color-adjust: none !important` in your CSS |
| **A wrong `delivery` or `darkTone` throws.** TypeScript refused these values before too. In JavaScript, `delivery: "webp"`, `"png"` and `"auto"` gave an `<img>` in HTML and an empty drawing in React, and an unknown `darkTone` worked like the default | JavaScript hosts with such a value: use `img` or `picture`, and `light-ink` or `none` |
| **A callback that throws ends its run.** An error in `onTime` is logged and does not reach your call of `run.pause()`, `run.seek()` or `run.renderAt()` | Hosts that catch it there |
| **New digests** for the PNG files, now with an sRGB mark. They are 0.23% larger in total | Hosts that keep their own checksums |

Then use what is new, if you want it: `delivery: "mask"`, `saveData`, `lowPower` and `findIllustrations`. The [changelog](../CHANGELOG.md) has the full list.

## Upgrade from 0.2 (state matrix and retry support)

All state-matrix additions are strictly additive; existing 0.1 and 0.2 renderer calls produce byte-identical output when `retryKey` is omitted.

1. Copy the updated `styles/ink-illustration/variants/` (and `styles/` if using the player) to publish the 7 new state scenes (`loading`, `load-error`, `offline`, `empty`, `loading-micro`, `load-error-micro`, `offline-micro`). Existing published variant pixels and filenames are unchanged.
2. Optionally adopt `resolveStateIllustration(state, { targetWidth })` from `@phil8-li/open-illustration/catalog` for explicit `loading`, `empty`, `offline`, `error`, and `unknown` host states, and `retryKey` on React `Illustration` / `MicroSpotIllustration` to recover failed raster renders without changing URLs.
3. Note that `MicroSpotIllustration` now accepts `wait`, `retry`, and `reconnect` in addition to `create-project` and `add-note`, and `findIllustrations({ context: "loading" | "error" })` now returns matching scenes instead of `[]`.

## Upgrade to the ink-only package

The package has one style now, **Ink Illustration**. The names of the scenes, the names of the picture files, the story keys `ink/<name>` and the output of `./catalog`, `./html`, `./email` and `./react` are as before.

| Changed | What to do |
| --- | --- |
| The folder in `styles/` whose name ended in `-ink` is `styles/ink-illustration/` | Change the path in your copy commands and in each `storyLoader`. Files that are on your server already can stay where they are. If you serve `styles/` for the player, copy the whole folder again |
| `./react/filled`, the folder in `styles/` whose name ended in `-filled`, and `styles/interface-studies/` are gone | Keep your copy of these files, or stay on your installed commit. There is no replacement in colour |
| The keys `filled/…` and `study/…` throw `Invalid illustration story key` | Remove them |
| The skill whose name ended in `-illustrations` is `skills/ink-illustration`, and the one that ended in `-illustration-animation` is `skills/ink-illustration-animation` | Change the path in your agent instructions |
| `attachIllustrationAnimation` and `bindHost` play the scene on a click too | Pass `clickToReplay: false` or `{ playOnClick: false }` for hover only. If your own click handler calls `playSlot`, remove it or use one of these |
| A second click with `clickToReplay: true` stops the scene. Before, it started the scene again | Call `playSlot(slot, { restart: true })` from your own handler for the old behaviour |

## Go back to 0.1

1. Remove the new names from your code: `delivery: "mask"`, `saveData`, `lowPower`, `findIllustrations`, `illustrationGuide`, `illustrationContexts`, `illustrationIntents`, `illustrationEmotions`, and types that you import from `./animation`.
2. Install the last commit of 0.1:

   ```sh
   npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/9046927bc264912a635614000f235fe436dc840f
   ```

3. Keep the files on your server, or copy those of 0.1 again. Both work.

Pages and mail that you already made with 0.2 keep their pictures, also with `mask`: every file name of 0.2 exists in 0.1. This was checked with 4,320 renders.

## Undo a release as a maintainer

The package stores no user data, so there is nothing to convert. Revert the merge commit, run `node tools/set-install-pin.mjs <last good commit>`, and commit. Do not delete the bad commit: people who installed it still need it.

The build of 0.1 makes the same bytes again only with Node 22 or 24. With Homebrew Node 26, its PNG files differ in bytes and not in pixels.
