#if canImport(SwiftUI) && canImport(CoreGraphics)
import SwiftUI
import CoreGraphics

private func path(_ contours: Rings) -> CGPath {
    let path = CGMutablePath()
    for ring in contours {
        guard let first = ring.first else { continue }
        path.move(to: CGPoint(x:first.x,y:first.y))
        for p in ring.dropFirst() { path.addLine(to:CGPoint(x:p.x,y:p.y)) }
        path.closeSubpath()
    }
    return path
}

extension MotionClip {
    /// Draw in a y-down context. Isolate erase operations from the host.
    public func draw(in context: CGContext, size: CGSize, at ms: Double, ink: CGColor, reducedMotion: Bool = false) {
        context.saveGState(); defer { context.restoreGState() }
        context.beginTransparencyLayer(auxiliaryInfo:nil)
        for p in paints(at:ms,width:Int(size.width),height:Int(size.height),reducedMotion:reducedMotion) {
            context.saveGState(); defer { context.restoreGState() }
            context.setAlpha(p.opacity)
            if !p.mask.isEmpty {
                context.setBlendMode(.destinationOut); context.setFillColor(gray:0,alpha:1)
                context.addPath(path(p.mask)); context.fillPath(using:.evenOdd)
            }
            context.setBlendMode(.normal); context.setFillColor(ink)
            if !p.reveal.isEmpty { context.addPath(path(p.reveal)); context.clip() }
            context.addPath(path(p.ink)); context.fillPath(using:.evenOdd)
        }
        context.endTransparencyLayer()
    }
}

public struct IllustrationView: View {
    let clip: MotionClip
    let exitRequested, covered, stillOnly: Bool
    let ink: CGColor?
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.colorScheme) private var scheme
    @Environment(\.scenePhase) private var phase
    @State private var began: Date?
    @State private var returning: Exit?
    @State private var seen = false

    public init(_ clip: MotionClip, exitRequested: Bool = false, covered: Bool = false, stillOnly: Bool = false, ink: CGColor? = nil) {
        self.clip = clip; self.exitRequested = exitRequested; self.covered = covered; self.stillOnly = stillOnly; self.ink = ink
    }
    private var active: Bool { phase == .active && !covered && !reduce && !stillOnly }
    private func stop() { began = nil; returning = nil }
    private func startIfVisible() {
        if !active { stop(); return }
        guard !seen, !exitRequested else { return }
        seen = true; began = Date()
    }
    public var body: some View {
        TimelineView(.animation(paused: began == nil || !active)) { timeline in
            let elapsed = began.map { max(0,timeline.date.timeIntervalSince($0)*1000) } ?? 0
            let finished = elapsed >= (returning?.durationMs ?? clip.scene.durationMs)
            Canvas { graphics,size in
                let ms = finished || !active ? 0 : returning?.time(elapsed) ?? elapsed
                graphics.withCGContext { context in
                    let color = ink ?? CGColor(gray:scheme == .dark ? 1 : 0,alpha:1)
                    clip.draw(in:context,size:size,at:ms,ink:color,reducedMotion:reduce)
                }
            }
            .onChange(of:finished) { if $0 { stop() } }
        }
        .aspectRatio(clip.scene.width/clip.scene.height,contentMode:.fit)
        .onAppear(perform:startIfVisible).onDisappear(perform:stop)
        .onChange(of:active) { _ in startIfVisible() }
        .onChange(of:exitRequested) { value in
            guard value, let start = began, returning == nil else { return }
            let now = Date()
            returning = clip.beginExit(from:now.timeIntervalSince(start)*1000); began = now
        }
    }
}
#endif
