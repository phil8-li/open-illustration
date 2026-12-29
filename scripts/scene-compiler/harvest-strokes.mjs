// Recover the fude's two edges directly from reviewed vectors. Run with
// node scripts/scene-compiler/harvest-strokes.mjs to refresh the library.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { add, area, cross, dot, flatten, lerp, norm, normal, sub, union, unit } from './geometry.mjs'

const style = new URL('../../styles/ink-illustration/', import.meta.url)
const sources = ['add-note-micro','first-project-micro','artifacts','welcome','sign-in','notifications','chats']
const round = n => Math.round(n*100)/100
const length = line => line.reduce((s,p,i) => i ? s+norm(sub(p,line[i-1])) : s,0)

// Even sampling by arc length. A slit is temporarily closed to measure the
// complete gesture; retain its location and shape in local stroke space.
function resample(points, step) {
  const total = length(points), count = Math.max(1,Math.ceil(total/step))
  const samples = [points[0]]
  let j=1, start=0
  for (let i=1; i<count; i++) {
    const at = i*total/count
    let size = norm(sub(points[j],points[j-1]))
    while (start+size < at) {
      start += size; j++
      size = norm(sub(points[j],points[j-1]))
    }
    samples.push(lerp(points[j-1],points[j],(at-start)/size))
  }
  return [...samples,points.at(-1)]
}

// Follow normals from one edge to an opposing edge. Ignore junctions and
// abrupt changes of partner: a cross-section of two strokes is not a brush.
function opposite(p, n, edges) {
  let width=110, partner
  for (const {a,v} of edges) {
    const det = cross(n,v)
    if (!det) continue
    const dx = a[0]-p[0], dy = a[1]-p[1]
    const u = (dx*n[1]-dy*n[0])/det
    if (u<0 || u>1) continue
    const t = (dx*v[1]-dy*v[0])/det
    if (t>.2 && t<width) { width=t; partner=v }
  }
  if (!partner || width<4 || cross(n,unit(partner))<.72) return
  return {p:add(p,n,width/2),n,width}
}

// Straighten about a low-pass centre line, not the pointwise midpoint — the
// latter would discard the independent motion of the two edges. Samples are
// implicit (s = i / (count - 1)); no source coordinates are replayed.
function straighten(run, holes) {
  const line = run.map(s => s.p), size = length(line)
  if (size<40 || run.length<8) return
  const stations = resample(line,4)
  const edges = [], slits = []
  let j=0
  for (const [i,p] of stations.entries()) {
    while (j+1<run.length && norm(sub(run[j+1].p,p))<norm(sub(run[j].p,p))) j++
    const {n,width} = run[j]
    const radius = Math.min(i,stations.length-1-i,4)
    let shift = 0
    for (let k=-radius; k<=radius; k++) shift += dot(sub(stations[i+k],p),n)/(2*radius+1)
    if (Math.abs(shift)>.38*width) return
    edges.push([round(width/2+shift),round(width/2-shift)])
  }
  if (!edges.some(([a,b]) => a!==b)) return
  for (const hole of holes) {
    let lo=Infinity, hi=-Infinity, min=Infinity, max=-Infinity
    for (const [i,{p,n,width}] of run.entries()) {
      const d = sub(hole[0],p)
      if (dot(d,d)>width*width) continue
      for (const point of hole) {
        const v = sub(point,p), off = dot(v,n)/width
        if (Math.abs(cross(v,n))>3 || Math.abs(off)>.49) continue
        lo=Math.min(lo,i); hi=Math.max(hi,i); min=Math.min(min,off); max=Math.max(max,off)
      }
    }
    if (hi-lo>=2 && max-min>.005) slits.push([round(lo/(run.length-1)),round(hi/(run.length-1)),round((min+max)/2),round(max-min)])
  }
  return {length:round(size), edges, slits}
}

function extract(shape) {
  const holes = shape.filter(r => area(r)<0 && -area(r)/length([...r,r[0]]) < 4.5)
  const rings = shape.filter(r => !holes.includes(r))
  const edges = rings.flatMap(r => r.map((a,i) => ({a,v:sub(r[(i+1)%r.length],a)})))
  const strokes = []
  for (const ring of rings) {
    const line = resample([...ring,ring[0]], 3.8)
    let run=[]
    function finish() {
      const stroke = straighten(run,holes)
      if (stroke) strokes.push(stroke)
      run=[]
    }
    for (let i=2; i<line.length-2; i++) {
      const n = normal(unit(sub(line[i+2],line[i-2])))
      // Follow each pair in only one direction, divided on a diagonal so
      // neither horizontal nor vertical gestures split at a slight bow.
      const sample = n[0]+.58*n[1] > 0 ? opposite(line[i],n,edges) : null
      if (!sample) { finish(); continue }
      const prev = run.at(-1)
      if (prev && (dot(n,prev.n)<.95 || norm(sub(prev.p,sample.p))>8 ||
          Math.abs(sample.width-prev.width)>.26*prev.width || run.length>=125)) finish()
      run.push(sample)
    }
    finish()
  }
  return strokes
}

export function harvest() {
  const catalog = JSON.parse(readFileSync(new URL('catalog.json',style)))
  return Object.fromEntries(sources.map(name => {
    const file = catalog[name].src, svg = readFileSync(new URL(file,style),'utf8')
    const sha256 = createHash('sha256').update(svg).digest('hex')
    const strokes = extract(union(flatten(svg.match(/ d="([^"]+)"/)[1],.1)))
    return [name,{file,sha256,strokes}]
  }))
}

if (import.meta.main) writeFileSync(new URL('data/harvested-strokes.json',import.meta.url), JSON.stringify(harvest())+'\n')
