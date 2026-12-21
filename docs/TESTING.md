# Verification

Run from the repository root with Node 24. Use a virtual environment for Python. Apple builds require Xcode and XcodeGen. See [setup instructions](../README.md) for additional prerequisites.

```sh
npm ci
npm run build
npm test
```

## Acceptance scenario

A welcome message shows an illustration in a web view and an email. Both use the same version even when the web client switches themes.

Check all catalog entries for paired SVG and PNG sources, correct dimensions and provenance. Reject a full-size scene in a micro frame and the reverse.

## Distribution check

Run `npm pack --dry-run`, inspect the file list, then install the actual archive outside this checkout. Check `illustrationSizeFor(name, requested)` through the public export. Verify the example without parent dependencies. Record skips separately from successful checks. For repositories with tracked dist output compare a fresh build to the checked-in files.
