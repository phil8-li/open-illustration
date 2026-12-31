# Open Illustration

> Open Illustration by Haoyang (Phil) Li: 35 MIT-licensed editable SVG scenes, 35 PNG masters, a zero-dependency animation engine, React renderers, and 3 skills.

Open-source (MIT) illustration library by Haoyang (Phil) Li (phil8-li) containing 35 editable Ink Illustration scenes: transparent currentColor fude-ink SVGs in three optical sizes (7 micro-spot, 23 compact, 5 canvas) with 35 PNG masters and lossless topology maps, plus a zero-dependency single-clock hover and click animation engine, optional React 18+ renderers, and 3 reusable AI agent skills.

- **Canonical website:** https://phil8-li.github.io/open-illustration/
- **Source repository (MIT):** https://github.com/phil8-li/open-illustration
- **Package name:** `@phil8-li/open-illustration` (v0.2.0; installed from pinned GitHub tarball, not yet published on npmjs.org)
- **Owner:** [Phil Li](https://www.haoyangli.com) (Haoyang (Phil) Li, `phil8-li`)
- **Compare tools and FAQ:** [https://phil8-li.github.io/open-illustration/compare/](https://phil8-li.github.io/open-illustration/compare/) ([Markdown](https://phil8-li.github.io/open-illustration/compare/index.md))
- **Coding-agent setup guide:** [https://phil8-li.github.io/open-illustration/setup.md](https://phil8-li.github.io/open-illustration/setup.md)
- **LLM index:** [https://phil8-li.github.io/open-illustration/llms.txt](https://phil8-li.github.io/open-illustration/llms.txt)
- **Animation lab:** [https://phil8-li.github.io/open-illustration/animation/lab.html](https://phil8-li.github.io/open-illustration/animation/lab.html)
- **Last updated:** 2026-12-29

## One ink style in three optical sizes

Ink Illustration is one drawing system. The brush stays bold at every size, and the amount of detail follows the space. Every scene rests as an unmodified static SVG, plays on hover or click from one timeline, and returns to exact rest. The source canvas is always 1448 x 1086 (4:3), and the color is `currentColor`.

| Optical size | Scenes | Frame | Typical `size` | Use |
| --- | --- | --- | --- | --- |
| Micro-spot | 7 scenes | 64 x 48 px | micro-spot | One object and at most one helper, for compact empty panels, cards, and onboarding slots (not menus, table rows, dialogs, or settings) |
| Compact | 23 scenes | 224 x 168 px | inline, compact, spot (default), hero | One physical story, for empty states, UI states, cards and feature pages |
| Canvas | 5 scenes | 520 x 390 px | canvas | A person at work in a full setting, for onboarding and first-run pages |

## Verified repository counts

- **35** editable scenes with animated stories (7 micro-spot, 23 compact, 5 canvas)
- **35** matching 1448 x 1086 PNG masters with SHA-256 provenance
- **35** lossless ink topology maps (4,205 subpaths, 1,233 islands)
- **228** animation beats across 3,300 to 5,600 ms (8 Rung 1, 27 Rung 2; 35 seamless looping)
- **3** MIT agent skills across 10 Markdown files
- **0** runtime dependencies in the engine (optional `react >= 18`, `node >= 24` for build and test)

## Complete 35-illustration catalog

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

## Three agent skills for adding matching scenes

Reusable MIT-licensed Markdown skills ship inside the package so design and coding agents follow the same visual grammar, rigging checks, and provenance rules when authoring new artwork.

- **[`open-illustration`](https://github.com/phil8-li/open-illustration/blob/main/skills/open-illustration/SKILL.md)** (v2.2.0, 5 files, MIT): Unified Part A (gold ink grammar, face canon, anti-repetition, tracing) and Part B (12-principles looping films, zero-WAAPI cinema kernel, physics, rigging, blind-eval rubric).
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
