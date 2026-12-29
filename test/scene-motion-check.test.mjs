import assert from "node:assert/strict"
import test from "node:test"
import { checkMotion } from "../scripts/scene-compiler/quality/motion-check.mjs"

const square = "M100 100L200 100L200 200L100 200Z"
const block = { id: "block", depth: 0, ink: square }
const tick = { id: "tick", depth: 1, accent: true, ink: "M300 130L315 130L315 146L300 146Z" }
const pose = (x = 0, y = 0) => ({ matrix: [1, 0, 0, 1, x, y], opacity: 1, draw: 1 })
const anchor = (part, x = 100, y = 100) => ({ part, at: [x, y] })
const stillPose = () => pose()
function audit(at = stillPose, options = {}) {
  return checkMotion({
    family: "compact", width: 1448, height: 1086, duration: 105,
    still: square, layers: [block], contacts: [], overlaps: [],
    poseAt: ms => new Map([["block", at(ms)], ["tick", pose()]]), ...options,
  })
}

test("check every k/60 and the exact end even for a fractional last frame", () => {
  const times = []
  const report = audit(ms => { times.push(ms); return pose() })
  assert.equal(report.ok, true)
  assert.deepEqual(times, [0, 1000/60, 2000/60, 50, 4000/60, 5000/60, 100, 105])
  assert.equal(report.frames, times.length)
})

test("a transformed planted anchor holds at six units and fails at 6.01", () => {
  const contacts = [{ kind: "planted", a: anchor("block", 150, 150), b: anchor(null, 150, 150) }]
  const rotated = x => audit(ms => ms === 50 ? { ...pose(), matrix: [0, 1, -1, 0, 300 + x, 0] } : pose(), { contacts })
  assert.equal(rotated(6).ok, true)
  const report = rotated(6.01)
  assert.equal(report.ok, false)
  const issue = report.issues.find(x => x.code === "contact-slip")
  assert.equal(issue.ms, 50)
  assert.ok(Math.abs(issue.at[0] - 156.01) < 1e-9)
  assert.ok(Math.abs(report.maxSlip - 6.01) < 1e-9)
})

test("the same 1.5% of width margin applies to all four frame edges", () => {
  for (const [x, y] of [[-79, 0], [1227, 0], [0, -79], [0, 865]]) {
    const report = audit(ms => ms === 50 ? pose(x, y) : pose())
    assert.equal(report.ok, false)
    assert.equal(report.issues.find(x => x.code === "frame-margin").ms, 50)
  }
  assert.equal(audit(ms => ms === 50 ? pose(-78.28, -78.28) : pose()).ok, true)
})

test("one frame of ink over an accent fails, even with overlapping boxes allowed", () => {
  const settings = { layers: [block, tick], still: square + tick.ink, overlaps: [["block", "tick"]] }
  assert.equal(audit(stillPose, settings).ok, true)
  const hit = audit(ms => ms === 50 ? pose(175) : pose(), settings)
  assert.equal(hit.ok, false)
  const issue = hit.issues.find(x => x.code === "accent-collision")
  assert.equal(issue.ms, 50)
  assert.deepEqual(issue.at, [300, 130])
  assert.equal(audit(ms => ms === 50 ? { ...pose(175), opacity: 0 } : pose(), settings).ok, true)
})

test("open loop and a closed loop over the wrong still each fail", () => {
  for (const ms of [0, 105]) {
    const report = audit(t => t === ms ? pose(.001) : pose())
    assert.equal(report.issues.find(x => x.code === "open-loop").ms, ms)
  }
  assert.equal(audit(stillPose, { still: square.replace("200", "201") }).issues[0].code, "still-mismatch")
})

test("draw-on geometry must be tested during the reveal, not as a full opaque layer", () => {
  const options = { layers: [block, tick], still: square + tick.ink }
  const draw = d => audit(ms => ms === 50 ? { ...pose(175), draw: .5, d } : pose(), options)
  assert.equal(draw("M100 100L110 100L110 200L100 200Z").ok, true)
  assert.ok(draw(square).issues.some(x => x.code === "accent-collision"))
})

test("hold checks both world transforms only in its contact window", () => {
  const layers = [block, { ...tick, accent: false }]
  const link = { kind: "hold", a: anchor("block", 200, 130), b: anchor("tick", 300, 130), from: 50, to: 50 }
  const hold = shift => audit(stillPose, {
    layers, contacts: [link], still: square + tick.ink,
    poseAt: ms => new Map([["block", pose(ms === 50 ? 120 : 0)], ["tick", pose(ms === 50 ? shift : 0)]]),
  })
  assert.equal(hold(20).ok, true)
  assert.equal(hold(27).maxSlip, 7)
  const behind = a => audit(stillPose, {
    layers, still: square + tick.ink, contacts: [{ kind: "behind", a: anchor(a), b: anchor(a === "tick" ? "block" : "tick") }],
  })
  assert.equal(behind("block").ok, true)
  assert.equal(behind("tick").ok, false)
})

test("missing and non-finite poses are never treated as rest", () => {
  assert.throws(() => audit(() => pose(NaN)), /block/)
  assert.throws(() => audit(() => undefined), /block/)
})

test("a moving hollow form may not wipe a stationary accent away with its silhouette", () => {
  const hollow = { ...block, ink: square + "M110 110L190 110L190 190L110 190Z", silhouette: square }
  const options = { layers: [tick, hollow], still: hollow.ink + tick.ink }
  assert.equal(audit(stillPose, options).ok, true)
  const reveal = ms => ms === 50 ? pose(150) : pose()
  assert.ok(audit(reveal, options).issues.some(x => x.code === "accent-collision"))
})

test('a moving local anchor and an initially hidden accent participate in the same loop', () => {
  const contact = {kind:'follow',a:anchor('block'),b:{part:null,at:t=>t===50?[113,100]:[100,100]}}
  const layers = [block,{...tick,rest:'hidden'}]
  const options = {layers,contacts:[contact],poseAt:t=>new Map([
    ['block',pose(t===50?13:0)], ['tick',{...pose(),opacity:t===50?1:0}],
  ])}
  assert.equal(audit(stillPose,options).ok,true)
  assert.ok(audit(stillPose,{...options,poseAt:()=>new Map([['block',pose()],['tick',pose()]])}).issues.some(i=>i.code==='open-loop'))
})

test('the lower edge cannot lift out of a stationary lip during a behind contact', () => {
  const layers = [block,{...tick,accent:false}]
  const contacts = [{kind:'behind',a:anchor('block'),b:anchor('tick')}]
  const result=audit(ms=>ms===50 ? pose(0,-7) : pose(),{layers,contacts,still:square+tick.ink})
  assert.ok(result.issues.some(i=>i.ms===50 && i.code==='lip-slip'))
})
