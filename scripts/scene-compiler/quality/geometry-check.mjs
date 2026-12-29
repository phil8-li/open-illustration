import { area, bounds, crossings, difference, flatten, inside, toPath, union } from "../geometry.mjs"

// Front to back, collect the masks *above* each deposit. Union only the
// visible ink. This is destination-out then paint, without a paper colour.
export function composeStill(layers) {
  const visible = []
  let mask = []
  for (const layer of layers.toReversed()) {
    const ink = flatten(layer.ink)
    visible.push(mask.length ? difference(ink, mask) : ink)
    if (layer.silhouette) mask = union(mask, flatten(layer.silhouette))
  }
  return toPath(union(...visible))
}

// Rings are closed implicitly. A nearest pair on nonintersecting straight
// segments always contains an endpoint; projecting it also handles parallel
// edges whose nearest points are not a pair of vertices.
export function ringDistance(a, b) {
  let best = Infinity, at = null
  function project([x, y], [u, v], dx, dy) {
    const length2 = dx * dx + dy * dy
    const t = length2 ? Math.max(0, Math.min(1, ((x-u)*dx + (y-v)*dy) / length2)) : 0
    const px = u + t * dx, py = v + t * dy
    const d2 = (x - px) ** 2 + (y - py) ** 2
    if (d2 < best) {
      best = d2
      at = [(x + px) / 2, (y + py) / 2]
    }
  }
  let p = a.at(-1)
  for (const q of a) {
    const dx = q[0] - p[0], dy = q[1] - p[1]
    const left = Math.min(p[0], q[0]), right = Math.max(p[0], q[0])
    const top = Math.min(p[1], q[1]), bottom = Math.max(p[1], q[1])
    let r = b.at(-1)
    for (const s of b) {
      const x = Math.max(left - Math.max(r[0], s[0]), Math.min(r[0], s[0]) - right, 0)
      const y = Math.max(top - Math.max(r[1], s[1]), Math.min(r[1], s[1]) - bottom, 0)
      if (x*x + y*y < best) {
        const vx = s[0] - r[0], vy = s[1] - r[1]
        const det = dx * vy - dy * vx
        if (det) {
          const t = ((r[0] - p[0]) * vy - (r[1] - p[1]) * vx) / det
          const u = ((r[0] - p[0]) * dy - (r[1] - p[1]) * dx) / det
          if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
            return { gap: 0, at: [p[0] + t * dx, p[1] + t * dy] }
          }
        }
        project(p, r, vx, vy)
        project(q, r, vx, vy)
        project(r, p, dx, dy)
        project(s, p, dx, dy)
        if (best === 0) return { gap: 0, at }
      }
      r = s
    }
    p = q
  }
  return { gap: Math.sqrt(best), at }
}

export function contours(rings) {
  const all = rings.map(ring => ({ ring, box: bounds([ring]), size: Math.abs(area(ring)) }))
  all.sort((a, b) => b.size - a.size)
  // Even-odd fill, independent of winding and input order. The smallest
  // enclosing contour is the parent; holes are not separate ink deposits.
  for (const [i, shape] of all.entries()) {
    const [x, y] = shape.ring[0]
    for (let j = i - 1; j >= 0; --j) {
      const other = all[j], [l, t, r, b] = other.box
      if (l <= x && x <= r && t <= y && y <= b && inside([x, y], [other.ring])) {
        shape.parent = other
        break
      }
    }
    shape.hole = Boolean(shape.parent && !shape.parent.hole)
  }
  return all
}

// Inspect boundaries facing the same white region: siblings in the open
// ground, or marks in a hollow form against one another and the inner wall.
function clearance(all, limit = 0, report) {
  let nearest = { gap: null, at: null }
  for (const [i, a] of all.entries()) {
    if (a.hole) continue
    for (let j = 0; j < i; j++) {
      const b = all[j]
      if (b !== a.parent && (b.hole || b.parent !== a.parent)) continue
      const range = Math.max(nearest.gap ?? Infinity, limit)
      if (boxesApart(a.box, b.box, range)) continue
      const distance = ringDistance(a.ring, b.ring)
      if (distance.gap < limit) report(distance)
      if (nearest.gap === null || distance.gap < nearest.gap) nearest = distance
    }
  }
  return nearest
}

export function minimumGap(rings) {
  return clearance(contours(rings))
}

export function boxesApart(a, b, margin = 0) {
  return a[0] > b[2] + margin || b[0] > a[2] + margin ||
    a[1] > b[3] + margin || b[1] > a[3] + margin
}

// Boundary intersections alone miss a mark swallowed by another part. If
// the boundaries do not cross, a representative vertex per ring suffices.
export function collision(a, b) {
  if (boxesApart(a.box, b.box)) return null
  for (const p of a.rings) if (inside(p[0], b.rings)) return p[0]
  for (const q of b.rings) if (inside(q[0], a.rings)) return q[0]
  for (const p of a.rings) for (const q of b.rings) {
    const { gap, at } = ringDistance(p, q)
    if (!gap) return at
  }
  return null
}

function smallPocket({ box: [l, t, r, b], size, ring }, limit) {
  if (size < limit * limit * Math.PI / 4 || Math.min(r - l, b - t) < limit) return true
  // Area / diagonal bounds the width from below. For ambiguous slivers
  // measure the projected span perpendicular to each edge as well, so a
  // long diagonal cut does not pass simply by having a large bounding box.
  if (size >= limit * Math.hypot(r - l, b - t)) return false
  let p = ring.at(-1)
  for (const q of ring) {
    const dx = q[0] - p[0], dy = q[1] - p[1]
    const threshold = limit * Math.hypot(dx, dy)
    let low = Infinity, high = -Infinity
    for (const [x, y] of ring) {
      const dot = dx * y - dy * x
      low = Math.min(low, dot)
      high = Math.max(high, dot)
      if (high - low >= threshold) break
    }
    if (high - low < threshold) return true
    p = q
  }
  return false
}

/** Check the final even-odd master and, before union, undeclared part hits.
 * Texture bounds come from actual brush cuts, not a blanket exemption for
 * an entire stroke. Allow one source unit for curve fitting and clipping.
 */
export function checkGeometry({ d, family, texture = [], layers = [], contacts = [], overlaps = [] }) {
  const limit = { "micro-spot": 34, compact: 18, canvas: 7 }[family]
  if (!limit) throw new RangeError(`Unknown size family: ${family}`)
  const rings = flatten(d, .05), all = contours(rings), issues = []
  if (!all.length) issues.push({ code: "empty", at: [0, 0], message: "No ink" })
  for (const at of crossings(rings)) {
    issues.push({ code: "self-crossing", at, message: "Outline crosses or touches itself" })
  }
  for (const shape of all) {
    if (!shape.hole || !smallPocket(shape, limit)) continue
    const [l, t, r, b] = shape.box
    if (!texture.some(({ box: [x, y, u, v] }) => l >= x-1 && t >= y-1 && r <= u+1 && b <= v+1)) {
      issues.push({ code: "white-island", at: [(l+r)/2, (t+b)/2], message: "Small hole outside texture" })
    }
  }
  const { gap: minGap } = clearance(all, limit, ({ gap, at }) => {
    issues.push({ code: "small-gap", at, gap, message: `Leave ${limit} units between separate marks` })
  })
  const raw = layers.map(({ id, ink, accent }) => {
    const rings = flatten(ink, .05)
    for (const at of crossings(rings)) {
      issues.push({ code: "self-crossing", at, message: `${id} has a crossing before union` })
    }
    return { id, rings, accent, box: bounds(rings) }
  })
  for (const [i, a] of raw.entries()) for (const b of raw.slice(i + 1)) {
    const pair = ([x, y]) => (x === a.id && y === b.id) || (y === a.id && x === b.id)
    if (!a.accent && !b.accent && overlaps.some(pair)) continue
    if (contacts.some(c => (c.from ?? 0) === 0 && pair([c.a.part, c.b.part]))) continue
    const at = collision(a, b)
    if (at) issues.push({ code: "accidental-touch", at, message: `${a.id} touches ${b.id}` })
  }
  return { ok: !issues.length, issues, minGap }
}
