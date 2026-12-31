import Foundation

public enum MotionError: Error { case invalidScene, invalidPath, invalidTrack, invalidHierarchy }
public typealias Track = [[Double]]
public struct MotionScene: Codable, Sendable {
    public let version: Int
    public let name, format: String
    public let width, height, durationMs: Double
    public let loop: Bool
    public let parts: [Part]
    public struct Shape: Codable, Sendable { public let ink: String; public let hide: String? }
    public struct Reveal: Codable, Sendable { public let d: String; public let width: Double }
    public struct Part: Codable, Sendable {
        public let id: String
        public let parent: String?
        public let pivot: [Double]
        public let ink: String
        public let hide: String?
        public let draw: Reveal?
        public let bend: [Shape]?
        public let tracks: [String: Track]
    }
}

public struct PartPose: Codable, Equatable, Sendable {
    public let matrix: [Double]
    public let opacity, draw, bend: Double
}

public struct Exit: Sendable {
    public let durationMs: Double
    let from, rest: Double
    public func time(_ elapsed: Double) -> Double {
        if elapsed <= 0 { return from }
        if elapsed >= durationMs { return rest }
        let u = elapsed / durationMs
        return from + (rest-from)*u*u*(3-2*u) + elapsed*(1-u)*(1-u)
    }
}

public final class MotionClip: Sendable {
    public let scene: MotionScene
    let paths: [Paths]
    let still: VectorPath?
    let order: [Int]

    /// Supply the unmodified master SVG to preserve exact rest geometry.
    public init(json: Data, stillSVG: String? = nil) throws {
        let model = try JSONDecoder().decode(MotionScene.self, from: json)
        guard model.version == 1, model.width > 0, model.height > 0, model.durationMs > 0,
              !model.parts.isEmpty else { throw MotionError.invalidScene }
        var index = [String:Int]()
        for (i,p) in model.parts.enumerated() {
            guard index[p.id] == nil, p.pivot.count == 2 else { throw MotionError.invalidHierarchy }
            index[p.id] = i
            for (name,track) in p.tracks {
                guard ["x","y","rotate","opacity","drawOn","bend"].contains(name), track.count >= 2,
                      track.allSatisfy({ $0.count == 2 || $0.count == 6 }), track[0][0] == 0,
                      track.last?[0] == model.durationMs, track.first?[1] == track.last?[1] else { throw MotionError.invalidTrack }
                for (j,k) in track.enumerated() {
                    guard (j == 0 || k[0] > track[j-1][0]), k.dropFirst(2).allSatisfy({ (0...1).contains($0) }) else { throw MotionError.invalidTrack }
                    if name == "bend" && !(0...Double(p.bend?.count ?? 0)).contains(k[1]) { throw MotionError.invalidTrack }
                    if name == "drawOn" && k[1] < 1 && p.draw == nil { throw MotionError.invalidTrack }
                }
            }
        }
        var sorted = [Int](), complete = Set<String>()
        while sorted.count < model.parts.count {
            let before = sorted.count
            for (i,p) in model.parts.enumerated() where !complete.contains(p.id) {
                if let parent = p.parent, !complete.contains(parent) { continue }
                complete.insert(p.id); sorted.append(i)
            }
            if sorted.count == before { throw MotionError.invalidHierarchy }
        }
        if let svg = stillSVG {
            let regex = try NSRegularExpression(pattern: #"<path\b[^>]*\sd\s*=\s*['"]([^'"]+)['"]"#)
            let matches = regex.matches(in: svg, range: NSRange(svg.startIndex..., in: svg))
            guard matches.count == 1, let range = Range(matches[0].range(at: 1), in: svg) else { throw MotionError.invalidPath }
            still = try VectorPath(String(svg[range]))
        } else { still = nil }
        scene = model; order = sorted
        paths = try model.parts.map(Paths.init)
    }

    public func beginExit(from ms: Double, limit: Double = 480) -> Exit {
        let t = min(scene.durationMs, max(0,ms)), rest = t < scene.durationMs/2 ? 0.0 : scene.durationMs
        return Exit(durationMs: min(max(1,limit),abs(rest-t)), from: t, rest: rest)
    }

    public func pose(at ms: Double, reducedMotion: Bool = false) -> [String:PartPose] {
        let t = reducedMotion ? 0 : min(scene.durationMs,max(0,ms))
        var result = [String:PartPose]()
        for i in order {
            let p = scene.parts[i]
            func value(_ name: String, _ fallback: Double = 0) -> Double {
                guard let keys = p.tracks[name] else { return fallback }
                guard let j = keys.firstIndex(where: { $0[0] >= t }) else { return keys.last![1] }
                if j == 0 { return keys[0][1] }
                let a = keys[j-1], b = keys[j], u = (t-a[0])/(b[0]-a[0])
                return a[1] + (b[1]-a[1])*(b.count == 6 ? ease(u,b) : u)
            }
            let px = p.pivot[0], py = p.pivot[1], r = value("rotate") * .pi / 180
            let c = cos(r), s = sin(r), x = px + value("x") - c*px + s*py, y = py + value("y") - s*px - c*py
            var matrix = [c,s,-s,c,x,y]
            if let id = p.parent, let m = result[id]?.matrix {
                matrix = [m[0]*c+m[2]*s, m[1]*c+m[3]*s, m[2]*c-m[0]*s, m[3]*c-m[1]*s,
                          m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]]
            }
            result[p.id] = PartPose(matrix: matrix, opacity: min(1,max(0,value("opacity",1))),
                                    draw: min(1,max(0,value("drawOn",1))), bend: max(0,value("bend")))
        }
        return result
    }
}

private func ease(_ x: Double, _ key: [Double]) -> Double {
    if x <= 0 || x >= 1 { return x }
    func cubic(_ t: Double,_ a: Double,_ b: Double) -> Double {
        let v = 1-t
        return 3*t*v*v*a + 3*t*t*v*b + t*t*t
    }
    var lo = 0.0, hi = 1.0
    for _ in 0..<32 {
        let mid = (lo+hi)/2
        if cubic(mid,key[2],key[4]) < x { lo = mid } else { hi = mid }
    }
    return cubic((lo+hi)/2,key[3],key[5])
}
