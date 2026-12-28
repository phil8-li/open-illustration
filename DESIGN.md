---
version: alpha
name: Open Illustration
hero_archetype: three-prints
footer_archetype: drawing-on-black
closing_device: "The drawing without its paper: white ink on black, cropped by a lit threshold, with the vermilion disc as the light in the doorway"
ground_temp: neutral
description: "Black ends and a white middle. Three standing prints open the page, white paper explains the library, and the same drawing closes it in white ink on black. Ink is the only accent on paper. Tokens below mirror the :root block of site/styles.css."
colors:
  light: "#8fa0f0"
  light-2: "#4fb3a5"
  light-at: "30% 62%"
  light-2-at: "70% 58%"
  paper: "#ffffff"
  paper-raised: "#f5f5f5"
  ink: "#0e1a20"
  ink-2: "rgba(14, 26, 32, 0.72)"
  ink-3: "rgba(14, 26, 32, 0.62)"
  rule: "rgba(12, 16, 20, 0.08)"
  rule-strong: "rgba(14, 26, 32, 0.14)"
  stage: "#050505"
  stage-section: "#080808"
  stage-raised: "#121212"
  on-stage: "#fafafa"
  on-stage-2: "rgba(255, 255, 255, 0.82)"
  on-stage-3: "rgba(255, 255, 255, 0.6)"
  stage-rule: "rgba(255, 255, 255, 0.1)"
  stage-rule-strong: "rgba(255, 255, 255, 0.2)"
  vermilion: "#e65c00"
  print: "#f7f5f1"
  print-ink: "#0b0b0c"
  print-left: "#15182b"
  print-right: "#0f2020"
  focus: "#1d4ed8"
  focus-on-stage: "#fafafa"
typography:
  font-sans: '"Instrument Sans", ui-sans-serif, system-ui, sans-serif'
  font-mono: '"Fragment Mono", ui-monospace, monospace'
  text-poster: "clamp(2.75rem, 5.5vw, 4.5rem)"
  text-section: "clamp(2rem, 4.5vw, 3.75rem)"
  text-value: "clamp(1.0625rem, 1.5vw, 1.375rem)"
  text-lead: "1.125rem"
  text-body: "1rem"
  text-meta: "0.875rem"
spacing:
  wrap: "1184px"
  gutter: "clamp(20px, 5vw, 64px)"
  section: "clamp(72px, 10vw, 152px)"
  nav-h: "56px"
rounded:
  radius-control: "10px"
  radius-code: "12px"
  radius-frame: "clamp(16px, 3vw, 32px)"
  radius-frame-super: "clamp(40px, 9vw, 128px)"
motion:
  ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
  ease-in-out: "cubic-bezier(0.65, 0, 0.35, 1)"
---

# Open Illustration design system

The page is one short film. It opens on a close view of three real prints, turns to white paper for the facts, and ends on the same drawing with its paper gone. The drawings are the product, so every picture on the page is a file of the package, and every movement comes from the engine that the package ships.

## The page

| Part | What it shows | Why |
| --- | --- | --- |
| Hero (`three-prints`) | A warm white print with `welcome` over a vermilion disc, between two dark prints with `share` and `chats` in white ink | One look tells you that this is ink, that it takes any color, and that it works on light and dark |
| Main action | **Open the door** plays one turn of the `welcome` story and stops | The visitor sees the engine, not a video |
| Pointer | The ink slides up to 6px off its disc | A small print error shows that the ink and the color are two layers |
| Demo | All 30 scenes, one steady preview, Play, a black and paper switch, Copy SVG | The switch proves that the background is transparent |
| How to use it | The pinned install, then a page with one drawing | Both blocks run as printed |
| What it does and where it stops | Two lists with the same weight | The limits are as easy to find as the features |
| Last frame (`drawing-on-black`) | The chosen scene in white ink, cropped by its threshold. The disc is the light in the doorway | It is the hero with one thing removed: the paper |

## Rules

### Color

- **Rule:** Keep raw color values in the `:root` block of `site/styles.css`. **Why:** This file copies that block, and `check.mjs` compares the two. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** On paper, links, buttons and labels are ink. `--light`, `--light-2` and `--vermilion` appear only in black frames, or on the center print. **Why:** The drawings carry the color. **Scope:** All pages. **Escape:** None.
- **Rule:** Black appears in the hero, the footer and the demo frame. **Why:** Each black area is a place where a drawing performs. **Scope:** `index.html`. **Escape:** The paper switch turns the demo frame white.
- **Rule:** Do not use `#D97757`, `#FAF9F5`, starburst marks or script lettering. **Why:** They belong to other brands that the lineage notes discuss. **Scope:** Website, favicon and docs. **Escape:** None.

### Drawings

- **Rule:** Show the drawing as the package ships it: one `<use>` of a file in `variants/svg/`, colored by `currentColor`. **Why:** The page must not look better than the download. **Scope:** Hero, demo, last frame. **Escape:** The 30 thumbnails use the small WebP variants.
- **Rule:** The disc is a separate layer behind the ink. Do not draw it into the ink file. **Why:** The copied SVG must have one color. **Scope:** `.disc`. **Escape:** None.
- **Rule:** The first frame is a finished picture, without JavaScript and with reduced motion. **Why:** Motion explains the drawing, but the drawing does not need it. **Scope:** Hero, demo, last frame. **Escape:** None.
- **Rule:** On screens up to 860px, show only the center print, as a tall sheet with a larger drawing. **Why:** Three small prints would be too small to read. **Scope:** `.prints`. **Escape:** None.

### Motion

- **Rule:** Play a scene once and only on a press. No loops, no autoplay, no floating. **Why:** The visitor starts each movement and can see its end. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** Load the engine on the first press, from `animation/lazy.mjs`. **Why:** A visitor who only reads does not pay for it, and the page tests the entry that the package exports. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** Say what happened in the status line: playing, finished, reduced motion, data saver, or not loaded. **Why:** A press without an effect looks broken. **Scope:** `#hero-status`, `#demo-status`. **Escape:** None.
- **Rule:** When a drawing does not load, keep the one before and let the same choice try again. **Why:** The preview is never empty. **Scope:** `choose()` in `site/app.js`. **Escape:** None.

### Type and layout

- **Rule:** Instrument Sans for all text, at 75% width and weight 700 for the two poster titles, and Fragment Mono for code and status lines. **Why:** The narrow title matches the project cards on haoyangli.com. **Scope:** `site/styles.css`. **Escape:** `animation/lab.html` is in the npm package and keeps its own styles.
- **Rule:** Size the hero and the last frame in `cqw` and `cqh`, with both limits. **Why:** The print must not push the action off a short screen. **Scope:** `.prints`, `.last-art`. **Escape:** None.
- **Rule:** Keep `package.json#files` as it is and put website files in `site/`. **Why:** The website must not change the npm package. **Scope:** Repository root. **Escape:** None.
- **Rule:** Use relative paths for local files. **Why:** The page works on a local server and in the GitHub Pages subfolder. **Scope:** `index.html`, `site/`, `compare/`. **Escape:** Canonical and social image addresses are absolute.

## Shared parts

The part of `site/styles.css` above the `Scene` comment, and all of `site/family-motion.js`, are the same in the nine open-source projects by the same author. Change only the four light tokens and the scene tokens here. Put everything that is special to this page below the `Scene` comment.

## Decisions

- **Pinned install.** The package is not on the npm registry, so the page copies the GitHub address with a fixed commit from `tools/entity.json`.
- **Bigger fonts, fewer files.** The two fonts are 82 KB, more than the old subsets. They bring the width axis for the titles, and the page no longer loads a serif or a second sans.
- **Fewer sections.** The three-size section, the story inspector, the filters, the skill cards and the checksum line are gone from the page. The sizes, skills and exports are in `compare/` and `setup.md`, and the frame-by-frame view is in the animation lab.
