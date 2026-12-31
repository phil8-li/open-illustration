# Micro-spots: rules and placement

A micro-spot is a miniature editorial brush illustration drawn for a `64 × 48` CSS px frame (`micro-spot` token). It is never a scaled-down compact scene, a UI icon, or decorative filler for dense chrome.

> **Separate family:** For `40 × 40` square **list spots** (`list-spot` token, used beside two lines of 15–16 pt text in how-to lists and first-run checklists), see [List spots](LIST-SPOTS.md) and `styles/quiet-ink/index.mjs`.

## When a micro-spot helps — and when it does not

Use a micro-spot only when the user has room to pause and a physical story clarifies an empty or inviting moment. On dense, transactional, or repeated chrome, use plain text or a `16–24 px` interface glyph instead (for example from [Open Icon Library](https://phil8-li.github.io/open-icon-library/)).

| Surface (`placement`) | Allowed? | Why |
| --- | --- | --- |
| `"page"` | Yes | A restrained accent in a small empty band on a page (prefer `compact` or `canvas` when width allows) |
| `"empty-panel"` | Yes | A narrow empty sidebar, drawer, or secondary panel where a full compact scene does not fit |
| `"card"` | Yes | A starter or quick-action card with a single primary verb (such as adding a note, project, or link) |
| `"onboarding"` | Yes | A compact checklist item or quiet secondary cue during first-run setup |
| `"search-start"` | Yes | An unused, empty search page before the first query is entered (where the compact `search` scene belongs) |
| `"menu"` | No (`[]`) | Menus must scan fast; illustrations add noise and inflate row height |
| `"table-row"` | No (`[]`) | Repeated rows turn a brush drawing into clutter and slow comparison |
| `"dialog"` | No (`[]`) | Confirmation and utility dialogs need direct copy and immediate action without extra height |
| `"settings"` | No (`[]`) | Preference panels are reference surfaces; keep labels and controls scannable |
| `"search-field"` | No (`[]`) | Inside or attached to a search input, use a glyph or placeholder text, not an illustration |
| `"search-no-results"` | No (`[]`) | Zero-match search results belong beside crisp text, query tips, and a clear-filter action |

`findIllustrations` enforces this table when you pass `placement`. Any forbidden surface always returns `[]`:

```js
import { findIllustrations } from "@phil8-li/open-illustration/catalog";

findIllustrations({ context: "micro", targetWidth: 64, placement: "card" });
// returns matching micro-spot scenes

findIllustrations({ context: "micro", targetWidth: 64, placement: "menu" });
// []
```

`placement` filters only by surface, not by tonal register. Do not place playful micro-spots such as `invite-micro` (a card with dot eyes) in formal mail or solemn workflows — the API does not enforce tonal register.

## Size and scaling limits

- **Standard and minimum display size:** `64 × 48` CSS px (4:3). At this size, the minimum `34`-unit gap in the `1448 × 1086` master measures exactly `1.5 px` (`34 × 64 / 1448 ≈ 1.50 px`). Do not shrink a micro-spot below `64 × 48` (if the slot is `48 px` wide or narrower, use a `16–24 px` icon or text instead).
- **Maximum display size:** `96 × 72` CSS px. Above `96 px`, use a dedicated `compact` scene (`inline`, `compact`, `spot`, or `hero`).
- **Never shrink a larger scene.** `illustrationSizeFor` rejects `size: "micro-spot"` on `compact` and `canvas` scenes and rejects every non-`"micro-spot"` token on micro-spots; `selectIllustrationVariant` additionally rejects rounded `targetWidth <= 72 px` for full scenes and `> 96 px` for micro-spots. Always pair a micro-spot slot with a dedicated `*-micro` master (or `MicroSpotIllustration` action).

## Composition budget

Micro-spots simplify the *subject*, never the quality of the brush hand (see [GOLD Ink Grammar](../styles/ink-illustration/references/gold-ink-grammar.md#micro-spot-64--48) for full stroke and tooth calibration):

- **1 object + at most 1 helper:** one dominant object plus at most one second actor, cropped hand, or small action-tick cluster (1–3 uneven marks).
- **No full figures or tiny chrome:** no standing characters, small labels, prose lines, hairlines, or surface hatching. One bold shorthand mark is the upper limit.
- **Minimum `1.5 px` gap at `64 × 48`:** leave at least `34` source units between any two parts that do not intentionally touch. Avoid accidental tangencies — either join shapes with clear contact/overlap or leave clear air.
- **Chunky, open silhouette:** tilt the main object `5–15°`, keep interiors open and transparent (`currentColor`), and vary pressure along long strokes with `1–3` local dry-brush tooth slits in thick ink.

## Spacing from text and layout

- **Reserve the 4:3 frame** (`width="64" height="48"`, `aspect-ratio: 4 / 3`, `flex-shrink: 0`) before load so nothing shifts when the picture arrives or plays.
- **Separation from text:** keep at least `12–16 px` between the micro-spot frame and the adjacent heading, label, or button, and at least `16 px` from the enclosing panel or card edge so the silhouette reads as a calm vignette rather than colliding with type.
- **Accessibility:** when the illustration sits beside a heading or button that already states the same action, omit `alt` or pass `decorative: true` in `./html` and `./email` (in `./react`, omit `label`) so assistive technology does not announce it twice.
