import test from "node:test"
import assert from "node:assert/strict"
import { checkGeometry, composeStill, minimumGap } from "../scripts/scene-compiler/quality/geometry-check.mjs"
import { flatten, inside } from "../scripts/scene-compiler/geometry.mjs"

test("a foreground silhouette cuts lower ink, never its own line or a higher mark", () => {
  const layers = [
    { ink: box(100, 100, 400, 400) },
    { ink: box(190, 190, 20, 200), silhouette: box(200, 200, 200, 200) },
    { ink: box(250, 250, 60, 60) },
  ]
  const rings = flatten(composeStill(layers))
  assert.equal(inside([240, 240], rings), false)
  for (const p of [[130, 130], [205, 340], [270, 270]]) assert.equal(inside(p, rings), true)
})

function box(x, y, w = 100, h = 100) {
  return `M${x} ${y} L${x+w} ${y} L${x+w} ${y+h} L${x} ${y+h} Z`
}

const audit = (d, options) => checkGeometry({ d, family: "compact", ...options })

test("a bow tie reports its crossing, not its bounding box or a neighboring outline", () => {
  const { ok, issues } = audit(`M80 100 L160 180 L120 180 L200 100 Z ${box(300, 200)}`)
  assert.equal(ok, false)
  assert.deepEqual(issues.find(x => x.code === "self-crossing").at, [140, 160])
  assert.equal(audit(`M80 100 L120 180 L160 180 L200 100 Z ${box(300, 200)}`).ok, true)
})

test("minimum air uses edge distance, not just vertex or axis-aligned box distance", () => {
  for (const [family, gap] of [["compact", 18], ["micro-spot", 34]]) {
    const pair = air => audit(`${box(100, 100)} ${box(200 + air, 145, 22, 12)}`, { family })
    assert.equal(pair(gap).ok, true)
    const report = pair(gap - 1)
    assert.equal(report.ok, false)
    assert.equal(report.minGap, gap - 1)
    const issue = report.issues.find(x => x.code === "small-gap")
    assert.ok(issue.at[0] >= 200 && issue.at[0] < 200 + gap)
    assert.ok(issue.at[1] >= 145 && issue.at[1] <= 157)
  }
  const a = [[0, 0], [100, 100], [0, 100]]
  const b = [[50, 0], [100, 0], [100, 50]]
  assert.ok(Math.abs(minimumGap([a, b]).gap - 50 / Math.SQRT2) < 1e-9)
})

test("a hollow contour's own line width is not air; a dot inside is a separate deposit", () => {
  const shell = `${box(100, 100, 280, 270)} ${box(110, 110, 260, 250)}`
  assert.equal(audit(shell).ok, true)
  assert.equal(audit(`${shell} ${box(128, 140)}`).ok, true)
  assert.equal(audit(`${box(127, 140)} ${shell}`).minGap, 17)
})

test("only the declared tooth can make a narrow white island", () => {
  const d = `${box(100, 160, 400, 80)} ${box(165, 189, 80, 4)}`
  const report = audit(d, { texture: [{ box: [120, 190, 155, 195] }] })
  assert.equal(report.ok, false)
  assert.deepEqual(report.issues.find(x => x.code === "white-island").at, [205, 191])
  assert.equal(audit(d, { texture: [{ box: [165, 189, 245, 193] }] }).ok, true)
  assert.equal(audit(`${box(100, 100)} ${box(124, 124, 20, 20)}`).ok, true)
})

test("touching and containment count as collisions but hollow ground does not", () => {
  const surrounding = `${box(100, 100, 400, 400)} ${box(160, 160, 280, 280)}`
  const check = (d, overlaps = []) => audit(surrounding, { overlaps, layers: [
    { id: "outer", ink: surrounding }, { id: "inner", ink: d },
  ] })
  for (const d of [box(500, 110), box(115, 110, 20, 20), box(70, 130, 500, 10)]) {
    const issue = check(d).issues.find(x => x.code === "accidental-touch")
    assert.ok(issue.at.every(Number.isFinite))
    assert.equal(check(d, [["inner", "outer"]]).ok, true)
  }
  assert.equal(check(box(200, 200)).ok, true)
})

test("a narrow enclosed diagonal gap is still too small after rotation", () => {
  const diagonal = `${box(100, 100, 300, 300)} M150 150L290 290L300 280L160 140Z`
  assert.ok(audit(diagonal).issues.some(x => x.code === "white-island"))
})
