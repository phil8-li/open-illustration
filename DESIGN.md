---
version: alpha
name: Open Illustration
hero_archetype: monochrome-print-room
footer_archetype: standing-line
closing_device: "Five scenes stand on one ink line that runs from edge to edge. The one in the middle is the last scene that the visitor opened, and the row walks into place as the page lifts off"
ground_temp: neutral
description: "A monochrome print room. One huge white-ink drawing on pure architectural black, then all 35 drawings on white paper, then five of them on a line over black. The drawings move wherever a pointer touches them. Tokens below mirror the :root block of site/styles.css."
colors:
  stage: "#0a0a0a"
  stage-raised: "#171717"
  on-stage: "#ffffff"
  on-stage-2: "rgba(255, 255, 255, 0.78)"
  on-stage-3: "rgba(255, 255, 255, 0.64)"
  stage-rule: "rgba(255, 255, 255, 0.16)"
  stage-rule-strong: "rgba(255, 255, 255, 0.30)"
  paper: "#ffffff"
  paper-soft: "#f5f5f5"
  ink: "#111111"
  ink-2: "rgba(17, 17, 17, 0.72)"
  ink-3: "rgba(17, 17, 17, 0.62)"
  rule: "rgba(17, 17, 17, 0.12)"
  rule-strong: "rgba(17, 17, 17, 0.24)"
  night: "#0a0a0a"
  on-night: "#ffffff"
  night-rule: "rgba(255, 255, 255, 0.16)"
  focus: "#0a0a0a"
  focus-on-stage: "#ffffff"
typography:
  font-sans: '"Instrument Sans", ui-sans-serif, system-ui, sans-serif'
  font-mono: '"Fragment Mono", ui-monospace, monospace'
  text-hero: "min(17vw, calc((100svh - 290px) / 2.46))"
  text-close: "min(16.4vw, 28svh)"
  text-section: "clamp(2.5rem, 5vw, 4.5rem)"
  text-value: "clamp(3rem, 7vw, 6.5rem)"
  text-lead: "1.0625rem"
  text-body: "1rem"
  text-meta: "0.875rem"
spacing:
  w-wide: "1200px"
  gutter: "clamp(20px, 2.25vw, 32px)"
  chapter: "clamp(64px, 7.5vw, 112px)"
  nav-h: "max(56px, 3.5rem)"
  bar-h: "64px"
rounded:
  radius-control: "999px"
  radius-code: "0px"
  radius-stage: "0px"
motion:
  ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
  ease-in-out: "cubic-bezier(0.65, 0, 0.35, 1)"
  ease-press: "cubic-bezier(0.2, 0, 0, 1)"
---

# Open Illustration design system

The page is a monochrome print room: pure architectural black (`#0a0a0a`) and crisp white paper (`#ffffff`), with zero accent colors. The drawings are the product, so the page shows them first, large, and moving. Every picture on the page is a file of the package, and every movement of the ink comes from the engine that the package ships.

## The page

| Part | Ground | What it shows | Why |
| --- | --- | --- | --- |
| Hero (`monochrome-print-room`) | Black | **Ink that moves.** in three tall white lines beside the whole `chats-canvas` scene, one sentence, one white pill button | The title makes a promise, and the drawing keeps it on the first touch |
| Gallery | White or black | All 35 scenes, five in a row, with a filter, a white/black surface switch and **Play all** | A visitor came to see the drawings. Nothing stands before them |
| Stage | Black | One scene in white ink on the whole black screen, with time, speed, Copy React and Copy SVG | A drawing needs room, and the person who opened it wants to take it |
| Install | White | The pinned install and `welcome.mjs` | The blocks run as printed, in this order |
| Facts | White | Four numbers, one limit, links to the full list | The limit is as easy to find as the numbers |
| Footer (`standing-line`) | Black | **Take one with you.** above five white-ink scenes on one line. The middle one is `chats-canvas` by default, or the last scene that the visitor opened | The hero shows one drawing. The footer shows that there are more, and hands over the chosen one |

## Rules

### Color

- **Rule:** Keep raw color values in the `:root` block of `site/styles.css`. **Why:** This file copies that block, and `check.mjs` compares the two. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** Pure black and white only. No gradients, glows, grain, drop shadows, glass or accent hues. **Why:** A monochrome print has one ink and one paper. **Scope:** All pages. **Escape:** None.
- **Rule:** Pure black (`#0a0a0a`) marks the hero, the footer and the drawing that you opened. Everything between is white paper (`#ffffff`). **Why:** Polarity reversal says where you are without adding decorative color. **Scope:** `index.html`, `compare/`. **Escape:** The white/black surface switch of the gallery.
- **Rule:** Neutralize baked raster WebP ink (`#262c28` on white, `#f4ecde` on black) via CSS `filter` on `img` and active hover overlays over `img` so rasters, motion overlays and `<svg><use>` elements render identically as neutral `#111111` or `#ffffff`. **Why:** A tile starts as a WebP, plays as a vector and rests as an SVG without color tint or flash. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** On black surfaces (the footer flanking scenes and the black gallery surface), use the `-dark.webp` files for both `src` and `srcset`. **Why:** A screen with two pixels per point reads only `srcset`, and dark ink on black is invisible. **Scope:** `index.html`, `setSurface()` and `takeAlong()` in `site/app.js`. **Escape:** A tile or center footer scene that is an SVG already follows `currentColor`.
- **Rule:** Do not use `#D97757`, `#FAF9F5`, starburst marks or script lettering. **Why:** They belong to other brands that the lineage notes discuss. **Scope:** Website, favicon and docs. **Escape:** None.

### Drawings

- **Rule:** Show the drawing as the package ships it: one `<use>` of a file in `variants/svg/`, colored by `currentColor`. **Why:** The page must not look better than the download. **Scope:** Hero, stage, footer. **Escape:** Tiles and the four scenes beside the chosen one start as WebP files.
- **Rule:** No card, sheet or frame behind a drawing. Hairlines divide the gallery, and tiles share their edges. **Why:** The ink is strong enough to stand alone. **Scope:** All pages. **Escape:** None.
- **Rule:** The hero shows the whole drawing and never cuts it. **Why:** It is the first proof of the quality. **Scope:** `#hero-slot`. **Escape:** None.
- **Rule:** In the footer, move each scene down by the empty space under its lowest ink (`--floor`). **Why:** The scenes have different margins, and the feet must be on the line. **Scope:** `.figure`, `FLOOR` in `site/app.js`. **Escape:** None.
- **Rule:** Open micro scenes at 192 pixels, with a note. **Why:** They are drawn for up to 96 pixels and look coarse on a full screen. **Scope:** `#demo-slot[data-micro]`. **Escape:** None.
- **Rule:** The first frame is a finished picture, without JavaScript and with reduced motion. **Why:** Motion explains the drawing, but the drawing does not need it. **Scope:** All drawings. **Escape:** None.

### Motion

- **Rule:** A drawing moves when a person touches it: with a pointer, with a finger that scrolls, or with a press. Nothing moves before the first contact. **Why:** Motion must be easy to find, and a page that only loads must cost nothing. **Scope:** `site/app.js`. **Escape:** The chosen scene in the footer plays once when the page has lifted off.
- **Rule:** Wait 50 ms before a hover plays, and let the engine bring the scene to rest when the pointer leaves. **Why:** A pointer that only passes must not start a row of drawings, and a cut looks like an error. **Scope:** Gallery, footer. **Escape:** None.
- **Rule:** **Play all** plays only the drawings on the screen, in reading order, at most 8 together and 4 on a phone. **Why:** Nobody sees the others, and the frame rate must hold. **Scope:** `playAll()`. **Escape:** None.
- **Rule:** Load the engine on the first contact, from `animation/lazy.mjs`. **Why:** A visitor who only reads does not pay for it, and the page tests the entry that the package exports. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** Never change the node of a drawing while its scene plays. **Why:** The engine then ends the run in the same task. **Scope:** `sharpen()`, `commit()`. **Escape:** None.
- **Rule:** Animate only `transform`, `opacity`, `clip-path` and color. **Why:** Nothing on the page may shift. **Scope:** `site/`. **Escape:** None.
- **Rule:** A button says what the next press does: **Play all** becomes **Stop**, **Play** becomes **Pause**. **Why:** The person does not have to guess the state. **Scope:** `#hero-run`, `#demo-wave`, `#demo-play`. **Escape:** None.
- **Rule:** Show the status line only when a press had no visible effect: reduced motion, data saver, or a file that did not load. Screen readers always get it. **Why:** A press without an effect looks broken, and a caption for a visible effect is noise. **Scope:** `.say`. **Escape:** None.
- **Rule:** When a drawing does not load, keep the one before and let the same choice try again. **Why:** The stage is never empty. **Scope:** `choose()` in `site/app.js`. **Escape:** None.

### Type and layout

- **Rule:** Titles are Instrument Sans at 75% width and weight 600, very tall. Text is normal width. Fragment Mono is for code, time and speed. **Why:** Tall letters stand next to the brush lines like type on a poster, and one font file has both widths. **Scope:** `site/styles.css`. **Escape:** `animation/lab.html` is in the npm package and keeps its own styles.
- **Rule:** Hero and footer fit in `100svh`. Their sizes use both `vw` and `svh`. **Why:** A taller part turns the scroll effect off. **Scope:** `--text-hero`, `--text-close`, `#hero-slot`, `.figure`. **Escape:** Very large text, where the part scrolls normally.
- **Rule:** Five, three or two columns. **Why:** Five divides 35, so the full desktop sheet has no gap in its last row. **Scope:** `.demo-thumbs`. **Escape:** Smaller viewports or a filtered sheet.
- **Rule:** Corners are square and buttons are full pills. **Why:** The buttons are then the only round things, so people find them. **Scope:** All pages. **Escape:** None.
- **Rule:** Never set `overflow: hidden` on `html`, `body`, `main` or `[data-paper]`. **Why:** It breaks the pinned hero and footer. **Scope:** `site/styles.css`. **Escape:** Use `overflow: clip` on a part.
- **Rule:** Keep `package.json#files` as it is and put website files in `site/`. **Why:** The website must not change the npm package. **Scope:** Repository root. **Escape:** None.
- **Rule:** Use relative paths for local files. **Why:** The page works on a local server and in the GitHub Pages subfolder. **Scope:** `index.html`, `site/`, `compare/`. **Escape:** Canonical and social image addresses are absolute.

## Scroll

`site/family-motion.js` moves the page in three layers. The hero is pinned: its drawing goes back to 80% (`--hero-scale`), the title goes half as far, and the black wall stays still. The paper rises over it, and its first edge is the filter bar, a control that already works. Near the end the footer goes under the page (`.is-under`), and the page lifts off it (`--foot`). With reduced motion, or when a part is taller than the screen, everything scrolls normally.

## Decisions

- **Pinned install.** The package is not on the npm registry, so the page copies the GitHub address with a fixed commit from `tools/entity.json`.
- **No scroll story.** The old page explained that the ink follows the text color in a pinned chapter of three screens. The surface switch shows it on 35 drawings with one press.
- **Filters are back.** They use the contexts of `guide.json`, the same data that the package searches. The page loads that file after everything else.
- **The stage is a dialog, not a panel.** The drawing gets the screen, the browser keeps the focus inside, and Escape goes back to the tile.
- **The stage is empty at first.** A closed dialog must not load a drawing with the first screen.
- **One limit on the page.** The full list of what is missing is in `docs/COMPATIBILITY.md`.
