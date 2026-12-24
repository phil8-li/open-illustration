# Performance: what was measured, and the budgets

**These are numbers from one development machine, not a promise for a device or a network.** Before: commit `9844aca`. After: commit `aec3ad0`. Machine: Apple M5 Pro, 15 cores, 48 GB, macOS 27.2.1, Node.js 24.24.0, headless Chromium (shell 1243). The machine was busy (load average 42 to 189), so read the times as rough and the bytes and counts as exact. Bytes are gzipped for text files and as stored for pictures.

## What a visitor downloads

| Input | Before | After | Budget |
| --- | --- | --- | --- |
| One scene (`welcome`, 224 px), default `svg` | 31,320 | 31,320 | Same |
| … `svg-optimized` | 12,019 | 12,019 | Same |
| … `picture`, 1x / 2x | 4,500 / 6,866 | 4,500 / 6,866 | Same |
| … `mask`, 1x / 2x | Not there | 4,500 / 6,866 | 4,600 / 7,000 |
| … `mask` in React with the package code, without React | Not there | 13,012 | 13,200 |
| `./animation/lazy` on page load | 27,257 | 11,757 | 14,000 |
| First hover, `ink/welcome` | 48,317 | 66,799 | 67,000 |
| Page load and first hover together | 75,574 | 78,556 | Before + 3,000 |
| Website, first screen, desktop and phone | 211,031 | 114,529 | 147,721 |

n = 1 for each, because a byte count does not vary. The default stays `svg`: a smaller default points to files that hosts of 0.1 may not have copied. The rig moved from page load to the first hover, so a page where nobody hovers loads 15,500 bytes less, and a page with a hover loads 2,982 bytes more. Of the website's gain, 26,912 bytes come from its redesign and 69,590 from smaller fonts and later loading.

## What an import costs

| Entry | Before | After | Budget | Minified alone, after |
| --- | --- | --- | --- | --- |
| `./html` | 5,664 | 6,272 | 6,500 | 4,271 |
| `./email` | 7,021 | 7,627 | 7,700 | 3,931 |
| `./react`, without React | 7,568 | 8,512 | 8,600 | 4,393 |
| `./catalog` | 4,171 | 8,693 | 9,000 | 6,320, or 3,008 for `selectIllustrationVariant` only |
| `./animation/lazy` | 27,257 | 11,757 | 14,000 | 6,708 |

`test/size.test.mjs` fails when an entry grows more than 3%. Run it with `node --test test/size.test.mjs`. The last column is esbuild 0.25.12 with one import.

## What happens in the page

| Metric | Input, n | Before | After | Budget |
| --- | --- | --- | --- | --- |
| Text below the card moves on hover | 224 px scene in a 600 px card, 1 | 286 px | 0 px | 0 |
| Layout shift score on hover | Same, 1 | 0.0154 | 0 | 0 |
| Frames at rest, held, off screen, hidden or removed | 2 s each, 1 | 0 | 0 | 0 |
| Script time per frame, 100 scenes at once | 60 frames, median | 0.7 ms | 0.6 ms | 0.9 ms |
| Time between frames, 100 scenes at once | 79 frames, median | 33.3 ms | 66.7 ms | None |
| After 10,000 times attach, play and detach | 1 | Not run | 0 nodes, 0 listeners, heap +166 KB | 0, 0, 1 MB |

The time between frames did not improve. It is software painting in a browser without a graphics card, and the load average was 189 after and 42 before, so the two values do not compare. Nobody measured it on a quiet machine or on a phone.

## What a maintainer waits for

| Metric | n | Before | After | Budget |
| --- | --- | --- | --- | --- |
| Proof of all 291 pictures, CPU time | 1 before, 5 after, median | 247.51 s | 3.18 s | 6 s |
| Full build of all pictures, CPU time | 3, median | 243.13 s | 207.62 s | 255 s |
| Swapped pictures that the tests catch | 1 before, 291 after | 0 | 291 | 291 |
| Files that differ on Homebrew Node 26 | 292 files | 135 | 0 | 0 |

Before, a full build was the only proof.

## Measure again

These commands are in the repository and need no other tool. The browser commands need Chrome or Chromium.

```sh
node --test test/size.test.mjs                                           # imports
node scripts/verify-browser-cdp.mjs --only firstPaintBytes,liveSite,stage # one scene, the website, layout on hover
node scripts/verify-browser-cdp.mjs --only soak --cycles 10000           # nodes, listeners, heap
/usr/bin/time -p npm run assets:verify                                   # proof: add user and sys
```

The first hover, the frame times and the website's first screen come from a separate benchmark program that is not in this repository, so you cannot repeat those three rows with one command here.
