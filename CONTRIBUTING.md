# Contributing

1. Pick an existing style or open a proposal for a new one. Give a new style its own folder, sample compositions, palette, and optical size rules.
2. Follow the [illustration design skill](skills/command-space-illustrations/SKILL.md). Add the editable artwork and reviewed master, and update that style's catalog and provenance with source, license, SHA-256 digests, and scene-specific review notes.
3. For animation, follow the [illustration animation skill](skills/command-space-illustration-animation/SKILL.md) and place the story module beside its style under `animation/stories/`. Preserve the unmodified static SVG at rest, declare trigger, timing, beats, and reduced-motion fallback, and confirm the illustration stays clear with motion off.
4. Run `npm test` (and `scripts/verify-animations.mjs` for animated changes), and inspect the asset at actual delivery sizes on both light and dark surfaces. Tag a new version when the catalog or assets change.
