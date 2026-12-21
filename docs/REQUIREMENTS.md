# Product requirements

## User outcome

A welcome message shows an illustration in a web view and an email. Both use the same version even when the web client switches themes.

## Acceptance criteria

- **Compatibility** — Check all catalog entries for paired SVG and PNG sources, correct dimensions and provenance. Reject a full-size scene in a micro frame and the reverse.
- **Interaction and failure** — Test dark backgrounds, image failure, transparent edges and layout stability. Provide static reduced-motion frames.
- **Independent use** — The host controls placement, asset hosting, alternate text and version retention. Never delete a published raster URL while old mail still references it.
- **Distribution** — Verify a minimal example from the shipped artifact in a clean directory. Document inputs, outputs, errors and how callers recover.

## Quality target

Build a searchable gallery with format selection and local asset-base examples. Report asset size changes.
