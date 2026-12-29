import assert from 'node:assert/strict'
import test from 'node:test'
import { area, bounds, crossings, difference, flatten, inside, intersection, toPath, union } from '../scripts/scene-compiler/geometry.mjs'

const box = (x, y, w, h) => [[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]]
const ink = shape => shape.reduce((a, ring) => a + area(ring), 0)

test('coincident, crossing and collinear strokes are welded, not XORed', () => {
  const a = box(5,5,20,20), b = box(10,10,20,20)
  assert.equal(ink(union(a,b,a)), 575)
  assert.equal(ink(intersection(a,b)), 225)
  assert.equal(ink(difference(a,b)), 175)
  assert.deepEqual(difference(a,a), [])
  const joined = union(a, box(25,5,20,20), box(15,5,20,20))
  assert.equal(joined.length, 1)
  assert.equal(ink(joined), 800)
  assert.deepEqual(crossings(joined), [])
})

test('a hollow silhouette hides ink, not transparent ground or the island inside', () => {
  const a = box(0,0,120,120), b = box(10,10,100,100), c = box(20,20,80,80)
  const result = difference(a, [...b,...c])
  assert.equal(ink(result), 10800)
  assert.deepEqual([5,15,25].map(x => inside([x,x], result)), [true,false,true])
  assert.equal(ink(union(result,b)), 14400)
  assert.deepEqual(crossings([[[0,0],[20,20],[20,0],[0,20]]]), [[10,10]])
})

test('adaptive cubic fitting preserves topology and area after silhouette subtraction', () => {
  const oval = flatten('M0,50C0,0 100,0 100,50 C100,100 0,100 0,50Z', .025)
  assert.deepEqual(bounds(oval), [0,12.5,100,87.5])
  const split = difference(oval, box(30,0,10,100))
  const d = toPath(split, .12), restored = flatten(d, .025)
  assert.match(d, /C/)
  assert.equal(restored.length, 2)
  assert.ok(Math.abs(ink(restored) - ink(split)) < 10)
  assert.deepEqual(crossings(restored), [])
  assert.throws(() => flatten('M0,0 C1,2'), /path/i)
})

test('canonical masters use tenths and spaced absolute commands, omitting hidden layers', async () => {
  const {composeStill}=await import('../scripts/scene-compiler/geometry.mjs')
  const ink='M100.172 100L200 100L200 200L100 200Z'
  assert.equal(composeStill([{ink},{ink:'M500 20L200 900L100 500Z',rest:'hidden'}]),'M 100.2 100 L 200 100 L 200 200 L 100 200 L 100.2 100 Z')
})
