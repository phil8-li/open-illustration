# API: choose a scene and show it

This page has every public name of `./catalog`, `./html`, `./email` and `./react`. The animation entries are in [Motion](MOTION.md). All types are in `dist/*.d.ts`. `./catalog`, `./html` and `./email` need no React.

## Find a scene by meaning

```js
import { findIllustrations, illustrationGuide } from "@phil8-li/open-illustration/catalog"

const [best] = findIllustrations({ context: "empty", targetWidth: 320, text: "notes" })
// { name: "note-taking", score: 3, reasons: ['fits context "empty"', 'matches the word "note"', "is recommended up to 400 px"] }
illustrationGuide[best.name].alt // "A pen writes on a spiral notepad with a short list on it"
```

`findIllustrations(query, { limit })` reads nothing from the network or the disk. The same query always gives the same list, best first. Suggestions are hints, not guarantees. Pending scenes stay in the catalog and never appear in suggestions.

| Query field | Values | Effect |
| --- | --- | --- |
| `context` | `micro`, `inline`, `empty`, `onboarding`, `full-page`, `loading`, `success`, `error`, `recovery` | Keeps scenes that fit this place |
| `intent` | One word or a list: `welcome`, `start`, `create`, `write`, `organize`, `remember`, `resume`, `invite`, `collaborate`, `converse`, `share`, `notify`, `schedule`, `review`, `sign-in`, `wait`, `retry`, `reconnect`, `search`, `recover`, `finish`, `connect` | Keeps scenes with at least one of them. 4 points each |
| `emotion` | `calm`, `warm`, `focused`, `proud`, `curious` | Keeps scenes with this emotion |
| `maxDensity` | `low`, `medium`, `high` | Removes busier drawings |
| `targetWidth` | CSS pixels | Keeps scenes that are legal at that width. 1 point when a recommended size is at least that wide |
| `text` | Any words, cut to 200 characters | 2 points for each word in the keywords or the title |
| `placement` | `page`, `empty-panel`, `card`, `onboarding`, `search-start`, `menu`, `table-row`, `dialog`, `settings`, `search-field`, `search-no-results` | `menu`, `table-row`, `dialog`, `settings`, `search-field`, and `search-no-results` always return `[]` (see [Micro-spots](MICRO-SPOTS.md)) |

- `limit` is 1 to 100. The default is 5. Equal scores keep the catalog order.
- Queries of up to five whole words return `[]` when they contain only words from both groups in any order, with at least one from each group (`no`, `none`, `nothing`, `zero`, `0`) and (`results`, `matches`, `found`, `items`). Use `placement: "search-no-results"` for longer messages. Otherwise `text` removes scenes only when the query has no `context`, `intent` or `emotion`: a search for a word that no scene knows then returns `[]`.
- `reasons` also names the words that did not match. Read it before you trust a result: `{ context: "empty", text: "inbox" }` returns empty-state scenes, and each one says `does not match the word "inbox"`.
- Matching is by whole word. Case, common words such as "the" and one final "s" do not count. There are no synonyms and no other languages.
- A wrong word, type, field name, option or `limit` throws an error that says what is allowed.
- Without `targetWidth` the list can have micro scenes, which only fit a frame of up to 96 px. Pass the width of your frame.
- An empty list means that no drawing fits. Show text rather than a drawing from another state.

## Choose a scene for a UI state

```js
import { illustrationStates, resolveStateIllustration } from "@phil8-li/open-illustration/catalog"

resolveStateIllustration("loading", { targetWidth: 320 })
// { state: "loading", name: "loading", retry: false }
resolveStateIllustration("offline", { targetWidth: 64 })
// { state: "offline", name: "offline-micro", retry: true }
resolveStateIllustration("timeout")
// { state: "unknown", name: null, retry: true }
```

`resolveStateIllustration(state, { targetWidth })` maps an explicit host state to a fixed scene and retry hint without reading network state or user data:

| `state` | Compact (`targetWidth > 72` or omitted) | Micro (`targetWidth <= 72`) | `retry` |
| --- | --- | --- | --- |
| `"loading"` | `"loading"` | `"loading-micro"` | `false` |
| `"empty"` | `"empty"` | `null` | `false` |
| `"offline"` | `"offline"` | `"offline-micro"` | `true` |
| `"error"` | `"load-error"` | `"load-error-micro"` | `true` |
| Any other value | `null` (`state: "unknown"`) | `null` (`state: "unknown"`) | `true` |

- Unknown states (including `null`, `undefined` or arbitrary strings) never throw and never fall back to an empty-state scene; they return `{ state: "unknown", name: null, retry: true }`.
- Malformed `options` or an invalid `targetWidth` throw the same `Error` / `RangeError` as `selectIllustrationVariant`.
- For subject-specific empty states (such as empty notes or an empty folder), use `findIllustrations({ context: "empty", text, targetWidth })`.
- Preload `load-error` and `offline` art with the same delivery before a request fails; if the art itself fails to load, keep the current UI state and show text.
- Renderers (`./html`, `./email`, `./react`) take `name`, never `state`. Email cannot retry, so link to the web view.

### Accessible state container pattern

Keep one permanent live region and one permanent sibling Retry button so focus and announcements remain stable across state transitions:

- Mount one `<p role="status">` and update only its text content (do not add `role="alert"` as well).
- Render the state illustration as decorative art (omit `label` and `alt`) because the status text already states the condition.
- Place the Retry `<button>` outside the live region and never inside another button. Use `aria-disabled="true"` while retrying instead of removing the button.
- Guard async refreshes with an incrementing request counter so stale responses never overwrite newer state.

### What the catalog knows about a scene

`illustrationGuide[name]` has these fields. `getCatalogManifest().assets` has them too, next to the title, format and sizes.

| Field | Meaning | Origin |
| --- | --- | --- |
| `intent`, `emotion`, `contexts`, `keywords` | What the drawing says and where it fits | Written by people |
| `avoid` | Places where the drawing says the wrong thing | Written by people |
| `alt` | What is visible, at most 90 characters | Written by people |
| `density` | `low` below 110 shapes, `medium` below 180, else `high` | Counted in the drawing |
| `recommendedSizes` | Frame sizes where the drawing stays clear | From composition and density |
| `colors` | `currentColor` for SVG and mask, `#262c28` and `#f4ecde` for the raster tones | Constant |
| `motion` | Story key, length, whether the last pose holds, and `fallback: "static"` | From the story module |

The guide is frozen: a host can read it and cannot change it. The library never uses `alt` by itself. A scene beside text that says the same thing is decoration, so the host decides.

## Pick a file yourself

The renderers below call `selectIllustrationVariant` for you. Call it when you write your own markup.

```js
import { selectIllustrationVariant, buildIllustrationSrcSet } from "@phil8-li/open-illustration/catalog"

selectIllustrationVariant("doorway", { dpr: 2 }).src // "/illustrations/variants/webp/welcome-448w.webp"
buildIllustrationSrcSet("welcome").sizes // "(max-width: 224px) 100vw, 224px"
```

| Option | Default | Meaning |
| --- | --- | --- |
| `size` | `micro-spot` for a micro scene, else `spot` | The frame. A micro scene takes only `micro-spot`, and a full scene never does |
| `targetWidth` | The width of `size` | CSS pixels, rounded to a whole number. Micro scenes: up to 96. Full scenes: from 73. Another width throws |
| `dpr` | `1` | Screen density, kept between 1 and 4 |
| `saveData` | `false` | Density 1, and no larger file is offered |
| `format` | `"auto"` (WebP) | `svg`, `svg-optimized`, `webp` or `png` |
| `tone` | `"ink"` | `ink` or `light-ink` |
| `assetBase` | `"/illustrations"` | Where you serve the files of `styles/ink-illustration/artwork/` |
| `variantBase` | `assetBase` + `/variants` | Where you serve the files of `styles/ink-illustration/variants/` |

The result has `src`, `fallbackSrc`, `masterRasterSrc`, `displayWidth`, `displayHeight`, `naturalWidth`, `naturalHeight`, `dpr`, `mediaFormat`, `tone`, `size`, `format`, `name`, `id`, `resolvedFromAlias`, `license` and `catalogVersion`.

| Selected file | `fallbackSrc` |
| --- | --- |
| SVG or WebP | The transparent PNG with the same tone and width |
| PNG, `tone: "ink"` | The PNG master: dark ink on opaque paper, 101 to 665 KB |
| PNG, `tone: "light-ink"` | The next larger transparent light PNG, or the next smaller one for the largest width |

`buildIllustrationSrcSet(ref, options)` returns `{ srcSet, sizes }` for `webp` (default) or `png`.

The other names of `./catalog`:

| Name | What it is |
| --- | --- |
| `illustrationCatalog`, `illustrationNames`, `illustrationAsset(ref)` | The ink scenes, their names, and one entry |
| `illustrationAliases`, `resolveIllustrationName(text)` | Other names for a scene; the function checks untyped input and throws for an unknown name |
| `illustrationWidths`, `illustrationSizeFor(ref, size?)` | Frame widths; the function gives the size or throws when the composition does not allow it |
| `illustrationVariantWidths`, `illustrationFormatFor(ref)` | Raster widths for each composition; the composition of a scene |
| `microSpotIllustrations`, `isMicroSpotIllustration(ref)` | The seven micro-spot actions (`create-project`, `add-note`, `wait`, `retry`, `reconnect`, `add-link`, `invite`) and their scenes |
| `illustrationContexts`, `illustrationIntents`, `illustrationEmotions`, `illustrationPlacements` | The allowed words, for menus and tools |
| `getCatalogManifest()` | All of the above as one object that you can write as JSON |
| `CATALOG_VERSION`, `CATALOG_SCHEMA_VERSION`, `CATALOG_LICENSE` | `"1.1.0"`, `1`, `"MIT"` |

Types: `IllustrationName`, `IllustrationAlias`, `IllustrationRef`, `IllustrationSize`, `IllustrationFormat`, `IllustrationMediaFormat`, `IllustrationTone`, `IllustrationVariant`, `IllustrationVariantOptions`, `IllustrationManifestAsset`, `MicroSpotAction`, `IllustrationContext`, `IllustrationIntent`, `IllustrationEmotion`, `IllustrationDensity`, `IllustrationPlacement`, `IllustrationGuideEntry`, `IllustrationQuery`, `IllustrationMatch`, `IllustrationState`, `StateIllustrationOptions`, `StateIllustrationResolution`. A name that JavaScript exports without a type, such as `widthFits`, is internal.

## Show a scene in HTML

```js
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"

const { html } = renderIllustrationHtml({
  name: "note-taking", delivery: "mask", alt: "A pen on a notepad",
  assetBase: "/illustrations", variantBase: "/illustrations/variants",
})
```

`renderIllustrationHtml` takes the options of `selectIllustrationVariant` without `format`, and these (type `IllustrationHtmlOptions`):

| Option | Default | Meaning |
| --- | --- | --- |
| `name` | required | A scene or an alias |
| `delivery` | `"svg"` | `mask`, `picture`, `img`, `svg-optimized` or `svg`. The [README](../README.md#choose-a-delivery) says which one to use |
| `darkTone` | `"light-ink"` | `light-ink` or `none`, for `picture` only. `"none"` removes the files for a dark system |
| `alt`, `decorative` | none, `false` | Without `alt`, or with `decorative: true`, the scene is hidden from assistive technology |
| `loading`, `decoding` | `"lazy"`, `"async"` | `picture` and `img` only |
| `caption` | none | Puts the scene in a `<figure>` |
| `fallbackText` | none | Written as `data-fallback-text`. No script is written |
| `className`, `id` | none | On the outer element |

It returns `html`, `width`, `height`, `src`, `fallbackSrc`, `decorative`, `alt` and `variant`. Text and URLs are escaped.

### Rules for `mask`

- Serve the files from the same origin, or send `Access-Control-Allow-Origin`. Without it the browser draws nothing.
- CSS masks have no error event. If the file is missing, the frame stays empty and keeps its size. `loading`, `decoding` and `darkTone` do nothing.
- The HTML needs its inline styles. If a content security policy blocks them, the scene has no size and draws nothing.
- `className` and `id` go on the frame, so a class can set the colour. Forced colours still replace that colour.
- Without a `tone` the text colour is used. `tone: "light-ink"` paints `#f4ecde`, as `svg` does.
- Chrome writes a correct PDF, but Preview and other macOS tools draw it as a dark box, and a PDF that WebKit exports has the same box. `svg` and `picture` print correctly.

### The page theme and `picture`

`picture` can only ask for the *system* theme. The [contrast table](COMPATIBILITY.md#themes) shows what happens when the page has another theme.

### `saveData`

The library does not read the network state. Pass it from the `Save-Data` request header on a server, or from the browser:

```js
const saveData = navigator.connection?.saveData === true
```

## Show a scene in React

```jsx
import { Illustration, MicroSpotIllustration } from "@phil8-li/open-illustration/react"

export const EmptyNotes = () => <Illustration name="note-taking" delivery="mask" label="A pen on a notepad" />
export const AddNote = () => <button><MicroSpotIllustration action="add-note" /> Add a note</button>
```

| Name | What it does |
| --- | --- |
| `Illustration` | One scene. Takes `name`, `size`, `targetWidth`, `assetBase`, `variantBase`, `delivery`, `tone`, `darkTone`, `dpr`, `saveData`, `loading`, `decoding` as above, plus optional `label`, `fallback`, `onError` and `retryKey` |
| `MicroSpotIllustration` | The same, with `action` (`create-project`, `add-note`, `wait`, `retry`, `reconnect`, `add-link` or `invite`) in place of `name` and `size` |
| `IllustrationFrame` | An empty 4:3 frame with the same size, for a loading state. Props `size`, `children` |

The entry also exports `illustrationNames`, `illustrationCatalog`, `illustrationAsset`, `illustrationSizeFor`, `microSpotIllustrations`, and the types `IllustrationProps`, `MicroSpotIllustrationProps`, `MicroSpotAction`, `IllustrationName`, `IllustrationRef` and `IllustrationSize`.

`label` is the accessible name; without it the scene is decoration. `fallback` is shown and `onError` is called once per attempt when a file fails. `mask` uses neither, and for the two SVG deliveries it depends on the browser. Fallbacks rendered inside a `<button>` must be text only.

Pass `retryKey` (a string or number) and change it to remount the art and retry the same URL after a transient error. When `retryKey` is defined on `picture` or `img`, `componentDidMount` also checks `img.complete && img.naturalWidth === 0` to catch images that failed before hydration. Do not increment `retryKey` unconditionally from `onError` without a retry limit. Prefer `delivery="picture"` or `"img"` when deterministic load-error retry is required; external `<use href>` refetch on remount varies across browsers. Inline SVG reuse in the motion engine applies only to hosts that inline the master SVG, not cross-file `<use href>` or `variants/svg`.

In React the text colour is `var(--foreground)`. A `picture` that failed tries again when `saveData` turns on.

## Write a scene for email

`renderEmailIllustrationHtml` writes one table with one PNG (type `EmailIllustrationOptions`):

| Option | Default | Meaning |
| --- | --- | --- |
| `name`, `assetBase` | required | `assetBase` must be an absolute `http://` or `https://` URL |
| `variantBase` | `assetBase` + `/variants` | Absolute too |
| `size`, `width` | As above | `width` has the meaning of `targetWidth` |
| `dpr` | `2` | Density of the PNG |
| `tone` | `"ink"` | Use `light-ink` with a dark `backgroundColor` |
| `surface` | `"paper-card"` | `paper-card` paints `backgroundColor`; `transparent` paints nothing |
| `backgroundColor` | `"#fdfbf6"` | `#` and 3 or 6 hexadecimal digits |
| `padding`, `borderRadius` | `0`, `0` | Pixels, not negative |
| `align` | `"center"` | `left`, `center` or `right` |
| `alt`, `decorative`, `caption` | none | As in HTML |
| `allowRelativeUrl` | `false` | `true` allows a relative base, for a local preview |

It returns the fields of `renderIllustrationHtml`, and `naturalWidth` and `naturalHeight`.
