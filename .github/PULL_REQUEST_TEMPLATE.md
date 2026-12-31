## Summary

- **Set / kind:** e.g. `quiet-ink` / `page` (`quiet/<name>`)
- **Route:** Program (`scenes/<name>.mjs`) | Image-model / scan (`pipeline:image`) | Tooling / docs
- **Paired icon:** `<slug>` (or `none` with reason)

## 1. Brief

Link `styles/<set>/briefs/<name>.md` (or paste the 6 lines: message, next step, physical action, weight, solid shape, what is left out). Confirm one idea only (no `"and"` splitting two pictures) and no reuse of a released scene concept.

## 2. Set sheet

Attach the rendered HTML/PNG from `npm run set:sheet -- <set> --icons <dir> --png` showing:
- Real size with top/ground/centre guide lines, light and dark side-by-side
- Neutral page/sheet layout (heading seen first) or vertical spot list beside 15–16 pt text
- Paired interface icon beside each picture

## 3. Motion strip (pages and sheets)

Attach the 24-frame strip (`npm run motion:strip <scene>`) and state whether the motion was also watched at real speed. Confirm:
- [ ] Play-once (`loop: false`), ends on the exact still, Reduce Motion shows only the still
- [ ] Not a whole-picture scale/fade/slide entrance (at least one mover causes another part to change)
- [ ] Interruptible exit checked (no jump)

## 4. Check table

Paste the output of `npm run set:check -- <set> --strict --style` and `npm run set:icons -- <set> --icons <dir>`:

```text
(paste set:check and set:icons output here)
```

## 5. Provenance & hygiene

- [ ] `styles/<set>/provenance.json` records `tool` (`image-model` / `scan` / `hand-drawn` / `program`, not `local-folder`), `prompt` / `promptHash`, `date`, `reviewer`, `approvedPreviewHash` (if image route), and SHA-256 hashes
- [ ] All published SVGs stripped of comments, editor namespaces, `<metadata>`, `<title>`, `<desc>`, `<script>`, `<image>`, `<text>`, and inline `on*` handlers
- [ ] 100% generic: no company/product/brand/person/client names, no local paths, no private addresses
- [ ] Released masters in `styles/ink-illustration/artwork/` untouched; no size budget loosened; `package.json` still has 9 exports
- [ ] `styles/integrity.json` (`npm run assets:record`) and `tools/entity.json` `packedFiles` (`node tools/aeo-gen.mjs`) updated if files under `styles/` or `skills/` changed

## 6. Visual & blind review

- [ ] Compared beside two reviewed GOLD masters at real size and 4×
- [ ] Blind 2-second test (pre-registered rubric, ≥ 3 fresh viewers per picture, verbatim answers recorded):
- **Tried and dropped (1 line):**
