// One asymmetric load, then a short relaxation and a heavier shoulder.
// Width is the *whole* footprint. Edges get separate smooth pressure histories.
export function interpolate(values,t) {
  const x = t*(values.length-1), i = Math.floor(x), u = x-i
  return values[i] + ((values[i+1] ?? values[i])-values[i])*u*u*(3-2*u)
}

export function synthetic(random) {
  const profile = () => [0, .09, -.05, .08, -.04, .06, 0].map(x => x*(random()+.45) + random()*.09-.045)
  const left = profile(), right = profile()
  if (random()>.5) right.reverse()
  return {
    source:'synthetic', slits:[],
    edges(t) { return [1+interpolate(left,t), 1+interpolate(right,t)] },
  }
}
