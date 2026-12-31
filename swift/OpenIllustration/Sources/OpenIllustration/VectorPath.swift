import Foundation

struct Point: Sendable {
    var x: Double, y: Double
    init(_ x: Double, _ y: Double) { self.x = x; self.y = y }
    func mix(_ b: Point, _ t: Double) -> Point { Point(x+(b.x-x)*t, y+(b.y-y)*t) }
    func distance(_ b: Point) -> Double { hypot(x-b.x,y-b.y) }
    func apply(_ m: [Double]) -> Point { Point(m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]) }
}

typealias Rings = [[Point]]

/// One immutable command template, with absolute Bézier controls for every key shape.
struct VectorPath: Sendable {
    private var commands = [String]()
    private var points = [Point]()
    private var targets = [[Point]]()

    init(_ d: String, bends: [String] = []) throws {
        let pattern = #"[MmLlHhVvCcSsQqTtZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|[^\s,]"#
        let regex = try NSRegularExpression(pattern: pattern)
        let tokens = regex.matches(in: d, range: NSRange(d.startIndex..., in:d)).map { String(d[Range($0.range,in:d)!]) }
        var i = 0, command = "", last = "", current = Point(0,0), start = current, control = current
        func next() throws -> Double {
            guard i < tokens.count, let value = Double(tokens[i]), value.isFinite else { throw MotionError.invalidPath }
            i += 1
            return value
        }
        while i < tokens.count {
            if Double(tokens[i]) == nil { command = tokens[i]; i += 1 }
            let op = command.uppercased(), base = command == op ? Point(0,0) : current
            if commands.isEmpty && op != "M" { throw MotionError.invalidPath }
            func read() throws -> Point { try Point(next()+base.x,next()+base.y) }
            let reflected = control.mix(current,2)
            switch op {
            case "M":
                current = try read(); start = current; command = command == "M" ? "L" : "l"
                commands.append("M"); points.append(current)
            case "L", "H", "V":
                if op == "H" { current.x = try next()+base.x }
                else if op == "V" { current.y = try next()+base.y }
                else { current = try read() }
                commands.append("L"); points.append(current)
            case "C", "S":
                let a = op == "C" ? try read() : (["C","S"].contains(last) ? reflected : current)
                control = try read(); current = try read()
                commands.append("C"); points += [a,control,current]
            case "Q", "T":
                control = op == "Q" ? try read() : (["Q","T"].contains(last) ? reflected : current)
                let end = try read()
                commands.append("C"); points += [current.mix(control,2/3),end.mix(control,2/3),end]; current = end
            case "Z":
                commands.append("Z"); current = start; command = ""
            default: throw MotionError.invalidPath
            }
            last = op
        }
        for shape in bends {
            let target = try VectorPath(shape)
            guard target.commands == commands else { throw MotionError.invalidPath }
            targets.append(target.points)
        }
    }

    func flatten(_ m: [Double], _ bend: Double) -> Rings {
        let n = Int(bend), share = bend-Double(n)
        let a = n == 0 ? points : targets[n-1], b = n < targets.count ? targets[n] : a
        var index = 0, rings = Rings(), ring = [Point]()
        func next() -> Point {
            defer { index += 1 }
            return a[index].mix(b[index],share).apply(m)
        }
        for command in commands {
            switch command {
            case "M":
                if !ring.isEmpty { rings.append(ring) }
                ring = [next()]
            case "L": ring.append(next())
            case "C":
                let p = ring.last!, q = next(), r = next(), s = next()
                // Subdivide until both controls lie near the straight chord.
                func curve(_ a: Point,_ b: Point,_ c: Point,_ d: Point,_ depth: Int) {
                    if depth > 11 || max(a.mix(d,1/3).distance(b),a.mix(d,2/3).distance(c)) < 0.035 {
                        ring.append(d); return
                    }
                    let ab = a.mix(b,0.5), bc = b.mix(c,0.5), cd = c.mix(d,0.5)
                    let left = ab.mix(bc,0.5), right = bc.mix(cd,0.5), center = left.mix(right,0.5)
                    curve(a,ab,left,center,depth+1); curve(center,right,cd,d,depth+1)
                }
                curve(p,q,r,s,0)
            default: if let first = ring.first { ring.append(first) }
            }
        }
        if !ring.isEmpty { rings.append(ring) }
        return rings
    }
}

struct Paths: Sendable {
    let ink: VectorPath, hide: VectorPath?, draw: VectorPath?
    init(_ part: MotionScene.Part) throws {
        let targets = part.bend ?? []
        ink = try VectorPath(part.ink,bends: targets.map(\.ink))
        hide = try part.hide.map { mask in try VectorPath(mask,bends: targets.map { $0.hide ?? mask }) }
        draw = try part.draw.map { try VectorPath($0.d) }
    }
}

struct Paint {
    let ink, mask, reveal: Rings
    let opacity: Double
}

extension MotionClip {
    func paints(at ms: Double, width: Int, height: Int, reducedMotion: Bool) -> [Paint] {
        let scale = min(Double(width)/scene.width,Double(height)/scene.height)
        let ox = (Double(width)-scene.width*scale)/2, oy = (Double(height)-scene.height*scale)/2
        if let master = still, reducedMotion || ms <= 0 || ms >= scene.durationMs {
            return [Paint(ink:master.flatten([scale,0,0,scale,ox,oy],0),mask:[],reveal:[],opacity:1)]
        }
        let frame = pose(at:ms,reducedMotion:reducedMotion)
        var draws = [Paint]()
        for (i,p) in scene.parts.enumerated() {
            guard let s = frame[p.id], s.opacity > 0 else { continue }
            var m = s.matrix.map { $0*scale }; m[4] += ox; m[5] += oy
            let paths = paths[i]
            let mask = paths.hide?.flatten(m,s.bend) ?? []
            let ink = s.draw > 0.0001 ? paths.ink.flatten(m,s.bend) : []
            var reveal = Rings()
            if s.draw > 0.0001 && s.draw < 0.9999, let line = paths.draw, let draw = p.draw {
                reveal = capsules(line.flatten(m,0), radius: draw.width*scale/2, fraction: s.draw)
            }
            draws.append(Paint(ink:ink, mask:mask, reveal:reveal, opacity:s.opacity))
        }
        return draws
    }
}

// Union of round-ended segments up to an arc-length fraction. Capsules have
// the same winding, unlike the even-odd ink and erase paths.
private func capsules(_ rings: Rings, radius: Double, fraction: Double) -> Rings {
    var length = 0.0
    for ring in rings { for (p,q) in zip(ring,ring.dropFirst()) { length += p.distance(q) } }
    var left = length*fraction, result = Rings()
    for ring in rings {
        for (a,b) in zip(ring,ring.dropFirst()) {
            let d = a.distance(b)
            if d == 0 { continue }
            let end = a.mix(b,min(1,left/d)), angle = atan2(b.y-a.y,b.x-a.x)
            var outline = [Point]()
            for (index,center) in [end,a].enumerated() {
                for k in 0...16 {
                    let t = angle + (Double(k)/16 + Double(index)-0.5) * .pi
                    outline.append(Point(center.x+radius*cos(t),center.y+radius*sin(t)))
                }
            }
            result.append(outline); left -= d
            if left <= 0 { return result }
        }
    }
    return result
}
