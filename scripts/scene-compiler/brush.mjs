import { add, area, bounds, cross, crossings, difference, dot, flatten, inside, lerp, norm, normal, repair, sub, toPath, union, unit } from './geometry.mjs'
import { interpolate, synthetic } from './brush-synthetic.mjs'
import { harvested } from './brush-harvested.mjs'

export function hashSeed(sceneSeed, strokeName) {
  let h = 2166136261
  for (const c of `${sceneSeed}\0${strokeName}`) h=Math.imul(h ^ c.codePointAt(0),16777619)
  return h>>>0
}

export function prng(seed) {
  let state=seed>>>0
  return () => {
    state=(state+0x9e3779b9)>>>0
    let x=Math.imul(state^(state>>>16),0x21f0aaad)
    x=Math.imul(x^(x>>>15),0x735a2d97)
    return ((x^(x>>>15))>>>0)/4294967296
  }
}

const sizes = {
  'micro-spot': {load:25,turn:46,slit:4,streak:110},
  compact: {load:16,turn:36,slit:2.5,streak:95},
  canvas: {load:9,turn:26,slit:1.7,streak:60},
}

function spine({d,bow},random) {
  const paths = flatten(d,.11), closed = /[zZ]\s*$/.test(d)
  if (paths.length!==1) throw new TypeError('A stroke must have one centerline')
  const path = paths[0].filter((p,i,a) => !i || norm(sub(p,a[i-1]))>.001)
  if (path.length<2) throw new TypeError('Stroke needs a nonzero length')
  if (closed) path.push(path[0])
  const v = sub(path.at(-1),path[0]), chord=norm(v), n=normal(unit(v))
  const rise = bow ?? (path.length===2 && chord>160 ? chord*(.01+.014*random())*(random()<.5?-1:1) : 0)
  const points = [path[0]], distance = [0]
  for (let i=1; i<path.length; i++) {
    const a=path[i-1], b=path[i], steps=Math.ceil(norm(sub(b,a))/5)
    for (let j=1; j<=steps; j++) {
      const p=lerp(a,b,j/steps), t=dot(sub(p,path[0]),v)/(chord*chord || 1)
      const q=add(p,n,4*t*(1-t)*rise)
      distance.push(distance.at(-1)+norm(sub(q,points.at(-1))))
      points.push(q)
    }
  }
  const length=distance.at(-1)
  if (closed) points.pop()
  const last=points.length-1
  const samples = points.map((p,i) => {
    const before=points[i-1] ?? (closed ? points[last] : p)
    const after=points[i+1] ?? (closed ? points[0] : p)
    const v=unit(sub(i || closed ? p : after,before))
    const w=unit(sub(after,i!==last || closed ? p : before))
    const angle=Math.atan2(cross(v,w),dot(v,w))
    return {p,n:normal(v),angle,s:distance[i],t:distance[i]/length}
  })
  return {samples,length,closed}
}

function load(spine, stroke, size, pigment, width, random) {
  const {samples,closed,length} = spine
  const profile = Array.isArray(stroke.width) ? stroke.width : closed ?
    [.95,1.17,.88,1.04,1.2,.95].map(v => width*v) :
    [.58,1.04,1.18,.94,1.12,1.34,.91,.53].map(v => width*v)
  const radius = Math.min(length*.23,width*2.1)
  const events = samples.filter(p => Math.abs(p.angle)>.015)
  const swell = .23+random()*.09
  for (const row of samples) {
    const {t,s} = row
    let turn=0
    for (const other of events) {
      const gap=Math.abs(other.s-s)
      turn+=other.angle*Math.max(0,1-(closed ? Math.min(gap,length-gap) : gap)/radius)
    }
    // A closed gesture glides back into its initial load at the seam.
    const blend=closed ? Math.max(0,1-(1-t)*length/(width*2)) : 0
    let [l,r]=lerp(pigment.edges(t),pigment.edges(0),blend)
    const contact = Math.max(0,...(stroke.contact??[]).map(u => 1-Math.abs(s-u*length)/(width*2)))
    const target=interpolate(profile,t)*(1-blend)+profile[0]*blend
    const excess=Math.max(0, size.turn-target)
    const accent=Math.min(excess,target*swell*Math.min(2,Math.abs(turn))+excess*contact)
    // Pressure moves the outside shoulder farther than the inside edge.
    const shift=turn>0 ? .65 : .35
    row.left=l*target/2+accent*shift
    row.right=r*target/2+accent*(1-shift)
  }
}

function rotate(v,a) {
  const c=Math.cos(a), s=Math.sin(a)
  return [v[0]*c-v[1]*s,v[1]*c+v[0]*s]
}

function cap({p,n,left,right}, start, fray, random) {
  const direction=start ? normal(n) : normal(n).map(x => -x)
  const size=(left+right)/2, reach=size*(.64+.49*random()), skew=(random()-.5)*.55
  const points=[], count=fray ? 7+Math.floor(random()*10) : 10
  const drag = fray ? .5+random()*1.45 : 0
  for (let i=1; i<count; i++) {
    const theta=i*Math.PI/count, a=(start ? 1 : -1)*Math.cos(theta)
    const offset=(right-left)/2+size*a
    const tooth = fray ? size*drag*(random()-.28)*(random()+.7) : 0
    points.push(add(add(p,n,offset),direction,Math.sin(theta)*(reach*(1+a*skew)+tooth)))
  }
  return points
}

function outline({samples,closed},fray,random) {
  const left=[], right=[]
  for (const {p,n,angle,left:l,right:r} of samples) {
    // Rotate the nib through the outside shoulder. On the inside the path
    // can fold back; positive winding below trims that lobe at the joint.
    const count=Math.max(1,Math.ceil(Math.abs(angle)/.23))
    for (let i=0; i<=count; i++) {
      if (count===1 && i) continue
      const u=rotate(n,angle*(count===1 ? .5 : i/count))
      left.push(add(p,u,-l)); right.push(add(p,u,r))
    }
  }
  right.reverse()
  const raw = closed ? [left,right] : [[...left,...cap(samples.at(-1),false,fray,random),...right,...cap(samples[0],true,false,random)]]
  if (!crossings(raw).length) return raw
  // No detached ink flecks or false counters from an open, doubled-back
  // elbow. A real loop (as opposed to a hairpin) keeps its white interior.
  const minimum = Math.min(...samples.map(p => p.left+p.right))
  return repair(raw).filter(r => area(r)>0 || -area(r)>minimum**2*(closed ? .25 : Math.PI))
    // Intersections retained at higher precision than SVG can be less than
    // one export unit apart. Merge those vertices before fitting the bend.
    .map(r => r.filter((p,i) => norm(sub(p,r.at(i-1)))>.002))
}

function cutTeeth(spine, places, pigment, size, rings, random) {
  const {samples,length} = spine, cuts=[], texture=[]
  for (const requested of places) {
    const centre = requested ?? .35+.39*random()
    const donor = pigment.slits[Math.floor(random()*pigment.slits.length)]
    const roll = donor ? Math.min(1,(donor[1]-donor[0])*3) : random()
    const reach = Math.min(size.streak*(.45+.4*roll+.15*random()),length*.41)
    const count = 1 + Math.floor(random()*(size.load>=25 ? 3 : 2))
    const shift = donor ? donor[2]*.27 : (random()-.5)*.14
    for (let i=0; i<count; i++) {
      const offset=(i-(count-1)/2)*.235 + shift
      const at=centre*length+(random()-.5)*reach*.47, span=reach*(.6+.4*random())
      const row=samples.filter(p => Math.abs(p.s-at)<span/2)
      if (row.length<6 || row.some(p => Math.abs(p.angle)>.21)) continue
      const wide=size.slit*(.8+.51*random())*(donor ? .85+Math.min(.4,donor[3]) : 1)
      const taper=.35+random()*.31
      const a=[], b=[]
      for (const [j,{p,n,angle,left,right}] of row.entries()) {
        const t=j/(row.length-1), axis=rotate(n,angle/2)
        const center=(right-left)/2+(left+right)*offset
        const phase = t<taper ? t/taper : (1-t)/(1-taper)
        const radius=Math.min(wide/2,(left+right)*.085)*phase*(2-phase)*(.56+random()*.76)
        a.push(add(p,axis,center-radius))
        b.push(add(p,axis,center+radius))
      }
      const slit=[...a,...b.slice(1,-1).reverse()]
      if (!slit.every(p => inside(p,rings)) || crossings([slit,...cuts]).length || cuts.some(c => inside(slit[0],[c]))) continue
      cuts.push(slit)
      const box=bounds([slit])
      texture.push({box,at:lerp(box.slice(0,2),box.slice(2)),motif:hashSeed(0,slit.map(p => sub(p,slit[0])).join(';'))})
    }
  }
  return {texture, ink:cuts.length ? difference(rings,union(...cuts.map(c => [c]))) : rings}
}

export function createBrush({engine='synthetic',family='compact',seed=0,excludeScene}={}) {
  const make = {synthetic,harvested}[engine]
  if (!make) throw new TypeError(`Unknown brush: ${engine}`)
  return {stroke(stroke,options={}) {
    const size=sizes[options.family ?? family]
    if (!size) throw new TypeError('Unknown brush size family')
    if (!stroke.name) throw new TypeError('Stroke name required')
    const random=prng(options.seed ?? hashSeed(seed,stroke.name))
    const widths=[stroke.width ?? size.load].flat()
    if (!widths.length || !widths.every(v => Number.isFinite(v) && v>0)) throw new TypeError(`Invalid width for ${stroke.name}`)
    const width=widths.reduce((a,b)=>a+b,0)/widths.length
    const path=spine(stroke,random)
    const places=stroke.tooth===true ? [null] : stroke.tooth || []
    const pigment=make(random,{width,length:path.length,excludeScene,dry:places.length>0})
    load(path,stroke,size,pigment,width,random)
    const outlineRings=outline(path,stroke.fray,random)
    const {ink,texture}=cutTeeth(path,places,pigment,size,outlineRings,random)
    return {ink,texture,rings:ink,source:pigment.source,profile:pigment.profile,get d(){return toPath(ink)}}
  }}
}
