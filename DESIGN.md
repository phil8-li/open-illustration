---
version: alpha
name: Open Illustration
hero_archetype: door-ajar
footer_archetype: far-side-of-the-door
closing_device: "The door frame of the hero from its far side, at wall size: one white brush stroke around a deep amber opening, with the chosen drawing whole beside the copy button"
ground_temp: neutral
description: "One door, seen from both sides. A small door on black opens the page, white chapters explain the library, and the same door frame at wall size closes it. The light comes only from the doorway. Tokens below mirror the :root block of site/styles.css."
colors:
  light: "#ffd08a"
  amber: "#7d4a17"
  paper: "#ffffff"
  paper-soft: "#f5f5f5"
  ink: "#0e1a20"
  ink-2: "rgba(14, 26, 32, 0.72)"
  ink-3: "rgba(14, 26, 32, 0.66)"
  rule: "rgba(14, 26, 32, 0.08)"
  rule-strong: "rgba(14, 26, 32, 0.14)"
  stage: "#080808"
  stage-raised: "#161616"
  on-stage: "#fafafa"
  on-stage-2: "rgba(255, 255, 255, 0.76)"
  on-stage-3: "rgba(255, 255, 255, 0.6)"
  stage-rule: "rgba(255, 255, 255, 0.1)"
  stage-rule-strong: "rgba(255, 255, 255, 0.24)"
  focus: "#1d4ed8"
  focus-on-stage: "#fafafa"
typography:
  font-sans: '"Instrument Sans", ui-sans-serif, system-ui, sans-serif'
  font-mono: '"Fragment Mono", ui-monospace, monospace'
  text-hero: "clamp(2.5rem, 5.6vw, 5.25rem)"
  text-close: "clamp(2.75rem, 8vw, 8rem)"
  text-section: "clamp(2rem, 4.5vw, 3.75rem)"
  text-value: "clamp(1.75rem, 3.2vw, 2.75rem)"
  text-lead: "1.125rem"
  text-body: "1rem"
  text-meta: "0.875rem"
spacing:
  w-thought: "800px"
  w-rows: "980px"
  w-proof: "1040px"
  w-wide: "1200px"
  gutter: "clamp(20px, 5vw, 64px)"
  chapter: "clamp(80px, 10vw, 144px)"
  thought-gap: "clamp(32px, 4vw, 56px)"
  nav-h: "max(56px, 3.5rem)"
rounded:
  radius-control: "10px"
  radius-code: "12px"
  radius-stage: "clamp(14px, 1.8vw, 24px)"
motion:
  ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
  ease-in-out: "cubic-bezier(0.65, 0, 0.35, 1)"
---

# Open Illustration design system

The page is one walk through a door. It opens on a person at a lit threshold, turns to white paper for the facts, and ends on the far side of the same door. The drawings are the product, so every picture on the page is a file of the package, and every movement of the ink comes from the engine that the package ships.

## The page

Every chapter is one centered thought with one wider proof under it.

| Part | Ground | What it shows | Why |
| --- | --- | --- | --- |
| Hero (`door-ajar`) | Black | The `welcome` scene in white ink with no sheet behind it. Warm light comes through the door, touches the pencil and leaves the frame along the floor | The promise is a place to begin, and the drawing shows one |
| Main action | Black | **Play the scene** plays one turn of the `welcome` story and stops | The visitor sees the engine, not a video |
| Story | White | One drawing in one place: on paper, on charcoal, in an empty page | Only the ground changes, so the visitor sees that the ink follows the text color |
| Demo | Soft | Four page states, one large scene, Play, Copy SVG, then all 35 scenes | A person with an error page finds the drawing for it first |
| Start | White | The pinned install, `welcome.mjs`, and the command that makes the page | The blocks run as printed, in this order |
| Facts | Soft | Four numbers, one limit, links to the full list | The limit is as easy to find as the numbers |
| Last frame (`far-side-of-the-door`) | Black | The door frame of `welcome`, mirrored and about 13 times larger than in the hero. The chosen scene stands whole beside **Copy** | The hero shows the way in. The last frame is the view after you walked through |

## Rules

### Color

- **Rule:** Keep raw color values in the `:root` block of `site/styles.css`. **Why:** This file copies that block, and `check.mjs` compares the two. **Scope:** `site/styles.css`. **Escape:** None.
- **Rule:** On white and soft chapters, links, buttons and labels are ink. `--light` and `--amber` appear only in the hero and the last frame. **Why:** There is one lamp on the page, and it is behind the door. **Scope:** All pages. **Escape:** None.
- **Rule:** Black appears in the hero, the last frame and the charcoal state of the story. **Why:** White ink needs it there. **Scope:** `index.html`. **Escape:** None.
- **Rule:** Do not use `#D97757`, `#FAF9F5`, starburst marks or script lettering. **Why:** They belong to other brands that the lineage notes discuss. **Scope:** Website, favicon and docs. **Escape:** None.

### Drawings

- **Rule:** Show the drawing as the package ships it: one `<use>` of a file in `variants/svg/`, colored by `currentColor`. **Why:** The page must not look better than the download. **Scope:** Hero, story, demo, last frame. **Escape:** The 30 thumbnails use the small WebP variants, and the last frame shows only the door frame of the file.
- **Rule:** The light, the shadow and the dark fills are a separate layer behind the ink. Do not draw them into the ink file. **Why:** The copied SVG must have one color. **Scope:** `.beam`. **Escape:** None.
- **Rule:** The dark fills fit the still drawing, so hide them while the story plays. **Why:** The engine moves only the ink. **Scope:** `.beam .fills`. **Escape:** None.
- **Rule:** The first frame is a finished picture, without JavaScript and with reduced motion. **Why:** Motion explains the drawing, but the drawing does not need it. **Scope:** Hero, story, demo, last frame. **Escape:** None.
- **Rule:** No sheet, card or frame behind a drawing in the hero or the last frame. **Why:** The drawing is a place there, not a picture of one. **Scope:** `#hero-stage`, `#footer-stage`. **Escape:** None.
- **Rule:** In the story, the drawing has the same file, size and position in all three states. **Why:** If it moves, the wipe looks like a new slide. **Scope:** `.ground`. **Escape:** None.

### Motion

- **Rule:** Play a scene once and only on a press. No loops, no autoplay, no floating. **Why:** The visitor starts each movement and can see its end. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** Load the engine on the first press, from `animation/lazy.mjs`. **Why:** A visitor who only reads does not pay for it, and the page tests the entry that the package exports. **Scope:** `site/app.js`. **Escape:** None.
- **Rule:** Say what happened in the status line: playing, finished, reduced motion, data saver, or not loaded. **Why:** A press without an effect looks broken. **Scope:** `#hero-status`, `#demo-status`. **Escape:** None.
- **Rule:** When a drawing does not load, keep the one before and let the same choice try again. **Why:** The preview is never empty. **Scope:** `choose()` in `site/app.js`. **Escape:** None.

### Type and layout

- **Rule:** Instrument Sans at its normal width for all text, with weight 500 for the promise and the closing line, and Fragment Mono for code. **Why:** The page speaks in sentences, not in posters. **Scope:** `site/styles.css`. **Escape:** `animation/lab.html` is in the npm package and keeps its own styles.
- **Rule:** Size the hero in `cqw` and `cqh`, with both limits, and place its light in the units of the drawing. **Why:** The door must fit a short screen, and the light must stay in the opening at every size. **Scope:** `.threshold`, `.beam`, `.far-side`. **Escape:** None.
- **Rule:** Keep `package.json#files` as it is and put website files in `site/`. **Why:** The website must not change the npm package. **Scope:** Repository root. **Escape:** None.
- **Rule:** Use relative paths for local files. **Why:** The page works on a local server and in the GitHub Pages subfolder. **Scope:** `index.html`, `site/`, `compare/`. **Escape:** Canonical and social image addresses are absolute.

## Shared parts

The part of `site/styles.css` above the `Scene` comment, and all of `site/family-motion.js`, are the same in the nine open-source projects by the same author. Change only `--light` and add `--amber` here. Put everything that is special to this page below the `Scene` comment.

## Decisions

- **Pinned install.** The package is not on the npm registry, so the page copies the GitHub address with a fixed commit from `tools/entity.json`.
- **Bigger fonts, fewer files.** The two fonts are 82 KB, more than the old subsets. They bring the width axis for the titles, and the page no longer loads a serif or a second sans.
- **Fewer sections.** The three-size section, the story inspector, the filters, the skill cards and the checksum line are gone from the page. The sizes, skills and exports are in `compare/` and `setup.md`, and the frame-by-frame view is in the animation lab.
- **The demo opens on Loading, the last frame on Welcome.** The demo answers a question about states. The last frame returns to the door of the hero until the visitor chooses another scene.
- **One limit on the page.** The full list of what is missing is in `docs/COMPATIBILITY.md`.
