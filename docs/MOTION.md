# Motion

A scene plays on top of the picture that your page already shows. The picture stays in your DOM the whole time, so a framework that owns it can change or remove it whenever it wants.

## Play one scene

The [README](../README.md#play-a-scene-on-hover) has the short version and the files to copy.

- `slot` is the element that directly holds the picture. The picture is its first element child: an `<svg>`, `<picture>`, `<img>`, or an element with a CSS mask. A `<figure>` with one of these and a caption also works; only the drawing moves.
- `host` is the element that reacts to the pointer, for example the card. It can be the slot.
- `baseUrl` is where you serve this package's `styles/` folder. The player fetches the master SVG and, for ink scenes, a topology file from there, so it needs the same origin or CORS.
- If the slot has no picture, nothing is attached and `detach.player` is missing.

In React, put the slot around the illustration and attach in an effect:

```jsx
import { useEffect, useRef } from "react";
import { Illustration } from "@phil8-li/open-illustration/react";
import { attachIllustrationAnimation } from "@phil8-li/open-illustration/animation/lazy";

// A bundler needs one written-out import for each scene that the card can show.
const stories = {
  welcome: () => import("@phil8-li/open-illustration/styles/command-space-ink/animation/stories/welcome.mjs"),
  chats: () => import("@phil8-li/open-illustration/styles/command-space-ink/animation/stories/chats.mjs"),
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
| `storyLoader` | dynamic `import()` of a file in this package | `(key, path) => module`. A bundler needs it: it cannot see a path that is computed at run time |
| `playbackRate` | `1` | Only `attachIllustrationAnimation`; players have `setPlaybackRate()` |
| `clickToReplay` | `false` | Only `attachIllustrationAnimation`: a click plays the scene again |

`lowPower` is asked before every play, before any download, and when a hidden tab with a paused scene comes back. An explicit `seekKey(key, ms)` ignores it, because tools use it to show one frame. Reduced motion is stricter, see [below](#when-it-plays-and-what-it-costs). A function that throws counts as `false`. The library reads no battery API and has no timer for this: pass your own function if your app knows more.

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
- **If you remove or replace the picture, or change its URL, the run ends in the same task.** Your new content stays. The player never puts an old node back.
- If you replace the picture at rest with another file of **the same scene**, for example another size or tone, the next play lies over the new one. You do not need to attach again.
- **If the picture shows another scene, detach and attach again with the new key.** The player cannot see which scene a picture shows, so it plays the story of the key that you gave.
- Two players on one slot are allowed. A new run ends the run of the other player first. If a callback of that run takes the picture away or starts one more run, the new run does not start, and `playSlot` gives `null`. If it puts another picture there, the new run plays on that one.

## When it plays, and what it costs

A mouse or pen that rests on the host for 50 ms starts the scene. Touch does not. A scene that holds its last pose goes back 1.4 times faster when the pointer leaves, and turns around if the pointer returns.

| Moment | What loads or runs |
| --- | --- |
| Page load | The life cycle code only |
| The pointer enters | The rig and the motion maths, during the 50 ms delay |
| The first play | The story, the topology file and the master SVG |
| Playing | One `requestAnimationFrame` loop, one `ResizeObserver` and one `MutationObserver` per run |
| Rest, held pose, hidden tab, off screen | No frames and no timers |

With `prefers-reduced-motion: reduce` nothing loads and nothing plays. A running scene ends when the setting changes. An explicit seek depends on the player: `seekKey(key, ms)` of `LazyIllustrationPlayer`, so also of `attachIllustrationAnimation`, gives `null` and shows no frame. `seekKey(key, ms)` of `IllustrationMotionPlayer` still shows the frame that you ask for, without motion.

A scene that a hidden tab paused goes on when the tab comes back. If reduced motion or `lowPower` was switched on in the meantime, it ends instead.

If a file does not load, the picture stays, one error is logged, and the next play tries again. A browser can remember a JavaScript file that failed until the page loads again (seen in Chromium 153, not in Chrome 159 and 160). There the picture stays until that load. If a story, a cleanup or a callback of `onTime`, `onHeld` or `onDone` throws, the error is logged, that run ends and its picture comes back. The other scenes go on.

The player keeps at most 64 loaded SVG files, 64 topology files and 64 stories of each `storyLoader`, and drops the one that it used longest ago.

## Limits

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
| `./animation` | `storyList`, `storiesByKey` (also the default export). It loads all 28 stories, 191 KB gzipped, so use it for tools and not on a page |

| Method of a player | What it does |
| --- | --- |
| `bindHost(host, slot, key)` | Plays the scene on hover. Returns a function that removes the binding |
| `playSlot(slot, options)` | Plays now. Gives the run, or `null` when nothing plays. Options: `restart`, `releaseAfterHold`, `seekMs`, `intent` |
| `seekKey(key, ms)` | Shows one frame, for tools. `"rest"` or `null` shows the picture again |
| `stopSlot(slot)`, `stopAll()` | End runs now |
| `setEnabled(flag)`, `setPlaybackRate(rate)` | For all scenes of this player |
| `getStats()` | `activeRuns`, `pendingBuilds`, `boundSlots`, `destroyed` |
| `destroy()`, `dispose()` | Ends everything and removes every listener. Both do the same |

`LazyIllustrationPlayer` adds `ensureStoryLoaded(key)`. In your own story, `ctx` is an `IllustrationRun`; its members and the types `RunStage`, `RunState`, `RunEase` and `RunTracks` are in `animation/engine/player.d.mts`. Types of `./animation/lazy`: `IllustrationRun`, `IllustrationStory`, `PlayerOptions`, `PlaySlotOptions`, `PlayerStats`, `LazyPlayerOptions`, `AttachAnimationOptions`, `DetachAnimation`, `StoryLoader`.

`./animation/engine/svg-rig.mjs`, `physics.mjs` and `timeline.mjs` are tools for people who write a story. They have no type declarations. [The engine contract](../animation/engine/README.md) has the format of a story and the craft rules.

## Check it

```sh
node --test test/stage.test.mjs test/lifecycle.test.mjs   # DOM contract, faults, 2,000 random interleavings
node scripts/verify-browser-cdp.mjs --only stage           # Chromium: boxes, pixels, names, theme, host changes
```

The browser check needs Chrome or Chromium; set `CHROME_PATH` if it is not in a usual place. [Compatibility](COMPATIBILITY.md) says where the stage was tested.
