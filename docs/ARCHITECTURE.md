# Architecture

## Source of truth

Start in src/ink-catalog.ts, src/ink.tsx, styles/.

The /catalog entry exposes metadata, width roles, raster alternatives and small-format rules without importing React. The /react entry remains available for interactive rendering.

## Consumer boundary

The host controls placement, asset hosting, alternate text and version retention. Never delete a published raster URL while old mail still references it.

## Composition

[Open Design System](https://github.com/phil8-li/open-design-system) — Use shared spacing roles while keeping artwork independently available.

Treat the exported contract as the integration point. Keep optional adapters separate from the core. A breaking change needs a migration example and a way to read existing data.
