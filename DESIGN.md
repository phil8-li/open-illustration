---
version: alpha
name: Open Illustration
hero_archetype: monochrome-print-room
footer_archetype: standing-line
closing_device: "Five standing scenes walk into place on one ink line as the page lifts off, with one quiet hand at each edge of an empty black sky; the center scene is the last drawing the visitor opened"
ground_temp: neutral
description: "A monochrome print room. Tall white type and the chats-canvas centerpiece stand on pure architectural black with four quiet companions around them, followed by all 35 looping Ink Illustration scenes and the 38-drawing Quiet Ink set on white paper with a matching zoom detail stage, and a finale of five standing scenes over black. Tokens below mirror the :root block of site/styles.css."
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
  scrim: "rgba(0, 0, 0, 0.16)"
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

The page is a monochrome print room: pure architectural black (`#0a0a0a`) and crisp white paper (`#ffffff`), with zero accent colors. The drawings are the product, so the page shows them first, large, and moving. The galleries use files and motion from the package. The chapters also show process studies, an unreleased trial, icons from Open Icon Library and a simple entrance for comparison.

## The page

| Part | Ground | What it shows | Why |
| --- | --- | --- | --- |
| Hero (`monochrome-print-room`) | Black | **Ink that moves.** in three tall white lines beside `chats-canvas` and four companions of similar size and one tone (hover plays, a click opens the stage; one or two on upright screens), one sentence, one white pill button | The title makes a promise, and every small drawing on the dark field answers to touch |
| Why (`#why`) | White | One drawing without a caption, then its plan | The visitor tests the drawing before the page explains it |
| Motion (`#motion`, `#places`) | White | Three films with five frames each, an entrance beside an explanation, and five places at real size | Motion has a job, and a drawing has a place |
| Gallery (`#demo`) | White or black | All 35 looping Ink Illustration scenes, five in a row, with a filter, a white/black surface switch and **Play all** | The chapters say what a drawing is for, and the gallery then shows all of them |
| Quiet Ink (`#quiet-ink`) | White or black | All 38 recipe-checked Quiet Ink drawings (16 pages, 8 sheets, 12 still 40 × 40 list spots at real size, 2 remakes), live play-once hover/click motion via `interruptible.mjs`, white/black surface switch, and toolkit specs | Surfaces the second monochrome set, 40 × 40 list-spot sizing, character rig, and Swift delivery without adding first-screen bytes |
| Make (`#make`) | White | The five steps of `move-a-card`, two controls with real `set:check` results, and the trial | A visitor sees a check fail before trusting a pass |
| Origin (`#origin`) | White | Icons beside Quiet Ink drawings, and one pair that differs on purpose | A drawing must add something to its icon |
| Different (`#different`) | White or black | Five claims, each with its proof, and when to use another tool | A claim without a proof does not belong on the page |
| Stage | Matches gallery (white by default, black on night surface) | One scene in matching ink on pure white (or pure black on night surface), with time, speed, Copy React and Copy SVG | Expanding a tile keeps surface continuity with zero black flash, giving the drawing full room to play |
| Install | White | The pinned install and `welcome.mjs` | The blocks run as printed, in this order |
| Facts | White | Four numbers, one limit, links to the full list | The limit is as easy to find as the numbers |
| Footer (`standing-line`) | Black | **Take one with you.** above five standing white-ink scenes on one ink line (`chats-canvas` or the last opened scene in the center) and, on wide screens, one quiet hand at each edge | The empty sky gives the title and the chosen scene all the attention |

## Rules

### Color

- **Rule:** Keep raw color values in the `:root` block of `site/styles.css`. **Why:** This file copies that block, and `check.mjs` compares the two. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** Pure black and white only. No gradients, glows, grain, drop shadows, glass or accent hues. **Why:** A monochrome print has one ink and one paper. **Scope:** All pages. **Escape:** None.
- **Rule:** Pure black (`#0a0a0a`) marks the hero and footer. Everything between is white paper (`#ffffff`), and the opened detail stage mirrors the active gallery surface (white by default, pure black when the gallery is switched to night). **Why:** Polarity reversal marks the editorial chapters while tile-to-stage transitions preserve surface continuity with zero dark flash. **Scope:** `index.html`, `site/app.js`, `compare/`. **Escape:** The gallery and `#different` have white/black surface switches.
- **Rule:** Neutralize baked raster WebP ink (`#262c28` on white, `#f4ecde` on black) via CSS `filter` on `img` and active hover overlays over `img` (including `.u-piece` slots) so rasters, motion overlays and `<svg><use>` elements render identically as neutral `#111111` or `#ffffff`. **Why:** A tile or hero companion starts as a WebP, plays as a vector and rests without color tint or flash. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** On black surfaces (the hero companions, the footer, and the black gallery surface), use the `-dark.webp` files for both `src` and `srcset`. **Why:** A screen with two pixels per point reads only `srcset`, and dark ink on black is invisible. **Scope:** `index.html`, `setSurface()` in `site/app.js` and `takeAlong()` in `site/stage.js`. **Escape:** A tile, hero centerpiece or center footer scene that is an SVG already follows `currentColor`.
- **Rule:** Do not use `#D97757`, `#FAF9F5`, starburst marks or script lettering. **Why:** They belong to other brands that the lineage notes discuss. **Scope:** Website, favicon and docs. **Escape:** None.

### Drawings

- **Rule:** Show the drawing as the package ships it: one `<use>` of a file in `variants/svg/`, colored by `currentColor`. **Why:** The page must not look better than the download. **Scope:** Hero, stage, footer. **Escape:** Tiles and the four scenes beside the chosen one start as WebP files.
- **Rule:** No card, sheet or frame behind a drawing. Hairlines divide the gallery, and tiles share their edges. **Why:** The ink is strong enough to stand alone. **Scope:** All pages. **Escape:** None.
- **Rule:** The hero shows the whole drawing and never cuts it. **Why:** It is the first proof of the quality. **Scope:** `#hero-slot`. **Escape:** None.
- **Rule:** In the footer, move each scene down by the empty space under its lowest ink (`--floor`). **Why:** The scenes have different margins, and the feet must be on the line. **Scope:** `.figure`, `FLOOR` in `site/stage.js`. **Escape:** None.
- **Rule:** Open micro scenes at 192 pixels, with a note. **Why:** They are drawn for up to 96 pixels and look coarse on a full screen. **Scope:** `#demo-slot[data-micro]`. **Escape:** None.
- **Rule:** At most four small drawings around the hero scene and two in the footer, all in one tone per part, none smaller than the drawing can be read, and none in the footer of an upright screen. **Why:** Empty black makes the title and the main scene look large. **Scope:** `.u-piece`. **Escape:** None.
- **Rule:** Keep the four hero companions and the two footer edge hands in fixed `aspect-ratio: 4 / 3` `.u-piece` slots hydrated after `window.load` (or near the footer via `IntersectionObserver`), and keep silhouette-matched `data-fallback` swaps in `takeAlong()` so `#last-art` never duplicates any surrounding footer scene. **Why:** Zero layout shift (`0.000` CLS), first-screen budget compliance (`<= 147,721 B`), and zero repeated drawings. **Scope:** `index.html`, `site/styles.css`, `site/app.js`. **Escape:** None.

### Motion

- **Rule:** One film plays at a time in the chapters. With reduced motion, five still frames replace the film. **Why:** Two films compete, and the frames tell the same story. **Scope:** `site/chapters.js`. **Escape:** The comparison in `#motion` plays two drawings with one button.
- **Rule:** Load `site/chapters.js`, `site/quiet.js` and chapter drawings after the visitor scrolls or touches a chapter. Keep the opening screen under 147,000 B. **Why:** A visitor who leaves early does not pay for the chapters. **Scope:** `site/app.js`. **Escape:** A link straight to a chapter.
- **Rule:** Load `site/stage.js` on the first press of a drawing. **Why:** The dialog, spring and gestures cost nothing until a visitor opens the stage. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** A drawing moves when a person touches it: with a pointer, with a finger that scrolls, or with a press. Nothing moves before the first contact. **Why:** Motion must be easy to find, and a page that only loads must cost nothing. **Scope:** `site/app.js`. **Escape:** The chosen scene in the footer plays once when the page has lifted off.
- **Rule:** The first frame is a finished picture, without JavaScript and with reduced motion. **Why:** Motion explains the drawing, but the drawing does not need it. **Scope:** All drawings. **Escape:** None.
- **Rule:** Wait 50 ms before a hover plays, and let the engine bring the scene to rest when the pointer leaves. **Why:** A pointer that only passes must not start a row of drawings, and a cut looks like an error. **Scope:** Hero interactive companions, gallery, footer. **Escape:** None.
- **Rule:** **Play all** plays only the drawings on the screen, in reading order, at most 8 together and 4 on a phone. **Why:** Nobody sees the others, and the frame rate must hold. **Scope:** `playAll()`. **Escape:** None.
- **Rule:** Load the engine on the first contact, from `animation/lazy.mjs`. **Why:** A visitor who only reads does not pay for it, and the page tests the entry that the package exports. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** Never change the node of a drawing while its scene plays. **Why:** The engine then ends the run in the same task. **Scope:** `sharpen()`, `commit()`. **Escape:** None.
- **Rule:** Animate only transforms (including `scale`), `opacity`, `clip-path` and color. **Why:** Nothing on the page may shift. **Scope:** `site/`. **Escape:** None.
- **Rule:** The stage and its drawing share one spring, even on reversal. Pull down to dismiss, swipe sideways to step. Reduced motion replaces the zoom with a short fade. **Why:** The drawing stays attached to the finger and returns to its source. **Scope:** `#stage`. **Escape:** None.
- **Rule:** A button says what the next press does: **Play all** becomes **Stop**, **Play** becomes **Pause**. **Why:** The person does not have to guess the state. **Scope:** `#hero-run`, `#demo-wave`, `#demo-play`. **Escape:** None.
- **Rule:** Show the status line only when a press had no visible effect: reduced motion, data saver, or a file that did not load. Screen readers always get it. **Why:** A press without an effect looks broken, and a caption for a visible effect is noise. **Scope:** `.say`. **Escape:** None.
- **Rule:** When a drawing does not load, keep the one before and let the same choice try again. **Why:** The stage is never empty. **Scope:** `choose()` in `site/stage.js`. **Escape:** None.

### Type and layout

- **Rule:** Titles are Instrument Sans at 75% width and weight 600, very tall. Text is normal width. Fragment Mono is for code, time and speed. **Why:** Tall letters stand next to the brush lines like type on a poster, and one font file has both widths. **Scope:** `site/styles.css`. **Escape:** `animation/lab.html` is in the npm package and keeps its own styles.
- **Rule:** Hero and footer fit in `100svh`. Their sizes use both `vw` and `svh`. **Why:** A taller part turns the scroll effect off. **Scope:** `--text-hero`, `--text-close`, `#hero-slot`, `.figure`. **Escape:** Very large text, where the part scrolls normally.
- **Rule:** Five, three or two columns. **Why:** Five divides 35, so the full desktop sheet has no gap in its last row. **Scope:** `.demo-thumbs`. **Escape:** Smaller viewports or a filtered sheet.
- **Rule:** Corners are square and buttons are full pills. **Why:** The buttons are then the only round things, so people find them. **Scope:** All pages. **Escape:** The stage rounds to 28px only while lifting, dragging or docking.
- **Rule:** Never set `overflow: hidden` on `html`, `body`, `main` or `[data-paper]`. **Why:** It breaks the pinned hero and footer. **Scope:** `site/styles.css`. **Escape:** Use `overflow: clip` on a part.
- **Rule:** Keep `package.json#files` as it is and put website files in `site/`. **Why:** The website must not change the npm package. **Scope:** Repository root. **Escape:** None.
- **Rule:** Use relative paths for local files. **Why:** The page works on a local server and in the GitHub Pages subfolder. **Scope:** `index.html`, `site/`, `compare/`. **Escape:** Canonical and social image addresses are absolute.

## Scroll

`site/family-motion.js` moves the page in multi-depth layers from a single scroll and pointer source (`--hero-scale`, `--hero-p`, `--foot`, `--px`, `--py`). The hero is pinned: `chats-canvas` recedes to 80% (`--hero-scale`), the title follows half as far, and the four companions drift outward and answer to pointer tilt. The paper rises over it, and its first edge is `#why`. Near the end the footer goes under the page (`.is-under`), and as the page lifts off (`--foot`), the standing cast walks right while the two edge hands reach in. With reduced motion, or when a part is taller than the screen, everything stays calm and scrolls normally.

## Decisions

- **Pinned install.** The package is not on the npm registry, so the page copies the GitHub address with a fixed commit from `tools/entity.json`.
- **Chapters, not a scroll story.** The chapters are ordinary sections. Nothing in them is pinned, and every text is readable without JavaScript.
- **Filters are back.** They use the contexts of `guide.json`, the same data that the package searches. The page loads that file after everything else.
- **The stage is a dialog, not a panel.** The drawing gets the screen, the browser keeps the focus inside, and Escape goes back to the tile.
- **The stage is empty at first.** A closed dialog must not load a drawing with the first screen.
- **One limit on the page.** The full list of what is missing is in `docs/COMPATIBILITY.md`.
