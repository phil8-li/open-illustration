# Testing and Verification

Run all commands from the repository root with Node.js 24 (`node -v >= 24`). Use Node 22 and Node 26 as well for cross-runtime asset checks.

## Standard verification sequence

```sh
npm ci
npm run build
git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"
npm test
npm run assets:verify
npm run variants:check
npm run guide:check
npm run check:static
node tools/aeo-gen.mjs --check
node tools/aeo-audit.mjs
```

## Command reference

| Command | What it proves | Where it runs |
| --- | --- | --- |
| `npm run build && git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"` | Committed `dist/` matches `src/` TypeScript sources with no untracked or orphaned files | Any OS, Node 24+ |
| `npm test` / `npm run test:regression` | Full Node test suite: catalog, consumers, variants, asset proof, stage lifecycle, guide, package tarball, TypeScript consumer types, and README install pin | Any OS, Node 22/24/26 |
| `npm run test:smoke` | Fast check of `./catalog`, `./html`, `./email`, and `./react` core contracts | Any OS, Node 22/24/26 |
| `npm run test:integration` | End-to-end integration tests, unpacked `npm pack` tarball check (with and without React), and strict `NodeNext` type checks | Any OS, Node 24+ |
| `npm run test:compatibility` | Pixel-exact asset proof plus `0.1` / `0.2` TypeScript consumer compatibility and README install-pin verification | Any OS, Node 24+ (Git history needed for pin test) |
| `npm run test:performance` | Headless Chromium CDP checks: no-prefetch lazy loading, CLS, fallback, email rendering, and stage geometry (`--only stage`) | Linux / macOS with Chrome or Chromium |
| `npm run assets:verify` | Read-only pixel-for-pixel proof of all 291 published variants against master SVGs, plus `styles/integrity.json` ledger completeness | Linux, macOS, Windows on Node 22/24/26 |
| `npm run assets:record` | Regenerates `styles/integrity.json` after verifying pixels and provenance | Any OS, Node 24+ |
| `npm run variants:check` | Full re-encode byte-for-byte check of all 291 variants (uses `pako` 2.1.0 for cross-Node PNG bytes) | Any OS, Node 22/24/26 |
| `npm run guide:check` | Checks `styles/command-space-ink/guide.json` and `src/ink-guide-data.ts` are canonical and up to date | Any OS, Node 24+ |
| `npm run check:static` | Landing page metadata, heading order, `DESIGN.md` token parity, local refs, and GLSL reserved words | Any OS, Node 24+ |
| `node tools/aeo-gen.mjs --check` | Generated pages (`index.html` blocks, `index.md`, `setup.md`, `llms.txt`, `compare/*`, `robots.txt`, `sitemap.xml`) match `tools/entity.json` | Any OS, Node 24+ |
| `node tools/aeo-audit.mjs` | SEO/AEO metadata, JSON-LD, FAQ parity, install command sync, and public hygiene audit | Any OS, Node 24+ |

## Soak tests

There is no `npm run test:soak` script in this repository. The package serves static files with no long-lived server state. Lifecycle teardown across repeated attach/play/detach cycles is covered in `test/lifecycle.test.mjs`, and 1,000-cycle headless Chromium heap/listener/observer checks run in the external browser benchmark harness.

## Distribution and backwards-compatibility checks

- `test/package.test.mjs` runs `npm pack`, verifies `tools/entity.json` file counts and sizes (within 2%), checks every `package.json#exports` target and relative import inside the archive, and imports all entries in clean temporary directories both without React and with React.
- `test/types.test.mjs` compiles `test/fixtures/consumer-0.1.ts` (written for `0.1.0`), `test/fixtures/consumer-0.2.ts`, and every `ts`/`tsx`/`js` package snippet in `README.md` under strict `NodeNext`.
- `test/pin.test.mjs` verifies that `README.md` and `tools/entity.json` pin the same commit SHA and that every documented import path and named export exists in that commit via `git show`. In CI, missing Git history fails the test; locally without the commit it skips with a message.
- Optional filmstrip capture (`node scripts/verify-animations.mjs`) requires `playwright-core` and Chromium (`PLAYWRIGHT_CORE_PATH=/path/to/playwright-core`).
