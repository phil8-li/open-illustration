# Open Illustration

> Open Illustration by Haoyang (Phil) Li: 35 Ink scenes and 38 Quiet Ink drawings, zero-dependency looping and one-shot motion, React, Swift, and 3 skills.

Open-source (MIT) illustration library by Haoyang (Phil) Li (phil8-li) containing 73 editable monochrome fude-ink drawings across two sets: 35 Ink Illustration looping scenes (7 micro-spot, 23 compact, 5 canvas) with 35 PNG masters and lossless topology maps, plus 38 Quiet Ink recipe-checked drawings (16 pages, 8 sheets, 12 40x40 list spots, 2 remakes) with interruptible one-shot motion, a character rig, a Swift renderer, optional React 18+ renderers, and 3 reusable AI agent skills.

- **Canonical website:** https://phil8-li.github.io/open-illustration/
- **Source repository (MIT):** https://github.com/phil8-li/open-illustration
- **Package name:** `@phil8-li/open-illustration` (v0.2.0; installed from pinned GitHub tarball, not yet published on npmjs.org)
- **Owner:** [Phil Li](https://www.haoyangli.com) (Haoyang (Phil) Li, `phil8-li`)
- **Compare tools and FAQ:** [https://phil8-li.github.io/open-illustration/compare/](https://phil8-li.github.io/open-illustration/compare/) ([Markdown](https://phil8-li.github.io/open-illustration/compare/index.md))
- **Interactive Sets Browser:** [https://phil8-li.github.io/open-illustration/sets/](https://phil8-li.github.io/open-illustration/sets/) (browse Ink Illustration and Quiet Ink with alignment guides)
- **Coding-agent setup guide:** [https://phil8-li.github.io/open-illustration/setup.md](https://phil8-li.github.io/open-illustration/setup.md)
- **LLM index:** [https://phil8-li.github.io/open-illustration/llms.txt](https://phil8-li.github.io/open-illustration/llms.txt)
- **Animation lab:** [https://phil8-li.github.io/open-illustration/animation/lab.html](https://phil8-li.github.io/open-illustration/animation/lab.html)
- **Last updated:** 2026-12-31

## Two monochrome sets in six optical sizes

Ink Illustration ships 35 looping scenes across compact, canvas, and micro-spot formats. Quiet Ink adds 38 recipe-checked drawings (16 pages, 8 sheets, 12 still 40 × 40 list spots, and 2 remakes) with one-shot interruptible motion (`animation/engine/interruptible.mjs`), a posed character rig (`animation/engine/character.mjs`), and a zero-dependency Swift 5.9+ renderer. Every SVG rests as static monochrome `currentColor` artwork.

| Optical size | Scenes | Frame | Typical `size` | Use |
| --- | --- | --- | --- | --- |
| List spot (Quiet Ink) | 12 spots | 40 x 40 px | list-spot | One still verb beside two lines of 15 to 16 pt text in how-to lists and first-run checklists (refused in menus, tables, dialogs, settings) |
| Micro-spot (Ink) | 7 scenes | 64 x 48 px | micro-spot | One object and at most one helper, for compact empty panels, cards, and onboarding slots (not menus, table rows, dialogs, or settings) |
| Sheet (Quiet Ink) | 8 sheets | 176 x 132 px | sheet | One action close up above a short how-to or paired create-card prompt (play-once motion) |
| Page (Quiet Ink) | 16 pages + 2 remakes | 220 x 165 px | page | One quiet empty-state or error story above a heading (play-once motion, single solid black anchor) |
| Compact (Ink) | 23 scenes | 224 x 168 px | inline, compact, spot (default), hero | One physical story, for empty states, UI states, cards and feature pages (looping motion) |
| Canvas (Ink) | 5 scenes | 520 x 390 px | canvas | A person at work in a full setting, for onboarding and first-run pages |

## Verified repository counts

- **73** total editable drawings across 2 sets (35 looping Ink scenes + 38 Quiet Ink drawings)
- **35** editable Ink Illustration scenes with animated stories (7 micro-spot, 23 compact, 5 canvas)
- **38** Quiet Ink drawings (16 pages, 8 sheets, 12 still 40×40 list spots, 2 remakes) built from `styles/quiet-ink/recipe.json`
- **35** matching 1448 x 1086 PNG masters with SHA-256 provenance
- **35** lossless ink topology maps (4,205 subpaths, 1,233 islands)
- **228** animation beats across 3,300 to 5,600 ms (8 Rung 1, 27 Rung 2; 35 seamless looping)
- **3** MIT agent skills across 10 Markdown files
- **0** runtime dependencies in the engine (optional `react >= 18`, `node >= 24` for build and test)

## Complete 35-illustration Ink catalog

| ID | Key | Format | Title | Description | Rung | Loop | Duration | Beats |
| --- | --- | --- | --- | --- | :---: | :---: | ---: | ---: |
| A20 | `ink/add-note-micro` | micro-spot | Make the first mark | A short pencil makes the first stroke on a note page. | R2 | Yes | 3900 ms | 7 |
| A19 | `ink/first-project-micro` | micro-spot | A home for the first page | A hand places the first page into a project folder. | R2 | Yes | 4200 ms | 6 |
| A28 | `ink/loading-micro` | micro-spot | A moment to wait | A simple sand timer with a falling sand drop above a small mound. | R2 | Yes | 3800 ms | 6 |
| A29 | `ink/load-error-micro` | micro-spot | One wheel off | A small tilted cart rests on one wheel beside an exposed axle and a loose wheel. | R2 | Yes | 3400 ms | 6 |
| A30 | `ink/offline-micro` | micro-spot | A loose line | Two small tin cans face across a snapped line with open space in the middle. | R2 | Yes | 3600 ms | 7 |
| A34 | `ink/add-link-micro` | micro-spot | Two pages, one link | Two sheets are joined by two links of a chain. | R1 | Yes | 3300 ms | 4 |
| A35 | `ink/invite-micro` | micro-spot | Come on in | A card with two eyes pops out of a wax-sealed invitation envelope. | R1 | Yes | 3300 ms | 5 |
| A01 | `ink/artifacts` | compact | Give an idea a shape | A helpful paperclip holds project work steady. | R2 | Yes | 5000 ms | 7 |
| A02 | `ink/memory` | compact | Keep what matters | A person deliberately marks a useful place in a notebook. | R1 | Yes | 5280 ms | 7 |
| A03 | `ink/team` | compact | Invite someone to join | Two people exchange a project invitation. | R2 | Yes | 5200 ms | 7 |
| A04 | `ink/welcome` | compact | A place to begin | A person enters through an open door held by a pencil. | R1 | Yes | 5200 ms | 8 |
| A05 | `ink/context` | compact | Bring context together | Hands gather relevant pages into one clip. | R2 | Yes | 5200 ms | 6 |
| A06 | `ink/first-project` | compact | Start a small place | A person opens a project folder for its first contribution. | R2 | Yes | 5400 ms | 7 |
| A07 | `ink/share` | compact | Choose what to share | A hand selects one page to display while the notebook stays closed. | R1 | Yes | 4800 ms | 7 |
| A08 | `ink/collaboration` | compact | Different things, useful together | A paperclip and a pencil hold one piece of work together. | R2 | Yes | 5400 ms | 7 |
| A09 | `ink/sign-in` | compact | Unlock your work | A hand turns a key in the lock on personal work. | R2 | Yes | 4400 ms | 6 |
| A10 | `ink/notifications` | compact | Pick up an update | A hand lifts a project update from an inbox beside a bell. | R2 | Yes | 5000 ms | 6 |
| A11 | `ink/chats` | compact | Start a conversation | Two hands bring speech bubbles together in conversation. | R2 | Yes | 4800 ms | 7 |
| A12 | `ink/recents` | compact | Pick up where you left off | A hand returns to a bookmarked project folder. | R2 | Yes | 5000 ms | 6 |
| A13 | `ink/automations` | compact | Choose when work happens | A hand places a project task on a calendar beside a clock. | R2 | Yes | 5200 ms | 6 |
| A21 | `ink/note-taking` | compact | Catch the thought | A clip-top pen finishes a quick shorthand stroke on an open spiral steno notepad with staggered index tabs. | R2 | Yes | 4600 ms | 6 |
| A22 | `ink/document-writing` | compact | Shape the draft | A focused writer guides an oversized split-nib fountain pen across a tall standing manuscript page. | R2 | Yes | 5600 ms | 7 |
| A23 | `ink/legal-work` | compact | Weigh the terms | A hand-drawn balance scale weighs two folded legal folios beside a closed ribbed-spine law volume. | R2 | Yes | 5400 ms | 6 |
| A24 | `ink/loading` | compact | Give it a moment | Sand falls through the neck of a wooden timer onto a small mound. | R2 | Yes | 4400 ms | 6 |
| A25 | `ink/load-error` | compact | A wheel came loose | A loose wheel stands beside a handcart with an exposed axle. | R2 | Yes | 4600 ms | 6 |
| A26 | `ink/offline` | compact | The line came loose | A string has slipped off one of two tin-can telephones and rests slack between them. | R2 | Yes | 4800 ms | 6 |
| A27 | `ink/empty` | compact | Room for the first thing | An open lidded pot stands empty with its lid resting against the side. | R2 | Yes | 4600 ms | 6 |
| A31 | `ink/search` | compact | Shine a light on it | A flashlight finds a page in a small pile of notes. | R1 | Yes | 5200 ms | 5 |
| A32 | `ink/missing-page` | compact | This page is missing | A hand holds up a document page with a jigsaw piece missing from its corner. | R1 | Yes | 4600 ms | 5 |
| A33 | `ink/all-done` | compact | Every box is ticked | A clipboard has all boxes ticked, and the pencil rests. | R1 | Yes | 5200 ms | 6 |
| A14 | `ink/welcome-canvas` | canvas | Room for your work | A person opens a workroom with project pages, references and conversations ready to continue. | R2 | Yes | 5400 ms | 8 |
| A15 | `ink/chats-canvas` | canvas | Talk through the work | People discuss a project with references and shared conversation in view. | R2 | Yes | 5200 ms | 9 |
| A16 | `ink/notifications-canvas` | canvas | From update to understanding | A person reviews a project update alongside the work it refers to. | R2 | Yes | 5000 ms | 8 |
| A17 | `ink/recents-canvas` | canvas | Return to a project | A person reopens a bookmarked project and lays out its working pages. | R2 | Yes | 5600 ms | 8 |
| A18 | `ink/automations-canvas` | canvas | Give work a schedule | A person arranges recurring work around a calendar and its results. | R2 | Yes | 5400 ms | 8 |

## Complete 38-drawing Quiet Ink catalog

| ID | Key | Kind | Title | Description | Motion |
| --- | --- | --- | --- | --- | ---: |
| quiet/empty-board | `empty-board` | page | Empty board | Work gets a place. | 4000 ms one-shot |
| quiet/empty-folder | `empty-folder` | page | Empty folder | Put something here. | 4000 ms one-shot |
| quiet/loading-failed | `loading-failed` | page | Loading failed | Something came off, we can fix it. | 4000 ms one-shot |
| quiet/no-access | `no-access` | page | This one is closed for you | A bound folio book stands shut by a leather strap and heavy padlock. | 3600 ms one-shot |
| quiet/no-conversations | `no-conversations` | page | Someone is listening | An open speech bubble rests quietly beside a solid-black teacup. | 3600 ms one-shot |
| quiet/no-documents | `no-documents` | page | No documents yet | The first mark is easy. | 4000 ms one-shot |
| quiet/no-files | `no-files` | page | They gather here | A single blank sheet glides into an open weighted desk cradle. | 3600 ms one-shot |
| quiet/no-notifications | `no-notifications` | page | Quiet, we will tell you | A silent ceramic bell rests under a draped ribbon beside a still feather. | 3600 ms one-shot |
| quiet/no-open-tasks | `no-open-tasks` | page | No open tasks | Done, you can rest. | 4000 ms one-shot |
| quiet/no-search-result | `no-search-result` | page | No search result | Not under this one. | 4000 ms one-shot |
| quiet/no-team | `no-team` | page | Bring someone in | One heavy hooded coat hangs from the first peg of a three-peg wall rail while two pegs wait empty. | 3600 ms one-shot |
| quiet/nothing-scheduled | `nothing-scheduled` | page | Give it a day | An open desk calendar with six empty circles rests beside a smooth pebble. | 3600 ms one-shot |
| quiet/nothing-shared | `nothing-shared` | page | Better with two | Two wooden stools stand side by side, one holding a heavy folded cushion and one waiting empty. | 3600 ms one-shot |
| quiet/offline | `offline` | page | The line is cut, your work is safe | An unplugged cord and solid black plug droop beside an empty wall outlet. | 4000 ms one-shot |
| quiet/signed-out | `signed-out` | page | Signed out | Your things are behind this door. | 4000 ms one-shot |
| quiet/welcome | `welcome` | page | Welcome, first visit | Come in, it is ready. | 4400 ms one-shot |
| quiet/create-folder | `create-folder` | sheet | Create a folder | Start a folder. | 1100 ms one-shot |
| quiet/create-note | `create-note` | sheet | Create a note | Start a note. | 1100 ms one-shot |
| quiet/invite-by-link | `invite-by-link` | sheet | Invite by link | Pass on a link and someone can come in. | 4000 ms one-shot |
| quiet/keep-a-passage | `keep-a-passage` | sheet | Keep a passage | Keep this passage for later. | 4000 ms one-shot |
| quiet/move-a-card | `move-a-card` | sheet | Move a card | A card can go to another column. | 4000 ms one-shot |
| quiet/speak-to-write | `speak-to-write` | sheet | Speak to write | A desk microphone leans toward an open sheet as a brushed line appears on the page. | 3200 ms one-shot |
| quiet/turn-on-notifications | `turn-on-notifications` | sheet | Turn on notifications | A hand pinches the top loop of a small bell and wakes it with one gentle tilt. | 3200 ms one-shot |
| quiet/work-together | `work-together` | sheet | Work together on one page | Two hands with pens write together on one tilted sheet of paper. | 3600 ms one-shot |
| quiet/quiet-all-done | `quiet-all-done` | remake | Last check (remake) | The list is complete. | 5500 ms one-shot |
| quiet/quiet-search | `quiet-search` | remake | Shine here (remake) | The search found this page. | 4000 ms one-shot |
| quiet/ask | `ask` | spot | Ask | Ask. | Still (40×40) |
| quiet/assign | `assign` | spot | Assign | Give it to someone. | Still (40×40) |
| quiet/comment | `comment` | spot | Comment | Leave a short reply. | Still (40×40) |
| quiet/file-away | `file-away` | spot | File away | File it away. | Still (40×40) |
| quiet/invite | `invite` | spot | Invite | Bring someone in. | Still (40×40) |
| quiet/mention | `mention` | spot | Mention | Call someone by name. | Still (40×40) |
| quiet/record | `record` | spot | Record | Capture a voice note. | Still (40×40) |
| quiet/schedule | `schedule` | spot | Schedule | Give it a day. | Still (40×40) |
| quiet/search | `search` | spot | Search | Look for something. | Still (40×40) |
| quiet/share | `share` | spot | Share | Send it out. | Still (40×40) |
| quiet/undo | `undo` | spot | Undo | Take it back. | Still (40×40) |
| quiet/write | `write` | spot | Write | Write. | Still (40×40) |

## Three agent skills for adding matching scenes

Reusable MIT-licensed Markdown skills ship inside the package so design and coding agents follow the same visual grammar, rigging checks, and provenance rules when authoring new artwork.

- **[`open-illustration`](https://github.com/phil8-li/open-illustration/blob/main/skills/open-illustration/SKILL.md)** (v2.3.0, 5 files, MIT): Unified Part A (gold ink grammar, face canon, anti-repetition, tracing) and Part B (12-principles looping films, zero-WAAPI cinema kernel, physics, rigging, blind-eval rubric).
- **[`ink-illustration`](https://github.com/phil8-li/open-illustration/blob/main/skills/ink-illustration/SKILL.md)** (1 file, MIT): Ink drawing rules, optical size review checklist, Potrace tracing flags, and catalog/provenance registration.
- **[`ink-illustration-animation`](https://github.com/phil8-li/open-illustration/blob/main/skills/ink-illustration-animation/SKILL.md)** (4 files, MIT): 12-principles choreography, zero-WAAPI cinema kernel, spring preset mapping, hierarchical SVG rigging, and 5-dimension blind cinema evaluation framework.

Skill references discuss established editorial illustration and animation lineage for structural study only, with no third-party endorsement.

## Install or run locally

Install `@phil8-li/open-illustration` from the pinned GitHub tarball (not published on npmjs.org yet; pinned to commit `6d60102` on `main`):

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/6d601026ffc275440cdce964081dff77e70a93e8
```

Render an ink illustration in React (serve the SVGs from a same-origin URL and pass `assetBase`):

```tsx
import { Illustration } from "@phil8-li/open-illustration/react";

<Illustration name="welcome" assetBase="/illustrations" />
```

Clone and run locally:

```sh
git clone https://github.com/phil8-li/open-illustration.git
cd open-illustration && npm ci && npm test
python3 -m http.server 8095 --bind 127.0.0.1
```

Open `http://localhost:8095/` for this website and `/animation/lab.html` for the 35-scene filmstrip harness. For step-by-step agent instructions, see [setup.md](https://phil8-li.github.io/open-illustration/setup.md).

## Contribute

- [Report an issue](https://github.com/phil8-li/open-illustration/issues/new)
- [Read CONTRIBUTING.md](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md)
- [Browse GitHub Issues](https://github.com/phil8-li/open-illustration/issues)

## Related repositories and links

- [Open Design System](https://phil8-li.github.io/open-design-system/): Consumes artwork from Open Illustration for design-system surfaces
- [Open Icon Library](https://phil8-li.github.io/open-icon-library/): Sibling repository for 16 to 24 px interface glyphs
- [Open Note Editor](https://phil8-li.github.io/open-note-editor/): Sibling repository for calm exact-text rich-text note editing
- [Compare Open Illustration with peer tools](https://phil8-li.github.io/open-illustration/compare/)
- [Coding-agent setup guide (setup.md)](https://phil8-li.github.io/open-illustration/setup.md)
- [LLM index (llms.txt)](https://phil8-li.github.io/open-illustration/llms.txt)
- [License (MIT)](https://phil8-li.github.io/open-illustration/LICENSE)

Copyright (c) 2026 Haoyang Li.
