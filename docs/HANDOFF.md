# Handoff for maintainers

Start with [Architecture](ARCHITECTURE.md) for the code, [Contributing](../CONTRIBUTING.md) for a change, and this page for a release.

## Release

People install a commit, and a commit cannot contain its own name. So a release ends with two commits.

1. Set `version` in `package.json`, `updatedDate` in `tools/entity.json`, and the date in `CHANGELOG.md`. Then:

   ```sh
   npm ci
   npm run build
   npm run guide
   npm run assets:record
   npm pack --dry-run --json
   ```

   If the last command shows other sizes, update `packedFiles`, `packedSizeMb` and `unpackedSizeMb` in `tools/entity.json`. Run `node tools/aeo-gen.mjs` and the checks in [Contributing](../CONTRIBUTING.md#before-you-open-a-pull-request). Commit. This is the release commit. If the documents import a name that is new in this release, `test/pin.test.mjs` fails until step 2.

2. Point the install commands at it and check again:

   ```sh
   node tools/set-install-pin.mjs
   git commit -am "Point the install commands at the release commit"
   npm test
   node tools/aeo-gen.mjs --check
   node tools/aeo-audit.mjs
   ```

3. Merge with a merge commit. **WARNING: a squash merge removes the release commit, and then every install command fails.** If you must squash, keep a branch or a tag on the release commit.

[Migration](MIGRATION.md#undo-a-release-as-a-maintainer) says how to undo a release.

## Every few months

| Job | What to look at |
| --- | --- |
| Update `sharp` | `npm run assets:verify`. A warning `RENDERER_DIFFERS` means that the SVG renderer changed a little and the published files are still right. An error means a visible change |
| Update `pako` or `potrace` | Bytes can change while pixels stay. Run `npm run variants:check` and `npm run trace -- --all --check`, and read [Assets](ASSETS.md#line-endings-and-limits) first |
| A new Node.js version | Add it to the CI list and run the asset proof |
| `test/size.test.mjs` fails | Find the growth first. If it is needed, set a new limit and say why in the commit |

## Known debt

- Page load plus first hover is close to its 78,574-byte budget (see `docs/PERFORMANCE.md`). The next feature in the player needs a saving first.
- `picture` is almost invisible when page and system have different themes, and this stays so: a static `<picture>` cannot know the page theme.
- `slot._oiStaticNode` is used by old hosts. Do not remove it without a new major version.
- The number of scenes is written in tests and in the page generator, so a new scene touches them.
- What nobody tested is in [Compatibility](COMPATIBILITY.md).

## Related repositories

- [Open Design System](https://github.com/phil8-li/open-design-system) uses drawings from here.
- [Open Icon Library](https://github.com/phil8-li/open-icon-library) has the 16 to 24 px glyphs.
