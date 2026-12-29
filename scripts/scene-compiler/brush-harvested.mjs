import library from './data/harvested-strokes.json' with { type:'json' }

// Normalise against mean *source* load, rather than making the two sides
// equal. Changing the destination pressure still preserves nib displacement.
const profiles = Object.entries(library).flatMap(([source,{strokes}]) => strokes.map((s,i) => ({
  ...s, source, id:`${source}:${i}`,
  mean:s.edges.reduce((sum,[l,r]) => sum+l+r,0)/s.edges.length,
})))

export function harvested(random, { length, width, excludeScene, dry }) {
  const pool = profiles.filter(p => p.source!==excludeScene && (!dry || p.slits.length))
  const ranked = pool.map(p => ({p, score:Math.abs(Math.log(p.length/length))*.65 + Math.abs(Math.log(p.mean/width))}))
  ranked.sort((a,b) => a.score-b.score)
  const {p} = ranked[Math.floor(random()*Math.min(36,ranked.length))]
  // Deterministic local time warp and handedness keep two uses of one
  // sample distinct without a mutable deck that changes with author order.
  const reverse = random()<.5, drift = (random()-.5)*.58
  return {
    source:p.source, profile:p.id, slits:p.slits,
    edges(t) {
      if (reverse) t=1-t
      const x=(t+drift*t*(1-t))*(p.edges.length-1), i=Math.floor(x), u=x-i
      const [l,r]=p.edges[i], [a,b]=p.edges[i+1] ?? p.edges[i]
      const ratio = n => Math.min(1.42,Math.max(.6,2*n/p.mean))
      const pair = [ratio(l+(a-l)*u),ratio(r+(b-r)*u)]
      return reverse ? pair.reverse() : pair
    },
  }
}
