# Roadmap

## P0 · Before integrating a change — Completed

- Checked all 23 Ink catalog entries for paired SVG and PNG masters, exact 4:3 dimensions, and SHA-256 provenance (`test/artwork.test.mjs`, `test/variants.test.mjs`).
- Enforced micro-spot vs non-micro frame separation across canonical names, compatible aliases, and explicit target widths (`src/ink-catalog.ts`, `test/consumers.test.mjs`).
- Added deterministic prebuilt responsive variants (`scripts/build-variants.mjs`, `styles/command-space-ink/variants/`) without altering original `artwork/*` masters.

## P1 · Before enabling by default — Completed

- Verified light/dark polarity (`ink` `#262c28` and `light-ink` `#f4ecde`), zero-fringe transparent edges, missing-image fallbacks, 320px/long-caption safety, and CLS = 0 (`src/html.ts`, `src/email.ts`, `src/ink.tsx`, `site/app.js`, `test/consumers.test.mjs`, `test/integration.test.mjs`).
- Hardened single-scene lazy animation (`animation/lazy.mjs`) and engine lifecycle (`animation/engine/player.mjs`, `animation/engine/svg-rig.mjs`) for `prefers-reduced-motion`, `visibilitychange`, offscreen `IntersectionObserver`, and 100× mount/unmount leak safety (`test/lifecycle.test.mjs`).
- Eliminated eager below-the-fold gallery/manifest downloads on the landing page (`index.html`, `site/app.js`).

## P2 · Follow-up work

- Searchable gallery with format selection, local asset-base examples, and per-asset variant byte-size reporting (`index.html`, `styles/command-space-ink/variants/manifest.json`) — implemented; remaining future work includes publishing `@phil8-li/open-illustration` to `registry.npmjs.org` when ready and optional cross-client physical email screenshot testing (Outlook Windows / Gmail Android force-inversion edge cases).

For each milestone, link the implementation, tests, and remaining limitations. The list describes targets and does not certify completion.
