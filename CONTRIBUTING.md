# Contributing

## Adding artwork or animation

1. Pick an existing style or propose a new style in its own folder with sample compositions, palette, and optical size rules.
2. Follow [`skills/command-space-illustrations/SKILL.md`](skills/command-space-illustrations/SKILL.md). Add the master PNG and traced SVG (`npm run trace`), update `catalog.json`, `provenance.json`, `guide.json` (`npm run guide`), and generate variants (`npm run variants`).
3. For animation, follow [`skills/command-space-illustration-animation/SKILL.md`](skills/command-space-illustration-animation/SKILL.md) and place the story module under `styles/<style>/animation/stories/`. Keep the host's static node intact at rest and during playback, declare trigger, timing, beats, and reduced-motion fallback, and confirm the scene stays clear with motion off.
4. Never overwrite existing published pixels silently. If an intentional artwork change alters published rasters, pass `--approve <scene>` to `npm run variants -- --approve <scene>` and review the pixel diff.

## Verification before opening a pull request

Run with Node.js 24+:

```sh
npm ci
npm run build
git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"
npm test
npm run assets:verify
npm run variants:check
npm run guide:check
npm run check:static
node tools/aeo-gen.mjs --check
node tools/aeo-audit.mjs
```

Also inspect changed scenes at actual delivery sizes on both light and dark surfaces.

## Updating the install pin (two-commit rule)

Because `@phil8-li/open-illustration` is installed from a pinned GitHub commit tarball, a commit cannot contain its own SHA. Use two commits at the end of a release:

1. **Commit R (release content):** finish all code, built `dist/`, assets, guide, and `styles/integrity.json`. Update `updatedDate` to the release date and set `counts.packedFiles`, `counts.packedSizeMb`, and `counts.unpackedSizeMb` in `tools/entity.json` from `npm pack --dry-run --json`, run `node tools/aeo-gen.mjs`, verify all checks pass, and commit. Record the full 40-character SHA of commit R.
2. **Commit P (install pin):** set `pinnedCommit`, `pinnedCommitShort`, `tarballUrl`, and `installCommand` in `tools/entity.json` (plus `pinnedCommitDate`), update the matching tarball URL in `README.md` to commit R, run `node tools/aeo-gen.mjs`, commit, and verify `node --test test/pin.test.mjs`, `node tools/aeo-gen.mjs --check`, and `node tools/aeo-audit.mjs` both before and after committing (`sitemap.xml` takes `lastmod` from `tools/entity.json#updatedDate` only, so commit dates do not invalidate the check).

Keep commit R reachable on the remote (if merging with squash, keep the PR ref or tag/merge commit that preserves R) so CI's `git fetch --no-tags --depth=1 origin <pinnedCommit>` and tarball URLs keep working.
