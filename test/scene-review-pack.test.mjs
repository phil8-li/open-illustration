import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { reviewPack, reviewTimes } from '../scripts/scene-compiler/quality/review-pack.mjs'

async function temporary(t) {
  const path = await mkdtemp(join(tmpdir(), 'ink-pack-'))
  t.after(() => rm(path, { force: true, recursive: true }))
  return path
}

const picture = (x=32) => `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 64 48"><title>secret-name</title><path fill="currentColor" d="M${x-2} 10h4v28h-4Z"/></svg>`
const items = [
  { name:'secret-name', source:'reviewed', family:'micro-spot', svg:picture() },
  { name:'new-art', source:'candidate', family:'compact', svg:picture(), frames:Array.from({length:9}, (_,i) => picture(8+6*i)) },
  { name:'new-spot', source:'candidate', family:'micro-spot', svg:picture() },
  { name:'old-art', source:'reviewed', family:'compact', svg:picture() },
]

test('the blind folder reveals no names; every ID maps to the same image at true size in both polarities', async t => {
  const out = await temporary(t)
  const key = await reviewPack({items, out, seed:37})
  assert.deepEqual(JSON.parse(await readFile(join(out, 'answer-key.json'), 'utf8')), key)
  assert.deepEqual(key.map(k => k.id), ['001','002','003','004'])
  assert.deepEqual(key.map(k => k.name).sort(), items.map(i => i.name).sort())
  assert.notDeepEqual(key.map(k => k.name), items.map(i => i.name))
  const dir = join(out, 'blind')
  for (const path of await readdir(dir, {recursive:true})) {
    assert.doesNotMatch(path, /secret-name|new-|old-|candidate|reviewed|answer|\.json$/)
    if (path.endsWith('.png')) assert.ok(!(await readFile(join(dir,path))).includes('secret-name'))
  }
  for (const {id, family} of key) {
    const sizes = family === 'micro-spot' ? [64,672] : [160,224,672]
    for (const [tone,bg,fg] of [['light','fdfbf6','262c28'],['dark','292620','f4ecde']]) {
      for (const width of sizes) {
        const file = join(dir, width === 672 ? 'large' : 'real', `${id}-${width}-${tone}.png`)
        const {data,info} = await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true})
        assert.deepEqual([info.width,info.height], [width,width*3/4])
        assert.equal(data.toString('hex',0,3), bg)
        const middle = 3*(width*info.height/2+width/2)
        assert.equal(data.toString('hex',middle,middle+3), fg)
      }
      const sheet = await sharp(join(dir,'sheets',`${family}-real-${tone}.png`)).metadata()
      assert.ok(sheet.width >= 2*sizes[0] && sheet.height >= sizes[0]*3/4)
    }
  }
  assert.deepEqual(reviewTimes, [0,.12,.24,.36,.48,.60,.72,.86,.96])
  const id = key.find(x => x.name === 'new-art').id
  const strip = join(out,'motion',`${id}-224-light.png`)
  const {data,info} = await sharp(strip).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height], [672,504])
  for (let i=0; i<9; i++) {
    const x = 224*(i%3)+(8+6*i)*3.5, y = Math.floor(i/3)*168+84
    const offset = 3*(y*672+x)
    assert.equal(data.toString('hex',offset,offset+3), '262c28')
  }
})

test('the CLI resolves files relative to its manifest and reproduces the seeded order and pixels', async t => {
  const base = await temporary(t)
  const svg = picture()
  await writeFile(join(base,'ink.svg'),svg)
  await writeFile(join(base,'input.json'), JSON.stringify({seed:9,items:items.map(({name,source,family})=>({name,source,family,svg:'ink.svg'}))}))
  const generate = dest => execFileSync(process.execPath,['scripts/scene-compiler/quality/review-pack.mjs',join(base,'input.json'),join(base,dest)])
  generate('one'); generate('two')
  for (const path of await readdir(join(base,'one'), {recursive:true})) {
    if (/\.(json|png)$/.test(path)) assert.deepEqual(await readFile(join(base,'one',path)),await readFile(join(base,'two',path)),path)
  }
  await assert.rejects(reviewPack({items, out:join(base,'one'), seed:9}), /empty|exists/i)
})

test('invalid strips and scene identifiers embedded in the art are refused before rendering', async t => {
  const out = await temporary(t)
  for (const [extra,re] of [[{frames:[picture()]},/nine|9/i], [{svg:picture().replace('<title>', '<text>').replace('</title>', '</text>')}, /text|label/i]]) {
    await assert.rejects(reviewPack({items:[{...items[0],...extra}], out, seed:9}), re)
    assert.deepEqual(await readdir(out), [])
  }
})

test('private random seeds reproduce the order within pairs', async t => {
  const seeds = new Set(), first = new Set()
  for (let i=0; i<10; i++) {
    const out = await temporary(t)
    const pair = [items[0], {...items[2], name:'drawing-'+i}]
    const key = await reviewPack({items:pair,out})
    const [{seed}] = JSON.parse(await readFile(join(out,'answer-key.json')))
    assert.ok(seed && seed !== 1)
    seeds.add(seed)
    assert.deepEqual(await reviewPack({items:pair, out:await temporary(t), seed}), key)
    for (const file of await readdir(out,{recursive:true})) {
      if (file.endsWith('.png')) assert.ok(!(await readFile(join(out,file))).includes(String(seed)))
    }
    first.add((await reviewPack({items:pair, out:await temporary(t), seed:i}))[0].source)
  }
  assert.equal(seeds.size,10)
  assert.equal(first.size,2)
})

test('manifest packs require distinct anchors per family and report the deficit', async t => {
  const base = await temporary(t)
  const manifest = join(base,'input.json')
  const out = join(base,'out')
  for (const family of ['compact','micro-spot','canvas']) {
    for (const [count, anchors] of [[4,['a','b']], [2,['a','a']], [3,[]], [5,['a','b','a','c','c']]]) {
      const batch = Array.from({length:count}, (_,i) => ({name:'drawing-'+i, family, source:i%2?'new':'candidate', svg:picture(i+6)}))
      for (const name of anchors) batch.push({name, family, source:'reviewed', svg:picture()})
      batch.push({...items[0], family:family==='compact'?'canvas':'compact'})
      await writeFile(manifest, JSON.stringify({items:batch}))
      const missing = count - new Set(anchors).size
      assert.throws(() => execFileSync(process.execPath,['scripts/scene-compiler/quality/review-pack.mjs',manifest,out], {stdio:'pipe'}), new RegExp('missing '+missing+' '+family+' anchor','i'))
      assert.deepEqual(await readdir(base), ['input.json'])
    }
  }
  await assert.rejects(reviewPack({items:[items[0],items[0],items[2]], out}), /duplicate|repeated/i)
  assert.equal((await reviewPack({items:[items[0], {...items[0], name:'other'}], out})).length, 2)
})
