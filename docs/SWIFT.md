# Native and offline delivery

[OpenIllustration](../swift/OpenIllustration/Package.swift) is a dependency-free Swift 5.9+ package for the repository's layered motion format. Its portable evaluator, software renderer and command-line sample have run on Linux. **The conditional SwiftUI and Core Graphics code has not been built or run on an Apple platform.** There is no phone frame-time measurement yet.

## Export one film

```sh
npm run film:export -- quiet-search --out .local/search
```

This uses the same master and motion file as `motion:strip`. Use `--fps 24` for another whole frame rate, `--video mov|webm|both` to select clear-background video container(s), or `--no-video` to omit the optional external `ffmpeg` encoder.

| File | Use |
| --- | --- |
| `still.svg`, `still@3x.png` | Unmodified master and transparent raster at three times the delivery size |
| `motion.json` | Canonical back-to-front v1 layers with tracks, bends and erase masks |
| `poses.csv`, `outlines.json` | Plain numeric rows and vector geometry for a custom player. The row's `part` is the zero-based index into `parts`. Columns `a,b,c,d,tx,ty` give the complete world matrix, followed by opacity, draw share and bend index. Do **not** apply parents a second time. |
| `story.mov` / `story.webm` | Clear-background video fallback at the requested rate, ending on the still: lossless `qtrle` (ARGB) for `.mov` and compact `libvpx-vp9` (`yuva420p`, `alpha_mode=1`) for `.webm`. Check decoder support before using either as a fallback. |
| `delivery.json` | SVG and compressed story size, pixels, frame count and rate |

The CSV includes the exact duration row. A fixed-rate movie rounds duration to a whole number of frames and uses the last sample for the exact rest still. The exporter rejects a still at or above 60,000 bytes or motion data at or above 40,000 gzip bytes. This does not relax any original format limit. In a 30 fps export the two remakes were 660 × 495; `quiet-search` used 14,571 B SVG / 6,685 B story and `quiet-all-done` 11,068 B SVG / 6,602 B story. Movies are generated locally, not shipped in the package.

## Run the sample

From `swift/OpenIllustration/`, with a working Swift package manager:

```sh
swift test
swift run StorySample ../../.local/search/motion.json ../../.local/search/still.svg ../../.local/frames 672 504
```

The [portable sample](../swift/OpenIllustration/Sources/StorySample/main.swift) renders five transparent alpha planes and matching poses, light/dark PGM previews and an interrupted frame. It checks reduced motion at every sample and 50 handoffs to an exit. Supply a single-path, even-odd master with the same view box as the motion data. This is a renderer for trusted repository exports, not a general-purpose SVG file loader.

For an app, add the local package in an iOS 16+ or macOS 13+ project. Use [StoryDemo.swift](../swift/OpenIllustration/Examples/StoryDemo.swift) as the app entry point, with the two exported files `motion.json` and `still.svg` as bundle resources. Try **Play once**, **Interrupt**, **Covered**, **Still only** and **Dark mode**. System Reduce Motion always takes precedence. Playback starts on appearance; a host overlay must signal coverage. Recreate the view identity to replay. The view uses an isolated transparency layer in a y-down drawing context, defaulting to scheme monochrome or accepting an optional `ink: CGColor?` for warm-ink palettes.

## How the frames work

- `MotionClip(json:stillSVG:)` parses once and orders the parent graph. `pose(at:)` evaluates milliseconds and returns a dictionary of world matrices, opacity, draw and bend. The arriving key supplies the cubic easing. Rotation and translation are inherited, opacity is not. `beginExit(from:)` uses the same cubic clock as the web host.
- `alpha(at:width:height:)` paints 8-bit coverage in pure Swift. Fill with even-odd ink, erase below using each transformed `hide` before painting the layer, and restrict reveals to a round-ended arc-length stroke. Shape keys interpolate corresponding Bézier controls. `draw(in:size:at:ink:)` uses the same prepared geometry with Core Graphics instead of the software coverage integrator.
- The exact still is used at both endpoints and for reduced motion. Masks erase; there are no paper-colored patches.

## Verification and limits

From the checkout root, `npm run native:check -- --browser` compiles a static Swift library and sample with `swiftc`, runs XCTest on Linux, captures the actual layered player in headless Chrome and compares it with Swift. Omit `--browser` for the independent reference SVG check alone. Pass one or more scene names to change the selection. The report is `.local/native/parity.json` by default.

Linux, Swift 6.4.4, Chrome 159, 672 × 504 transparent pixels. Each number is `Σ|αSwift − αbrowser| / Σαbrowser` as a percentage. Gate: at most 1.5% **on each frame**, not the average. The gate also rejects frozen output. The software renderer's worst error against an independent SVG raster of the reference evaluator was 0.359%.

| Story | Start | 25% | 50% | 75% | End |
| --- | ---: | ---: | ---: | ---: | ---: |
| quiet-search | 0.882 | 0.810 | 0.791 | 0.886 | 0.882 |
| quiet-all-done | 0.664 | 0.677 | 0.695 | 0.672 | 0.664 |
| search | 1.201 | 1.177 | 1.130 | 1.253 | 1.201 |
| missing-page | 1.491 | 1.376 | 1.311 | 1.335 | 1.491 |
| all-done | 0.986 | 1.034 | 0.984 | 1.014 | 0.986 |
| invite-micro | 1.018 | 1.161 | 1.064 | 1.014 | 1.018 |
| add-link-micro | 1.098 | 1.110 | 1.088 | 1.012 | 1.098 |

This is **not** a Core Graphics screenshot test. The Linux package manager could not start because `libxml2.so.2` was missing; the tests used `swiftc` directly. Remaining platform checks: build with SwiftPM, render the app on a simulator including changing draw-on frames, and measure every frame on a named mid-range phone against the 8 ms budget. Do not infer device performance from desktop rendering.
