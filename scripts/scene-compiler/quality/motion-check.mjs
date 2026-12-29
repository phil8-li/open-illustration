import { bounds, cross, dot, flatten, norm, sub, unit } from "../geometry.mjs"
import { collision, composeStill } from "./geometry-check.mjs"

const identity = [1, 0, 0, 1, 0, 0]
const transform = ([a, b, c, d, e, f], [x, y]) => [a*x + c*y + e, b*x + d*y + f]
const atRest = matrix => matrix.every((v, i) => v === identity[i])

function checkPose(pose, id, ms) {
  const valid = v => Number.isFinite(v) && v >= 0 && v <= 1
  if (pose?.matrix?.length !== 6 || !pose.matrix.every(Number.isFinite) ||
      !valid(pose.opacity) || !valid(pose.draw)) {
    throw new TypeError(`Missing or invalid pose for ${id} at ${ms} ms`)
  }
}

// Parse an unchanged outline once, even when it is in motion. Bends and
// reveals can supply a different local ink path at each sample via pose.d.
function localShape(id, d, matrix, cache) {
  let shape = cache.get(id)
  if (shape?.d !== d) {
    const rings = flatten(d, .05)
    shape = { d, rings, box: bounds(rings) }
    cache.set(id, shape)
  }
  if (atRest(matrix)) return shape
  const rings = shape.rings.map(ring => ring.map(point => transform(matrix, point)))
  return { rings, box: bounds(rings) }
}

// Compute the distance independently of the solver: transform the two rest
// coordinates by their *world* matrices. A planted target lives in the world.
function world({ part, at }, poses, ms) {
  if (typeof at === 'function') at = at(ms)
  if (!at || at.length !== 2 || !at.every(Number.isFinite)) throw new TypeError(`Invalid anchor for ${part}`)
  if (part === null) return at
  if (!poses.has(part)) throw new RangeError(`Unknown contact layer: ${part}`)
  return transform(poses.get(part).matrix, at)
}

// Generated curves compare exactly. For hand-authored straight test paths
// also allow reversed winding, alternate start vertices and explicit closes.
function sameStill(master, still) {
  if (master === still) return true
  if (/[CQ]/.test(master + still)) return false
  const edges = d => flatten(d).flatMap(ring => ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]
    return [String(a), String(b)].sort().join(";")
  })).sort().join("|")
  return edges(master) === edges(still)
}

// Project the concealed edge into the lip's moving coordinate system. The
// directed lip goes left to right in its own frame: inside is positive y.
// A point anchor on a horizontal lip uses the lip layer's actual x extent.
function edge({part,at}, poses, ms, lip) {
  if (typeof at === 'function') at = at(ms)
  if (!Array.isArray(at?.[0])) {
    if (!lip) return [world({part,at},poses,ms)]
    const [l,t,r,b] = bounds(flatten(poses.get(part).d ?? lip.ink))
    if (!at || at[0]<l || at[0]>r || at[1]<t || at[1]>b) throw new TypeError(`Anchor outside ${part}`)
    at = [[l,at[1]],[r,at[1]]]
  }
  if (at.length !== 2) throw new TypeError(`Invalid edge for ${part}`)
  return at.map(p => world({part,at:p},poses,ms))
}

/** Audit the complete loop, not the nine samples used in a review sheet.
 * Layers are depth ordered, with the static master as their identity pose.
 * `poseAt(ms)` returns a Map keyed by id. Do not wrap duration back to zero.
 */
export function checkMotion({ width = 1448, height = 1086, duration, still, layers, poseAt, contacts = [] }) {
  if (![width, height, duration].every(v => Number.isFinite(v) && v > 0)) {
    throw new RangeError("Expected positive width, height and duration")
  }
  const issues = [], cache = new Map(), masks = new Map(), margin = width * .015
  const order = new Map(layers.map(({ id }, i) => [id, i]))
  const master = composeStill(layers)
  if (!master || !sameStill(master, still)) {
    issues.push({ code: "still-mismatch", at: flatten(still)[0]?.[0] ?? [0, 0],
      message: "Static master differs from the layers at rest" })
  }
  let maxSlip = 0, minMargin = Infinity
  const last = Math.ceil(duration * 60 / 1000)
  for (let frame = 0; frame <= last; ++frame) {
    const ms = frame === last ? duration : frame * 1000 / 60
    const poses = poseAt(ms), visible = []
    for (const layer of layers) {
      const { id } = layer, pose = poses.get(id)
      checkPose(pose, id, ms)
      if (frame === 0 || frame === last) {
        if (!atRest(pose.matrix) || pose.opacity !== (layer.rest === 'hidden' ? 0 : 1) || pose.draw !== 1 ||
            (pose.silhouette != null && pose.silhouette !== layer.silhouette) ||
            (pose.d != null && pose.d !== layer.ink)) {
          issues.push({ code: "open-loop", ms, at: layer.pivot ?? flatten(layer.ink)[0][0],
            message: `${id} is not at rest` })
        }
      }
      if (!pose.opacity || !pose.draw) continue
      const shape = localShape(id, pose.d ?? layer.ink, pose.matrix, cache)
      const mask = pose.silhouette ?? layer.silhouette
      visible.push({ ...shape, id, accent: layer.accent, mask, matrix: pose.matrix })
      const [l, t, r, b] = shape.box
      const air = Math.min(l, t, width - r, height - b)
      minMargin = Math.min(minMargin, air)
      if (air < margin - 1e-10) {
        const at = shape.rings.flat().find(([x, y]) => Math.min(x, y, width-x, height-y) === air)
        issues.push({ code: "frame-margin", ms, at, message: `${id} needs ${margin} units of clearance` })
      }
    }
    const active = contacts.filter(c => (c.from ?? 0) <= ms && ms <= (c.to ?? duration))
    for (const { kind, a, b } of active) {
      if (kind === "behind") {
        const hidden = edge(a,poses,ms)
        const [start,end] = edge(b,poses,ms,layers[order.get(b.part)])
        const v = sub(end,start), length = norm(v), tangent = unit(v)
        if (!length) throw new TypeError(`Zero length lip: ${b.part}`)
        if (!(order.get(a.part) < order.get(b.part))) {
          issues.push({ code: "depth", ms, at:hidden[0], message: `${a.part} must be behind ${b.part}` })
        }
        for (const at of hidden) {
          const delta = sub(at,start), x = dot(tangent,delta), y = cross(tangent,delta)
          const slip = Math.hypot(Math.max(0,-x,x-length), Math.min(0,y))
          maxSlip = Math.max(maxSlip,slip)
          if (slip > 6+1e-10) issues.push({ code:'lip-slip', ms, at, slip,
            message:`${a.part} clears the lip of ${b.part}` })
        }
        continue
      }
      const at = world(a, poses, ms), to = world(b, poses, ms)
      const slip = Math.hypot(at[0] - to[0], at[1] - to[1])
      maxSlip = Math.max(maxSlip, slip)
      if (slip > 6) issues.push({ code: "contact-slip", ms, at, to, slip,
        message: `${a.part} slips from ${b.part ?? "the planted point"}` })
    }
    // General overlap permissions are for layering, not accent collisions.
    // A tip can meet a mark only during a declared physical contact.
    for (const [i, p] of visible.entries()) for (let j = i + 1; j < visible.length; ++j) {
      const q = visible[j]
      if (!p.accent && !q.accent) continue
      if (active.some(({ kind, a, b }) => kind !== "behind" &&
          ((p.id === a.part && q.id === b.part) || (p.id === b.part && q.id === a.part)))) continue
      // A foreground mask erasing an accent is a collision even if the
      // foreground outline itself misses the mark entirely.
      const at = collision(p, q) ?? (p.accent && q.mask &&
        collision(p, localShape(q.id, q.mask, q.matrix, masks)))
      if (at) issues.push({ code: "accent-collision", ms, at, message: `${p.id} hits ${q.id}` })
    }
  }
  return { ok: !issues.length, issues, frames: last + 1, maxSlip, minMargin }
}
