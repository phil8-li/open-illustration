# Performance: what was measured, and the budgets

**These are numbers from one development machine, not a promise for a device or a network.** The machine was busy, so read the times as rough and the bytes and counts as exact. Bytes are gzipped for text files and as stored for pictures.

| | |
| --- | --- |
| Commits | Before: `9844aca`. After: `2965b57`; the picture proof and the picture build ran at `aec3ad0`, and their code did not change after it |
| Machine | Apple M5 Pro, 15 cores, 48 GB, macOS 27.2.1 |
| Programs | Node.js 24.24.0, headless Chromium (shell 1243, no graphics card), TypeScript 5.9.3, React 19.2.4, esbuild 0.28.1 |
| Versions that make the pictures | `sharp` 0.35.5 with libvips 8.18.7, librsvg 2.63.2 and libwebp 1.6.0; `pako` 2.1.0. The package itself has no dependencies |
| Warm-up | 10 frames before each frame time and 10 rounds before each script time. None for bytes, for counts and for the picture proof and build: each run is a new process |
| Percentiles | Median, and p95 where there are 20 samples or more. No p99, because no row has 100 samples |
| Not measured | Energy, peak memory, a phone, a slow network |

## What a visitor downloads

| Input | Before | After | Budget |
| --- | --- | --- | --- |
| One scene (`welcome`, 224 px), default `svg` | 31,320 | 31,320 | Same |
| … `svg-optimized` | 12,019 | 12,019 | Same |
| … `picture`, 1x / 2x | 4,500 / 6,866 | 4,500 / 6,866 | Same |
| … `mask`, 1x / 2x | Not there | 4,500 / 6,866 | 4,600 / 7,000 |
| … `mask` in React with the package code, without React | Not there | 13,044 | 13,200 |
| `./animation/lazy` on page load | 27,257 | 12,020 | 14,000 |
| First hover, `ink/welcome` | 48,317 | 66,470 | 67,000 |
| Page load and first hover together | 75,574 | 78,490 | Before + 3,000 |
| Website, first screen, desktop and phone | 211,031 | 114,595 | 147,721 |

n = 1 for each, because a byte count does not vary. The default stays `svg`: a smaller default points to files that hosts of 0.1 may not have copied. The rig moved from page load to the first hover, so a page where nobody hovers loads 15,237 bytes less, and a page with a hover loads 2,916 bytes more. Of the website's gain, 26,912 bytes come from its redesign and 69,524 from smaller fonts and later loading.

### With the master already in the page

Measured after the table above, with Node.js 24.23.0 and Chrome 159.0.8154.112 on Linux, one new page for each row. The scene is `ink/welcome` at 224 px. Bytes are the gzipped size of each file that the first hover asks for. The second hover asks for nothing.

| Picture in the slot | Requests for the master | Requests on the first hover | Bytes on the first hover |
| --- | --- | --- | --- |
| `mask`, `picture`, `svg` (`<use>`) | 1 | 5 | 66,508 |
| The master, inline | 0 | 4 | 35,188 |
| Inline, but optimized, with one digit changed, or of another scene | 1 | 5 | 66,508 |

`./animation/lazy` is 12,051 bytes, so page load and first hover together are 78,559 bytes, 69 more than in the table above and 15 under the budget. The check of the drawing and the handling of wrong answers add 525 bytes to the rig, and topology files without spaces save 487 for this scene. [Motion](MOTION.md#when-the-master-is-already-in-the-page) says when an inline picture counts as the master.

## What an import costs

| Entry | Before | After | Budget | Minified alone, after |
| --- | --- | --- | --- | --- |
| `./html` | 5,664 | 6,359 | 6,500 | 4,363 |
| `./email` | 7,021 | 7,682 | 7,700 | 3,929 |
| `./react`, without React | 7,568 | 8,544 | 8,600 | 4,479 |
| `./catalog` | 4,171 | 8,747 | 9,000 | 6,364, or 3,037 for `selectIllustrationVariant` only |
| `./animation/lazy` | 27,257 | 12,020 | 14,000 | 6,925 |

`test/size.test.mjs` fails when an entry is more than 3% larger, and most limits are lower. Run it with `node --test test/size.test.mjs`. The last column is esbuild with one import and code splitting.

## What happens in the page

| Metric | Input | Before | After | Budget |
| --- | --- | --- | --- | --- |
| Text below the card moves on hover | 224 px scene in a 600 px card, once | 286 px | 0 px | 0 |
| Layout shift score on hover | Same, once | 0.0154 | 0 | 0 |
| Frames at rest, held, off screen, hidden or removed | 2 s each, once | 0 | 0 | 0 |
| After 2,000 times attach, play and detach | Once, 36 s | Not run | 0 nodes, 0 listeners, heap +154 KB | 0, 0, 1 MB |

Times, before and after in turns, three times each, so that the load hits both sides alike. Each cell has the three medians, then the three p95 values:

| Metric | n in each run | Before: median / p95, ms | After: median / p95, ms | Budget |
| --- | --- | --- | --- | --- |
| Time between frames, 1 scene | 79 | 16.7, 16.7, 16.7 / 16.8, 16.7, 16.8 | 16.7, 16.7, 16.7 / 16.7, 16.8, 16.7 | None |
| Time between frames, 10 scenes | 79 | 16.7, 16.7, 16.7 / 16.7, 16.7, 16.8 | 16.7, 16.7, 16.7 / 16.8, 16.8, 16.8 | None |
| Time between frames, 100 scenes | 79 | 83.3, 66.7, 66.7 / 100.0, 83.4, 99.9 | 83.3, 66.7, 66.7 / 116.7, 116.7, 83.5 | None |
| Script time for one frame, 100 scenes | 60 | 1.9, 1.7, 1.6 / 2.3, 2.0, 2.0 | 1.9, 1.8, 1.8 / 2.2, 2.1, 2.3 | 0.9 |
| Main thread for one frame, 100 scenes, mean | 90 | 46.47, 41.62, 44.34 | 47.86, 45.21, 44.66 | None |

The player did not get faster or slower. 100 scenes at once miss 60 frames a second before and after: it is software painting in a browser without a graphics card. The script time misses its budget of 0.9 ms on both sides in these runs, at a load average of 126 to 165. At a load average of 42 before and 189 after it was 0.7 and 0.6 ms, one run each. Nobody measured it on a quiet machine or on a phone.

Changes of state, from `--only stateTransitions`: 100 in a fixed order and 100 in a random order with a fixed seed. Each one goes through loading, a failure, Retry and an outcome, with late, missing and wrong files.

| Metric | Result | Budget |
| --- | --- | --- |
| Layout shift score that illustrations cause | 0 | 0 |
| Late scenes that cover a newer picture | 0 | 0 |
| Announcements for each change of state | 1 | 1 |

Longer and shorter text moves the cards below it, and the suite counts those shifts apart.

## What a maintainer waits for

| Metric | n | Before, median | After, median (largest) | Budget |
| --- | --- | --- | --- | --- |
| Proof of all 291 pictures, CPU time | 1 before, 5 after | 247.51 s | 3.18 s (3.86) | 6 s |
| Full build of all pictures, CPU time | 3 | 243.13 s | 207.62 s (228.39) | 255 s |
| Swapped pictures that the tests catch | 1 before, 291 after | 0 | 291 | 291 |
| Files that differ on Homebrew Node 26 | 292 files | 135 | 0 | 0 |

Before, a full build was the only proof. With fewer than 20 runs there is no p95, so the largest value stands beside the median. Five more runs of the proof on the same machine, under a higher load, gave 5.39 s (5.66).

## Measure again

These commands are in the repository and need no other tool. The browser commands need Chrome or Chromium.

```sh
node --test test/size.test.mjs                                           # imports
node scripts/verify-browser-cdp.mjs --only firstPaintBytes,liveSite,stage # one scene, the website, layout on hover
node scripts/verify-browser-cdp.mjs --only soak --cycles 10000           # nodes, listeners, heap
node scripts/verify-browser-cdp.mjs --only stateTransitions              # requests on the first hover, changes of state
/usr/bin/time -p npm run assets:verify                                   # proof: add user and sys
```

The first hover, the frame and script times and the website's first screen come from a separate benchmark program that is not in this repository, so you cannot repeat those three rows with one command here.
