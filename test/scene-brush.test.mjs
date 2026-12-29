import assert from 'node:assert/strict'
import test from 'node:test'
import { createBrush, hashSeed } from '../scripts/scene-compiler/brush.mjs'
import { area, bounds, crossings, flatten, inside } from '../scripts/scene-compiler/geometry.mjs'

const line = { name:'edge', d:'M200 150L812 150', tooth:[.42], fray:true }
for (const engine of ['synthetic','harvested']) {
  const brush = createBrush({engine, family:'compact', seed:110, excludeScene:'notifications'})
  test(`${engine}: names isolate the random stream; no repeated slits`, () => {
    const a=brush.stroke(line), b=brush.stroke({...line,name:'new'})
    assert.deepEqual(brush.stroke(line),a)
    assert.notEqual(a.d,b.d)
    assert.ok(a.texture.length>0)
    assert.notDeepEqual(a.texture,b.texture)
    assert.ok(a.rings.some(r => area(r)<0))
    assert.deepEqual(crossings(flatten(a.d,.05)),[])
    if (engine==='harvested') {
      assert.ok(a.source && a.source!== 'notifications')
      assert.ok(a.profile!==b.profile)
    }
  })
  test(`${engine}: double coverage stays solid at a folded offset`, () => {
    for (const d of ['M10 20L230 20L35 29', 'M10 20C320 20 320 28 10 28', 'M10 20L220 20L220 35L10 35']) {
      const {rings,d:ink}=brush.stroke({name:'elbow',d,width:[36,42,34],bow:0})
      assert.equal(rings.length,1)
      assert.deepEqual(crossings(flatten(ink,.05)),[])
      for (let x=35;x<210;x+=8) assert.ok(inside([x,23],rings),`${d} lost the joint at ${x}`)
    }
  })
  test(`${engine}: white ground survives a real closed ring`, () => {
    const {rings}=brush.stroke({name:'rim',d:'M120 20L350 20L350 240L120 240Z'})
    assert.ok(!inside([200,90],rings))
    assert.equal(rings.length,2)
    assert.deepEqual(crossings(rings),[])
  })
  test(`${engine}: optical families graduate stroke weight`, () => {
    const heft = ['canvas','compact','micro-spot'].map(family => {
      const {rings}=createBrush({engine,family,seed:14}).stroke({name:'axis',d:line.d,bow:0})
      const [l,t,r,b]=bounds(rings)
      assert.ok(r-l>600 && b-t>6)
      return rings.reduce((n,r)=>n+area(r),0)
    })
    assert.ok(heft[0]<heft[1] && heft[1]<heft[2])
  })
}

test('seeds separate names and unsupported inputs fail early', () => {
  assert.notEqual(hashSeed(12,'3'),hashSeed(1,'23'))
  assert.throws(()=>createBrush({engine:'air'}),/brush/i)
  assert.throws(()=>createBrush().stroke({...line,width:-1}),/width/i)
  assert.throws(()=>createBrush().stroke({...line,name:''}),/name/i)
})

test('subpixel vertices at a returning tangent do not reverse a rounded segment', () => {
  const d='M200 275.3449976677075L766.7275053448975 275.3449976677075L210 275.60969159705564'
  const {ink,d:path}=createBrush({engine:'harvested',seed:166}).stroke({name:'hairpin',d,width:[28,42,40]})
  assert.deepEqual(crossings(ink),[])
  assert.deepEqual(crossings(flatten(path,.05)),[])
})

test('snapping near-reversed elbows to tenths removes the folded strand', () => {
  for (const [engine,seed,d] of [
    ['synthetic',36,'M200 278.972444916144L685.6430380605161 278.972444916144L210 281.79200309794396'],
    ['harvested',1,'M200 338.1374932359904L758.6809169966727 338.1374932359904L210 341.28975748317316'],
  ]) {
    const s=createBrush({engine,seed}).stroke({name:'hairpin',d,width:[28,42,40]})
    assert.deepEqual(crossings(flatten(s.d,.05)),[])
    assert.match(s.d,/C /)
  }
})

test('rounded offsets hold at small-radius cubic reversals across widths and seeds', () => {
  const defects=[]
  for (const engine of ['synthetic','harvested']) {
    for (const width of [18,24,36,48]) for (const gap of [1,4,9,15]) for (let seed=0; seed<15; seed++) {
      const y=300+gap, d=`M200 300 L450 300 C460 300 460 ${y} 450 ${y} L200 ${y}`
      const ink=createBrush({engine,seed}).stroke({name:'turn',d,width}).d
      const hits=crossings(flatten(ink,.05))
      if (hits.length) defects.push({engine,width,gap,seed,hits})
    }
  }
  assert.deepEqual(defects,[])
})
