// Offline preview only. The compiler never reads rendered pixels back as art.
import { createHash, randomInt } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import pako from 'pako'
import sharp from 'sharp'
import { makePngChunk, PNG_SIGNATURE } from '../../png.mjs'

export const reviewTimes = Object.freeze([0, .12, .24, .36, .48, .60, .72, .86, .96])
const sizes = new Map([['micro-spot', [64]], ['compact', [160,224]], ['canvas', [520]]])
const themes = {
  light: ['fdfbf6', '262c28'],
  dark: ['292620', 'f4ecde'],
}

// Reuse the same coverage for both polarities. No EXIF, comments, timestamps,
// source-specific palettes or identifying data from the input survive.
function palette([paper, ink]) {
  const bg = Buffer.from(paper, 'hex'), fg = Buffer.from(ink, 'hex')
  const rgb = Buffer.alloc(256*3)
  for (let i=0; i<256; i++) for (let c=0; c<3; c++) {
    rgb[i*3+c] = Math.round((bg[c]*(255-i) + fg[c]*i)/255)
  }
  return makePngChunk('PLTE', rgb)
}

async function savePair(stem, {width, height, data}) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8  // one coverage byte per pixel
  header[9] = 3  // indexed RGB
  const rows = Buffer.alloc((width+1)*height)
  for (let y=0; y<height; y++) data.copy(rows, y*(width+1)+1, y*width, (y+1)*width)
  const pixels = makePngChunk('IDAT', Buffer.from(pako.deflate(rows)))
  for (const [tone, colors] of Object.entries(themes)) {
    const png = Buffer.concat([PNG_SIGNATURE, makePngChunk('IHDR', header), palette(colors), pixels, makePngChunk('IEND', Buffer.alloc(0))])
    await writeFile(`${stem}-${tone}.png`, png)
  }
}

async function render(svg, width) {
  const height = width*3/4
  // Render directly to the target viewport; resampling a large PNG would
  // change the perceived weight of thin slits at 64 px.
  const source = svg.replace(/<svg\b[^>]*>/i, tag => {
    const root = tag.replace(/\s(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    return root.slice(0,-1) + ` width="${width}" height="${height}">`
  })
  const data = await sharp(Buffer.from(source)).ensureAlpha().extractChannel('alpha').raw().toBuffer()
  if (data.length !== width*height) throw new Error('Unexpected review viewport')
  return {width, height, data}
}

// Tiny fixed pixel digits keep the *index sheet* independent of local fonts.
// No marks of any kind are added to the individual pictures or motion strips.
const digits = ['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717']
function drawId(image, id, left, top) {
  for (const digit of id) {
    for (let y=0; y<10; y++) for (let x=0; x<6; x++) {
      if (digits[digit][y>>1] & (4 >> (x>>1))) image.data[(top+y)*image.width + left+x] = 180
    }
    left += 8
  }
}

function grid(images, columns, ids) {
  const {width:w, height:h} = images[0]
  const label = ids ? 20 : 0
  const width = columns*w, height = Math.ceil(images.length/columns)*(h+label)
  const image = {width, height, data:Buffer.alloc(width*height)}
  images.forEach(({data},i) => {
    const x = (i%columns)*w, y = Math.floor(i/columns)*(h+label)
    for (let row=0; row<h; row++) data.copy(image.data, (y+row)*width+x, row*w, (row+1)*w)
    if (ids) drawId(image, ids[i], x+w/2-ids[i].length*4, y+h+2)
  })
  return image
}

function validate({name, source, family, svg, frames}) {
  if (!name || !source || !sizes.has(family)) throw new Error('Expected name, source and a known size family')
  if (frames !== undefined && (!Array.isArray(frames) || frames.length !== 9)) throw new Error('Expected nine motion frames')
  for (const art of [svg, ...(frames ?? [])]) {
    if (typeof art !== 'string' || !/<svg\b[^>]*\bviewBox\s*=/.test(art)) throw new Error('Expected SVG with a viewBox')
    if (/<(?:text|image|foreignObject|script)\b/i.test(art)) throw new Error('Use unlabeled vector art only: no text or embedded media')
  }
}

/** Input SVGs are trusted, local, transparent compiler previews or reviewed masters. */
export async function reviewPack({items, out, seed=randomInt(2 ** 47, 2 ** 48)}) {
  if (!Array.isArray(items) || !items.length) throw new Error('Expected review items')
  items.forEach(validate)
  const used = new Set()
  for (const [family, group] of Map.groupBy(items, item => item.family)) {
    const anchors = group.filter(item => item.source === 'reviewed')
    const candidates = group.length - anchors.length
    const names = new Set(anchors.map(item => item.name).filter(name => !used.has(name)))
    const missing = candidates - names.size
    if (missing > 0) throw new Error(`Missing ${missing} ${family} anchor${missing === 1 ? '' : 's'} for ${candidates} candidates. Use a smaller batch.`)
    if (names.size !== anchors.length) throw new Error(`Duplicate reviewed anchor in ${family}`)
    for (const name of names) used.add(name)
    // A reviewed-only manifest is the documented presentation smoke test.
    if (candidates && anchors.length > candidates) throw new Error(`Too many ${family} anchors for ${candidates} candidates`)
  }
  await mkdir(out, {recursive:true})
  if ((await readdir(out)).length) throw new Error('Use an empty directory; stale images would invalidate the key')
  const blind = join(out, 'blind')
  for (const dir of ['real','large','sheets']) await mkdir(join(blind,dir), {recursive:true})

  if (items.some(item => item.frames)) await mkdir(join(out,'motion'))

  // Rank input positions, never source names. A new seed reshuffles the same
  // batch; changing the ink does not move a subject to a different position.
  const order = items.map((item,i) => ({item, rank:createHash('sha256').update(`${seed}:${i}`).digest()}))
  order.sort((a,b) => Buffer.compare(a.rank,b.rank))
  const key = [], sheets = new Map()
  for (const {item:{name,source,family,svg,frames}} of order) {
    const id = String(key.length+1).padStart(3,'0')
    key.push({id,name,source,family,seed})
    const widths = sizes.get(family)
    for (const width of [...widths,672]) {
      const image = await render(svg,width)
      await savePair(join(blind, width===672 ? 'large' : 'real', `${id}-${width}`), image)
      if (width!==672) {
        const slug = `${family}-real` + (width===widths[0] ? '' : `-${width}`)
        if (!sheets.has(slug)) sheets.set(slug,[])
        sheets.get(slug).push({image,id})
      }
    }
    if (frames) {
      const width = widths.at(-1)
      const images = await Promise.all(frames.map(frame => render(frame,width)))
      await savePair(join(out,'motion',`${id}-${width}`), grid(images,3))
    }
  }
  for (const [slug,cells] of sheets) {
    const columns = Math.min(cells.length, cells[0].image.width>224 ? 2 : 4)
    const sheet = grid(cells.map(c=>c.image), columns, cells.map(c=>c.id))
    await savePair(join(blind,'sheets',slug), sheet)
  }
  await writeFile(join(out,'answer-key.json'), JSON.stringify(key,null,2)+'\n')
  return key
}

if (import.meta.main) {
  const [path, out] = process.argv.slice(2)
  if (!path || !out) throw new Error('Usage: node scripts/scene-compiler/quality/review-pack.mjs manifest.json output-dir')
  const {seed, items} = JSON.parse(await readFile(path, 'utf8'))
  const load = value => /^\s*</.test(value) ? value : readFile(resolve(dirname(path),value),'utf8')
  for (const item of items) {
    item.svg = await load(item.svg)
    if (item.frames) item.frames = await Promise.all(item.frames.map(load))
  }
  await reviewPack({items, out, seed})
}
