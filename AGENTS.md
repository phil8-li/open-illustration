# Working on Open Illustration

## Purpose

An illustration library in SVG for product pages and mail, with an optional player. Package `@phil8-li/open-illustration`, MIT, no runtime dependencies, React is an optional peer. People install a Git commit, so `dist/` is in Git.

To *use* the package in an app, read `README.md` and `setup.md`, not this file.

## Map

| Path | What it is | Edit it? |
| --- | --- | --- |
| `src/ink-core.ts` | Catalog, frame rules, choice of a file | Yes |
| `src/ink-guide.ts`, `src/ink-state.ts`, `src/ink-catalog.ts` | Search by meaning, explicit state resolver, `./catalog` | Yes |
| `src/html.ts`, `src/email.ts`, `src/ink.tsx` | The three renderers | Yes |
| `src/ink-guide-data.ts` | Made from `styles/ink-illustration/guide.json` | No: `npm run guide` |
| `dist/` | Made from `src/` | No: `npm run build` |
| `animation/engine/`, `animation/lazy.mjs` | The player (including on-demand `motion-player.mjs` for `motion.json` v1) | Yes |
| `animation/motion.schema.json` | JSON Schema Draft 2020-12 for `motion.json` v1 | Yes |
| `animation/index.mjs`, `animation/manifest.json`, `styles/ink-illustration/animation/index.mjs` | Made from the stories | No: `node scripts/build-animation-manifests.mjs` |
| `styles/ink-illustration/scenes/*.mjs` | Declarative scene programs for the compiler (no imports) | Yes, then `npm run scenes:build` |
| `styles/ink-illustration/{motion,offline,lottie}/` | Generated `motion.json`, offline SVG ESM, and Lottie JSON | No: `npm run scenes:build` |
| `styles/ink-illustration/artwork/` | Masters (30 traced; 5 compiled from `scenes/`) | **Never** edit the 30 released masters |
| `styles/ink-illustration/variants/` | Made from the masters | No: `npm run variants` |
| `styles/integrity.json` | Digest of every file in `styles/` | No: `npm run assets:record` |
| `tools/entity.json` | Facts and texts of the website | Yes, then `node tools/aeo-gen.mjs` |
| `index.md`, `setup.md`, `llms.txt`, `compare/`, `robots.txt`, `sitemap.xml`, marked blocks in `index.html` | Made by `tools/aeo-gen.mjs` | No |
| `docs/` | One subject for each file; the README has the list | Yes |

## Must not change

1. Masters, published file names, and the shape of `manifest.json`, `catalog.json` and `provenance.json`.
2. The output of a call that worked in 0.1. `test/integration.test.mjs` compares it.
3. The pixels of a published picture, unless a person names the scene: `npm run variants -- --approve <scene>`.
4. A story with `loop: true` ends on its first frame, the picture at rest.
5. The host's picture stays in its parent during playback. If the host changes it, the run ends in the same task.
6. No frames, timers or observers of a run at rest, held or hidden.
7. `findIllustrations` returns `[]` and not a wrong scene.
8. `./html`, `./email` and `./react` do not import the meaning data.

The reasons are in `docs/ARCHITECTURE.md`.

## Commands

| When | Run |
| --- | --- |
| After an edit in `src/` | `npm run build && npm run test:smoke` |
| After an edit in the player | `node --test test/stage.test.mjs test/lifecycle.test.mjs test/reuse.test.mjs test/state.test.mjs`, then `node scripts/verify-browser-cdp.mjs --only stage,stateTransitions,soak` |
| After an edit in `styles/` | `npm run assets:record && npm run assets:verify` |
| After an edit in `styles/ink-illustration/scenes/` | `npm run scenes:build <name> && npm run build && npm run variants && npm run assets:record && npm run assets:verify` |
| After an edit in the README, `docs/` or `tools/entity.json` | `node tools/aeo-gen.mjs && node tools/aeo-audit.mjs && npm run check:static && node --test test/types.test.mjs test/pin.test.mjs` |
| Before a commit | The list in `CONTRIBUTING.md` |

## Budgets

| What | Limit |
| --- | --- |
| `./html`, `./email`, `./react`, `./catalog`, `./animation/lazy`, gzipped | 6.7, 7.9, 9.1, 10.0, 14.0 KB; `test/size.test.mjs` is stricter |
| Page load plus first hover | 78,574 bytes. Check `docs/PERFORMANCE.md` for current headroom |
| `npm run assets:verify` | 6 CPU seconds |
| First screen of the website without the lazy scene thumbnails; its fonts | 147,721 bytes; 83,000 bytes |
| Layout shift when a picture loads or a scene plays | 0 |
| Package | 9 exports, and `files` is `animation`, `styles`, `skills`, `dist` |

## Add a feature

1. Write the test first, next to the tests of the same module.
2. Make it optional. Without the new option the old output must stay the same.
3. Change `src/` or `animation/`, then run the command of the table above.
4. For a player change, measure the first hover. For a renderer change, look at the output in HTML and in React.
5. Add the name to `docs/API.md` or `docs/MOTION.md`, a new error to `docs/TROUBLESHOOTING.md`, and a line to `CHANGELOG.md`.

For a new scene, follow "Add an ink scene" in `CONTRIBUTING.md`. The order matters.

## Release

Follow "Release" in `docs/HANDOFF.md`: a release commit, then a pin commit from `node tools/set-install-pin.mjs`. Never squash the two.

## Traps

- `test/pin.test.mjs` is red between the two release commits, and in a clone without the full history.
- `npm run variants` refuses to finish when the shape file of a scene is older than its SVG. Run `node scripts/analyze-ink-topology.mjs <scene>` first.
- `npm run build` fails for a new scene until `npm run guide` ran, and `npm run guide` needs the story.
- The README's code blocks are compiled as strict TypeScript. An import of a story module in a block that starts with a package import fails there, because stories have no types.
- The installed package lacks `scripts/`, `tools/` and `test/`. Do not name them in text for users of the package.
- A link in a Markdown file of the package needs a target in the package. `docs/` is not in it: use the full GitHub address.
- `mask` cannot report a missing file. Test it with the network panel or a screenshot, not with `onError`.
- A timed browser check on a busy machine fails at random. Wait for an event.

## Git identity

- Never commit with an `@google.com` email. Use `phil8-li <phil8-li@users.noreply.github.com>` as the author and committer of every commit.
- Before you commit, check `git config user.email`. If it ends in `@google.com`, run `git config user.email phil8-li@users.noreply.github.com` in this repository.
