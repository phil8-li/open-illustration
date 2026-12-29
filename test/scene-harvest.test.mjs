import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {harvest} from '../scripts/scene-compiler/harvest-strokes.mjs'

test('the skeletal library is independently reproducible from the reviewed contours', () => {
  const generated = harvest()
  const checked = readFileSync(new URL('../scripts/scene-compiler/data/harvested-strokes.json', import.meta.url),'utf8')
  assert.equal(JSON.stringify(generated)+'\n',checked)
  assert.deepEqual(Object.keys(generated).sort(), ['add-note-micro','first-project-micro','artifacts','welcome','sign-in','notifications','chats'].sort())
  for (const {sha256,strokes} of Object.values(generated)) {
    assert.match(sha256,/^[0-9a-f]{64}$/)
    assert.ok(strokes.length>0)
    for (const stroke of strokes) {
      assert.ok(stroke.length >= 40)
      assert.ok(stroke.edges.length>=8 && stroke.edges.some(([a,b]) => a!==b))
      assert.ok(stroke.edges.every(([a,b]) => a>0 && b>0))
    }
  }
  const strokes = Object.values(generated).flatMap(s => s.strokes)
  assert.ok(strokes.some(s => s.slits.length))
  assert.ok(strokes.length>=155, `Only ${strokes.length} strokes`)
})
