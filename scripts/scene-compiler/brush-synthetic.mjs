// Asymmetric edge pressure calibrated per optical family. Width is the full
// footprint; left and right edges follow separate smooth pressure histories.
export function interpolate(values,t) {
  const x = t*(values.length-1), i = Math.floor(x), u = x-i
  return values[i] + ((values[i+1] ?? values[i])-values[i])*u*u*(3-2*u)
}

const gain = { 'micro-spot': 0.80, compact: 0.78, canvas: 0.88 }

export function synthetic(random, { family = 'compact' } = {}) {
  const scale = gain[family] ?? gain.compact
  const profile = () => [0, .08, -.05, .07, -.04, .05, 0]
    .map(x => (x*(random()+.45) + random()*.08-.04)*scale)
  const left = profile(), right = profile()
  if (random()>.5) right.reverse()
  return {
    source:'synthetic', slits:[],
    edges(t) { return [1+interpolate(left,t), 1+interpolate(right,t)] },
  }
}
