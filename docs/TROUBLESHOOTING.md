# Troubleshooting: limits, failures and what to do

The package has no error codes. A wrong argument throws an `Error` or a `RangeError` with the sentence below. A file that fails in the browser never throws: the page keeps the frame, and the player logs a line that starts with `[open-illustration]`.

## Errors that a call throws

These are mistakes in the call, so a retry does not help. Correct the value. When the value comes from a user or a model, check it first with `resolveIllustrationName` or `findIllustrations`, and show the page without a scene when they fail.

| Message starts with | Thrown by | What to do |
| --- | --- | --- |
| `Unknown illustration "…"` | Every function that takes a name | Use a name from `illustrationNames` or `illustrationAliases` |
| `Unknown illustration size`, `Unknown illustration tone`, `Unknown media format`, `Unknown delivery` or `Unknown darkTone` | Renderers, `selectIllustrationVariant` | The message lists the allowed values. `webp` and `png` are formats of `selectIllustrationVariant`, not deliveries: use `img` or `picture` |
| `Illustration … cannot use micro-spot` or another size | The same | A micro scene takes only `micro-spot`, a full scene every other size. Leave `size` out, or choose another scene |
| `Illustration … cannot use targetWidth …` (`RangeError`) | The same | Run the `findIllustrations({ targetWidth })` call that the message names |
| `targetWidth` or `dpr must be finite and positive` (`RangeError`) | The same | Measure the element after it has a width |
| `Use an HTTP(S) URL or a relative path …` | The same | Remove `data:`, `file:` or `javascript:` from `assetBase` and `variantBase` |
| `A srcset requires webp or png` | `buildIllustrationSrcSet` | Use one of the two |
| `Unknown context`, `intent`, `emotion`, `maxDensity`, `placement`, `query field` or `option` | `findIllustrations` | The message lists the allowed words |
| `intent is empty`, `text must be …`, `A query must be …`, `options must be …`, `limit must be …` | `findIllustrations` | Correct the type. `limit` is a whole number from 1 to 100 |
| `assetBase` or `variantBase must be an absolute …` | `renderEmailIllustrationHtml` | Mail needs a full URL. `allowRelativeUrl: true` is for a local preview only |
| `Unknown email illustration alignment` or `surface`, `backgroundColor must be …`, `padding and borderRadius must be …` | `renderEmailIllustrationHtml` | Use the values in the API table |
| `Unknown option "…"` or `options must be an object` | `findIllustrations`, `resolveStateIllustration` | Pass a plain object with only the allowed options (`limit` or `targetWidth`) |
| `Unknown micro-spot action` | `MicroSpotIllustration` | Use `create-project`, `add-note`, `wait`, `retry` or `reconnect` |
| `Invalid illustration story key` | `attachIllustrationAnimation`, `loadIllustrationStory` | Use `ink/<name>`. The keys `filled/…` and `study/…` are gone, see [Migration](MIGRATION.md#upgrade-to-the-ink-only-package) |
| `Cannot find package 'react'` (`ERR_MODULE_NOT_FOUND`) | `./react` | Run `npm install react`, or use `./html` |

## Errors that the player logs

After each of these the picture is visible again, and the next hover tries again. If that does not help after a JavaScript file failed, load the page again: some browsers remember the failure (seen in Chromium 153).

| Line starts with | Cause | What to do |
| --- | --- | --- |
| `Failed to load story` | The story file is not on the server. Most often a bundler made the page | Pass `storyLoader`, see the [README](../README.md#play-a-scene-on-hover-and-click) |
| `Failed to build stage` | The master SVG or the topology file did not load. The line has the URL and the status, `Failed to fetch … 404` | Serve the package's `styles/` folder at `baseUrl`. From another origin, send CORS headers |
| `Failed to load story` with `must export an animate(stage, ctx) function` | Your `storyLoader` returned another module | Return the story module of the key that it receives |
| `Failed to build stage` with `Invalid ink SVG` or `Unknown story style` | An edited SVG, or a story of your own with a wrong `style` | Use the published SVG. `style` is `ink` |
| `Failed to animate`, `Playback of … failed`, `A playback callback failed` | A story, or one of your callbacks, threw | Correct the code in the stack trace |

## Symptoms without an error

| What you see | Cause | What to do |
| --- | --- | --- |
| Empty frame with `mask` | The WebP file is missing, or comes from another origin without CORS headers | Open the file URL. Send `Access-Control-Allow-Origin`, or use `picture` |
| Empty frame with `svg` or `svg-optimized` | The page is a `file://` page, or the SVG is on another origin. `<use>` cannot read it there | Use `http://localhost` or the same origin, or `picture` |
| The frame has no size | A content security policy blocks inline styles | Allow them, or build your own markup from `selectIllustrationVariant` |
| The drawing is almost invisible | `picture` follows the system theme and your page has the other one | Use `mask`, see [Themes](COMPATIBILITY.md#themes) |
| A dark box in a PDF on macOS | `mask` in Preview or a PDF from WebKit | Use `svg` or `picture` on pages that people print |
| A soft drawing on a large screen | The width × density is above the largest raster | Use `svg-optimized` |
| React image stays in its error state after recovery | Without `retryKey`, the same URL keeps the failed instance mounted, or an SSR 404 finished before hydration | Pass `retryKey` and increment it (up to a bounded limit) when retrying; prefer `delivery="picture"` or `"img"`, and preload failure art before a request fails |
| `findIllustrations` returns `[]` | No drawing matches the filters at the requested width | Show text, or ask with fewer filters |
| `findIllustrations` returns scenes that do not fit the words | `text` only ranks when another filter is there | Read `reasons`; skip a result with `does not match the word` |
| The old scene plays over a new drawing | The page changed the scene and kept the old binding | Detach and attach with the new key. In React, put `name` in the list of the effect, see [Motion](MOTION.md#play-one-scene) |
| `Failed to resolve module specifier "@phil8-li/…"` in the console | A page without a bundler cannot import a package name | Copy `animation/` and import `/open-illustration/animation/lazy.mjs`, see the [README](../README.md#play-a-scene-on-hover-and-click) |
| Nothing plays, nothing is logged | `prefers-reduced-motion`, data saving, the pointer stayed less than 50 ms, a tap with `clickToReplay: false`, a click on a link or button inside the host, or the slot does not directly hold the picture | Check them in this order. `detach.player` is missing when the slot had no picture |
| `Cannot find module` or a 404 with an older `styles/…-ink/` path or `./react/filled` in it | The folder has a new name, and the filled scenes are gone | See [Migration](MIGRATION.md#upgrade-to-the-ink-only-package) |
| A loop jumps each time it starts again | The last frame of the story is not its first one | Every track of a story with `loop: true` must end where it starts. See [the engine contract](../animation/engine/README.md#loops) |
| TypeScript: `TS7016` for a story import | Story modules have no types | Add `declare module "@phil8-li/open-illustration/styles/*";` |

Special layouts of the player are under [Limits](MOTION.md#limits).

## Host failures the package cannot handle for you

- **You delete or rename a published picture.** Old mail and cached pages then show nothing. Keep every published file name online.
- **You copy a new package but not the files.** Markup of 0.1 and 0.2 finds its files in both versions, so either order of the two steps is safe. Files that you changed yourself are not checked by the package. `npm run assets:verify` in a checkout checks them against the masters.
- **JavaScript is off.** Static HTML, server-rendered React and mail still show the scene. Nothing plays.
- **The script chunk for the player does not load.** The picture stays. Your bundler reports the failed chunk.
