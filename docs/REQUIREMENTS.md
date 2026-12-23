# Product Requirements

## User outcome

A product message shows an illustration in a web view and an email. Both use the same catalog version and remain legible when the web client switches light and dark themes independently of the operating system.

## Acceptance criteria

- **Asset integrity:** Every published file under `styles/` has an entry in `styles/integrity.json`. Every published raster matches its master SVG pixel for pixel across Node 22, 24, and 26, and variant builds refuse unapproved pixel changes.
- **Responsive selection and meaning:** Reject a full-size scene in a micro frame and the reverse. Provide deterministic semantic selection (`findIllustrations`) and bandwidth hints (`saveData`) without adding guide data to renderer bundles.
- **Theme, motion, and failure safety:** Keep `>= 14:1` contrast across all four page/system theme pairs (`delivery: "mask"` or SVG), keep `CLS = 0` during both image loading and hover playback, preserve the host's DOM node during playback, and keep zero idle work at rest, while held, or when hidden.
- **Independent distribution:** Keep zero runtime dependencies (optional `react >= 18`), verify unpacked `npm pack` archives with and without React, compile strict TypeScript `0.1` and `0.2` consumers, and guard the README install pin against missing exports.
- **Host ownership:** The host controls placement, asset hosting, alternate text, and version retention. Never delete a published raster URL while old mail still references it.
