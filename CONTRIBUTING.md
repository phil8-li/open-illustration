# Contributing

You need Node.js 24 or later and Git. The browser checks also need Chrome or Chromium.

## Before you open a pull request

```sh
npm ci
npm run build
git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"
npm run scenes:build -- --check
npm test
npm run assets:verify
npm run guide:check
npm run check:static
node tools/aeo-gen.mjs --check
node tools/aeo-audit.mjs
```

`npm test` also contains a check of the packed archive and of the install commit, so it needs the full Git history. If you changed a picture or a script in `scripts/`, run `npm run variants:check` too; it needs roughly 200 to 250 CPU seconds. If you changed the player, run `npm run test:performance` and `npm run test:soak`. [Testing](docs/TESTING.md) says what each command proves.

Look at every scene that you changed, at its real size, on a light and on a dark page.

## Add an ink scene

New scenes are written as short declarative programs in `styles/ink-illustration/scenes/<name>.mjs` (aim for 40 lines or fewer, **no imports**, because the file ships in the package while `scripts/` does not). The scene compiler renders the master SVG directly from geometry (never rasterized and traced) using provisional brush defaults awaiting blind review (`harvested` for `micro-spot`, `synthetic` for `compact` and `canvas`), then runs `checkGeometry`, `styleMeter`, and `checkMotion`, writes every export deterministically, and registers the scene automatically.

> **Released scenes are immutable.** `scenes:build` refuses to modify any of the 30 original released scenes (A01–A30). Name a new scene in kebab-case ending in `-micro` for `micro-spot` (`64 × 48` — check allowed surfaces in [docs/MICRO-SPOTS.md](docs/MICRO-SPOTS.md)) or `-canvas` for `canvas` (`520 × 390`); all other names are `compact` (`224 × 168`).

### 1. Write `styles/ink-illustration/scenes/<name>.mjs`

Export a `ranges` object with at least four entries (numeric `[min, max]` bounds used for randomized variant checks) and a default function returning the version-1 scene object. Replace the example ID with the next unused ID in `catalog.json`. Browse the existing five programs in `styles/ink-illustration/scenes/` (`search.mjs`, `missing-page.mjs`, `all-done.mjs`, `add-link-micro.mjs`, `invite-micro.mjs`) as complete references.

```js
export const ranges = { tilt: [-12, -7], cardTilt: [5, 10], envW: [790, 856], rise: [-88, -72] };
export default ({ seed = 1207, tilt = -10, cardTilt = 8, envW = 824, rise = -80 } = {}) => ({
  version: 1, name: "guest-card-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    pocket: { use: "envelope", at: [706, 712], size: [envW, 430], tilt, depth: 1, front: 3, flap: 0.62, dip: 0.36, lining: true, seal: true },
    card: { use: "card", at: [736, 548], size: [436, 634], tilt: cardTilt, depth: 2 },
    eyes: {
      use: "custom", at: [736, 548], tilt: cardTilt, parent: "card", depth: 2.5,
      fills: ["M-90 -168C-90 -196 -38 -196 -38 -166C-38 -138 -90 -138 -90 -168Z", "M38 -160C38 -190 90 -190 90 -158C90 -130 38 -130 38 -160Z"],
    },
    marks: { use: "tickCluster", at: [1084, 286], size: [84, 0], tilt: 48, depth: 4, count: 3, reach: 76, spread: 36 },
  },
  contacts: [{ behind: "card", lip: "pocket.lip" }],
  overlaps: [["card", "pocket"], ["eyes", "card"], ["eyes", "pocket"]],
  motion: {
    pocket: { y: [[0, 0], [150, 0], [560, 18], [1200, -10, "out"], [1720, -10], [2750, 0], [3300, 0]], rotate: [[0, 0], [150, 0], [560, -3.2], [1200, 2.4, "out"], [1720, 2.4], [2750, 0], [3300, 0]] },
    card: { y: [[0, 0], [150, 0], [560, 34], [1180, rise, "out"], [1740, rise], [2720, 0], [3300, 0]], rotate: [[0, 0], [150, 0], [560, -4], [1220, 7.5, "out"], [1740, 7.5], [2720, 0], [3300, 0]] },
    eyes: { x: [[0, 0], [950, 0], [1340, 14, "out"], [1740, 14], [2500, 0], [3300, 0]], y: [[0, 0], [950, 0], [1340, -12, "out"], [1740, -12], [2500, 0], [3300, 0]] },
    marks: { x: [[0, 0], [560, 0], [1220, 34, "out"], [1740, 34], [2680, 0], [3300, 0]], y: [[0, 0], [560, 0], [1220, -28, "out"], [1740, -28], [2680, 0], [3300, 0]], rotate: [[0, 0], [560, 0], [1220, 10, "out"], [1740, 10], [2680, 0], [3300, 0]] },
  },
  meta: {
    id: "A36", title: "Come on in",
    description: "A card with two eyes pops out of a wax-sealed invitation envelope.",
    references: ["add-note-micro", "first-project-micro", "notifications"], // reviewed catalog names
    means: "A friendly card dips into a wax-sealed invitation envelope, springs high with a welcoming glance as the envelope cushions it, pauses, and settles.",
    says: "The invitation card dips, springs out cheerfully, waits a moment and settles.",
    rungWhy: "A wax-sealed envelope, a joyful peek, and welcoming ticks read clearly as an invitation.",
    beats: [[0, "The eyed card looks out of the sealed envelope"],
      [150, "It dips down as the envelope cushions it"],
      [560, "It springs high out of the envelope with welcoming ticks"],
      [1200, "It pauses and glances warmly"],
      [1740, "It settles back to rest"]],
    guide: {
      intent: ["invite"], emotion: "warm", contexts: ["micro", "onboarding"], avoid: ["error", "loading"],
      keywords: ["invite", "invitation", "envelope", "card", "seal", "join", "guest", "micro"], // cover every word of `name` here or in `title`
      alt: "A guest card peeks out of a sealed envelope", // <= 90 chars, unique across catalog
    },
  },
});
```

#### Common part fields

| Field | Meaning |
| --- | --- |
| `use` | Name from the part library below (use `"hand"` with `grip` for harvested hands), or `"custom"` with `strokes` (`[{ name, d, width, tooth? }]`), closed `fills` (`["M...Z"]`), and optional closed `silhouette` (`"M...Z"`) — see `styles/ink-illustration/scenes/missing-page.mjs` |
| `at`, `size`, `tilt`, `mirror` | Rest pose in `1448 × 1086` master coordinates (`at: [x, y]`, `size: [w, h]`, `tilt` in degrees). `mirror: true` flips horizontally while keeping `tick`, `checkbox` tick, and lines readable |
| `depth` | Required unique global number; larger is nearer (at most **14 layers** total per scene) |
| `front` | Optional unique numeric depth on two-layer parts (`envelope`, `folder`, `tray`, `flashlight`, `chainLink`, `padlock`) so another part can sit between back and front (for example `depth: 1, front: 3` with a card at `depth: 2`) |
| `parent` | Id of another part; carries position and rotation (never opacity) and does not change `depth` |
| `pivot` | `[x, y]` in master coordinates or an anchor name on this part (defaults to the part's own pivot) |
| `anchors` | Extra `{ name: [x, y] }` points merged with the part's built-in anchors |
| `silhouette` | Set `false` to disable transparent hiding beneath this part (for example a beam), or pass a closed SVG path on `"custom"` parts |
| `accent` | `true` for accent ticks (no moving part may touch them) |
| `bend` | Array of `{ ink, hide? }` targets in master coordinates matching the rest path commands. Motion keys index these from 1, with 0 for rest. |
| `rest` | `"hidden"` for ink visible only during motion |

#### Part library (`scripts/scene-compiler/parts/`)

20 built-in parts (including `hand` with 6 harvested grips from reviewed masters). Unknown options throw `UNKNOWN_FIELD` listing valid names.

| `use` | Options | Anchors |
| --- | --- | --- |
| `sheet` | `fold` (`"tl" \| "tr" \| "br" \| "bl"`), `foldSize` (`0.2`), `foldInk` (`false`), `bow` (`0.014`), `lines` (`0`), `radius`, `heavy` (`"load" \| "heavy" \| "line"`) | `tl`, `tr`, `br`, `bl`, `top`, `foot`, `right`, `bottom`, `left`, `center` |
| `card` | `mark` (`"lines" \| "eyes"`), `radius`, `eyeGap` (`0.2`), `eyeY` (`0`), `eyeSize` (`1`) | `tl`, `tr`, `br`, `bl`, `top`, `foot`, `right`, `bottom`, `left`, `center` |
| `envelope` | `flap` (`0.62`), `dip` (`0.4`), `lining` (`true`), `seal` (`false`), `front` (depth) | `peak`, `mouth`, `tl`, `tr`, `br`, `bl`, `top`, `foot`, `right`, `bottom`, `left`, `center`, `heart`, `lip` |
| `folder` | `open` (`0.12`), `label` (`true`), `front` (depth) | `mouth`, `tl`, `tr`, `br`, `bl`, `top`, `foot`, `right`, `bottom`, `left`, `center`, `lip` |
| `tray` | `reach` (`120`), `notch` (`true`), `front` (depth) | `mouth`, `lip`, `left`, `right`, `foot` |
| `clipboard` | `clip` (`0.42`), `margin` (`0.1`) | `tl`, `tr`, `br`, `bl`, `top`, `foot`, `right`, `bottom`, `left`, `center`, `clip` |
| `calendar` | `cols` (`3`), `rows` (`2`), `marked` (0-based index) | `tl`, `tr`, `br`, `bl`, `top`, `foot`, `right`, `bottom`, `left`, `center`, `day` |
| `checkbox` | `ticked` (`true`) | `center`, `end` |
| `tick` | *(none)* | `start`, `turn`, `end` |
| `prose` | `count` (`2`), `gap` | `start`, `end` |
| `speechBubble` | `tail` (`"left" \| "right"`), `mark` (`"dots" \| "lines"`) | `tip`, `rim`, `center` |
| `tickCluster` | `count` (`3`), `reach` (`74`), `spread` (`34`) | `event` |
| `pencil` | *(none)* | `tip`, `end`, `middle` |
| `flashlight` | `lens` (`176`), `beam` (`{ reach, high, low, spread }`), `front` (depth of beam layer) | `lens`, `grip`, `tail` |
| `signpost` | `arms` (`[{ y, w, turn, side }, ...]`) | `foot`, `top`, `tip` |
| `chainLink` | `gauge` (`44`), `weave` (`{ with, over: 0 \| 1 }`), `front` (depth) | `left`, `right`, `center` |
| `padlock` | `open` (`false`), `front` (depth of body layer) | `end`, `hole`, `left`, `right`, `foot` |
| `cord` | `points` (`[[x, y], ...]`, required), `weight` (`"load"`), `frayed` (`false`) | `start`, `end`, `middle` |
| `frame` | `border` (`46`), `hang` (`130`), `nail` (`true`) | `nail`, `tl`, `tr`, `br`, `bl`, `center`, `sill` |
| `hand` | `grip` (`"pinch-above" \| "pinch-above-micro" \| "wrap-edge" \| "pinch-side" \| "thumb-over" \| "hold-edge"`), `scale` (`0.8–1.25`) | `grip`, `wrist` |

Run `node scripts/scene-compiler/build-specimens.mjs --out .local/specimens` to render light and dark specimen sheets of every part across optical sizes.

#### Contacts, overlaps, and motion

- **Contacts** (solved at compile time to within `6` source units at 60 fps; optional `from` and `to` in ms):
  - `{ hold: "hand.grip", on: "torch.grip", turn?: true }` — keeps `a` on `b` (and matches angle when `turn: true`).
  - `{ follow: "pencil.tip", path: "tick.end", from, to }` — follows the moving tip while `drawOn` changes.
  - `{ hinge: "lid.pin", on: "box.pin" }` — locks position while your program drives `rotate`.
  - `{ behind: "card", lip: "pocket.lip" }` — checks that `card`'s hidden edge stays behind the nearer lip line.
  - `{ plant: "board.foot" }` — checks that the anchor stays fixed in the world.
  One part may have only one position contact at a time, and its own `x`/`y` offset must be `0` while the contact holds.
- **`overlaps`**: list `[["partA", "partB"], ...]` for any pair that intentionally touches or overlaps (parent/child pairs are not added automatically; contact pairs are allowed only near the contact point).
- **Motion tracks**: `x`, `y`, `rotate`, `opacity`, `drawOn`, `bend`.
  - Each track must have at least two keyframes, start at `0`, end at `duration`, use strictly increasing whole-millisecond times, and return to its exact start value. At rest: `x = 0`, `y = 0`, `rotate = 0`, `bend = 0`, `drawOn = 1` (`opacity` may be `0`).
  - Each keyframe is `[ms, value]` or `[ms, value, ease]` where `ease` applies to the segment **arriving** at that keyframe. Named eases: `"linear"`, `"in"`, `"out"`, `"inOut"` (default), `"soft"`, or a 4-number cubic Bézier `[x1, y1, x2, y2]` with every value in `0..1` (use an extra keyframe instead of handles outside `0..1`).
  - Finish the main action by ~65%, return calmly from 65–88% without crossing rest by more than `2` units / `0.4°`, and settle within `5` units / `0.8°` from 88–100% (including solved contact tracks).

### 2. Preview live while authoring

```sh
npm run scenes:dev <name>
```

Starts a single local preview server (default port `4173`, pass `-- --port <n>` to change it) showing the scene on light and dark surfaces, at actual display size, at `672 × 504`, and as a 9-frame strip, rebuilding automatically on save.

### 3. Build, check, and register

```sh
npm run scenes:build <name>
npm run build
npm run variants
npm run assets:record && npm run assets:verify
```

`scenes:build` writes `artwork/<name>-v1.{svg,png}`, `motion/<name>.json`, `lottie/<name>.json`, `offline/<name>.{mjs,d.mts}`, `animation/stories/<name>.mjs`, and `animation/topology/<name>.json`, appends the entry to `catalog.json`, `guide.json`, `provenance.json` (with `review: "Pending review"` until maintainer sign-off), and `src/ink-core.ts` (including `microSpotIllustrations` for `-micro` scenes), and refreshes manifests and `src/ink-guide-data.ts`. Running it a second time changes nothing.

Useful flags:

- `npm run scenes:build -- --check` — rebuilds in a temp copy and exits `1` if any committed byte differs.
- `npm run scenes:build -- --out <empty-dir>` — writes all outputs to an empty folder without touching the working tree.
- `npm run scenes:pack -- --out .local/pack <name>` — generates an anonymized review pack with real frames alongside reviewed family anchors. Each candidate needs a distinct reviewed anchor in its family. Split larger batches if the command reports a shortage. Keep the random seed in `answer-key.json` private. Pass `--seed <n>` to reproduce the order.

Check cross-target pixel parity (`<= 1.5%` ink error on every sampled frame, exact rest frame, exact reduced-motion still):

```sh
node scripts/scene-compiler/exporters/verify-exports.mjs --scene <name> --targets browser,offline,lottie-svg,lottie-canvas
```

### 4. Update counts and verify

1. Update `counts` in `tools/entity.json` (including `packedFiles`, `packedSizeMb`, and `unpackedSizeMb` from `npm pack --dry-run --json`), update the scene count in `package.json`, `index.html`, `README.md`, and docs, and run `node tools/aeo-gen.mjs`. `aeo-gen.mjs` checks every derived count against `catalog.json`, `animation/manifest.json`, and `animation/topology/*.json` and fails on drift.
2. Keep `title` and `description` under 55 characters and use at most 7 `keywords` so `./catalog` and `./email` stay within `test/size.test.mjs` budgets.
3. Run the verification commands at the top of this page plus `node scripts/eval-motion-metrics.mjs --strict`.

To inspect compiler errors (`SceneError`), read the printed scene name, field path, optional coordinates, and bracketed code: `BAD_VERSION`, `UNKNOWN_FIELD`, `UNKNOWN_FAMILY`, `UNKNOWN_PART`, `UNKNOWN_PARENT`, `CYCLIC_PARENT`, `DUPLICATE_DEPTH`, `OPEN_LOOP`, `MISSING_ANCHOR`, `CYCLIC_CONTACT`, `CONTACT_CONFLICT`, `SCALE_OUT_OF_RANGE`, `BAD_KEYFRAMES`, `NOT_FINITE`, `OUT_OF_FRAME`, `DURATION_OUT_OF_RANGE`, `TOO_MANY_LAYERS`, `OVER_BUDGET`.

To change only the guide meaning of a scene, update `meta.guide` in `scenes/<name>.mjs` and run `npm run scenes:build <name> && npm run build && npm run assets:record` (or for one of the 30 traced scenes, edit `styles/ink-illustration/guide.json` and run `npm run guide && npm run build && npm run assets:record`).

## Change a drawing that is already published

Do not edit an existing master in place. Two things happen to hosts, so decide first if a new scene name is better:

- The PNG and WebP names have no version, so old pages and old mail show the new drawing when you publish it.
- The optimized SVG has a version in its name. The build removes the old one, for example `variants/svg/legal-work-v1.svg`. A host that replaces its folder then breaks old pages that link to it.

For a legacy traced scene (A01–A30):

1. Save the new drawing as the next version, for example `legal-work-v2.png`, and trace it with `npm run trace -- <in.png> <out.svg>`. Keep the old files.
2. Change the paths in `catalog.json`, `provenance.json` (with both SHA-256 values), `src/ink-core.ts` and the `src` of the story.
3. Run `node scripts/analyze-ink-topology.mjs legal-work`. The numbers of the shapes can change, so correct the `rig` of the story.
4. Run `node scripts/build-animation-manifests.mjs`, `npm run guide` and `npm run build`.
5. Run `npm run variants`. It stops and lists every picture that changed. Read the list, look at the drawing, and accept it by name:

   ```sh
   npm run variants -- --approve legal-work
   npm run assets:verify
   ```

## A new style

Put it in its own folder in `styles/`, with sample drawings, a palette and the smallest size at which it stays clear. Open an issue before you draw a full set.
