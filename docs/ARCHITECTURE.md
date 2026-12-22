# Architecture

## Source of truth

- `src/ink-catalog.ts`: Versioned `v1.1.0` catalog metadata, compatible aliases, micro-spot vs non-micro enforcement, DPR/width variant selection, and `srcset` builders (React-free, exported as `./catalog`).
- `src/html.ts`: Plain HTML consumer (`./html`) emitting static SVG, optimized SVG, responsive `<picture>` (light + dark WebP/PNG), or `<img>` with reserved 4:3 geometry and XSS-safe escaping (React-free).
- `src/email.ts`: Static email consumer (`./email`) emitting table-safe transparent 2x PNG HTML with explicit integer `width`/`height` attributes, inline CSS, and zero SVG/script/CSS variables (React-free).
- `src/ink.tsx` and `styles/command-space-filled/source/`: Optional React 18+ renderers (`./react` and `./react/filled`) with backwards-compatible SVG defaults plus optional responsive raster delivery and error fallback state.
- `scripts/build-variants.mjs` and `styles/command-space-ink/variants/`: Deterministic generator and prebuilt optimized SVG, 4-bit indexed transparent PNG, and lossless WebP variants (never mutating `styles/command-space-ink/artwork/*`).
- `animation/engine/` and `animation/lazy.mjs`: Zero-dependency single-clock animation engine with fetch cache rejection eviction, `prefers-reduced-motion`, `visibilitychange`, `IntersectionObserver` offscreen pause, leak-free `destroy()`, and single-scene on-demand loading (`./animation/lazy`).
- `index.html`, `site/app.js`, `site/styles.css`: Specimen sheet with above-the-fold optimized hero SVGs and `IntersectionObserver` lazy hydration for below-the-fold gallery cards, families, footer, and `animation/manifest.json`.

## Consumer boundary

The host controls placement, asset hosting, alternate text, and version retention. Never delete a published raster URL while old mail still references it. Single-illustration consumers import only `./catalog`, `./html`, `./email`, `./react`, or `./animation/lazy` and fetch only the single requested scene asset.

## Composition

[Open Design System](https://github.com/phil8-li/open-design-system) — Use shared spacing roles while keeping artwork independently available.

Treat the exported contract as the integration point. Keep optional adapters separate from the core. A breaking change needs a migration example and a way to read existing data.
