# Open Illustration handoff

The /catalog entry exposes metadata, width roles, raster alternatives and small-format rules without importing React. The /react entry remains available for interactive rendering.

## Start here

Read [requirements](REQUIREMENTS.md) and [architecture](ARCHITECTURE.md). Exercise `illustrationSizeFor(name, requested)` before changing the implementation.

A welcome message shows an illustration in a web view and an email. Both use the same version even when the web client switches themes.

## Next change

Check all catalog entries for paired SVG and PNG sources, correct dimensions and provenance. Reject a full-size scene in a micro frame and the reverse.

See [the roadmap](ROADMAP.md) and [verification steps](TESTING.md). Record the commit, operating system, exact command and any unverified case when handing work to the next maintainer. Pass only public, reproducible examples between projects.

## Related library

[Open Design System](https://github.com/phil8-li/open-design-system) — Use shared spacing roles while keeping artwork independently available.
