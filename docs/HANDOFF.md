# Open Illustration handoff

The `./catalog`, `./html`, and `./email` entries expose the versioned `v1.1.0` catalog, compatible aliases, width/DPR variant selection, and static HTML/email rendering without importing React. The `./react` and `./react/filled` entries remain available for interactive React rendering, and `./animation/lazy` loads a single scene's animation on demand without pulling all 28 stories.

## Start here

Read [requirements](REQUIREMENTS.md) and [architecture](ARCHITECTURE.md). Exercise `illustrationSizeFor(name, requested)`, `selectIllustrationVariant(name, opts)`, `renderIllustrationHtml`, and `renderEmailIllustrationHtml` before changing the implementation.

A welcome message shows an illustration in a web view and an email. Both use the same version even when the web client switches themes.

## Key contracts

- **Original masters are immutable:** Never overwrite `styles/command-space-ink/artwork/*`. All 23 SVGs and 23 PNG masters match `styles/command-space-ink/provenance.json` SHA-256 digests.
- **Deterministic delivery variants:** Generated into `styles/command-space-ink/variants/` by `npm run variants` and verified byte-for-byte by `npm run variants:check`.
- **Backwards compatibility:** Existing `<Illustration name="welcome" assetBase="/illustrations" />` and `./catalog` exports keep their original defaults. New `delivery`, `tone`, `darkTone`, `dpr`, `fallback`, `./html`, `./email`, and `./animation/lazy` capabilities are opt-in.
- **Migration and rollback:** Existing callers require zero code changes. To opt into responsive delivery, pass `delivery="picture"` (HTML/React) or switch to `./email` for raster mail. Rollback to legacy flat-artwork hosting by removing `delivery`/`variantBase` options or reverting to `4db7d2ffa441c5d3675d2ee660fb8b40ed4c7f66`.

## Next change

See [the roadmap](ROADMAP.md) and [verification steps](TESTING.md). Record the commit, operating system, exact command and any unverified case when handing work to the next maintainer. Pass only public, reproducible examples between projects.

## Related library

[Open Design System](https://github.com/phil8-li/open-design-system) — Use shared spacing roles while keeping artwork independently available.
