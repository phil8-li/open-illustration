# Roadmap

What is done is in the [changelog](../CHANGELOG.md). These things are open, most useful first. None has a date.

1. **Tests in real clients:** Firefox, the Safari app, phones, screen readers, and the mail clients Outlook, Apple Mail and Gmail, plus Lottie runtimes beyond `lottie-web` 5.13.0.
2. **The npm registry.** People install a commit today.
3. **Swift package (`OpenIllustration`).** The `motion.json` schema and Core Graphics / SwiftUI contract are written in [SWIFT.md](SWIFT.md), but the package is not built or run yet because no macOS/Xcode build environment was available to verify it.
4. **Type declarations for the story modules**, so that a typed host needs no `declare module` line.
5. **Re-authoring older single-path scenes into layered `motion.json`**, only when a host asks to combine or restyle parts independently.
