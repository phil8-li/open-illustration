# Working on Open Illustration

## Purpose

Static and animated editorial SVG illustration library (`@phil8-li/open-illustration`, MIT, 0 runtime dependencies, optional `react >= 18`).

## Module borders

- `src/ink-core.ts` — core catalog, aliases, frame bounds, variant selection (no guide data, no React).
- `src/ink-catalog.ts` (`./catalog`) — re-exports `src/ink-core.ts` and `src/ink-guide.ts` (uses `src/ink-guide-data.ts` for `findIllustrations`, `illustrationGuide`).
- `src/html.ts` (`./html`), `src/email.ts` (`./email`), `src/ink.tsx` (`./react`) — import `./ink-core.js` only; never import guide data.
- `styles/command-space-filled/source/` (`./react/filled`) — archived color scenes.
- `animation/` — single-clock ESM player (`engine/player.mjs`, `engine/timeline.mjs`, lazy `svg-rig.mjs` + `physics.mjs`), `./animation/lazy`, 28 stories.
- `styles/` — immutable masters (`artwork/`), variants (`variants/`), guide (`guide.json`), flat ledger (`styles/integrity.json`).
- `scripts/` — `assets.mjs`, `build-variants.mjs`, `png.mjs`, `build-guide.mjs`, `vectorize-ink.mjs`, browser checks.
- `site/`, `tools/`, `index.html`, `compare/` — specimen site and generator (`tools/aeo-gen.mjs`, `tools/entity.json`).

## Invariants

1. Masters in `styles/command-space-ink/artwork/` never change; existing file names, variant URLs, and manifest shapes stay stable.
2. Published rasters match their master SVG pixel for pixel. Never overwrite changed pixels without `--approve <scene>`.
3. The player never removes the host's DOM node; it overlays a hidden stage while keeping box, colour, and accessible name.
4. If the host mutates the slot during playback, the run ends immediately and never restores an old node.
5. Zero frames, timers, or per-run observers run at rest, while held, or when hidden.
6. `findIllustrations` returns `[]` rather than a wrong scene; ordering is deterministic.
7. Existing default outputs stay byte-equal to 0.1 (except `light-ink` PNG `fallbackSrc`, now a transparent light-ink PNG).
8. Semantic guide data never enters `./html`, `./email`, or `./react`.

## Build and test commands (Node 24+)

```sh
npm run build && git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"
npm test && npm run assets:verify && npm run variants:check && npm run guide:check
npm run check:static && node tools/aeo-gen.mjs --check && node tools/aeo-audit.mjs
```

## Budgets

- `assets:verify` CPU `<= 6 s`; deterministic PNGs across Node 22/24/26 via `pako` 2.1.0.
- Gzipped imports: `./html <= 6.5 KB`, `./email <= 7.7 KB`, `./react <= 8.6 KB`, `./catalog <= 9.0 KB`, `./animation/lazy <= 14 KB`.
- `delivery: "mask"` at 224 px: `<= 4.6 KB` (1x) / `<= 7.0 KB` (2x); contrast `>= 14:1` across all 4 page/system theme pairs.
- Specimen site first screen: `<= 147.7 KB` desktop and phone; `CLS <= 0.01`; fonts `<= 52 KB`.
- Keep 10 exports and `package.json#files = ["animation", "styles", "skills", "dist"]`.

Read `docs/HANDOFF.md` (including the two-commit install-pin rule) and `docs/TESTING.md` before releasing.
