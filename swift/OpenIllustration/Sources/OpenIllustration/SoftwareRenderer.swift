import Foundation

// Portable verification renderer. Integrate horizontal coverage exactly on
// each of twelve subrows. No platform SVG renderer or precomputed pixels.
private func coverage(_ rings: Rings, _ width: Int, _ height: Int, union: Bool = false) -> [Double] {
    let samples = 12
    var edges = [[(Double,Int)]](repeating: [], count:height*samples)
    for ring in rings {
        guard var a = ring.last else { continue }
        for b in ring {
            defer { a = b }
            if a.y == b.y { continue }
            let lo = max(0,Int(ceil(min(a.y,b.y)*Double(samples)-0.5)))
            let hi = min(height*samples,Int(ceil(max(a.y,b.y)*Double(samples)-0.5)))
            if hi <= lo { continue }
            for row in lo..<hi {
                let y = (Double(row)+0.5)/Double(samples)
                let x = a.x + (b.x-a.x)*(y-a.y)/(b.y-a.y)
                edges[row].append((x,b.y > a.y ? 1 : -1))
            }
        }
    }
    var result = [Double](repeating:0,count:width*height)
    for (row,events) in edges.enumerated() where !events.isEmpty {
        let offset = (row/samples)*width
        var winding = 0, previous = 0.0
        for (x,sign) in events.sorted(by: { $0.0 < $1.0 }) {
            if (union ? winding != 0 : winding % 2 != 0) && x > previous {
                let from = max(0,Int(floor(previous))), to = min(width,Int(ceil(x)))
                if to > from {
                    for i in from..<to {
                        let area = min(x,Double(i+1))-max(previous,Double(i))
                        result[offset+i] += area/Double(samples)
                    }
                }
            }
            previous = x; winding += sign
        }
    }
    return result
}

extension MotionClip {
    /// Raw 8-bit coverage, top row first. Color belongs to the host.
    public func alpha(at ms: Double, width: Int, height: Int, reducedMotion: Bool = false) -> Data {
        precondition(width > 0 && height > 0)
        var out = [Double](repeating:0,count:width*height)
        for p in paints(at:ms,width:width,height:height,reducedMotion:reducedMotion) {
            if !p.mask.isEmpty {
                let mask = coverage(p.mask,width,height)
                for i in out.indices { out[i] *= 1-p.opacity*mask[i] }
            }
            if p.ink.isEmpty { continue }
            let ink = coverage(p.ink,width,height)
            let clip = p.reveal.isEmpty ? nil : coverage(p.reveal,width,height,union:true)
            for i in out.indices { out[i] += (1-out[i])*p.opacity*ink[i]*(clip?[i] ?? 1) }
        }
        return Data(out.map { UInt8(clamping:Int(($0*255).rounded())) })
    }
}
