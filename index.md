# Open Illustration

> Open Illustration by Haoyang (Phil) Li: 35 MIT-licensed editable SVG scenes, 30 PNG masters, a zero-dependency animation engine, React renderers, and 3 skills.

Open-source (MIT) illustration library by Haoyang (Phil) Li (phil8-li) containing 35 editable SVG scenes across Command Space Ink (30 transparent currentColor fude-ink scenes with 30 PNG masters and lossless topology maps), Command Space Filled (4 archived theme-aware color compositions), and Interface studies (1 mobile banner study), plus a zero-dependency single-clock hover animation engine, optional React 18+ renderers, and 3 reusable AI agent skills.

- **Canonical website:** https://phil8-li.github.io/open-illustration/
- **Source repository (MIT):** https://github.com/phil8-li/open-illustration
- **Package name:** `@phil8-li/open-illustration` (v0.2.0; installed from pinned GitHub tarball, not yet published on npmjs.org)
- **Owner:** [Phil Li](https://www.haoyangli.com) (Haoyang (Phil) Li, `phil8-li`)
- **Compare tools and FAQ:** [https://phil8-li.github.io/open-illustration/compare/](https://phil8-li.github.io/open-illustration/compare/) ([Markdown](https://phil8-li.github.io/open-illustration/compare/index.md))
- **Coding-agent setup guide:** [https://phil8-li.github.io/open-illustration/setup.md](https://phil8-li.github.io/open-illustration/setup.md)
- **LLM index:** [https://phil8-li.github.io/open-illustration/llms.txt](https://phil8-li.github.io/open-illustration/llms.txt)
- **Animation lab:** [https://phil8-li.github.io/open-illustration/animation/lab.html](https://phil8-li.github.io/open-illustration/animation/lab.html)
- **Last updated:** 2026-12-25

## Three families on one single-clock engine

Every scene mounts unmodified static SVG markup at rest, waits 50 ms on pointer hover, and drives transforms and reveal clips from one authoritative timeline that restores exact rest on leave.

| Family | Status | Count | Formats | Canvas | Color model |
| --- | --- | --- | --- | --- | --- |
| Command Space Ink | Active | 30 scenes | 5 micro-spot, 20 compact, 5 canvas | 1448 x 1086 (4:3) | Transparent <g id="ink" fill="currentColor"> |
| Command Space Filled | Archived | 4 scenes | welcome, first-project, artifacts, team | 400 x 300 (4:3) | CSS Color 5 oklch derived from --workspace-theme-color |
| Interface studies | Active | 1 scene | banner-in-context | 1600 x 900 (16:9) | Fixed light mobile surface (#F5F5F7), no embedded text |

## Verified repository counts

- **35** editable scenes with animated stories (30 Ink, 4 Filled archive, 1 Interface study)
- **30** matching 1448 x 1086 PNG masters with SHA-256 provenance
- **30** lossless ink topology maps (3,858 subpaths, 1,186 islands)
- **118** animation beats across 1,080 to 1,760 ms (32 Rung 1, 3 Rung 2; 24 held, 11 one-shot)
- **3** MIT agent skills across 9 Markdown files
- **0** runtime dependencies in the engine (optional `react >= 18`, `node >= 24` for build and test)

## Complete 35-illustration catalog

| ID | Key | Format | Title | Description | Rung | Holds | Duration | Beats |
| --- | --- | --- | --- | --- | :---: | :---: | ---: | ---: |
| A20 | `ink/add-note-micro` | micro-spot | Make the first mark | A short pencil makes the first stroke on a note page. | R1 | Yes | 1220 ms | 3 |
| A19 | `ink/first-project-micro` | micro-spot | A home for the first page | A hand places the first page into a project folder. | R1 | Yes | 1080 ms | 4 |
| A28 | `ink/loading-micro` | micro-spot | A moment to wait | A simple sand timer with a falling sand drop above a small mound. | R1 | No | 1080 ms | 3 |
| A29 | `ink/load-error-micro` | micro-spot | One wheel off | A small tilted cart rests on one wheel beside an exposed axle and a loose wheel. | R1 | No | 1120 ms | 3 |
| A30 | `ink/offline-micro` | micro-spot | A loose line | Two small tin cans face across a snapped line with open space in the middle. | R1 | No | 1120 ms | 3 |
| A01 | `ink/artifacts` | compact | Give an idea a shape | A helpful paperclip holds project work steady. | R1 | Yes | 1160 ms | 4 |
| A02 | `ink/memory` | compact | Keep what matters | A person deliberately marks a useful place in a notebook. | R1 | Yes | 1140 ms | 4 |
| A03 | `ink/team` | compact | Invite someone to join | Two people exchange a project invitation. | R1 | Yes | 1280 ms | 4 |
| A04 | `ink/welcome` | compact | A place to begin | A person enters through an open door held by a pencil. | R1 | Yes | 1680 ms | 3 |
| A05 | `ink/context` | compact | Bring context together | Hands gather relevant pages into one clip. | R1 | Yes | 1760 ms | 3 |
| A06 | `ink/first-project` | compact | Start a small place | A person opens a project folder for its first contribution. | R1 | Yes | 1440 ms | 4 |
| A07 | `ink/share` | compact | Choose what to share | A hand selects one page to display while the notebook stays closed. | R2 | Yes | 1560 ms | 4 |
| A08 | `ink/collaboration` | compact | Different things, useful together | A paperclip and a pencil hold one piece of work together. | R1 | No | 1660 ms | 4 |
| A09 | `ink/sign-in` | compact | Unlock your work | A hand turns a key in the lock on personal work. | R2 | Yes | 1420 ms | 4 |
| A10 | `ink/notifications` | compact | Pick up an update | A hand lifts a project update from an inbox beside a bell. | R1 | Yes | 1240 ms | 3 |
| A11 | `ink/chats` | compact | Start a conversation | Two hands bring speech bubbles together in conversation. | R1 | No | 1680 ms | 4 |
| A12 | `ink/recents` | compact | Pick up where you left off | A hand returns to a bookmarked project folder. | R1 | Yes | 1520 ms | 3 |
| A13 | `ink/automations` | compact | Choose when work happens | A hand places a project task on a calendar beside a clock. | R1 | Yes | 1600 ms | 3 |
| A21 | `ink/note-taking` | compact | Catch the thought | A clip-top pen finishes a quick shorthand stroke on an open spiral steno notepad with staggered index tabs. | R1 | No | 1260 ms | 4 |
| A22 | `ink/document-writing` | compact | Shape the draft | A focused writer guides an oversized split-nib fountain pen across a tall standing manuscript page. | R2 | Yes | 1520 ms | 3 |
| A23 | `ink/legal-work` | compact | Weigh the terms | A hand-drawn balance scale weighs two folded legal folios beside a closed ribbed-spine law volume. | R1 | No | 1640 ms | 3 |
| A24 | `ink/loading` | compact | Give it a moment | Sand falls through the neck of a wooden timer onto a small mound. | R1 | No | 1240 ms | 3 |
| A25 | `ink/load-error` | compact | A wheel came loose | A loose wheel stands beside a handcart with an exposed axle. | R1 | No | 1480 ms | 3 |
| A26 | `ink/offline` | compact | The line came loose | A string has slipped off one of two tin-can telephones and rests slack between them. | R1 | No | 1560 ms | 3 |
| A27 | `ink/empty` | compact | Room for the first thing | An open hamper stands empty with its lid resting against the side. | R1 | No | 1240 ms | 3 |
| A14 | `ink/welcome-canvas` | canvas | Room for your work | A person opens a workroom with project pages, references and conversations ready to continue. | R1 | Yes | 1760 ms | 3 |
| A15 | `ink/chats-canvas` | canvas | Talk through the work | People discuss a project with references and shared conversation in view. | R1 | Yes | 1660 ms | 3 |
| A16 | `ink/notifications-canvas` | canvas | From update to understanding | A person reviews a project update alongside the work it refers to. | R1 | Yes | 1640 ms | 4 |
| A17 | `ink/recents-canvas` | canvas | Return to a project | A person reopens a bookmarked project and lays out its working pages. | R1 | Yes | 1720 ms | 4 |
| A18 | `ink/automations-canvas` | canvas | Give work a schedule | A person arranges recurring work around a calendar and its results. | R1 | Yes | 1700 ms | 4 |
| F01 | `filled/welcome` | filled | Welcome | Two hands unfold a shared working plane with a first contribution card. | R1 | Yes | 1680 ms | 3 |
| F02 | `filled/first-project` | filled | First project | An offering hand sets a contribution card onto an open folded plane. | R1 | Yes | 1480 ms | 3 |
| F03 | `filled/artifacts` | filled | Artifacts | A gathering hand lifts a drafted sheet from a receiving folio pocket. | R1 | Yes | 1520 ms | 3 |
| F04 | `filled/team` | filled | Team | Two hands open a shared brochure with three cascaded workspace panels. | R1 | Yes | 1580 ms | 3 |
| S01 | `study/banner-in-context` | study | Banner in context | An in-app banner resting above the first feed item on a phone screen. | R1 | Yes | 1420 ms | 3 |

## Three agent skills for adding matching scenes

Reusable MIT-licensed Markdown skills ship inside the package so design and coding agents follow the same visual grammar, rigging checks, and provenance rules when authoring new artwork.

- **[`open-illustration`](https://github.com/phil8-li/open-illustration/blob/main/skills/open-illustration/SKILL.md)** (v1.1.0, 5 files, MIT): Unified Part A (visual grammar, face canon, anti-repetition, tracing) and Part B (motion tiers, physics, rigging, blind-eval rubric).
- **[`command-space-illustrations`](https://github.com/phil8-li/open-illustration/blob/main/skills/command-space-illustrations/SKILL.md)** (1 file, MIT): Command Space Ink rules, optical size review checklist, Potrace tracing flags, and catalog/provenance registration.
- **[`command-space-illustration-animation`](https://github.com/phil8-li/open-illustration/blob/main/skills/command-space-illustration-animation/SKILL.md)** (3 files, MIT): 12-principles choreography, spring preset mapping, hierarchical SVG rigging, and 7-frame filmstrip verification.

The Command Space name and marks identify the source project. Skill references discuss established editorial illustration and animation lineage for structural study only, with no third-party endorsement.

## Install or run locally

Install `@phil8-li/open-illustration` from the pinned GitHub tarball (not published on npmjs.org yet; pinned to commit `3ae2d56` on `main`):

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/3ae2d56418d1cb18940a6e5e345baa75c9c731ab
```

Render an ink illustration in React (serve the SVGs from a same-origin URL and pass `assetBase`):

```tsx
import { Illustration } from "@phil8-li/open-illustration/react";

<Illustration name="welcome" assetBase="/illustrations" />
```

Render an archived filled color composition in React (set `--workspace-theme-color` on an ancestor):

```tsx
import { LegacyIllustration } from "@phil8-li/open-illustration/react/filled";

<LegacyIllustration name="welcome" size="spot" />
```

Clone and run locally:

```sh
git clone https://github.com/phil8-li/open-illustration.git
cd open-illustration && npm ci && npm test
python3 -m http.server 8095 --bind 127.0.0.1
```

Open `http://localhost:8095/` for the interactive specimen sheet and `/animation/lab.html` for the 35-scene filmstrip harness. For step-by-step agent instructions, see [setup.md](https://phil8-li.github.io/open-illustration/setup.md).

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

Copyright (c) 2026 Haoyang Li. The Command Space name and marks identify the source project.
