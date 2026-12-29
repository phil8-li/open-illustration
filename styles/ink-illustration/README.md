# Ink Illustration

Draw one recognizable physical action as an editorial brush-pen illustration: irregular contours with changing pressure, dry-brush gaps inside thick strokes, open interiors, and one expressive lean or change of scale. It is never an icon and never an engraving. Ink Illustration is deliberately **unbranded**: communicate meaning through silhouettes, gestures, and familiar props rather than logos, Command symbols (`⌘`), or readable text.

**The [GOLD Ink Grammar](references/gold-ink-grammar.md) owns the drawing language.** Read it, and open the GOLD masters that it names, before you draw, revise or review a scene.

| Composition family | Scenes | App display tokens (max px) | Optical construction |
| --- | --- | --- | --- |
| **Micro-spot** | 7 | `micro-spot` (`64 × 48`) | A miniature brush illustration of one physical relationship: chunky tilt, changing pressure, local dry-brush tooth in thick strokes. No full figures or small labels. |
| **Compact** | 23 | `inline` (`112 × 84`), `compact` (`160 × 120`), `spot` (`224 × 168`, default), `hero` (`400 × 300`) | One clear physical action with a minimal prop set and clear silhouette separation. |
| **Canvas** | 5 | `canvas` (`520 × 390`), responsive `hero` (`400 × 300`) | One dominant action framed inside a richer room or workspace context with visually subordinate background detail. |

All 35 transparent path-only SVGs share a `1448 × 1086` source canvas and inherit `currentColor` for light and dark surfaces. The [catalog](catalog.json) is authoritative for asset identity, titles, and paths; [provenance.json](provenance.json) records masters, references, review notes, and SHA-256 digests.

Every scene also has a story under [`animation/stories/`](animation/stories/), built on lossless subpath topology maps (`animation/topology/`). Compiled scenes (A31–A35) are authored as zero-import programs in [`scenes/`](scenes/) and also emit layered `motion.json` (`motion/`), zero-import offline SVG ES modules (`offline/`), and Lottie JSON (`lottie/`). New and revised stories are three-act films of 3.3–5.8 seconds that play on hover and click and loop without a seam. See the [illustration design skill](../../skills/ink-illustration/SKILL.md) and [illustration animation skill](../../skills/ink-illustration-animation/SKILL.md) before drawing or revising artwork so actors, contacts, joints, and hidden edges stay animation-ready.

Reference previews (inspect at actual delivery sizes on the [specimen sheet](https://phil8-li.github.io/open-illustration/)):

| Micro-spot (`64 × 48`) | Compact (`224 × 168`) | Canvas (`520 × 390`) |
| --- | --- | --- |
| ![Pencil on a page](artwork/add-note-micro-v2.svg) | ![Working together](artwork/collaboration-v3.svg) | ![Workroom](artwork/welcome-canvas-v2.svg) |
