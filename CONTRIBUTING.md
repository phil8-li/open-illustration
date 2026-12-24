# Contributing

You need Node.js 24 or later and Git. The browser checks also need Chrome or Chromium.

## Before you open a pull request

```sh
npm ci
npm run build
git diff --exit-code -- dist && test -z "$(git status --porcelain -- dist)"
npm test
npm run assets:verify
npm run guide:check
npm run check:static
node tools/aeo-gen.mjs --check
node tools/aeo-audit.mjs
```

`npm test` also contains a check of the packed archive and of the install commit, so it needs the full Git history. If you changed a picture or a script in `scripts/`, run `npm run variants:check` too; it needs 200 to 250 CPU seconds. If you changed the player, run `npm run test:performance` and `npm run test:soak`. [Testing](docs/TESTING.md) says what each command proves.

Look at every scene that you changed, at its real size, on a light and on a dark page.

## Add an ink scene

Do the steps in this order. Each one reads what the step before it wrote. The example name is `weigh-options`.

1. Draw the picture with [the drawing skill](skills/command-space-illustrations/SKILL.md): 1448 × 1086 px, dark ink on paper. Save it as `styles/command-space-ink/artwork/weigh-options-v1.png` and trace it:

   ```sh
   npm run trace -- styles/command-space-ink/artwork/weigh-options-v1.png styles/command-space-ink/artwork/weigh-options-v1.svg
   ```

2. Add the scene to `styles/command-space-ink/catalog.json` with a new `id`, to `provenance.json` with the SHA-256 of both files, and to `illustrationCatalog` in `src/ink-core.ts` with the paths `/illustrations/weigh-options-v1.svg` and `.png`.
3. Run `node scripts/analyze-ink-topology.mjs weigh-options`. It numbers the shapes and draws a map in `.local/rig-maps/`.
4. Write the story in `styles/command-space-ink/animation/stories/weigh-options.mjs` with [the animation skill](skills/command-space-illustration-animation/SKILL.md) and [the engine contract](animation/engine/README.md). Then run `node scripts/build-animation-manifests.mjs`.
5. Add the meaning to `styles/command-space-ink/guide.json`: `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt`. Every word of the name must be in the keywords or the title. Then:

   ```sh
   npm run guide
   npm run build
   npm run variants
   npm run assets:verify
   ```

6. The tests and the website name the number of scenes on purpose, so they fail now. Update `counts` in `tools/entity.json` and the numbers in the failed tests, and run `node tools/aeo-gen.mjs`. If it stops with a mismatch, its message has the right number.

To change only the meaning of a scene, do step 5 without `npm run variants`, and run `npm run assets:record`.

## Change a drawing that is already published

Do not edit the master. Two things happen to hosts, so decide first if a new scene name is better:

- The PNG and WebP names have no version, so old pages and old mail show the new drawing when you publish it.
- The optimized SVG has a version in its name. The build removes the old one, for example `variants/svg/legal-work-v1.svg`. A host that replaces its folder then breaks old pages that link to it.

1. Save the new drawing as the next version, for example `legal-work-v2.png`, and trace it. Keep the old files.
2. Change the paths in `catalog.json`, `provenance.json` (with both SHA-256 values), `src/ink-core.ts` and the `src` of the story.
3. Run `node scripts/analyze-ink-topology.mjs legal-work`. The numbers of the shapes can change, so correct the `rig` of the story.
4. Run `node scripts/build-animation-manifests.mjs`, `npm run guide` and `npm run build`.
5. Run `npm run variants`. It stops and lists every picture that changed. Read the list, look at the drawing, and accept it by name:

   ```sh
   npm run variants -- --approve legal-work
   npm run assets:verify
   ```

## A new style

Put it in its own folder in `styles/`, with sample drawings, a palette and the smallest size at which it stays clear. Open an issue before you draw a full set.
