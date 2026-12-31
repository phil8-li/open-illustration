# Motion

A scene plays on top of the picture that your page already shows. The picture stays in your DOM the whole time, so a framework that owns it can change or remove it whenever it wants.

## Play one scene

The [README](../README.md#play-a-scene-on-hover-and-click) has the short version and the files to copy.

- `slot` is the element that directly holds the picture. The picture is its first element child: an `<svg>`, `<picture>`, `<img>`, or an element with a CSS mask. A `<figure>` with one of these and a caption also works; only the drawing moves.
- `host` is the element that reacts to the pointer, for example the card. It can be the slot.
- `baseUrl` is where you serve this package's `styles/` folder. The player fetches the master SVG and a topology file from there, so it needs the same origin or CORS. One case needs [no master](#when-the-master-is-already-in-the-page).
- If the slot has no picture, nothing is attached and `detach.player` is missing.

In React, put the slot around the illustration and attach in an effect:

```jsx
import { useEffect, useRef } from "react";
import { Illustration } from "@phil8-li/open-illustration/react";
import { attachIllustrationAnimation } from "@phil8-li/open-illustration/animation/lazy";

// A bundler needs one written-out import for each scene that the card can show.
const stories = {
  welcome: () => import("@phil8-li/open-illustration/styles/ink-illustration/animation/stories/welcome.mjs"),
  chats: () => import("@phil8-li/open-illustration/styles/ink-illustration/animation/stories/chats.mjs"),
};

export function SceneCard({ name }) {
  const host = useRef(null);
  const slot = useRef(null);
  useEffect(
    () => attachIllustrationAnimation(host.current, slot.current, `ink/${name}`, { baseUrl: "/open-illustration", storyLoader: stories[name] }),
    [name]
  );
  return <div ref={host}><div ref={slot}><Illustration name={name} delivery="mask" /></div></div>;
}
```

**Keep `name` in the list of the effect.** The binding belongs to one scene. If only the picture changes, the next hover plays the old scene over the new drawing.

With TypeScript, add `declare module "@phil8-li/open-illustration/styles/*";` to a `.d.ts` file, because the story modules have no types.

To share one player between many scenes, use `createLazyIllustrationPlayer(options)` and `player.bindHost(host, slot, key)`. `IllustrationMotionPlayer` in `./animation/engine/player.mjs` takes stories that you already imported.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `baseUrl` | `"."` | Where `styles/` is served |
| `pauseOffscreen` | `true` | End a run when its slot leaves the screen |
| `respectVisibility` | `true` | Pause while the tab is hidden |
| `lowPower` | `navigator.connection?.saveData === true` | `true` or a function that returns `true`: no download and no playback |
| `onRun` | `null` | `(run) => void`: called when a scene or entrance run starts, before its first frame |
| `storyLoader` | dynamic `import()` of a file in this package | `(key, path) => module`. A bundler needs it: it cannot see a path that is computed at run time |
| `playbackRate` | `1` | Only `attachIllustrationAnimation`; players have `setPlaybackRate()` |
| `clickToReplay` | `true` | Only `attachIllustrationAnimation`: a click on the host starts and stops the scene, see [below](#click-and-loop). `bindHost` has `playOnClick` for the same |
| `entrance` | `false` | Opt-in ink draw-on (`true` / `"viewport"`, `"mount"`, or `{ mode, duration, delay, replay }`). Loads `entrance.mjs` only when enabled |

`lowPower` is asked before every play, before any download, and when a hidden tab with a paused scene comes back. An explicit `seekKey(key, ms)` ignores it, because tools use it to show one frame. Reduced motion is stricter, see [below](#reduced-motion-and-faults). A function that throws counts as `false`. The library reads no battery API and has no timer for this: pass your own function if your app knows more.

## What happens to your DOM

While a scene plays, the slot holds two elements: the stage (`data-fx-active="true"`, `aria-hidden="true"`) and your picture. At rest it holds only your picture.

| Yours | During playback | After playback |
| --- | --- | --- |
| The picture | Same parent, box, name, role and events. Inline `opacity: 0`, and `transition: none` if it has a transition | Inline styles as before |
| The slot | Inline `position: relative`, only if it was `static` | Inline styles as before |
| Everything else | Not touched, and nothing moves | Not touched |

- The stage is the first child of the slot. If a rule such as `.slot > * + *` would then move your picture, the stage becomes the last child.
- The stage covers the content box of the picture and follows it when the slot, the picture or its class changes size.
- The stage has the colour of the picture. It follows a theme switch when the picture inherits its colour or uses a variable. For this package's raster files the file name gives the colour.
- If you write `opacity`, `position` or a new colour during playback, your value is used at once and stays afterwards. A class or another attribute that you change on the picture or on the slot counts too.
- **If you remove or replace the picture, or change its URL or the path of an inline `<svg>`, the run ends in the same task.** Your new content stays. The player never puts an old node back.
- If you replace the picture at rest with another file of **the same scene**, for example another size or tone, the next play lies over the new one. You do not need to attach again.
- **If the picture shows another scene, detach and attach again with the new key.** The player cannot see which scene a picture shows, so it plays the story of the key that you gave.
- **Nothing plays over an error.** While the picture has `data-illustration-state="error"`, as the frame of `./react` has for a file that failed, no play starts and no file loads. The binding stays: once a picture is there again, the next play works.
- If the slot is bound to another scene while files load, the old scene does not appear.
- Two players on one slot are allowed. A new run ends the run of the other player first. If a callback of that run takes the picture away or starts one more run, the new run does not start, and `playSlot` gives `null`. If it puts another picture there, the new run plays on that one.

## When it plays, and what it costs

A mouse or pen that rests on the host for 50 ms starts the scene. A click or a tap starts it too. The focus of the keyboard does not: make the host a button, so that Enter is a click. A hover never takes the place of a click or a seek that still loads, so leaving does not stop those. A scene that holds its last pose goes back 1.4 times faster when the pointer leaves, and turns around if the pointer returns.

| Moment | What loads or runs |
| --- | --- |
| Page load | The life cycle code only |
| The pointer enters | The rig and the motion maths, during the 50 ms delay |
| The first play | The story, the topology file and the master SVG, without the master if it is [already in the page](#when-the-master-is-already-in-the-page) |
| Playing | One shared `requestAnimationFrame` clock across all active runs, plus one `ResizeObserver` and one `MutationObserver` per run |
| Rest, held pose, hidden tab, off screen | No frames and no timers |

### Entrance animation (show-up)

When an illustration appears in the page, you can enable a short ink draw-on distinct from the multi-second hover/click film:

```js
attachIllustrationAnimation(host, slot, "ink/welcome", {
  baseUrl: "/open-illustration",
  entrance: "viewport", // true / "viewport" (when visible) or "mount" (immediately)
});
```

- **Draw in place:** `300 ms` for a micro-spot, `380 ms` for compact and `460 ms` for canvas. Up to three passes follow the outline, inner lines and details. The original path clips every pass, so solid shapes fill from their edges without adding ink outside the drawing. From 88% on, only the original fill shows. No slide, tilt, scaling, fade, filter, shadow or bounce.
- **No story download:** the entrance uses the topology and a matching SVG path, reusing the inline drawing when possible. It needs neither a story module nor the manifest.
- **Zero layout shift and fail-open:** the static picture stays in flow; if topology or master assets fail, or `prefers-reduced-motion: reduce` / `lowPower` is active, the static illustration stays visible with no blank frame.
- **Seamless hover/click handoff:** hovering or clicking during an entrance accelerates its finish within 130 ms (`run.accelerateFinish()`) before starting the full looping story, with zero snap.
- **Batch replay:** `replayEntrances(player, slots, { staggerMs, maxConcurrent })` in `./animation/engine/entrance.mjs` starts up to eight entrances, 35 ms apart by default, in reading order.

`duration` still overrides the format. Legacy `direction`, `heroArc`, `shadow`, `anchor`, `hero` and `accents` options are accepted but no longer change playback. `classifyTopology` remains available for callers that group islands. `contourLength` measures the control polygon of a line or Bézier contour without reading layout, and `easeSettle` increases monotonically without overshoot.

### Click and loop

Keep the camera fixed: no zoom, pan, tilt or layer drift. Direct attention with one action at a time. For a reach, let the eyes find the target, then turn the head and chest before the arm extends. Keep feet planted and bend the elbow rather than stretching the ink. Only a blinking eyelid or a flat part seen on a real hinge changes its projection.

Finish the action by about 65% of the loop. Return calmly from 65–88%, then let the last small motion settle to rest from 88–100%. Never cross rest for a bounce, or add a second flourish. `followChain` defaults to `zeta: 0.68` for cloth, paper and hair; `cameraBreath` is a legacy export, not for new stories.

A story with `loop: true` starts and ends at the picture at rest, so it repeats without a cut: the stage stays, and the clock goes on from the start.

| What happens | A loop | A scene that holds its pose | A one-shot |
| --- | --- | --- | --- |
| The pointer rests on the host | Plays until the pointer leaves | Plays, and holds | Plays once |
| The first click or tap | Plays until the next click, also after the pointer left | Plays again, and goes back 700 ms after its pose, or when the pointer leaves | Plays again |
| The next click | Goes to rest | Goes back to rest | Goes to rest |
| The pointer leaves, without a click | Goes to rest | Goes back at 1.4x speed | Ends by itself |

A loop that goes to rest never cuts. In its first 750 ms it plays backwards at 1.4x speed. In its last 900 ms it plays on to its end. Between them it plays on at 2.2x speed, or faster if the way is long, so at normal speed it is at rest within 1.2 seconds. If the pointer comes back in that time, the loop goes on.

- The slot has `data-fx-click-pinned="true"` from the first click until the scene ends, for your styles.
- A click on a link, a button or a field inside the host does not count, and neither does one for which your code called `preventDefault()`.
- A slot that leaves the screen, `stopSlot()`, reduced motion and `detach()` end a clicked scene at once. A hidden tab pauses it.
- `playSlot(slot)` repeats a loop until you stop it. With `releaseAfterHold: true` it plays one turn, and more only while a pointer is on the host.

### Reduced motion and faults

With `prefers-reduced-motion: reduce` nothing loads and nothing plays. A running scene ends when the setting changes. An explicit seek depends on the player: `seekKey(key, ms)` of `LazyIllustrationPlayer`, so also of `attachIllustrationAnimation`, gives `null` and shows no frame. `seekKey(key, ms)` of `IllustrationMotionPlayer` still shows the frame that you ask for, without motion.

A scene that a hidden tab paused goes on when the tab comes back. If reduced motion or `lowPower` was switched on in the meantime, it ends instead.

If a file does not load, the picture stays, one error is logged, and the next play tries again. That is also so when the server answers with a page and status 200 instead of the SVG, and after 30 seconds without an answer. A build that nothing waits for any more, because the pointer left or the host changed the scene, ends without a log. A story `import()` and a `storyLoader` have no time limit: the browser and your function decide. A browser can remember a JavaScript file that failed until the page loads again (seen in Chromium 153, not in Chrome 159 and 160). There the picture stays until that load. If a story, a cleanup or a callback of `onTime`, `onHeld` or `onDone` throws, the error is logged, that run ends and its picture comes back. The other scenes go on.

The player keeps at most 64 loaded SVG files, 64 topology files and 64 stories of each `storyLoader`, and drops the one that it used longest ago.

### When the master is already in the page

An ink scene is built from the path of its master SVG. If your page has that file inline, the player takes the path from there and asks only for the topology file. For `welcome` the first play then loads 31 KB less.

The check looks at the drawing itself. The topology file has a `mark` of the master: the length of its path and two 32-bit hashes. The inline path is used only if all of this is true:

- The picture is an inline `<svg>`, alone, in a `<figure>` or in another element, with exactly one `<path>` and no `<use>`.
- Its `viewBox` is that of the master, and a `data-illustration` or `data-rig-story`, if there is one, names this scene.
- The mark of its path is the mark in the topology file.

Everything else loads the master once, as before: another scene, another version, an edited path, a file from `variants/svg/`, a drawing of your own, and a topology file from before this check. The mark finds changes and mix-ups. It is not a signature.

- No renderer of this package puts the path in the page: `delivery: "svg"` writes a `<use>`, and a script cannot read the file behind it. So this helps only a host that puts `artwork/<file>.svg` inline by itself.
- An inline path that starts like a master but is another one costs time: the player asks for the topology first and for the master after it.

## Limits

- One host with two slots of the same player plays only the slot that was bound last. Give each slot a host or a player of its own.

- The stage follows every 2D transform, `zoom` and perspective of the slot and its parents, and also a transform of the picture itself, for example a card that leans towards the pointer. Three things on the picture itself are not followed: `offset-path`, a `rotate` around another axis than z (write `transform: rotateY(…)` instead), and a `perspective()` together with a `transform-origin` that is not the middle.
- While a slot is seen exactly from its side (`rotateY(90deg)`), a scene that starts there has no size until the slot, the picture or its class changes.
- For an element with a CSS mask, use no padding: a mask covers the padding by default, and the stage covers only the content box.
- An opacity that changes during playback because of a parent or a state, for example `.card:hover img { opacity: 0.8 }`, is not followed until the picture or the slot itself changes.
- A `transform` on the picture itself that **changes during playback**, for example `.card:hover img { scale: 1.05 }`, is not followed. Put it on the slot or the host: the stage then moves with the picture.
- `object-fit` other than `fill` or `contain`, `clip-path`, `filter`, `border-radius` and `mix-blend-mode` on the picture itself are not copied. Put them on the slot.
- A custom property that is set on the picture itself does not reach the stage. Set it on the slot or higher.
- `position: relative` on a static slot makes it the containing block for absolutely positioned elements inside it. If that matters, give the slot a position yourself.
- An image from another package or with a renamed file has no known colour: the stage then inherits the colour of the slot.
- `cloneNode(true)` of the picture during playback copies its inline `opacity: 0`. Remove it from the clone.
- Edges are antialiased again when a stage appears, so thin lines can change a little in tone.

## A stage of your own

`new IllustrationRun(slot, picture, stage, story)` also takes a stage that you built yourself: `{ svg, actors, extras, reveals }`. Such a stage has no `layOver()`, and the engine does not know its size. So it takes the place of the picture in the layout while the run lasts, with the size and the colour that your page gives it. The picture stays in the slot with inline `display: none`, so its accessible name is missing for that time. A stage from `buildStage()` in `./animation/engine/svg-rig.mjs` has `layOver()` and lies over the picture as described above.

## Every name

| Entry | Names |
| --- | --- |
| `./animation/lazy` | `attachIllustrationAnimation`, `createLazyIllustrationPlayer`, `LazyIllustrationPlayer`, `loadIllustrationStory(key, { loader })`, `clearStoryCache(loader?)`, `storyModuleRelativePath(key)` |
| `./animation/engine/player.mjs` | `IllustrationMotionPlayer`, `IllustrationRun`, `prefersReducedMotion()`, `INTENT_MS` (50), `LEAVE_RATE` (1.4) |
| `./animation/engine/entrance.mjs` | `playEntrance`, `bindEntrance`, `replayEntrances`, `buildEntranceStage`, `classifyTopology`, `splitSubpaths`, `contourLength`, `easeSettle`, `FORMAT_DURATIONS` |
| `./animation/engine/motion-player.mjs` | `playMotion`, `poseAt` (zero-import on-demand player for `motion.json` v1 stories; `<= 4,000 B` gzipped, loaded only when a compiled story runs) |
| `./animation/engine/cinema.mjs` | `move`, `drive`, `bend`, `carried`, `restUncut`, `flow`, `flowCubic` (zero-WAAPI direct SVG transform & adaptive bend kernel) |
| `./animation/engine/cinema-fx.mjs` | `blink`, `eyeDart`, `followChain`, `particles`, `smear`, `inkStroke`, `mountContactShadow`, `breath`, `cameraBreath` |
| `./animation` | `storyList`, `storiesByKey` (also the default export). It loads all stories (currently 35), so use it for tools and not on a page |

| Method of a player | What it does |
| --- | --- |
| `bindHost(host, slot, key, { playOnClick, entrance })` | Plays the scene on hover and on click, and optionally plays the entrance when visible or mounted. `playOnClick: false` leaves the click to you. Returns a function that removes the binding |
| `playEntrance(slot, options)` | Plays the opt-in ink draw-on on a bound slot (`duration`, `delay`, `replay`, `seekMs`). Gives the run, or `null` when nothing starts |
| `toggleClickPlay(slot)` | What a click does, for a button of your own. Gives the run, or `null` when it stops the scene or nothing plays |
| `playSlot(slot, options)` | Plays now. Gives the run, or `null` when nothing plays. Options: `restart`, `releaseAfterHold`, `seekMs`, `intent` |
| `seekKey(key, ms)` | Shows one frame, for tools. `"rest"` or `null` shows the picture again |
| `stopSlot(slot)`, `stopAll()` | End runs now |
| `setEnabled(flag)`, `setPlaybackRate(rate)` | For all scenes of this player |
| `getStats()` | `activeRuns`, `pendingBuilds`, `boundSlots`, `destroyed` |
| `destroy()`, `dispose()` | Ends everything and removes every listener. Both do the same |

`LazyIllustrationPlayer` adds `ensureStoryLoaded(key)`. In your own story, `ctx` is an `IllustrationRun`; its members and the types `RunStage`, `RunState`, `RunEase` and `RunTracks` are in `animation/engine/player.d.mts`. Types of `./animation/lazy`: `IllustrationRun`, `IllustrationStory`, `PlayerOptions`, `PlaySlotOptions`, `BindHostOptions`, `PlayerStats`, `LazyPlayerOptions`, `AttachAnimationOptions`, `DetachAnimation`, `StoryLoader`.

`./animation/engine/svg-rig.mjs`, `physics.mjs` and `timeline.mjs` are tools for people who write a story. They have no type declarations. [The engine contract](../animation/engine/README.md) has the format of a story and the craft rules.

## Check it

```sh
node --test test/stage.test.mjs test/lifecycle.test.mjs   # DOM contract, faults, 2,000 random interleavings
node --test test/reuse.test.mjs                            # which inline pictures save the master
node scripts/verify-browser-cdp.mjs --only stage           # Chromium: boxes, pixels, names, theme, host changes
node scripts/verify-browser-cdp.mjs --only stateTransitions # Chromium: loading, error, offline, empty, success, with faults
```

The browser check needs Chrome or Chromium; set `CHROME_PATH` if it is not in a usual place. [Compatibility](COMPATIBILITY.md) says where the stage was tested.

## Interruptible one-shot films

For a layered one-shot, use the separate `animation/engine/interruptible.mjs` entry. It does not change the built-in hover player. Give it the `motion.json` object and its inline still SVG. The still should have one direct child group with `id="ink"`, or pass that group as the second argument to `mount`.

```js
import { createInterruptibleStory } from '@phil8-li/open-illustration/animation/engine/interruptible.mjs';

const story = createInterruptibleStory(motion);
const run = story.mount(svg);
// On dismissal, request a graceful exit without blocking navigation:
run.exit();
// If a dialog obscures the picture, use run.setCovered(true) instead.
// On unmount call run.detach() to release everything immediately.
```

The mount plays once on first intersection, including when `motion.loop` is true. Leaving the screen, hiding the document or switching on Reduce Motion ends playback immediately and restores the original still. The host signals overlays; a viewport observer cannot see them. With no intersection observer, mounting counts as first sight. With reduced motion active, no layers or frame callbacks are created. In a custom host, pass `{ reducedMotion: true }` to make even explicit `story.pose(ms)` calls return the rest pose.

`story.pose(ms)` is independent of the mount. For an exit, evaluate `const exit = story.beginExit(ms)` once, then sample `exit.pose(elapsed)` through `exit.durationMs`. The clock follows a cubic to the closer resting endpoint with unit initial rate and zero final rate. That keeps the same contacts and, on smooth tracks, the same velocity at handoff. It cannot mend a velocity kink authored in the film. The maximum exit length is `exitMs` (480 by default). `approachScale(startDistance, endDistance, progress)` returns relative size along a log-distance approach.

For a pair of create cards, pass the same `exclusiveGroup` string or symbol to both `createInterruptibleStory` calls. Only the first visible mount plays. The other waits on its still without a frame callback; when the first finishes or disappears, the next visible card can play. Use a different group for each independent pair.

### Authoring and checking

`compile(program, { durationRange })` accepts `[minimum, maximum]` in whole milliseconds for a single scene. Read the set recipe's selected duration profile and convert seconds to milliseconds. Omit the option to keep the original family limits.

Use one actor, up to two responses and a pause: notice, prepare against the action, act, show the result and settle. Put the weight on the last mover. Work backwards from a planted foot or grip. Deform a sheet along its length instead of turning a rigid plate. The [two remake programs](../styles/quiet-ink/scenes/) rebuild via `node scripts/scene-compiler/proofs/quiet-remakes.mjs`; run `npm run motion:strip -- quiet-search` to write 24 frames and a millisecond timing table to `.local/strips/`. Use `--out` to choose another directory.

`checkQuietMotion(motion, { deliveryWidth, contacts, faces, links })` in [quiet-motion-check.mjs](../scripts/scene-compiler/quality/quiet-motion-check.mjs) samples at 60 Hz plus keys and contact boundaries. Supply the displayed width in points. A plant or grip may move at most one point relative to its target. For a face, name its local rectangle and the parts to keep out: `{ part: 'head', box: [left, top, right, bottom], avoid: ['tool'] }`. Contacts use `{kind: 'plant', a: {part: 'foot', at: [x, y]}}` or a second `b` anchor for a grip. Both use world transforms of the authored points; for bending contacts supply `at(ms)` returning the actual bent point.

Independent movers stagger starts and stops by 30–90 ms. For a late impact, specify the cause's contact and release times: `links: [{cause: 'tool', answer: 'sheet', at: 950, until: 2100}]`. This checks the timing of a declared link; judge the physical cause by eye. An entrance alone, static children carried as one, sudden steps and a non-resting seam fail. Watch the strip as well: the step check samples box corners and track changes, not every outline point.

### Preference checks on the two remakes

Two fresh automated viewers per comparison judged clarity, weight and overall preference. These small diagnostic votes do not measure a human preference rate. In round 1, **0/2 preferred each remake overall**. Both viewers liked the weight of the sweeping wrist, but the lifting paper read as wind. Retracing a finished check made no visible difference. In round 2, two new automated viewers per pair saw a stationary page with writing revealed by the beam, and a pencil erasing and redrawing one large check. **2/2 preferred each remake** on clarity, weight and overall. The judge model changed for round 2 (Gemini Pro Next), so the differences do not isolate the effect of the revisions. Both films also ran in a headless browser at authored speed; no person was observed watching them.

## Portable formats (`motion.json`, offline SVG, Lottie, Swift)

Compiled scenes share one layered format, validated against `animation/motion.schema.json` (JSON Schema Draft 2020-12, `additionalProperties: false`, at most `20,000 B` gzipped per scene). Every renderer applies the same paint rule back to front: erase below with `hide` (scaled by the part's own `opacity`), then paint `ink` (clipped by `drawOn` when `< 1`). Parent links carry position and rotation, never opacity. Keyframes are `[ms, value]` or `[ms, value, x1, y1, x2, y2]` where all four Bézier handles lie in `0..1` and describe the segment arriving at that keyframe. At `0` and `durationMs`, browser and offline targets show the unmodified master path so rest is exact.

| Target | Producer / entry | Budget (gzipped) | Notes |
| --- | --- | --- | --- |
| Browser (`motion.json` v1) | `animation/engine/motion-player.mjs` (`playMotion`, `poseAt`) | `<= 4,000 B` player only, plus the separate story payload | Imported only by compiled story modules (`rig: {}`); adds 0 bytes to `./animation/lazy` and existing scenes. Uses nested `userSpaceOnUse` luminance `<mask>` elements prefixed with `stage.uid` and zero WAAPI |
| Offline / zero-network SVG | `styles/ink-illustration/offline/search.mjs` (one module per compiled scene) | `<= 35,000 B` animated SVG | Synchronized SMIL animation with a reduced-motion still. Each module exports `name`, `width`, `height`, `stillSvg`, `animatedSvg`, and `renderOfflineHtml({ idPrefix, ... })` with the same family and `targetWidth` bounds as `./html` |
| Lottie JSON | `styles/ink-illustration/lottie/search.json` (one file per compiled scene) | `<= 20,000 B` JSON | Fixed ink fill. The exporter and recoloring helper are repository tools only. |
| Swift | [SWIFT.md](SWIFT.md) | — | Portable evaluator and software renderer verified against the browser. Core Graphics, SwiftUI and device performance still need platform testing. |

### Lottie required features and tested renderers

Compiled Lottie files (`v: "5.7.4"`) require these player features (`LOTTIE_REQUIRED_FEATURES`):

- `shape-layers` (`ty: 4`), `bezier-paths` (`sh`), `evenodd-fill` (`fl`, `r: 2`)
- `split-position` (`p.s: true`), `cubic-bezier-easing` (`i`/`o` handles)
- `layer-parenting` (`parent` Null layers carrying position/rotation without opacity)
- `precompositions` (`ty: 0`) with `alpha-inverted-matte` (`tt: 2`, `tp` + `ind - 1`) for `hide`
- `alpha-matte` (`tt: 1`, `tp` + `ind - 1`) with stroked `trim-paths` (`tm`, round caps/joins) for `drawOn`
- `animated-path-morph` (`ks.a: 1`) for `bend`

Layer `op` is set to `comp.op + 1` because Lottie layer out-points are exclusive, so seeking directly to `comp.op` renders the end frame. Each `hide` precomposition also includes a transparent (`o: 0`, `nm: "b"`) full-canvas `bounds` rectangle (`[0, 0, W, H]`, placed above Null parent layers) so SVG renderers that emit `<mask>` with default `maskUnits="objectBoundingBox"` do not subpixel-blur non-integer bounding boxes.

Verified in `lottie-web@5.13.0` (MIT, dev-only) using both its `svg` and `canvas` renderers in sandboxed headless Chrome against `scripts/scene-compiler/exporters/reference.mjs` (`672 × 504`, transparent alpha, `<= 1.5%` ink error on every sampled frame) across all 5 compiled scenes (`search` `1.37%`/`1.39%`, `missing-page` `1.38%`/`1.41%`, `all-done` `1.25%`/`1.25%`, `add-link-micro` `1.39%`/`1.49%`, `invite-micro` `1.20%`/`1.25%`). Other Lottie runtimes (`dotlottie-web`, `lottie-ios`, `lottie-android`, ThorVG) have not been tested.
