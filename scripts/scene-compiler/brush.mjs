import { add, area, bounds, cross, crossings, difference, dot, flatten, inside, lerp, norm, normal, repair, sub, toPath, union, unit } from './geometry.mjs'
import { interpolate, synthetic } from './brush-synthetic.mjs'
import { harvested } from './brush-harvested.mjs'
import { calibration, gesture } from './brush-gesture.mjs'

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

// Calibrated directly against the seven GOLD masters: micro-spot (A19/A20) has
// steadier marker-like weight, restrained turn swell, and blunt rounded caps;
// compact (A01/A04/A09/A10/A11) carries richer landing-to-turn contrast with
// fine, broken longitudinal dry-brush streaks rather than wide parallel bars.
const sizes = {
  'micro-spot': {
    load:24, turn:40, slit:2.75, streak:175,
    swell:[.14,.06], explicitMix:.68,
    cap:[.54,.30], skew:.34, fray:[.22,.46],
    open:[.70,1.01,1.14,.95,1.09,1.22,.93,.68],
    closed:[.94,1.12,.91,1.04,1.15,.95],
    bite:[0,0], slitMax:.26,
  },
  compact: {
    load:16, turn:29, slit:1.6, streak:165,
    swell:[.10,.07], explicitMix:.52,
    cap:[.46,.28], skew:.30, fray:[.18,.42],
    open:[.72,1.00,1.13,.93,1.09,1.22,.91,.68],
    closed:[.92,1.12,.90,1.04,1.14,.94],
    bite:[.9,1.9], slitMax:.34,
  },
  canvas: {
    load:9, turn:22, slit:1.25, streak:105,
    swell:[.11,.07], explicitMix:.55,
    cap:[.46,.28], skew:.30, fray:[.18,.42],
    open:[.68,1.00,1.15,.93,1.10,1.24,.89,.66],
    closed:[.92,1.13,.89,1.05,1.15,.94],
    bite:[.5,1.1], slitMax:.34,
  },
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

function load(spine, stroke, size, pigment, width, places, random) {
  const {samples,closed,length} = spine
  const explicit = Array.isArray(stroke.width)
  const profile = explicit ? stroke.width : (closed ? size.closed : size.open).map(v => width*v)
  const radius = Math.min(length*.21,width*1.9)
  const events = samples.filter(p => Math.abs(p.angle)>.018)
  const swell = size.swell[0]+random()*size.swell[1]
  // Attenuate donor/synthetic modulation when the caller already supplied a
  // width profile so the two envelopes do not compound into extreme swells.
  const mix = explicit ? size.explicitMix : 1
  for (const row of samples) {
    const {t,s} = row
    let turn=0
    for (const other of events) {
      const gap=Math.abs(other.s-s)
      turn+=other.angle*Math.max(0,1-(closed ? Math.min(gap,length-gap) : gap)/radius)
    }
    // A closed gesture glides back into its initial load at the seam.
    const blend=closed ? Math.max(0,1-(1-t)*length/(width*2)) : 0
    const [rawL,rawR]=lerp(pigment.edges(t),pigment.edges(0),blend)
    const l = 1+(rawL-1)*mix, r = 1+(rawR-1)*mix
    const contact = Math.max(0,...(stroke.contact??[]).map(u => 1-Math.abs(s-u*length)/(width*2)))
    const target=interpolate(profile,t)*(1-blend)+profile[0]*blend
    const excess=Math.max(0, size.turn-target)
    const accent=Math.min(excess,target*swell*Math.min(1.8,Math.abs(turn))+excess*contact)
    // Pressure moves the outside shoulder farther than the inside edge.
    const shift=turn>0 ? .62 : .38
    row.left=l*target/2+accent*shift
    row.right=r*target/2+accent*(1-shift)
  }
  // Subtle, shallow outer-edge dry-brush bite inside declared tooth stretches
  // avoids razor-clean vector borders without creating detached flecks or wobble.
  if (length >= 135 && places.length && size.bite[1] > 0) {
    for (const requested of places) {
      const centre = requested ?? .35+.35*random()
      const bites = 1 + Math.floor(random()*3)
      const primarySide = random() < .5 ? 'left' : 'right'
      for (let i=0; i<bites; i++) {
        const side = i === 0 || random() < .7 ? primarySide : (primarySide === 'left' ? 'right' : 'left')
        const span = 18 + random()*30
        const at = centre*length + (random()-.5)*Math.min(size.streak*.75, length*.36)
        if (!closed && (at - span/2 < 20 || at + span/2 > length - 20)) continue
        const depth = size.bite[0] + random()*(size.bite[1]-size.bite[0])
        const peak = .32 + random()*.36
        const affected = samples.filter(p => Math.abs(p.s-at) <= span/2)
        if (affected.length < 4 || affected.some(p => Math.abs(p.angle) > .26 || p.left+p.right < 13)) continue
        for (const [j,row] of affected.entries()) {
          const t = j/(affected.length-1)
          const phase = t < peak ? t/peak : (1-t)/(1-peak)
          const cut = Math.min(depth, (row.left+row.right)*.14)*phase*(2-phase)*(.78+.36*random())
          row[side] = Math.max(2.5, row[side]-cut)
        }
      }
    }
  }
}

function rotate(v,a) {
  const c=Math.cos(a), s=Math.sin(a)
  return [v[0]*c-v[1]*s,v[1]*c+v[0]*s]
}

function cap({p,n,left,right}, start, fray, cfg, random) {
  const direction=start ? normal(n) : normal(n).map(x => -x)
  const radius=(left+right)/2
  const reach=radius*(cfg.cap[0]+cfg.cap[1]*random()), skew=(random()-.5)*cfg.skew
  const points=[], count=fray ? 6+Math.floor(random()*6) : 10
  const drag = fray ? cfg.fray[0]+random()*cfg.fray[1] : 0
  for (let i=1; i<count; i++) {
    const theta=i*Math.PI/count, a=(start ? 1 : -1)*Math.cos(theta)
    const offset=(right-left)/2+radius*a
    const tooth = fray ? radius*drag*(random()-.32)*(random()+.55) : 0
    const ext = Math.max(radius*.05, reach*(1+a*skew)+tooth)
    points.push(add(add(p,n,offset),direction,Math.sin(theta)*ext))
  }
  return points
}

function outline({samples,closed},fray,cfg,random) {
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
  const raw = closed ? [left,right] : [[...left,...cap(samples.at(-1),false,fray,cfg,random),...right,...cap(samples[0],true,false,cfg,random)]]
  if (!crossings(raw).length) return raw
  // No detached ink flecks or false counters from an open, doubled-back
  // elbow. A real loop (as opposed to a hairpin) keeps its white interior.
  const minimum = Math.min(...samples.map(p => p.left+p.right))
  return repair(raw).filter(r => area(r)>0 || -area(r)>minimum**2*(closed ? .25 : Math.PI))
    // Intersections retained at higher precision than SVG can be less than
    // one export unit apart. Merge those vertices before fitting the bend.
    .map(r => r.filter((p,i) => norm(sub(p,r.at(i-1)))>.002))
}

function makeSlit(samples, at, span, offset, wide, taper, rings, cuts, random) {
  const row=samples.filter(p => Math.abs(p.s-at)<span/2)
  if (row.length<4 || row.some(p => Math.abs(p.angle)>.34)) return null
  const a=[], b=[]
  for (const [j,{p,n,angle,left,right}] of row.entries()) {
    const t=j/(row.length-1), axis=rotate(n,angle/2)
    const total=left+right
    const center=(right-left)/2+total*offset
    const phase = t<taper ? t/taper : (1-t)/(1-taper)
    const radius=Math.min(wide/2,total*.078)*phase*(2-phase)*(.62+random()*.56)
    a.push(add(p,axis,center-radius))
    b.push(add(p,axis,center+radius))
  }
  const slit=[...a,...b.slice(1,-1).reverse()]
  if (Math.abs(area(slit)) < 8) return null
  if (!slit.every(p => inside(p,rings)) || crossings([slit,...cuts]).length || cuts.some(c => inside(slit[0],[c]))) return null
  return slit
}

function cutTeeth(spine, places, pigment, size, rings, random) {
  const {samples,length} = spine, cuts=[], texture=[]
  function record(slit) {
    if (!slit) return false
    cuts.push(slit)
    const box=bounds([slit])
    texture.push({box,at:lerp(box.slice(0,2),box.slice(2)),motif:hashSeed(0,slit.map(p => sub(p,slit[0])).join(';'))})
    return true
  }
  for (const requested of places) {
    const centre = requested ?? .32+.40*random()
    const anchor = samples[Math.min(samples.length-1, Math.floor(centre*(samples.length-1)))]
    const localWidth = anchor ? anchor.left+anchor.right : size.load
    const donor = pigment.slits[Math.floor(random()*pigment.slits.length)]
    // 1–2 irregular staggered lanes split into broken collinear dashes, matching
    // traced GOLD dry-brush streaks (narrow, skipped) instead of comb bars.
    const lanes = localWidth >= 19 && random() < .68 ? 2 : 1
    const baseLimit = size.slitMax === .34 ? .30 : size.slitMax - .04
    const baseOffset = donor ? Math.max(-baseLimit, Math.min(baseLimit, donor[2]*.75)) : (random()-.5)*(baseLimit/.30)*.44
    let added = 0
    for (let lane=0; lane<lanes; lane++) {
      const sign = random() < .5 ? -1 : 1
      const offset = lane === 0 ? baseOffset : Math.max(-size.slitMax, Math.min(size.slitMax, baseOffset + sign*(.22+random()*.18)))
      const broken = pigment.source === 'gesture'
      const dashes = (broken ? 2 : 1) + Math.floor(random()*(length >= 220 ? 3 : 2))
      const window = Math.min(size.streak*(.55+.45*random()), length*.48)
      let cursor = centre*length - window/2 + random()*18
      for (let d=0; d<dashes; d++) {
        const span = broken ? 15 + random()*29 : 18 + random()*42
        const at = cursor + span/2
        cursor += broken ? span + 4 + random()*17 : span + 14 + random()*26
        if (at + span/2 > length - 10 || at - span/2 < 10) continue
        const wide = size.slit*(.76+.48*random())*(donor ? .86+Math.min(.28,donor[3]) : 1)
        const taper = .30 + random()*.40
        const jitter = offset + (random()-.5)*(broken ? .15 : .06)
        if (record(makeSlit(samples, at, span, jitter, wide, taper, rings, cuts, random))) added++
      }
    }
    if (!added) {
      const span = Math.min(34, length*.28)
      record(makeSlit(samples, centre*length, span, (random()-.5)*.18, size.slit*1.05, .45, rings, cuts, random))
    }
  }
  return {texture, ink:cuts.length ? difference(rings,union(...cuts.map(c => [c]))) : rings}
}

export function createBrush({engine='synthetic',family='compact',seed=0,excludeScene}={}) {
  const make = {synthetic,harvested,gesture}[engine]
  if (!make) throw new TypeError(`Unknown brush: ${engine}`)
  return {stroke(stroke,options={}) {
    const fam = options.family ?? family
    const size=sizes[fam]
    if (!size) throw new TypeError('Unknown brush size family')
    if (!stroke.name) throw new TypeError('Stroke name required')
    const gestural = make === gesture
    if (!gestural && stroke.open != null) throw new TypeError('open requires the gesture brush')
    // Only the cap and dry-slit tools use a stream, keyed to geometry.
    const random=prng(gestural ? hashSeed(0,stroke.d) : options.seed ?? hashSeed(seed,stroke.name))
    const widths=[stroke.width ?? (gestural && fam !== 'canvas' ? calibration(fam).load : size.load)].flat()
    if (!widths.length || !widths.every(v => Number.isFinite(v) && v>0)) throw new TypeError(`Invalid width for ${stroke.name}`)
    const width=widths.reduce((a,b)=>a+b,0)/widths.length
    const path=spine(gestural ? {bow:0,...stroke} : stroke,random)
    const places=stroke.tooth===true ? [null] : stroke.tooth || []
    const pigment=gestural ? gesture(path,stroke,fam,width) : make(random,{width,length:path.length,family:fam,excludeScene,dry:places.length>0})
    if (!gestural) load(path,stroke,size,pigment,width,places,random)
    const outlineRings=outline(path,stroke.fray,size,random)
    const tooth = gestural ? {...size, slit:pigment.slit*1.8} : size
    const {ink,texture}=cutTeeth(path,places,pigment,tooth,outlineRings,random)
    return {ink,texture,rings:ink,source:pigment.source,profile:pigment.profile,get d(){return toPath(ink)}}
  }}
}
