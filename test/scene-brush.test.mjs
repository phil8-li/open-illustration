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

test('unfrayed caps stay blunt and rounded rather than elongated needles', () => {
  for (const engine of ['synthetic','harvested']) for (const [family, maxCap] of [['micro-spot', 12.2], ['compact', 11.2]]) {
    const brush = createBrush({engine,family,seed:7})
    for (let i=0; i<20; i++) {
      const {ink} = brush.stroke({name:`cap-${i}`,d:'M200 300 L600 300',width:[24,24,24,24],bow:0})
      const [l,,r] = bounds(ink)
      assert.ok(r - 600 <= maxCap, `${engine} ${family} seed ${i} end cap too long: ${(r-600).toFixed(2)}`)
      assert.ok(200 - l <= maxCap, `${engine} ${family} seed ${i} start cap too long: ${(200-l).toFixed(2)}`)
    }
  }
})

test('explicit width profiles avoid double-modulation and corner ballooning', () => {
  for (const engine of ['synthetic','harvested']) {
    const brush = createBrush({engine,family:'micro-spot',seed:19})
    for (let i=0; i<15; i++) {
      const {ink} = brush.stroke({name:`flat-${i}`,d:'M150 300 L650 300',width:[24,24,24,24,24],bow:0})
      const [,t,,b] = bounds(ink)
      assert.ok(b - t <= 31.5, `${engine} seed ${i} flat width ballooned to ${(b-t).toFixed(2)}`)
    }
    const {ink:corner} = brush.stroke({name:'bend',d:'M200 200 L400 200 L400 400',width:[24,24,24],bow:0})
    const [,ct,cr] = bounds(corner)
    assert.ok(200 - ct <= 20.5 && cr - 400 <= 20.5, `${engine} micro corner ballooned: ${200-ct}, ${cr-400}`)
  }
})

test('default micro-spot profile tapers gently without turning into a flat stick or needle', () => {
  for (const engine of ['synthetic','harvested']) {
    const {ink} = createBrush({engine,family:'micro-spot',seed:5}).stroke({name:'bar',d:'M200 300 L600 300',bow:0})
    const spanAt = x => {
      const ys = ink[0].filter(([px]) => Math.abs(px - x) < 12).map(([,py]) => py)
      return Math.max(...ys) - Math.min(...ys)
    }
    const mid = spanAt(400), left = spanAt(210), right = spanAt(590)
    const ratio = Math.min(left, right) / mid
    assert.ok(ratio >= 0.56 && ratio <= 0.82, `${engine} micro taper ratio out of midpoint band: ${ratio.toFixed(2)} (${left.toFixed(1)}/${mid.toFixed(1)}/${right.toFixed(1)})`)
  }
})

test('dry-brush tooth slits are fine broken streaks rather than wide comb bars', () => {
  for (const engine of ['synthetic','harvested']) for (const [family, maxThick] of [['micro-spot', 3.4], ['compact', 2.4]]) {
    const brush = createBrush({engine,family,seed:31})
    for (let i=0; i<10; i++) {
      const {ink, d} = brush.stroke({name:`dry-${i}`,d:'M100 300 L620 300',width:22,tooth:[0.5],bow:0})
      const holes = ink.filter(r => area(r) < 0)
      assert.ok(holes.length >= 1, `${engine} ${family} ${i} missing slit`)
      for (const h of holes) {
        const [l,t,r,b] = bounds([h])
        const avg = Math.abs(area(h)) / Math.max(1, r - l)
        assert.ok(avg <= maxThick, `${engine} ${family} ${i} slit too thick: ${avg.toFixed(2)}u (max ${maxThick})`)
      }
      assert.deepEqual(crossings(flatten(d,.05)), [])
    }
  }
})

test('micro-spot tooth stays tucked inside the stroke without biting the outer rim', () => {
  for (const engine of ['synthetic','harvested']) {
    const brush = createBrush({engine,family:'micro-spot',seed:13})
    const {ink} = brush.stroke({name:'rimless',d:'M100 300 L620 300',width:[24,24,24,24],tooth:[0.5],bow:0})
    const outer = ink.find(r => area(r) > 0)
    const holes = ink.filter(r => area(r) < 0)
    assert.ok(holes.length >= 1, `${engine} missing interior slit`)
    for (const h of holes) {
      const [hl,ht,hr,hb] = bounds([h])
      const local = outer.filter(([x]) => x >= hl && x <= hr).map(([,y]) => y)
      const top = Math.min(...local), bot = Math.max(...local)
      assert.ok(ht - top >= 1.5 && bot - hb >= 1.5, `${engine} slit too close to outer rim: top=${(ht-top).toFixed(2)} bot=${(bot-hb).toFixed(2)}`)
    }
  }
})
