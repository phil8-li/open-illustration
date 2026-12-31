// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "OpenIllustration",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "OpenIllustration", targets: ["OpenIllustration"]),
        .executable(name: "StorySample", targets: ["StorySample"]),
    ],
    targets: [
        .target(name: "OpenIllustration"),
        .executableTarget(name: "StorySample", dependencies: ["OpenIllustration"]),
        .testTarget(name: "OpenIllustrationTests", dependencies: ["OpenIllustration"]),
    ]
)
