# Testing: what each command proves

[Contributing](../CONTRIBUTING.md#before-you-open-a-pull-request) has the commands to run before a pull request. Run all commands in the repository root with Node.js 24 or later.

## Command reference

| Command | What it proves | Needs |
| --- | --- | --- |
| `npm run build && git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"` | Committed `dist/` matches `src/` TypeScript sources with no untracked or orphaned files | Node 24+ |
| `npm test` / `npm run test:regression` | Full Node test suite: catalog, state matrix, consumers, variants, asset proof, stage lifecycle, inline SVG reuse, guide, package tarball, TypeScript consumer types, and README install pin | Node 22, 24, 26 |
| `npm run test:smoke` | Quick check of `./catalog`, `./html`, `./email`, and `./react` core contracts | Node 22, 24, 26 |
| `npm run test:integration` | End-to-end integration tests, unpacked `npm pack` tarball check (with and without React), and strict `NodeNext` type checks | Node 24+ |
| `npm run test:compatibility` | Pixel-exact asset proof plus `0.1` / `0.2` TypeScript consumer compatibility and README install-pin verification | Node 24+ (Git history needed for pin test) |
| `npm run test:performance` | Size limits of each entry (at most 3% above the released size), then Chromium: first paint bytes, the landing page (layout shift, hover, reduced motion) and the playback stage | Chrome or Chromium |
| `npm run test:stress` | Chromium: 200 pictures on one page with fast scrolling, rotation and theme changes; missing files; email without JavaScript; the quick start and the hover example of the README and the setup page, with their own copy commands | Chrome or Chromium |
| `npm run test:soak` | Chromium: 2,000 times attach, play and detach. No node or listener stays and the heap grows by less than 1 MB. `node scripts/verify-browser-cdp.mjs --only soak --cycles 10000` runs longer | Chrome or Chromium |
| `npm run scenes:build -- --check` | Rebuilds all compiled scenes in a temp copy and verifies every emitted master, `motion.json`, offline SVG module, Lottie JSON, story, topology, and registration file matches committed bytes | Node 24+ |
| `npm run assets:verify` | Read-only pixel-for-pixel proof of all 427 published variants against master SVGs, plus `styles/integrity.json` ledger completeness | Node 22, 24, 26 |
| `npm run assets:record` | Regenerates `styles/integrity.json` after verifying pixels and provenance | Node 24+ |
| `npm run variants:check` | Full re-encode byte-for-byte check of all 427 variants (uses `pako` 2.1.0 for cross-Node PNG bytes) | Node 22, 24, 26 |
| `npm run guide:check` | Checks `styles/ink-illustration/guide.json` and `src/ink-guide-data.ts` are canonical and up to date | Node 24+ |
| `npm run check:static` | Landing page metadata, heading order, `DESIGN.md` token parity, and local refs | Node 24+ |
| `node tools/aeo-gen.mjs --check` | Generated pages (`index.html` blocks, `index.md`, `setup.md`, `llms.txt`, `compare/*`, `robots.txt`, `sitemap.xml`) match `tools/entity.json` | Node 24+ |
| `node tools/aeo-audit.mjs` | SEO/AEO metadata, JSON-LD, FAQ parity, install command sync, and public hygiene audit | Node 24+ |
| `node scripts/eval-motion-metrics.mjs --strict` | Objective kinematic telemetry across all 35 stories (both `move` and `bend()` vertices): delivery readability (`>= 2 CSS px`), living *ma*, overlap, single-arc focus, quiet tail, shadow decay, rest identity, and hard craft invariants | Node 24+ |
| `node scripts/scene-compiler/exporters/verify-exports.mjs --scene <name> --targets browser,offline,lottie-svg,lottie-canvas` | Sandboxed headless Chrome 672 × 504 transparent alpha parity against independent `reference.mjs` (`<= 1.5%` ink error on every sampled frame, exact rest frame, reduced-motion still) | Node 24+, Chrome or Chromium |

The browser commands find Chrome in the usual places. Set `CHROME_PATH` for another one. You can run one part with `node scripts/verify-browser-cdp.mjs --only <name>`; the names are `stress200`, `firstPaintBytes`, `fallback`, `email`, `liveSite`, `stage`, `stateTransitions`, `readme` and `soak`.

## What some tests need

- `test/package.test.mjs` packs the archive, compares its file count and size with `tools/entity.json` (within 2%), and imports every entry in an empty project, with and without React.
- `test/package.test.mjs` also follows every relative link of the Markdown files in the archive.
- `test/types.test.mjs` compiles a consumer of 0.1, a consumer of 0.2 and every code block of the README under strict `NodeNext`.
- `test/pin.test.mjs` reads the commit of the install command with `git show` and looks for every name that the documents import. In CI a missing commit fails the test; on your machine it is skipped with a message. It also fails between a release commit and its pin commit, see [Handoff](HANDOFF.md#release).
- `node scripts/verify-animations.mjs --mode pilot` draws seven frames of every scene. It needs `playwright-core`; set `PLAYWRIGHT_CORE_PATH` to its folder.

[Compatibility](COMPATIBILITY.md) has the results and what nobody tested. [Drafts](DRAFTS.md) preserves the 10-subject fresh-author scale-proof gallery outside the published catalog.
