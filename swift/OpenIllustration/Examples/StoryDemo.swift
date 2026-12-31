// Add this file, motion.json and still.svg to an iOS 16+ or macOS 13+
// app target with the local OpenIllustration package as a dependency.
import SwiftUI
import OpenIllustration

@main
struct StoryDemo: App {
    var body: some Scene { WindowGroup { PreviewScreen() } }
}

private struct PreviewScreen: View {
    @State private var clip: MotionClip?
    @State private var error: String?
    @State private var interrupt = false
    @State private var covered = false
    @State private var reduce = false
    @State private var dark = false
    @State private var run = 0

    var body: some View {
        VStack(spacing: 20) {
            if let clip {
                IllustrationView(clip,exitRequested:interrupt,covered:covered,stillOnly:reduce)
                    .id(run)
                    .frame(width:220)
                    .accessibilityHidden(true)
            } else if let error {
                Text(error)
            }
            HStack {
                Button("Play once") { interrupt = false; run += 1 }
                Button("Interrupt") { interrupt = true }
            }
            Toggle("Still only",isOn:$reduce)
            Toggle("Dark mode",isOn:$dark)
            Toggle("Covered",isOn:$covered)
        }.padding().preferredColorScheme(dark ? .dark : .light)
        .task {
            guard let dataURL = Bundle.main.url(forResource:"motion",withExtension:"json"),
                  let stillURL = Bundle.main.url(forResource:"still",withExtension:"svg") else {
                error = "Add motion.json and still.svg to the app target."; return
            }
            do {
                clip = try await Task.detached {
                    try MotionClip(json:Data(contentsOf:dataURL),stillSVG:String(contentsOf:stillURL,encoding:.utf8))
                }.value
            } catch { self.error = error.localizedDescription }
        }
    }
}
