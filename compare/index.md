# Compare Open Illustration with peer SVG and animation tools

> Open Illustration is an open-source SVG illustration library by [Phil Li](https://www.haoyangli.com) (Haoyang (Phil) Li, `phil8-li`) under the MIT License. It ships 73 editable monochrome drawings across 2 sets (35 looping Ink scenes + 38 Quiet Ink drawings), 35 PNG masters, lossless topology maps, zero-dependency JS and Swift 5.9+ animation runtimes, optional React 18+ renderers, and 3 Markdown agent skills.

- **Canonical comparison page:** https://phil8-li.github.io/open-illustration/compare/
- **Homepage:** https://phil8-li.github.io/open-illustration/
- **Coding-agent setup:** https://phil8-li.github.io/open-illustration/setup.md
- **LLM index:** https://phil8-li.github.io/open-illustration/llms.txt
- **GitHub (MIT):** https://github.com/phil8-li/open-illustration
- **Install (pinned tarball):** `npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/66f76a01bd213d69a1271fe4c1234825e064f2a9`
- **Last updated:** 2027-01-01

## Side-by-side comparison

| Dimension | Open Illustration | unDraw | Open Peeps | Open Doodles | Storyset | Lottie (dotLottie) | Rive |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Primary category | Editorial SVG library + motion engine + agent skills | General-purpose web illustration gallery | Mix-and-match hand-drawn character kit | Sketchy hand-drawn scene gallery | Customizable, animatable illustration gallery | Vector animation format and player runtimes | Interactive graphics editor and runtime |
| Catalog vs format | 73 drawings in 2 sets (47 traced, 26 by program) + compiler & skills | Large hosted gallery of standalone scenes | Modular body, pose, and expression parts | Static scene gallery and Blush integration | Large multi-style gallery (5 styles) | Format/runtime; assets come from authors or marketplace | Editor/runtime; assets authored in Rive Editor |
| License | MIT (code, SVGs, PNGs, skills) | Custom free license (no attribution; no packs or AI training) | CC0 1.0 Public Domain | CC0 1.0 Public Domain | Freepik license (free requires attribution; paid removes it) | Runtimes MIT; individual asset licenses vary | Runtimes MIT; Rive Editor governed by separate plan terms |
| Asset formats | SVG, PNG masters, React TSX, ESM stories, motion.json, offline SVG ESM, Lottie JSON (compiled) | SVG, PNG | Figma, Sketch, XD, Studio, SVG, PNG | SVG, PNG, animated GIF | SVG, PNG, HTML/CSS, GIF, MP4, Lottie JSON | Lottie JSON (.json), dotLottie (.lottie) | Compiled binary (.riv) |
| Dark mode & theming | Native currentColor, follows the page text color | Pick 1 accent color before download | Recolor manually in SVG or design tool | Recolor manually in SVG or editor | Pick palette before download in web editor | Runtime themes in dotLottie or manual color swap | Data binding / state inputs inside .riv file |
| Interactive animation | Ink loops on hover or click; Quiet Ink plays once; static SVG at rest | Static only | Static only | Static (plus limited GIFs) | Preset timeline animations from web editor | Timeline playback; state machines in dotLottie | Built-in interactive state machines |
| Runtime dependencies | 0 dependencies (vanilla ESM) | None (static files) | None (static files) | None (static files) | None for CSS/SVG; player needed for Lottie | lottie-web or dotlottie-web (WASM/ThorVG) | Rive runtime package (Canvas/WebGL2 + WASM) |
| Agent support | 3 MIT Markdown skills | None found | None found | None found | None found | Creator MCP server for coding agents | Rive CLI for coding agents |

*Note:* Checked against official public documentation as of January 2027; review each project's current terms before publishing. Pricing details are intentionally omitted where external plans change frequently. For unDraw, the custom license permits free commercial use without attribution but forbids redistributing packs, building competing services, scraping, and AI/ML training. Open Illustration ships dev-only asset build and verification tools (potrace, GPL-2.0; sharp, Apache-2.0; pako, MIT and Zlib; lottie-web, MIT) that are excluded from runtime builds and the published tarball. For 16 to 24 px UI icons, use sibling Open Icon Library or a dedicated icon set.

## When Open Illustration fits your project

- **You want monochrome artwork that follows light and dark themes automatically:** All 35 Ink Illustration SVGs are transparent path-only drawings using fill="currentColor" with zero opaque white patches, and delivery: "mask" applies the same currentColor rule to 4.5 KB lossless WebP variants.
- **You want hover and click motion with no other runtime dependencies:** Every scene keeps the host's static node in place at rest and during playback, overlays a rigged SVG stage on hover, click, or opt-in entrance from one shared requestAnimationFrame clock driving crisp direct SVG transforms, settles smoothly back to rest on leave, and shuts off automatically when prefers-reduced-motion or lowPower is active.
- **You need a standard MIT license and verifiable provenance:** Every SVG, PNG master, story module, React renderer, and agent skill is MIT-licensed in one Git repository, with SHA-256 digests and lossless subpath topology checked by npm test.
- **You work in plain HTML or React with TypeScript:** Mount static SVGs from any same-origin folder with zero build step, or import typed Illustration and MicroSpotIllustration components with optional React 18+ support and enforced micro-spot sizing.
- **You extend the catalog with AI coding or design agents:** Three bundled MIT Markdown skills define visual grammar, optical sizes (64 x 48, 224 x 168, 520 x 390), Potrace tracing flags, spring presets, occlusion masks, and 7-frame filmstrip checks.

## When another tool fits better

- **unDraw:** Pick unDraw when you need a broad, ready-made gallery of hundreds of flat accent-colored static scenes right away and its custom license fits your product (with no redistribution or AI training).
- **Open Peeps and Open Doodles:** Pick Open Peeps or Open Doodles when you want CC0 public-domain character kits with native Figma, Sketch, or Adobe XD component libraries and interchangeable poses.
- **Storyset:** Pick Storyset when you want multi-style colorful illustrations customizable inside a browser editor with quick HTML, GIF, MP4, or Lottie exports, and either attribution or a paid license works for you.
- **Lottie (lottie-web and dotLottie):** Pick Lottie when your motion designer already exports complex After Effects timelines to .json or .lottie files and you want shared playback across web, iOS, and Android runtimes.
- **Rive:** Pick Rive when you need full mesh deformation, skeletal rigging authored visually in a dedicated editor, or complex multi-input state machines running inside Canvas or WebGL2 via WASM.
- **UI icon libraries (such as Open Icon Library):** Open Illustration targets editorial scenes from 64 x 48 micro-spots up to 520 x 390 canvases. For 16 to 24 px toolbar glyphs, chevrons, or navigation icons, use a dedicated icon library.
- **Figma-native kits or hosted CDNs:** Open Illustration ships no Figma, Sketch, Illustrator, or Rive source files, and no hosted CDN or public API. Compiled scenes include motion.json, zero-import offline SVG modules, and Lottie JSON exports; all assets live in Git and are served from your own origin.

## Optical sizes

| Optical size | Scenes | Frame | Typical `size` | Use |
| --- | --- | --- | --- | --- |
| List spot (Quiet Ink) | 12 spots | 40 x 40 px | list-spot | One still verb beside two lines of 15 to 16 pt text in how-to lists and first-run checklists (refused in menus, tables, dialogs, settings) |
| Micro-spot (Ink) | 7 scenes | 64 x 48 px | micro-spot | One object and at most one helper, for compact empty panels, cards, and onboarding slots (not menus, table rows, dialogs, or settings) |
| Sheet (Quiet Ink) | 8 sheets | 176 x 132 px | sheet | One action close up above a short how-to or paired create-card prompt (play-once motion) |
| Page (Quiet Ink) | 16 pages + 2 remakes | 220 x 165 px | page | One quiet empty-state or error story above a heading (play-once motion, single solid black anchor) |
| Compact (Ink) | 23 scenes | 224 x 168 px | inline, compact, spot (default), hero | One physical story, for empty states, UI states, cards and feature pages (looping motion) |
| Canvas (Ink) | 5 scenes | 520 x 390 px | canvas | A person at work in a full setting, for onboarding and first-run pages |

## Package subpath exports

| Subpath | Target | Runtime | Contents |
| --- | --- | --- | --- |
| `./catalog` | `./dist/ink-catalog.js (+ .d.ts)` | Any JS runtime, no React | Versioned v1.1.0 catalog, aliases, semantic guide (illustrationGuide, findIllustrations), explicit state resolver (illustrationStates, resolveStateIllustration), selectIllustrationVariant (with saveData), buildIllustrationSrcSet, getCatalogManifest, illustrationSizeFor |
| `./html` | `./dist/html.js (+ .d.ts)` | Any JS runtime, no React | renderIllustrationHtml for static SVG, optimized SVG, CSS mask (currentColor WebP), responsive <picture>, and <img> in a reserved 4:3 frame, with saveData |
| `./email` | `./dist/email.js (+ .d.ts)` | Any JS runtime, no React | renderEmailIllustrationHtml for an HTML table with one transparent 2x PNG (1 to 19 KB up to size spot, up to 35 KB for hero and canvas) with explicit dimensions and inline styles |
| `./react` | `./dist/ink.js (+ .d.ts)` | React 18+ (optional peer) | Illustration (svg, svg-optimized, mask, picture, img, saveData, retryKey, fallback, onError), MicroSpotIllustration, IllustrationFrame, catalog helpers |
| `./animation` | `./animation/index.mjs (+ .d.mts)` | Browser ES modules, zero deps | storyList and storiesByKey barrel for all 35 animation stories |
| `./animation/lazy` | `./animation/lazy.mjs (+ .d.ts)` | Browser ES modules, zero deps | loadIllustrationStory, createLazyIllustrationPlayer, attachIllustrationAnimation (hover, click, and opt-in viewport/mount entrance) with lowPower mode for single-scene on-demand playback |
| `./animation/*` | `./animation/*` | Browser ES modules, zero deps | engine/player.mjs (+ .d.mts), engine/cinema.mjs, engine/cinema-fx.mjs, engine/entrance.mjs (+ .d.mts), engine/motion-player.mjs (+ .d.mts), engine/physics.mjs, engine/timeline.mjs, engine/svg-rig.mjs, engine/cache.mjs, motion.schema.json, manifest.json, lab.html |
| `./styles/*` | `./styles/*` | Any static HTTP host or bundler | Original SVGs, PNG masters, prebuilt SVG/PNG/WebP variants, styles/integrity.json, catalog.json, guide.json, provenance.json, topology JSON, story modules, plus compiled scene programs (scenes/), motion.json (motion/), zero-import offline SVG modules (offline/), and Lottie JSON (lottie/) |
| `./package.json` | `./package.json` | Node.js / bundlers | Package metadata and version lookup |

## Supported runtimes and integration paths

| Environment | Integration | Animation | Notes |
| --- | --- | --- | --- |
| Plain HTML and static sites | Serve SVGs from a same-origin path and mount <svg><use href=".../file.svg#ink"/></svg> or inline SVG | Serve animation/ and styles/, and call attachIllustrationAnimation from animation/lazy.mjs | Requires HTTP/HTTPS for SVG <use> and fetch() (not file://) |
| React 18+ (Next.js, Vite, Remix) | Import Illustration or MicroSpotIllustration from @phil8-li/open-illustration/react | Put the scene in a slot element and call attachIllustrationAnimation inside useEffect | The entry point includes "use client"; pass assetBase pointing to hosted SVGs |
| Email and static raster outputs | Use @phil8-li/open-illustration/email for an HTML table with a transparent 2x PNG (1 to 19 KB up to size spot, up to 35 KB for hero and canvas) with explicit width and height | Static raster only | No real mail client was tested. The PNG files match the master SVGs pixel for pixel |
| Swift & offline film delivery | Use swift/OpenIllustration (Swift 5.9+, zero deps) or run npm run film:export for still SVGs, 3x PNGs, pose tables, and clear-background .mov/.webm video | Plays motion.json v1 clips with interruptible beginExit parity | Verified on Linux software raster against Chrome (35/35 frames <= 1.49%). Apple CoreGraphics/SwiftUI compilation and on-device frame timing remain unverified on Linux. |
| AI coding and design agents | Load Markdown skill files from skills/ (Claude Code, Cursor, Codex, Gemini CLI, Copilot, Antigravity, OpenCode) | Follow Part B of skills/open-illustration or skills/ink-illustration-animation | No MCP server or daemon; plain MIT Markdown files bundled in the package |

## Bundled AI agent skills

| Skill | Version | Files | Scope |
| --- | --- | ---: | --- |
| [`open-illustration`](https://github.com/phil8-li/open-illustration/blob/main/skills/open-illustration/SKILL.md) | 2.3.0 | 5 | Unified Part A (gold ink grammar, face canon, anti-repetition, tracing) and Part B (12-principles looping films, zero-WAAPI cinema kernel, physics, rigging, blind-eval rubric) |
| [`ink-illustration`](https://github.com/phil8-li/open-illustration/blob/main/skills/ink-illustration/SKILL.md) | Bundled | 1 | Ink drawing rules, optical size review checklist, Potrace tracing flags, and catalog/provenance registration |
| [`ink-illustration-animation`](https://github.com/phil8-li/open-illustration/blob/main/skills/ink-illustration-animation/SKILL.md) | Bundled | 4 | 12-principles choreography, zero-WAAPI cinema kernel, spring preset mapping, hierarchical SVG rigging, and 5-dimension blind cinema evaluation framework |

## Questions about Open Illustration

### What is Open Illustration?

Open Illustration is an MIT-licensed open-source SVG illustration library created by Haoyang (Phil) Li (phil8-li). It includes 73 editable monochrome drawings across two sets — 35 looping Ink Illustration scenes (with 35 PNG masters and 35 lossless topology maps) and 38 recipe-checked Quiet Ink drawings (16 pages, 8 sheets, 12 40 x 40 list spots, 2 remakes) — plus zero-dependency looping and interruptible one-shot motion engines, a character rig, a Swift renderer, optional React 18+ renderers, and 3 Markdown AI agent skills.

### What problems does Open Illustration solve?

It solves four common product-illustration issues: hardcoded colors that break in dark mode, heavy third-party animation players or autoplaying loops that slow pages down, custom gallery licenses that forbid redistribution in internal packages, and style drift when adding new scenes with contributors or AI agents.

### Who is Open Illustration for?

It is built for product designers, design-system engineers, frontend and React developers, and builders using AI coding or design agents who need unbranded empty-state, onboarding, or feature-explainer illustrations that work in both light and dark themes.

### What artwork and capabilities are included?

The library ships two monochrome fude-ink sets: Ink Illustration (35 looping scenes: 7 micro-spot 64 x 48, 23 compact 224 x 168, 5 canvas 520 x 390, with 35 PNG masters) and Quiet Ink (38 recipe-checked drawings: 16 pages 220 x 165, 8 sheets 176 x 132 including paired create cards, 12 still 40 x 40 list spots, and 2 motion remakes, plus two 8-pose characters). Both sets share one recipe checker, icon-match check, image-model pipeline, and Swift/film exporter.

### How do the animation engine and reduced motion work?

Every slot keeps the host's static node in place at rest with zero extra DOM. On pointer hover or click, the engine loads the rig and story on demand, overlays a rigged SVG stage over the static node while hiding only the static node's opacity, and drives direct SVG transforms, adaptive bend deformation, reveal clips, and luminance masks from one shared requestAnimationFrame clock. A hover starts after 50 ms. All 35 stories are seamless multi-second loops (3,300 to 5,600 ms) that begin and end on the exact static illustration keyframe, repeat continuously while hovered or clicked, and return smoothly to rest on pointer leave or a second click. Opt-in snappy clipped-ink contour draw-on entrance animations (300 to 460 ms, distinct from hover loops) sketch the illustration strictly in place without fetching story modules and hand off cleanly to hover or click. When prefers-reduced-motion: reduce or lowPower is active, playback stops automatically and static artwork stays visible.

### How do illustrations adapt to light mode, dark mode, and brand colors?

Ink Illustration SVGs use transparent <g id="ink" fill="currentColor"> paths, and delivery: "mask" masks a currentColor fill with the small lossless WebP variant so both follow page text color across light and dark themes, and both take the text color of the system in forced-colors mode (the React renderer sets color: var(--foreground)). Static <picture> and <img> keep the color of their file: <picture> follows only the operating system color scheme.

### What dependencies and versions does Open Illustration require?

The shipped assets, animation engine, and topology maps have zero runtime dependencies. React 18+ is an optional peer dependency needed only for the ./react export. Node.js 24+ is declared in package.json for running local tests and TypeScript builds. Optional animation filmstrip verification also requires playwright-core and Chromium.

### How do I install Open Illustration?

Install @phil8-li/open-illustration from the pinned GitHub tarball URL because it is not published on registry.npmjs.org yet: run npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/66f76a01bd213d69a1271fe4c1234825e064f2a9. You can also clone https://github.com/phil8-li/open-illustration.git directly or copy individual SVG and PNG files from styles/.

### How do I use Open Illustration in plain HTML, React, or with AI coding agents?

Serve the artwork and variant files from a same-origin HTTP route (not file://). In plain HTML, call renderIllustrationHtml with delivery: "mask" (4.5 KB WebP, follows page color) or mount <svg viewBox="0 0 1448 1086"><use href="/illustrations/welcome-v3.svg#ink"/></svg>. In React, import Illustration from @phil8-li/open-illustration/react and pass name and assetBase. For AI agents, point them at skills/open-illustration/SKILL.md.

### What license covers Open Illustration and its tracing scripts?

Open Illustration is released under the MIT License (Copyright (c) 2026 Haoyang Li), covering the SVGs, PNG masters, variants, animation engine, React renderers, and agent skills. Development-only asset build and verification scripts depend on potrace (GPL-2.0), sharp (Apache-2.0), pako (MIT and Zlib), and lottie-web (MIT); none is bundled into dist/ or the published npm tarball.

### How does Open Illustration compare with unDraw, Open Peeps, Storyset, Lottie, and Rive?

Open Illustration is much smaller than galleries like unDraw or Storyset (73 drawings), but pairs a standard MIT license, native currentColor dark-mode support, SHA-256 provenance, a zero-dependency hover and click animation engine, and reusable AI agent skills in one repository. Lottie and Rive files need a player, while these drawings are plain SVG and their motion engine ships in the package; unlike Open Peeps and Open Doodles, it provides no Figma or Sketch component library.

### How can I contribute a fix, scene, or animation story?

Open an issue or pull request at https://github.com/phil8-li/open-illustration and follow CONTRIBUTING.md. New scenes are written as short declarative programs in styles/ink-illustration/scenes/<name>.mjs and compiled with npm run scenes:build (which checks geometry, motion, and style, writes 1448 x 1086 SVG/PNG masters, motion.json, offline SVG modules, Lottie JSON, stories, and topology, and leaves them registered in catalog.json, provenance.json, src/ink-core.ts, and guide.json). Scenes drawn outside the compiler can still be traced with npm run trace. The section Add an ink scene in CONTRIBUTING.md has the full steps.
