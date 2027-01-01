# List spots: `40 × 40` square family

A **list spot** is a still, square `40 × 40` pt (`1 pt = 1 CSS px`) monochrome brush drawing for a single verb beside two lines of `15–16 pt` text. It belongs to the `quiet-ink` set (`styles/quiet-ink/`) and is a separate family from `64 × 48` `micro-spot` scenes (see [Micro-spots](MICRO-SPOTS.md)).

## Packaging and token

List spots are exported from `@phil8-li/open-illustration/styles/quiet-ink/index.mjs` (covered by the existing `./styles/*` export, adding zero bytes to `./catalog`, `./html`, `./email`, `./react`, or `./animation/lazy`):

- **Token:** `"list-spot"`
- **Nominal frame:** `40 × 40` CSS px (`aspect-ratio: 1 / 1`, allowed display range `32–48` px)
- **Canonical viewBox:** `1086 × 1086` (`27.15 u/pt`)
- **Limits (owned by [`styles/quiet-ink/recipe.json`](../styles/quiet-ink/recipe.json)):** ink height `28–37 pt`, ground gap `1.5–6 pt`, centre `±3 pt`, darkness `13–23%`, stroke `1.9–2.8 pt`, at most `5` strokes, still (`0 s`).
- **Set IDs:** `quiet/<name>` (e.g. `quiet/write`).

## Placement rules

| Surface (`placement`) | Allowed? | Why |
| --- | --- | --- |
| `"how-to-list"` | Yes | Vertical list explaining a short sequence of steps beside `15–16 pt` text |
| `"checklist"` | Yes | Compact action checklist where each row introduces one verb |
| `"first-run-checklist"` | Yes | Onboarding checklist guiding a person through initial setup |
| `"menu"` | No (`[]`) | Menus must scan fast; use plain text or `16–24 px` glyphs |
| `"table-row"` | No (`[]`) | Repeated table rows turn brush art into visual noise |
| `"dialog"` | No (`[]`) | Confirmation and utility dialogs need direct copy without extra height |
| `"settings"` | No (`[]`) | Preference panels are reference surfaces |
| `"search-field"` | No (`[]`) | Inside or attached to a search input, use a glyph or text |
| `"search-no-results"` | No (`[]`) | Zero-match search results belong beside crisp text and a clear action |

`findListSpots({ placement })` returns `[]` for any refused surface and throws on unknown placement names. `selectListSpotAsset` and `renderListSpotHtml` throw if called with a refused placement or a non-`"list-spot"` token.

## Planned set of 12 verbs

| Name | ID | Title | Paired icon |
| --- | --- | --- | --- |
| `write` | `quiet/write` | Write | `pencil` |
| `file-away` | `quiet/file-away` | File away | `archive` |
| `ask` | `quiet/ask` | Ask | `hand` |
| `assign` | `quiet/assign` | Assign | None that agrees |
| `mention` | `quiet/mention` | Mention | `at-sign` |
| `invite` | `quiet/invite` | Invite | `invite-person` |
| `comment` | `quiet/comment` | Comment | `message-circle` |
| `schedule` | `quiet/schedule` | Schedule | `calendar` |
| `share` | `quiet/share` | Share | `share` |
| `search` | `quiet/search` | Search | `search` |
| `record` | `quiet/record` | Record | `microphone` |
| `undo` | `quiet/undo` | Undo | None that agrees |

Entries become active as soon as their SVG is registered in `styles/quiet-ink/catalog.json` (pass `includePlanned: true` to `findListSpots` or `getListSpot` only when inspecting planned metadata).
