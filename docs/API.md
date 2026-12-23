# API: choose a scene and show it

This page covers `./catalog`, `./html`, `./email` and `./react`. Each entry has full types in `dist/`. `./catalog`, `./html` and `./email` need no React.

## Find a scene by meaning

```js
import { findIllustrations, illustrationGuide } from "@phil8-li/open-illustration/catalog"

const [best] = findIllustrations({ context: "empty", targetWidth: 320, text: "notes" })
// { name: "note-taking", score: 3, reasons: ['fits context "empty"', 'matches the word "note"', "is recommended up to 400 px"] }
illustrationGuide[best.name].alt // "A pen writes on a spiral notepad with a short list on it"
```

`findIllustrations(query, { limit })` reads nothing from the network or the disk. The same query always gives the same list, best first.

| Query field | Values | Effect |
| --- | --- | --- |
| `context` | `micro`, `inline`, `empty`, `onboarding`, `full-page`, `loading`, `success`, `error`, `recovery` | Keeps scenes that fit this place |
| `intent` | One word or a list: `welcome`, `start`, `create`, `write`, `organize`, `remember`, `resume`, `invite`, `collaborate`, `converse`, `share`, `notify`, `schedule`, `review`, `sign-in` | Keeps scenes with at least one of them. 4 points each |
| `emotion` | `calm`, `warm`, `focused`, `proud`, `curious` | Keeps scenes with this emotion |
| `maxDensity` | `low`, `medium`, `high` | Removes busier drawings |
| `targetWidth` | CSS pixels | Keeps scenes that are legal at that width. 1 point when a recommended size is at least that wide |
| `text` | Any words, cut to 200 characters | 2 points for each word in the keywords or the title |

- `limit` is 1 to 100. The default is 5. Equal scores keep the catalog order.
- `text` ranks. It removes scenes only when the query has no `context`, `intent` or `emotion`: a search for a word that no scene knows then returns `[]`.
- `reasons` also names the words that did not match. Read it before you trust a result: `{ context: "empty", text: "inbox" }` returns empty-state scenes, and each one says `does not match the word "inbox"`.
- Matching is by whole word. Case, common words such as "the" and one final "s" do not count. There are no synonyms and no other languages.
- A wrong word, type, field name, `limit` or options value throws an error that lists what is allowed. `illustrationContexts`, `illustrationIntents` and `illustrationEmotions` hold the same lists for tools.
- An empty list means that no drawing fits. **No drawing shows waiting or failure, so `loading` and `error` always return `[]`.** Show text, not a scene with another meaning.

### What the catalog knows about a scene

`illustrationGuide[name]` has the fields below, and `getCatalogManifest().assets` has the same fields next to the title, format and sizes. The JSON source is `styles/command-space-ink/guide.json`.

| Field | Meaning | Origin |
| --- | --- | --- |
| `intent`, `emotion`, `contexts`, `keywords` | What the drawing says and where it fits | Written by people |
| `avoid` | Places where the drawing says the wrong thing | Written by people |
| `alt` | What is visible, at most 90 characters | Written by people |
| `density` | `low` below 110 shapes, `medium` below 180, else `high` | Counted in the drawing |
| `recommendedSizes` | Frame sizes where the drawing stays clear | From composition and density |
| `colors` | `currentColor` for SVG and mask, `#262c28` and `#f4ecde` for the raster tones | Constant |
| `motion` | Story key, length, whether the last pose holds, and `fallback: "static"` | From the story module |

The library never uses `alt` by itself. A scene beside text that says the same thing is decoration, so the host decides.

To change a meaning, edit `guide.json`. Keep every word of the scene's name in its keywords or title, so that a search for the name finds it. Then run `node scripts/build-guide.mjs` and `npm run build`. `node scripts/build-guide.mjs --check` fails when the generated module is out of date.

`./html`, `./email` and `./react` do not load the meaning data.

## Show a scene

```js
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"

const { html } = renderIllustrationHtml({
  name: "note-taking", delivery: "mask", alt: "A pen on a notepad",
  assetBase: "/illustrations", variantBase: "/illustrations/variants",
})
```

```jsx
import { Illustration } from "@phil8-li/open-illustration/react"

export const EmptyNotes = () => <Illustration name="note-taking" delivery="mask" label="A pen on a notepad" />
```

Copy `styles/command-space-ink/artwork/` to `assetBase` and `styles/command-space-ink/variants/` to `variantBase`.

| `delivery` | Bytes for "welcome" at 224 px, 1x / 2x | Colour | Other origin | Lazy | Reports a failed file |
| --- | --- | --- | --- | --- | --- |
| `svg` (default) | 31,320 | Text colour | No | No | React only, in some browsers |
| `svg-optimized` | 12,019 | Text colour | No | No | React only, in some browsers |
| `mask` | 4,500 / 6,866 | Text colour | With CORS headers | No | No |
| `picture` | 4,500 / 6,866 | System theme | Yes | Yes | Yes |
| `img` | 5,319 at 1x and at 2x without `dpr` | Fixed by `tone` | Yes | Yes | Yes |

"Text colour" is the inherited `color` in HTML and `var(--foreground)` in React. SVG sizes are gzipped.

### `mask`

The WebP file is a CSS mask over `currentColor`. The drawing has the page's text colour, whatever the system theme is, and it follows forced colours (checked in Chromium).

- Serve the files from the same origin, or send `Access-Control-Allow-Origin`. Without it the browser draws nothing.
- CSS masks have no error event. If the file is missing, the frame stays empty and keeps its size. `fallback`, `onError`, `loading`, `decoding` and `darkTone` do nothing. `fallbackText` is still written as `data-fallback-text`.
- The HTML needs its inline styles. If a content security policy blocks them, the scene has no size and draws nothing.
- The markup is a frame and one `<span>` inside it that holds the paint. `className` and `id` go on the frame, so a class can set the colour. Forced colours still replace that colour.
- `tone: "light-ink"` paints `#f4ecde`, as `svg` does. Without a `tone` the text colour is used.
- Do not use it on a page that people print or save as a PDF on macOS. Chrome writes a correct PDF, but Preview and other macOS tools draw it as a dark box, and a PDF that WebKit exports has the same box. Use `svg` or `picture` there: both print correctly.
- The animation entries work with it. They load the master SVG as well when the scene first plays.

### `picture` and the page theme

`picture` can only ask for the *system* theme. When the page has its own theme and the two differ, the contrast is 1.17:1 and the drawing is almost invisible. Use `mask`, or `darkTone: "none"` on a page that is always light, or `tone: "light-ink"` on a page that is always dark.

### `saveData`

`saveData: true` uses density 1 and offers no larger file, in every delivery. In React, a `picture` that failed tries again when `saveData` turns on. The library does not read the network state. Pass it from the `Save-Data` request header on a server, or from the browser:

```js
const saveData = navigator.connection?.saveData === true
```

### Fallback files

Every result has `src`, `fallbackSrc` and, on the variant, `masterRasterSrc`.

| Selected file | `fallbackSrc` |
| --- | --- |
| SVG or WebP | The transparent PNG with the same tone and width |
| PNG, `tone: "ink"` | The PNG master: dark ink on opaque paper, 101 to 665 KB |
| PNG, `tone: "light-ink"` | The next larger transparent light PNG, or the next smaller one for the largest width |

## Widths

`targetWidth` is rounded to a whole CSS pixel. A micro scene is legal up to 96 px and a full scene from 73 px. Another width throws a `RangeError` that names the query for scenes that fit. The alias `empty-notes` is a micro scene; for a 320 px card use `findIllustrations({ context: "empty", targetWidth: 320, text: "notes" })`.
