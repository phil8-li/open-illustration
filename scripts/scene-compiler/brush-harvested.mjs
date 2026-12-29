import library from './data/harvested-strokes.json' with { type:'json' }

// Normalise against mean *source* load, rather than making the two sides
// equal. Changing the destination pressure still preserves nib displacement.
const profiles = Object.entries(library).flatMap(([source,{strokes}]) => strokes.map((s,i) => ({
  ...s, source, id:`${source}:${i}`,
  family: source.endsWith('-micro') ? 'micro-spot' : 'compact',
  mean:s.edges.reduce((sum,[l,r]) => sum+l+r,0)/s.edges.length,
})))

const clamps = {
  'micro-spot': [0.72, 1.28],
  compact: [0.72, 1.28],
  canvas: [0.68, 1.32],
}

export function harvested(random, { length, width, family = 'compact', excludeScene, dry }) {
  const [lo, hi] = clamps[family] ?? clamps.compact
  const pool = profiles.filter(p => p.source!==excludeScene && (!dry || p.slits.length))
  // Prefer donors from the same optical family so micro-spot keeps its chunky
  // marker poise even when the rebuilt master itself is excluded.
  const ranked = pool.map(p => ({
    p,
    score: Math.abs(Math.log(p.length/length))*.65 + Math.abs(Math.log(p.mean/width)) +
      (p.family === family ? 0 : 0.45),
  }))
  ranked.sort((a,b) => a.score-b.score)
  const {p} = ranked[Math.floor(random()*Math.min(32,ranked.length))]
  // Deterministic local time warp and handedness keep two uses of one
  // sample distinct without a mutable deck that changes with author order.
  const reverse = random()<.5, drift = (random()-.5)*.54
  return {
    source:p.source, profile:p.id, slits:p.slits,
    edges(t) {
      if (reverse) t=1-t
      const x=(t+drift*t*(1-t))*(p.edges.length-1), i=Math.floor(x), u=x-i
      const [l,r]=p.edges[i], [a,b]=p.edges[i+1] ?? p.edges[i]
      const ratio = n => Math.min(hi,Math.max(lo,2*n/p.mean))
      const pair = [ratio(l+(a-l)*u),ratio(r+(b-r)*u)]
      return reverse ? pair.reverse() : pair
    },
  }
}
