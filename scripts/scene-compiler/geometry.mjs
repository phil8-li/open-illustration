// Coordinates are in master units. A shape is an even-odd list of rings; the
// last-to-first edge is implicit. Keep the paths vector all the way to export.
export const sub = (a,b) => [a[0]-b[0], a[1]-b[1]]
export const dot = (a,b) => a[0]*b[0] + a[1]*b[1]
export const cross = (a,b) => a[0]*b[1] - a[1]*b[0]
export const add = (a,b,t=1) => [a[0]+t*b[0], a[1]+t*b[1]]
export const norm = v => Math.sqrt(dot(v,v))
export const unit = v => add([0,0],v,1/(norm(v)||1))
export const normal = v => [-v[1],v[0]]
export const lerp = (a,b,t=.5) => add(a,sub(b,a),t)
const same = (a,b) => a && b && a[0] === b[0] && a[1] === b[1]

export function area(ring) {
  let sum = 0, prev = ring.at(-1)
  for (const p of ring) { sum += cross(prev,p); prev = p }
  return sum/2
}

export function bounds(rings) {
  let l=Infinity, t=Infinity, r=-Infinity, b=-Infinity
  for (const ring of rings) for (const [x,y] of ring) {
    l=Math.min(x,l); r=Math.max(x,r); t=Math.min(y,t); b=Math.max(y,b)
  }
  return [l,t,r,b]
}

export function inside([x,y], rings) {
  let ink = false
  for (const ring of rings) {
    let a = ring.at(-1)
    for (const b of ring) {
      if ((a[1]>y) !== (b[1]>y) && x < a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1])) ink = !ink
      a = b
    }
  }
  return ink
}

// De Casteljau subdivision with a distance-to-segment bound, not a fixed
// number of steps. It catches a collinear handle that doubles back, too.
function sample(p, a,b,c,d, error, depth=0) {
  const v = sub(d,a), len = dot(v,v)
  function distance(q) {
    const t = Math.max(0,Math.min(1, dot(sub(q,a),v)/(len||1)))
    return norm(sub(q,add(a,v,t)))
  }
  if (depth >= 18 || Math.max(distance(b),distance(c)) <= error) { p.push(d); return }
  const ab = lerp(a,b), bc = lerp(b,c), cd = lerp(c,d)
  const left = lerp(ab,bc), right = lerp(bc,cd), mid = lerp(left,right)
  sample(p,a,ab,left,mid,error,depth+1)
  sample(p,mid,right,cd,d,error,depth+1)
}

export function flatten(d, tolerance=.15) {
  if (!(tolerance > 0)) throw new RangeError('Expected positive path tolerance')
  const tokens = d.match(/[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?|[^\s,]/gi) || []
  const rings = []
  let i=0, cmd, ring
  function invalid() { throw new SyntaxError(`Invalid path near token ${i}: ${tokens[i-1]}`) }
  function number() {
    const n = Number(tokens[i++])
    if (!Number.isFinite(n)) invalid()
    return n
  }
  const point = () => [number(),number()]
  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i])) cmd = tokens[i++]
    if (cmd === 'M') {
      ring = [point()]; rings.push(ring); cmd = 'L'
      continue
    }
    if (!ring) invalid()
    const a = ring.at(-1)
    switch (cmd) {
      case 'L': ring.push(point()); break
      case 'H': ring.push([number(),a[1]]); break
      case 'V': ring.push([a[0],number()]); break
      case 'C': sample(ring,a,point(),point(),point(),tolerance); break
      case 'Q': {
        const b = point(), c = point()
        sample(ring,a,lerp(a,b,2/3),lerp(c,b,2/3),c,tolerance)
        break
      }
      case 'Z': case 'z': ring = cmd = undefined; break
      default: invalid()
    }
  }
  for (const p of rings) if (p.length>1 && same(p[0],p.at(-1))) p.pop()
  return rings
}

// Node the segment arrangement. Integer predicates on a 1/10000-unit grid
// are exact throughout the frame; retain intersections to a finer grid so
// multiple edges at the same event share a vertex. Handle collinear overlaps
// by splitting *both* edges at the ends of the common interval.
const grid = 10000
function segments(shapes) {
  const edges = []
  for (const [shape,rings] of shapes.entries()) for (const ring of rings) {
    const p = ring.map(([x,y]) => [Math.round(grid*x),Math.round(grid*y)])
      .filter((v,i,a) => !same(v,a[i-1]))
    if (same(p[0],p.at(-1))) p.pop()
    for (const [i,a] of p.entries()) {
      const b = p[(i+1)%p.length]
      if (same(a,b)) continue
      edges.push({a,b, v:sub(b,a), shape, p, i, min:Math.min(a[0],b[0]), max:Math.max(a[0],b[0]), cuts:[0,1]})
    }
  }
  return edges.sort((a,b) => a.min-b.min)
}

function visit(edges, hit) {
  for (let i=0; i<edges.length; i++) {
    const e = edges[i]
    for (let j=i+1; j<edges.length && edges[j].min<=e.max; j++) {
      const f = edges[j]
      if (Math.min(e.a[1],e.b[1]) > Math.max(f.a[1],f.b[1]) ||
          Math.min(f.a[1],f.b[1]) > Math.max(e.a[1],e.b[1])) continue
      const q = sub(f.a,e.a), denom = cross(e.v,f.v)
      if (denom) {
        const t = cross(q,f.v)/denom, u = cross(q,e.v)/denom
        if (t>=0 && t<=1 && u>=0 && u<=1) hit(e,f,t,u)
      } else if (!cross(q,e.v)) {
        const k = e.v[0] ? 0 : 1
        const a = q[k]/e.v[k], b = (f.b[k]-e.a[k])/e.v[k]
        const lo = Math.max(0,Math.min(a,b)), hi = Math.min(1,Math.max(a,b))
        if (lo <= hi) {
          hit(e,f,lo,(lo-a)/(b-a))
          if (lo < hi) hit(e,f,hi,(hi-a)/(b-a))
        }
      }
    }
  }
}

const vertex = (e,t) => add(e.a,e.v,t).map(x => Math.round(x*1000)/(grid*1000))
export function crossings(rings) {
  const found = new Map()
  visit(segments([rings]), (e,f,t,u) => {
    const adjacent = e.p === f.p && [1,e.p.length-1].includes(Math.abs(e.i-f.i))
    if (adjacent && (t===0 || t===1) && (u===0 || u===1)) return
    const at = vertex(e,t)
    found.set(String(at),at)
  })
  return [...found.values()]
}

function split(edges) {
  visit(edges, (e,f,t,u) => { e.cuts.push(t); f.cuts.push(u) })
  const atoms = new Map()
  for (const e of edges) {
    let prev = vertex(e,0)
    for (const t of e.cuts.sort((a,b) => a-b)) {
      const point = vertex(e,t)
      if (same(prev,point)) continue
      const forward = prev[0] < point[0] || (prev[0]===point[0] && prev[1]<point[1])
      const [a,b] = forward ? [prev,point] : [point,prev]
      const key = `${a}:${b}`
      if (!atoms.has(key)) atoms.set(key,{a,b, owners:[]})
      atoms.get(key).owners.push([e.shape,forward ? 1 : -1])
      prev = point
    }
  }
  return [...atoms.values()]
}

// Shoot a ray from the midpoint, perpendicular to the dominant coordinate.
// The winding jump across this edge is known, even for exact coincidences.
// No epsilon probe can accidentally skip over a narrow slit.
function classify(atoms, count, accept) {
  const buckets = [new Map(),new Map()]
  const cell = x => Math.floor(x/12)
  for (const atom of atoms) for (const k of [0,1]) {
    const x = atom.a[k], y = atom.b[k]
    for (let i=cell(Math.min(x,y)); i<=cell(Math.max(x,y)); i++) {
      if (!buckets[k].has(i)) buckets[k].set(i,[])
      buckets[k].get(i).push(atom)
    }
  }
  const winding = new Int32Array(count), boundary = []
  for (const edge of atoms) {
    const {a,b} = edge, mid = lerp(a,b)
    const k = Math.abs(b[0]-a[0]) >= Math.abs(b[1]-a[1]) ? 0 : 1
    const side = k ? 1 : -1
    winding.fill(0)
    for (const other of buckets[k].get(cell(mid[k]))) {
      const {a:p,b:q} = other
      if (other===edge || (p[k]>mid[k]) === (q[k]>mid[k])) continue
      const x = p[1-k] + (mid[k]-p[k])*(q[1-k]-p[1-k])/(q[k]-p[k])
      if (x > mid[1-k]) for (const [s,w] of other.owners) winding[s] += w*side*Math.sign(q[k]-p[k])
    }
    const near = accept(winding), sign = side*Math.sign(b[k]-a[k])
    for (const [s,w] of edge.owners) winding[s] += w*sign
    const far = accept(winding)
    if (near !== far) boundary.push(far === (sign>0) ? {a,b} : {a:b,b:a})
  }
  return boundary
}

function stitch(boundary) {
  const outgoing = new Map(), result = []
  for (const e of boundary) {
    const key = String(e.a)
    if (!outgoing.has(key)) outgoing.set(key,[])
    outgoing.get(key).push(e)
  }
  for (const start of boundary) {
    if (start.used) continue
    const ring = []
    let e = start
    while (true) {
      e.used = true
      ring.push(e.a)
      if (same(e.b,start.a)) break
      const choices = outgoing.get(String(e.b))?.filter(c => !c.used)
      if (!choices?.length) throw new Error(`Open boolean boundary at ${e.b}`)
      const v = sub(e.b,e.a)
      const turn = c => Math.atan2(cross(v,sub(c.b,c.a)), dot(v,sub(c.b,c.a)))
      e = choices.length === 1 ? choices[0] : choices.sort((a,b) => turn(b)-turn(a))[0]
    }
    if (ring.length>=3 && area(ring)) result.push(ring)
  }
  return result
}

const clip = (shapes, accept) => stitch(classify(split(segments(shapes)),shapes.length,accept))
const odd = w => (w & 1) !== 0
export const union = (...shapes) => clip(shapes, w => w.some(odd))
export const intersection = (a,b) => clip([a,b], w => w.every(odd))
export const difference = (a,b) => clip([a,b], w => odd(w[0]) && !odd(w[1]))
// A folded offset turns *backwards*. Discard its negative lobe, and keep
// double-covered ink solid rather than punching even-odd holes in a joint.
export const repair = rings => clip([rings], w => w[0]>0)

// Fit Beziers to the noded contours. Solve a two-variable least squares
// problem for handle lengths on the two endpoint tangents; split at the
// worst residual. Corners get their own tangents, never a rounded shortcut.
const number = n => String(Math.round(n*10)/10)
const pair = ([x,y]) => `${number(x)} ${number(y)}`
function fit(p, l,r, left,right, tolerance) {
  const a=p[l], b=p[r], chord = sub(b,a), length = norm(chord)
  const line = `L${pair(b)}`
  if (l+1===r || !tolerance) return line
  const s = [0]
  let straight = true
  for (let i=l+1; i<=r; i++) {
    s.push(s.at(-1) + norm(sub(p[i],p[i-1])))
    if (Math.abs(cross(chord,sub(p[i],a))) > tolerance*length*.65) straight = false
  }
  if (straight && s.at(-1)-length < tolerance) return line
  let aa=0, ab=0, bb=0, ax=0, bx=0
  const samples = []
  for (let i=l+1; i<r; i++) {
    const t = s[i-l]/s.at(-1), u=1-t
    const x = 3*t*u*u, y=3*t*t*u
    const v = sub(p[i],lerp(a,b,t*t*(3-2*t)))
    aa += x*x; ab += x*y*dot(left,right); bb += y*y
    ax += x*dot(v,left); bx += y*dot(v,right)
    samples.push({i,v,x,y})
  }
  const det = aa*bb-ab*ab, clamp = n => n>0 && n<length ? n : length/3
  const m = clamp((ax*bb-bx*ab)/det), n = clamp((bx*aa-ax*ab)/det)
  let worst = tolerance, at = -1
  for (const {i,v,x,y} of samples) {
    const error = norm(add(add(v,left,-x*m),right,-y*n))
    if (error>worst) { worst=error; at=i }
  }
  if (at<0) return `C${pair(add(a,left,m))} ${pair(add(b,right,n))} ${pair(b)}`
  const dir = unit(sub(p[at+1],p[at-1]))
  return fit(p,l,at,left,[-dir[0],-dir[1]],tolerance) + fit(p,at,r,dir,right,tolerance)
}

function contour(ring,tolerance) {
  const p = [...ring,ring[0]], last = ring.length
  let d = `M${pair(p[0])}`, l=0
  for (let r=1; r<=last; r++) {
    if (r<last && dot(unit(sub(p[r],p[r-1])),unit(sub(p[r+1],p[r]))) > .83 && r-l<96) continue
    const left = unit(sub(p[l+1],p[l])), right = unit(sub(p[r-1],p[r]))
    if (tolerance) d += fit(p,l,r,left,right,tolerance)
    else for (let i=l+1; i<=r; i++) d += `L${pair(p[i])}`
    l=r
  }
  return d+'Z'
}

function fitPath(rings,tolerance) {
  const d = rings.map(r => contour(r,tolerance)).join('').replace(/[MLCZ]/g, ' $& ').trim().replaceAll('  ', ' ')
  // Narrow channels need tighter handles, sometimes the original segments.
  if (tolerance && crossings(flatten(d,.05)).length) return fitPath(rings, tolerance>.04 ? tolerance/4 : 0)
  return d
}

function pinch(ring) {
  let current = ring
  for (let pass = 0; pass < 8; pass++) {
    const seen = new Map()
    let cut = null
    for (let i = 0; i < current.length; i++) {
      const key = `${current[i][0]}:${current[i][1]}`
      if (seen.has(key)) { cut = [seen.get(key), i]; break }
      seen.set(key, i)
    }
    if (!cut) break
    const [i, j] = cut
    const a = current.slice(i, j), b = [...current.slice(0, i), ...current.slice(j)]
    const keepA = a.length >= 3 && Math.abs(area(a)) >= 2
    const keepB = b.length >= 3 && Math.abs(area(b)) >= 2
    if (keepA && keepB) return [...pinch(a), ...pinch(b)]
    current = Math.abs(area(a)) >= Math.abs(area(b)) ? a : b
  }
  return current.length >= 3 && Math.abs(area(current)) >= 0.05 ? [current] : []
}

export function toPath(rings,tolerance=.25) {
  const valid = rings.filter(r => r.length>=3)
  let d = fitPath(valid,tolerance)
  if (!tolerance || d.includes('C')) return d
  // A perfectly simple folded edge can double back or pinch at a degree-4
  // vertex after snapping to the master's 0.1 grid. Re-node each snapped
  // contour in its original winding and drop microscopic snapped slivers.
  for (let pass = 0; pass < 4; pass++) {
    const snapped = flatten(d)
    if (!crossings(snapped).length) return d
    const clean = snapped.flatMap(ring => {
      const reverse = area(ring)<0
      const result = repair([reverse ? ring.toReversed() : ring]).flatMap(pinch)
      return reverse ? result.map(r => r.toReversed()) : result
    })
    d = fitPath(clean,tolerance)
    if (d.includes('C')) return d
  }
  return d
}

// Front to back: gather the masks above each deposit, then union the
// remaining ink. Equivalent to destination-out then paint back to front.
export function composeStill(layers) {
  const visible = []
  let mask = []
  for (const layer of layers.toReversed()) {
    if (layer.rest === 'hidden') continue
    const ink = flatten(layer.ink)
    visible.push(mask.length ? difference(ink,mask) : ink)
    if (layer.silhouette) mask = union(mask,flatten(layer.silhouette))
  }
  return toPath(visible.length===1 ? visible[0] : union(...visible))
}
