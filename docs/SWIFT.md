# Swift / CoreGraphics implementation specification

The package is not built and nobody has run this code. No `.swift` files are committed because the current build environment is Linux without macOS, Xcode, or the iOS Simulator. Implement and verify the zero-dependency Swift package (Swift 5.9+, iOS 16+ / macOS 13+) on a macOS host against `motion.json` v1 (`animation/motion.schema.json`).

## 1. Codable model (`MotionScene.swift`)

Match `animation/motion.schema.json` directly:

- `MotionScene`: `version: Int` (`1`), `name: String`, `format: MotionFormat` (`micro-spot`, `compact`, `canvas`), `width: Double` (`1448`), `height: Double` (`1086`), `durationMs: Int`, `loop: Bool`, `parts: [MotionPart]` (ordered back to front; there is no `depth` field).
- `MotionPart`: `id: String`, `parent: String?`, `pivot: [Double]` (2 elements, rest master coordinates), `ink: String`, `hide: String?`, `draw: DrawReveal?` (`d: String`, `width: Double`), `bend: [BendShape]?` (`ink: String`, `hide: String?`), `tracks: MotionTracks`.
- `MotionTracks`: optional `x`, `y`, `rotate`, `opacity`, `drawOn`, `bend` arrays of `MotionKeyframe`.
- `MotionKeyframe`: decodes `[ms, value]` (linear) or `[ms, value, x1, y1, x2, y2]` where `x1, y1, x2, y2` are all in `0...1` and define the cubic Bézier curve for the segment **arriving** at this keyframe.

## 2. Evaluation (`MotionEvaluator.swift`)

- Missing tracks are constant: `x = 0`, `y = 0`, `rotate = 0`, `opacity = 1`, `drawOn = 1`, `bend = 0`.
- First keyframe is at `0`, last is at `durationMs`, with identical values. At `ms <= 0` or `ms >= durationMs`, render the scene's master still path directly so rest is exact.
- Local transform around rest pivot `(px, py)` with `(tx, ty)` and `deg` (clockwise positive in y-down coordinates):
  ```swift
  let r = deg * .pi / 180, c = cos(r), s = sin(r)
  let local = CGAffineTransform(a: c, b: s, c: -s, d: c,
                                tx: px + tx - c * px + s * py,
                                ty: py + ty - s * px - c * py)
  ```
- World transform: `world = local.concatenating(parentWorld)`. `parent` carries position and rotation, **not** opacity.
- `bend`: `0` is the rest shape (`ink` / `hide`) and `n` is `bend[n - 1]`. Interpolate matching SVG command coordinates linearly between `floor(bend)` and `ceil(bend)`.

## 3. Paint rule (`MotionRenderer.swift`)

- Scale uniformly to fit the view inside an isolated `context.beginTransparencyLayer(auxiliaryInfo: nil)` (flip `CGContext` vertically on macOS AppKit where origin is bottom-left).
- Iterate `parts` back to front:
  1. If `hide` is non-empty and earlier ink was drawn, draw the transformed `hide` path with `CGBlendMode.destinationOut`, `evenOdd` fill rule, and `alpha = opacity` (so `opacity` scales how much `hide` erases).
  2. Paint the transformed `ink` path with `CGBlendMode.normal`, resolved foreground ink color, and `alpha = opacity`.
- Because `hide` runs inside a transparency layer, the rendered output stays truly transparent with zero paper-colored patches.
- `hide` edges follow the midline of each outline stroke, never outside the ink, avoiding halos.
- **Trimming (`drawOn`):**
  - `drawOn <= 1e-4`: skip painting `ink`.
  - `drawOn >= 0.9999`: paint full `ink` with **no** clip.
  - Otherwise, measure arc length `L` of `draw.d`, open a nested transparency layer, fill `ink`, and apply `CGBlendMode.destinationIn` using `draw.d` stroked at `draw.width` with `.round` line cap and `setLineDash(phase: L * (1 - drawOn), lengths: [L, L + 4])`.

## 4. SwiftUI view (`IllustrationView.swift`)

- Lock geometry with `.aspectRatio(scene.width / scene.height, contentMode: .fit)` for zero layout shift.
- Render in `Canvas` driven by `TimelineView(.animation(paused: isPaused))`, resolving ink color from the SwiftUI foreground style (`.foreground` / `.primary`) for automatic light and dark mode.
- Read `@Environment(\.accessibilityReduceMotion)`: when `true`, render only `t = 0` (master still) and keep `isPaused = true`.
- Pause when off-screen or inactive using `.onAppear` / `.onDisappear` and `@Environment(\.scenePhase) != .active`.

## 5. Verification on macOS (not yet run)

1. `swift test` inside `swift/OpenIllustration/` (zero package dependencies).
2. Render `672 × 504` transparent frames at `0, 1/8, …, 8/8` plus every changing `drawOn` frame in an iOS Simulator test; confirm `Σ|α_target − α_reference| / Σ α_reference <= 0.015` on every frame against `scripts/scene-compiler/exporters/reference.mjs`.
3. Update the first sentence of this file and `docs/ROADMAP.md` only after both checks pass.
