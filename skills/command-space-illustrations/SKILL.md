---
name: command-space-illustrations
description: Create or revise Command Space ink illustrations using reviewed masters and the public artwork catalog.
license: MIT
---

# Command Space illustrations

Read the [ink style](../../styles/command-space-ink/README.md) and its [catalog](../../styles/command-space-ink/catalog.json). Use the original artwork as the visual reference. Keep the [previous filled-vector family](../../styles/command-space-filled/README.md) as a distinct historical style.

## Choose the story

Start with the surface and the person's situation. Name the concrete verb, intended next action, size/crop, and existing reference asset. Keep one action legible without its caption. The reviewed paperclip, bookmark, and person-to-person invitation are the principal visual anchors; inspect the actual PNGs linked by the catalog before generating.

Use ⌘ where it identifies a project or its work. Keep it recognizable. It is not a requirement to place a mark on every prop. Preserve the helpful paperclip when iterating its story: the mark belongs on its page. Prefer a familiar invitation being exchanged over an indirect empty-chair metaphor.

Reuse a master when the action is already covered. Commission a new one when the story differs, rather than making a near-duplicate for each route. Compact status, errors, search, active editors, verification codes, and routine notifications generally need functional text or glyphs. Do not invent a campaign or a product capability to give an illustration somewhere to live.

Micro-spots use a dedicated simple composition in a 64×48 frame: one familiar object relationship, bold readable contours, no full figures, hatching or small labels. Reuse a micro master across the same action; do not shrink a detailed compact/canvas scene. Create project and Add note are approved micro-spot placements. Record the action in the catalog and review the drawing at 64 × 48.

## Generate or edit

For raster work, use the available image generation tool. Use the imagegen skill when it is available; do not assume a model selector or backend that the tool does not expose. For code-native vector edits, use the existing editable source only when that format is actually requested. The current app assets are transparent path-only SVGs traced from retained PNG masters. New scene generation may use raster intermediates; app delivery must be real vector paths, with no embedded bitmap or paper background.

Label references as style anchors or edit targets. For a new scene, preserve the ink grammar and invent the composition. For an edit, change the requested element and explicitly preserve the approved contours, gesture, proportions, perspective, and focal hierarchy. Do not redesign the character to add a brand mark.

A useful prompt structure:

- **Situation and action:** what the drawing shows and what the person does next.
- **Visual anchors:** catalog names and supplied reference images, with their roles.
- **Drawing voice:** bold irregular brush-pen contours, varying pressure, selective dry-brush gaps, simple connected hands, open space, and one playful change in scale or behavior.
- **Composition:** one compact relationship, a 4:3 canvas, clear margins, intended display size, and only the props needed to explain the action.
- **Constraints:** recognizable ⌘ when appropriate; no other baked text, UI, border, watermark, gray paper texture, or cast shadow. Current masters use black ink on clean white for vector tracing and email.
- **Edit invariants:** what must remain unchanged from the selected version.

Keep exact generation prompts, intermediate outputs, and machine paths in ignored local working records. Save a new version; keep the reviewed predecessor until its replacement is accepted. The tracked manifest records asset digests, reference names, tool provenance, and review evidence without private session history.

## Review and iterate

Describe the image before reading its title. Compare that description with the intended action. Check physical contact, connected anatomy, the shape of ⌘, and whether scale makes the meaning clearer. Then compare it with the anchors as a family. Inspect the original and the actual display size; matching colors alone is insufficient.

Make one targeted revision for a material defect. Preserve the accepted parts. For an ambiguous story or a substantial skill revision, an independent read-only reviewer can test the image without its caption or try the workflow from a realistic request. Do not give the reviewer the answer to confirm. Ordinary single-image edits do not require delegation.

## Trace and deliver

1. Name the accepted clean PNG master with a new version and keep it beside its SVG in the style's artwork folder.
2. Install the locked development dependencies with `npm ci`. Trace one master with `npm run trace -- master.png drawing.svg`.
3. Check ink contours and transparent interiors on light and dark grounds. Reserve the 4:3 frame before the asset loads. When an illustration sits beside equivalent text, make it decorative.
4. Update the catalog and provenance with placement, intrinsic dimensions, references and SHA-256 hashes. Run `npm test`. Add a static fallback and reduced-motion behavior for any animated contribution.
