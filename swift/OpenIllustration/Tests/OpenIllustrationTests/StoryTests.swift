import XCTest
import OpenIllustration

final class StoryTests: XCTestCase {
    private let source = #"{"version":1,"name":"test","width":40,"height":40,"format":"compact","durationMs":1000,"loop":false,"parts":[{"id":"page","pivot":[0,0],"ink":"M1 1L14 1L14 12L1 12Z","tracks":{"x":[[0,0],[500,10],[1000,0]]}},{"id":"corner","parent":"page","pivot":[1,1],"ink":"M1 10L14 10L14 20Z","tracks":{"rotate":[[0,0],[500,30],[1000,0]]}}]}"#

    func testExitAndAccessibility() throws {
        let clip = try MotionClip(json: Data(source.utf8))
        let rest = clip.pose(at: 0)
        XCTAssertNotEqual(rest, clip.pose(at: 500))
        XCTAssertEqual(rest, clip.pose(at: 500, reducedMotion: true))
        for ms in stride(from: 0.0, to: 1000, by: 20) {
            let exit = clip.beginExit(from: ms)
            XCTAssertEqual(clip.pose(at: ms), clip.pose(at: exit.time(0)))
            XCTAssertEqual(rest, clip.pose(at: exit.time(exit.durationMs)))
        }
    }

    func testLayeredPlaybackChangesPixels() throws {
        let clip = try MotionClip(json: Data(source.utf8))
        let rest = clip.alpha(at: 0, width: 40, height: 40)
        XCTAssertNotEqual(rest, clip.alpha(at: 500, width: 40, height: 40))
        XCTAssertEqual(rest, clip.alpha(at: 1000, width: 40, height: 40))
        XCTAssertEqual(rest, clip.alpha(at: 500, width: 40, height: 40, reducedMotion: true))
    }

    func testBadParentIsRejected() {
        let invalid = source.replacingOccurrences(of: "\"parent\":\"page\"", with: "\"parent\":\"corner\"")
        XCTAssertThrowsError(try MotionClip(json: Data(invalid.utf8)))
    }
}
