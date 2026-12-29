# Blind review

Send a **fresh reviewer** just one prompt below and the requested PNGs. Do not send this whole file. Reviewers must not have seen the brief, source, key, earlier reviews or answers. Treat each ID as one picture; multiple sizes and polarities are not multiple votes.

## First impression

> View each individual picture at its actual pixel size, without zooming. For each ID, say in a few words what it means or what is happening. If you cannot tell, say so. Do not choose from a list. Return one line per ID: `ID | meaning`.

## Drawing hand

> Within this size family, look at the actual sizes first, in light and dark, then the larger views. Split the pictures into two equal groups, A and B, based on how they seem to have been drawn, not the subjects. The letters have no fixed meaning. Commit to one group per ID. Separately rate brush pressure from 1 to 5: 1 means uniform or mechanical, 3 means some convincing changes with flat passages, 5 means confident landings, weight at turns and contacts, varied edges and natural release. Surface scratches alone do not demonstrate pressure. Return `ID | group | pressure | strongest visual clue`.

## Motion

> Read each nine-frame grid left to right, top to bottom. The frames show 0, 12, 24, 36, 48, 60, 72, 86 and 96 percent of the loop. Look in both polarities. Describe the cause, action and return. Rate five axes from 1 (broken), through 3 (readable but needs revision) and 4 (convincing), to 5 (exceptional). Judge story clarity, rhythm and pause, body or moving-part continuity, object physics, and ink craft in that order. Note any slipping grip, stiff follow-through, unexplained reversal, collision or seam, with frame numbers. Do not infer an exact loop closure from a still grid. Return `ID | cause → action → return | story | rhythm | continuity | physics | craft | issue and frame`.

## Organizer only

Use the local command to replace manual renaming, resizing, recoloring and filmstrip assembly. For example, save this smoke test as `pack.json` at the checkout root:

```json
{
  "seed": 17,
  "items": [
    {"name":"first-project-micro", "source":"reviewed", "family":"micro-spot", "svg":"styles/ink-illustration/artwork/first-project-micro-v2.svg"},
    {"name":"add-note-micro", "source":"reviewed", "family":"micro-spot", "svg":"styles/ink-illustration/artwork/add-note-micro-v2.svg"}
  ]
}
```

```sh
node scripts/scene-compiler/quality/review-pack.mjs pack.json .local/review-01
```

This example checks presentation only; both inputs are reviewed. For an actual comparison, supply equal numbers of candidates and reviewed pictures **within each family**. Use trusted transparent SVGs with a 4:3 viewBox. File paths are relative to the manifest. For motion include `frames`, an ordered list of nine SVG file paths rendered at the percentages above. The programmatic `reviewPack({items, seed, out})` interface accepts SVG **strings** instead of paths. `reviewTimes` exports the fractions of the loop to sample. The seed determines order. Use a new seed and an empty destination per round; reuse the original seed and inputs to reproduce that round.

- Keep `answer-key.json` private. Never share the output directory itself. Do not share motion files with still reviewers; the presence of a strip may identify a candidate.
- **Meaning:** use only individual `blind/real` PNGs at 64 × 48 for micro-spots or 160 × 120 for compact. Fix acceptable meanings independently before the session. Use three reviewers; report correct responses out of all responses, including unknowns.
- **Hand:** start with `blind/sheets` (numbered real-size index sheets), including the 224 × 168 compact views. Follow with the corresponding `blind/large` 672 × 504 PNGs. Use at least 40 judgments per family. Keep scores separate by family. Since group names are arbitrary, score a split by the better of its accuracy and its reverse. Report the pressure means, their difference and the number of judgments.
- **Motion:** send only the relevant `blind/motion` grids. Score the five axes with weights 25%, 20%, 20%, 20%, 15%. Require at least 4.0 overall and no axis below 3. Check contact and exact rest identity separately by code. See the [motion rubric](../../../skills/ink-illustration-animation/references/cinematic-eval-framework.md).

Collect all answers before opening the key. Keep disagreements and failures, not just the average.
