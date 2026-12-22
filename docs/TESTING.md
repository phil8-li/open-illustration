# Verification

Run from the repository root with Node.js 24 (`node -v >= 24`). See [README.md](../README.md) for prerequisites.

```sh
npm ci
npm run build
npm test
npm run variants:check
npm run check:static
node tools/aeo-gen.mjs --check
node tools/aeo-audit.mjs
```

## Acceptance scenarios

- **Web + email parity:** A welcome illustration renders cleanly across a 320px mobile empty state, desktop card, and static email using the same catalog version in light and dark themes with CLS = 0.
- **Catalog and provenance integrity:** All 23 Ink entries have untouched paired SVG and PNG masters matching `provenance.json` SHA-256 digests plus deterministic SVG/PNG/WebP variants verified by `npm run variants:check`.
- **Composition safety:** Reject a full-size scene in a `micro-spot` frame (`64 × 48`) and a micro scene in a larger frame across `./catalog`, `./html`, `./email`, and `./react`.
- **Animation lifecycle:** Verify `prefers-reduced-motion`, `visibilitychange`, offscreen `IntersectionObserver`, cache error recovery, and 100× mount/play/unmount zero-leak teardown (`test/lifecycle.test.mjs`).

## Distribution check

Run `npm pack --dry-run` (expected: 443 files, ~8.9 MB packed / ~12.5 MB unpacked), then pack and install the tarball in a clean isolated directory outside this checkout with zero parent dependencies. Verify `./catalog`, `./html`, `./email`, and `./animation/lazy` without React installed, plus error handling for unknown names and invalid frame sizes. Compare a fresh `npm run build` and `npm run variants:check` against checked-in `dist/` and `styles/command-space-ink/variants/`. Record any skipped browser/device checks separately from passing automated checks.
