import assert from 'node:assert/strict'
import test from 'node:test'
import { renderStudy, overlap, studies } from '../scripts/scene-compiler/proofs/brush-gate.mjs'
import note from '../scripts/scene-compiler/proofs/add-note-micro.mjs'

test('overlap is foreground intersection over union with hand areas removed', () => {
  const a = 'M0 0L10 0L10 10L0 10Z', b = 'M5 0L15 0L15 10L5 10Z'
  assert.equal(overlap(a,b), 1/3)
  assert.equal(overlap(a,b,[a]), 0)
  assert.equal(overlap(a,a), 1)
})

test('rebuilds are reproducible single transparent contours, with no donor from the same drawing', () => {
  const scene=note()
  for (const brush of ['synthetic','harvested']) {
    const a=renderStudy(scene,brush), b=renderStudy(scene,brush)
    assert.equal(a.d,b.d)
    assert.ok(a.inkSources.every(s=>s!==scene.name))
    assert.match(a.svg,/fill="currentColor"/)
    assert.equal(a.svg.match(/<path/g).length,1)
    assert.ok(a.texture.length>0)
  }
})

const {reports,gate,day,packs}=studies()

test('every variant and each held-out proof passes both vector gates', () => {
  for (const r of reports) {
    assert.ok(r.style.ok,`${r.name} ${r.engine}: ${JSON.stringify(r.style.issues)}`)
    assert.ok(r.geometry.ok,`${r.name} ${r.engine}: ${JSON.stringify(r.geometry.issues)}`)
    assert.ok(r.iou>0 && r.iou<1)
  }
  for (const family of ['micro-spot','compact']) {
    const items=gate.filter(x=>x.family===family)
    assert.ok(items.some(x => x.source==='harvested') && items.some(x=>x.source==='synthetic'))
    assert.equal(items.filter(x=>x.source==='reviewed').length, items.length/2)
  }
  for (const source of ['synthetic','harvested']) assert.equal(day.filter(x=>x.source===source).length,11)
})

test('a per-family brush vote compares only one engine to equally many reviewed pictures', () => {
  for (const engine of ['synthetic','harvested']) for (const [prefix,count] of [['micro',5],['compact',4]]) {
    const items=packs[`${prefix}-${engine}`]
    assert.equal(items.length,2*count)
    assert.equal(items.filter(x=>x.source==='reviewed').length,count)
    assert.equal(items.filter(x=>x.source===engine).length,count)
    assert.equal(new Set(items.map(x=>x.svg)).size,items.length)
  }
})
