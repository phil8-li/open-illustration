import Foundation
import OpenIllustration

// Portable acceptance sample. Arguments: motion.json, still.svg, output directory, width, height.
let args = CommandLine.arguments
guard args.count == 6, let width = Int(args[4]), let height = Int(args[5]),
      width > 0 && height > 0 && width <= 4096 && height <= 4096 else {
    print("Usage: StorySample motion.json still.svg out width height")
    exit(2)
}
let out = URL(fileURLWithPath: args[3],isDirectory:true)
try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
let clip = try MotionClip(json:Data(contentsOf:URL(fileURLWithPath:args[1])),
                          stillSVG:String(contentsOfFile:args[2],encoding:.utf8))
let duration = clip.scene.durationMs
let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
func alpha(_ ms: Double, reduce: Bool = false) -> Data {
    clip.alpha(at:ms,width:width,height:height,reducedMotion:reduce)
}
let rest = alpha(0)
var frames = [Data]()
for i in 0...4 {
    let ms = duration*Double(i)/4
    let frame = alpha(ms)
    frames.append(frame)
    try frame.write(to:out.appendingPathComponent("\(i).alpha"))
    try encoder.encode(clip.pose(at:ms)).write(to:out.appendingPathComponent("\(i).json"))
    precondition(alpha(ms,reduce:true) == rest, "Reduce Motion must keep the still")
}
precondition(frames.last == rest)
for i in 0..<50 {
    let ms = duration*Double((i*181+37)%503)/503
    let returning = clip.beginExit(from:ms)
    precondition(clip.pose(at:returning.time(0)) == clip.pose(at:ms))
    precondition(clip.pose(at:returning.time(returning.durationMs)) == clip.pose(at:0))
}
let returning = clip.beginExit(from:duration*0.42)
try alpha(returning.time(returning.durationMs/2)).write(to:out.appendingPathComponent("returning.alpha"))
precondition(alpha(returning.time(returning.durationMs)) == rest)
// Black ink on white paper and white ink on black paper are opposite uses
// of the same coverage. PGM previews are separate from transparent exports.
for (tone,invert) in [("light",true),("dark",false)] {
    var image = Data("P5\n\(width) \(height)\n255\n".utf8)
    image.append(contentsOf:frames[2].map { invert ? 255-$0 : $0 })
    try image.write(to:out.appendingPathComponent("\(tone).pgm"))
}
