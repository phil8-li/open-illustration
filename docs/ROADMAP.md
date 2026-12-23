# Roadmap

## Completed in 0.1 and 0.2

- **Deterministic asset pipeline and pixel proof:** Paired SVG and PNG masters (`provenance.json`), cross-Node deterministic PNG/WebP/SVG variants (`scripts/png.mjs` with `pako` 2.1.0, `scripts/build-variants.mjs` with `--approve` write guard), read-only pixel proof (`scripts/assets.mjs`), and flat integrity ledger (`styles/integrity.json`).
- **Responsive delivery and theme safety:** Micro-spot vs full-scene frame enforcement, `delivery: "mask"` (CSS mask over `currentColor` WebP that follows page themes and forced colours), `saveData` 1x cap, transparent `light-ink` PNG fallback, and static table-safe email HTML (`./email`).
- **Semantic asset discovery:** Machine-readable `styles/command-space-ink/guide.json` and `findIllustrations()` in `./catalog`, isolated from `./html`, `./email`, and `./react`.
- **Host-safe overlay motion:** Overlay stage keeping the host's static node in place (zero React crashes, `CLS = 0` during loading and playback), on-demand rig/physics loading, `lowPower` mode, `.d.mts` declarations for `./animation` and `./animation/engine/player.mjs`, and zero idle work.
- **Distribution and CI hardening:** Unpacked `npm pack` checks with and without React, strict `NodeNext` consumer type checks, README install-pin guard (`test/pin.test.mjs`), stale-`dist/` CI gate, 3-OS / 3-Node `assets:verify` CI matrix, and subset specimen fonts.

## Follow-up work

- **New artwork for `loading` and `error` contexts:** Add dedicated Ink scenes for waiting and error states so `findIllustrations({ context: "loading" })` and `findIllustrations({ context: "error" })` return matching drawings.
- **Reuse static SVG on page as animation source:** Avoid re-fetching the master SVG on first hover when the same vector is already mounted (~19 KB saving on first hover).
- **npm registry publication:** Publish `@phil8-li/open-illustration` to `registry.npmjs.org` when ready, keeping pinned tarball instructions for air-gapped or Git-only installs.
- **Physical email client testing:** Capture rendering checks on Outlook Windows, Apple Mail, and Gmail Android dark-mode force-inversion.

The list describes completed milestones and planned follow-up; verify current status with the commands in [Testing](TESTING.md).
