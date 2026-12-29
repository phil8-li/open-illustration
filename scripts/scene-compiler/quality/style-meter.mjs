// Measure the final, composited even-odd path. No brush settings, scene name,
// generator metadata, or rasterizer enter the measurements.
import { readFileSync } from "node:fs";
import { bounds, cross, flatten, lerp, norm, sub, unit } from "../geometry.mjs";
import { contours, minimumGap } from "./geometry-check.mjs";

const round = x => Math.round(x * 10000) / 10000;
const quantile = (sorted, p) => sorted[Math.floor((sorted.length - 1) * p)] ?? 0;
const sort = values => values.sort((a, b) => a - b);
const middle = ([l, t, r, b]) => [(l + r) / 2, (t + b) / 2];
const STEP = 4;

// Work in arc length, not number of Bezier commands. A nervous edge repeatedly
// reverses its turn in a short window; a single corner or a broad bow does not.
function turns(ring) {
  let prev = ring.at(-1), length = 0;
  const points = [];
  for (const p of ring) {
    const d = norm(sub(p, prev));
    while (points.length * STEP < length + d) points.push(lerp(prev, p, (points.length * STEP - length) / d));
    length += d;
    prev = p;
  }
  let sign = 0, best = 0, at;
  const events = [];
  for (let i = 2; i < points.length - 2; i++) {
    const a = unit(sub(points[i], points[i - 2])), b = unit(sub(points[i + 2], points[i]));
    const turn = cross(a, b);
    if (Math.abs(turn) < .24 || Math.sign(turn) === sign) continue;
    sign = Math.sign(turn);
    while (events.length && (i - events[0]) * STEP > 160) events.shift();
    events.push(i);
    if (events.length > best) { best = events.length; at = points[i]; }
  }
  return { length, best, at };
}

// Estimate a slit by its half perimeter (even on a bent stroke), and by
// area/length rather than the width of its axis-aligned bounding box. Suppress
// these holes for pressure *only*. Ink share always includes the missing ink.
function texture(shapes, micro) {
  const closed = [], places = [], slits = [];
  let wobble = 0, wobbleAt, duplicate;
  for (const { ring, box, hole, size } of shapes) {
    const { length, best, at } = turns(ring);
    const span = length / 2, thickness = size / span;
    // GOLD §4: 110u streak, at most 12u / 9u at its widest. A tapered
    // slit's average thickness is about half its peak.
    if (hole && span <= 110 && thickness <= (micro ? 6 : 5) && thickness * 4 < span) {
      if (span < 12) continue;
      const center = middle(box);
      // Rigid copies share arc length, swept area and contour shape. Ignore
      // tiny nicks: two short specks are not evidence of a repeated motif.
      const sides = sort(ring.map((p, i) => norm(sub(p, ring.at(i - 1)))));
      if (span >= 24 && slits.some(s => Math.abs(s.span - span) < .02 && Math.abs(s.size - size) < .05 &&
          s.sides.length === sides.length && s.sides.every((edge, i) => Math.abs(edge - sides[i]) < .02))) {
        duplicate = center;
      }
      slits.push({ span, size, sides });
      if (!places.some(p => norm(sub(center, p)) <= 110)) places.push(center);
    } else {
      closed.push(ring);
      if (best > wobble) { wobble = best; wobbleAt = at; }
    }
  }
  return { closed, places, wobble, wobbleAt, duplicate };
}

// Analytical scan lines, spaced every four source units in both directions.
// Interpolate *edges* exactly, not pixel runs. Retain their slopes so a broad
// diagonal is not mistaken for a heavy contact. No fixed-resolution bitmaps.
function scan(rings, axis, start, end) {
  const n = Math.ceil((end - start) / STEP);
  const lines = Array.from({ length: n }, () => []);
  for (const ring of rings) {
    let a = ring.at(-1);
    for (const b of ring) {
      const u = a[axis], v = b[axis];
      const from = Math.ceil((Math.min(u, v) - start) / STEP - .5);
      const to = Math.ceil((Math.max(u, v) - start) / STEP - .5);
      if (to > from) {
        const slope = (b[1 - axis] - a[1 - axis]) / (v - u);
        for (let i = from; i < to; i++) {
          const x = a[1 - axis] + slope * (start + STEP * (i + .5) - u);
          lines[i].push({ x, slope });
        }
      }
      a = b;
    }
  }
  return lines.map(row => {
    row.sort((a, b) => a.x - b.x);
    const spans = [];
    for (let j = 0; j < row.length; j += 2) {
      const { x: lo, slope: a } = row[j], { x: hi, slope: b } = row[j + 1];
      const slope = (a + b) / 2;
      // Shorter of the two normal projections: the oblique face of a
      // pressure transition should not inflate the cross-section.
      const width = (hi - lo) / Math.sqrt(1 + Math.max(a * a, b * b));
      // Both edges must face the scan and approximately oppose one another.
      // The orthogonal pass handles the omitted steep stretches.
      const paired = Math.abs(slope) <= 1 && Math.abs(a - b) < .8;
      spans.push({ lo, hi, slope, width, paired, mid: (lo + hi) / 2 });
    }
    return spans;
  });
}

// At least four thin, nearly parallel positive ink lines at regular spacing.
// Require persistence across scan lines so a few dry tips cannot trip it.
function hatching(spans) {
  for (let i = 3; i < spans.length; i++) {
    const group = spans.slice(i - 3, i + 1), spacing = (group[3].mid - group[0].mid) / 3;
    if (spacing <= 45 && group.every((s, j) => s.paired && s.width <= 8 &&
        Math.abs(s.slope - group[0].slope) < .2 && Math.abs(s.mid - group[0].mid - spacing * j) < spacing * .2)) {
      return group[0].mid;
    }
  }
}

function pressure(rings, box, minStroke) {
  const widths = [], changes = [];
  let mirror = 0, engraving = 0, engravingAt;
  for (const k of [0, 1]) {
    const lines = scan(rings, k, box[k], box[k + 2]);
    const reflection = box[1 - k] + box[3 - k];
    let total = 0, overlap = 0, run = 0;
    for (const [i, spans] of lines.entries()) {
      const hatch = hatching(spans);
      run = hatch === undefined ? 0 : run + STEP;
      if (run > engraving) {
        engraving = run;
        const offset = box[k] + (i + .5) * STEP;
        engravingAt = k ? [hatch, offset] : [offset, hatch];
      }
      for (const s of spans) {
        total += s.hi - s.lo;
        for (const t of spans) {
          overlap += Math.max(0, Math.min(s.hi, reflection - t.lo) - Math.max(s.lo, reflection - t.hi));
        }
        // Detached hairline bristles are not structural contours. Keep them
        // in symmetry, hatching and area tests, but not the pressure sample.
        if (!s.paired || s.width < minStroke) continue;
        widths.push(s.width);
        // Compare the same stroke 40u along its tangent, not a histogram of
        // unrelated widths: a collection of monoline pens is still monoline.
        const target = s.mid - 40 * s.slope;
        const neighbor = lines[i - 40 / STEP]?.find(t => t.paired && Math.abs(target - t.mid) < 10);
        if (neighbor) changes.push(Math.abs(s.width - neighbor.width) / Math.max(1, s.width, neighbor.width));
      }
    }
    if (total) mirror = Math.max(mirror, overlap / total);
  }
  sort(widths);
  return {
    p10: round(quantile(widths, .1)), p50: round(quantile(widths, .5)),
    p90: round(quantile(widths, .9)), p98: round(quantile(widths, .98)),
    widthChange: round(quantile(sort(changes), .75)), mirror: round(mirror), engraving, engravingAt,
  };
}

function measure(d, family) {
  const rings = flatten(d).filter(r => r.length >= 3);
  if (!rings.length) throw new TypeError("Style measurement needs a filled path");
  const shapes = contours(rings), box = bounds(rings);
  const w = box[2] - box[0], h = box[3] - box[1];
  const ink = shapes.reduce((sum, s) => sum + (s.hole ? -s.size : s.size), 0);
  const { closed, places, wobble, wobbleAt, duplicate } = texture(shapes, family === "micro-spot");
  const { engravingAt, ...profile } = pressure(closed, box, family === "canvas" ? 2 : 4);
  const metrics = {
    ...profile, frameWidth: round(w / 1448), frameHeight: round(h / 1086),
    inkShare: round(ink / (w * h || 1)), wobble, texturePlaces: places,
    smallestGap: minimumGap(rings).gap,
  };
  return { metrics, box, engravingAt, wobbleAt, duplicate };
}

// GOLD Ink Grammar §3, widened on both sides by 2/2/3/5 source units for
// SVG vs PNG sampling, with more uncertainty in rare turns. In particular the
// two micro anchors alone give [14,16] [17,24] [23,32] [29,38]. Do not fit
// a statistical distribution to n=2. Pool the seven for composition: 60–80%
// per axis and 12–22% ink (§6), ±2 percentage points of layout headroom.
// Canvas has no GOLD size exemplars; report its §3 reference range separately.
const references = {
  "micro-spot": [[14, 16], [17, 24], [23, 32], [29, 38]],
  compact: [[7, 13], [11, 17], [23, 43], [30, 75]],
  canvas: [[3, 3], [5, 7], [13, 17], [26, 34]],
};
function calibration(family) {
  if (!Object.hasOwn(references, family)) throw new RangeError(`Unknown optical family: ${family}`);
  const bands = { frameWidth: [.58, .82], frameHeight: [.58, .82], inkShare: [.1, .24] };
  for (const [i, key] of ["p10", "p50", "p90", "p98"].entries()) {
    const [lo, hi] = references[family][i], margin = [2, 2, 3, 5][i];
    bands[key] = [lo - margin, hi + margin];
  }
  // Half the smallest observed 40u change in each family (5% / 12%).
  // The most symmetric GOLD is ~41%, the longest hatch run 24u, and the
  // busiest edge has 11 alternating turns in 160u. Allow local dry tips.
  bands.widthChange = [family === "compact" ? .06 : .025, 1];
  bands.mirror = [0, .60];
  bands.engraving = [0, 32];
  bands.wobble = [0, 11];
  return bands;
}

export function styleMeter({ d, family }) {
  const bands = calibration(family);
  const { metrics, box, engravingAt, wobbleAt, duplicate } = measure(d, family);
  const issues = [];
  const issue = (code, message, at = middle(box)) => issues.push({ code, at, message });
  const [l, t, r, b] = box;
  if (l <= 0 || t <= 0 || r >= 1448 || b >= 1086) {
    issue("clipped", "Ink reaches the frame edge", [l <= 0 ? l : r, t <= 0 ? t : b]);
  }
  const reasons = {
    widthChange: "constant-width", mirror: "perfect-mirror", wobble: "nervous-wobble", engraving: "engraving-lines",
    inkShare: metrics.inkShare > bands.inkShare[1] ? "all-solid" : "too-little-ink",
  };
  for (const [key, [lo, hi]] of Object.entries(bands)) {
    const value = metrics[key];
    if (value >= lo && value <= hi) continue;
    const code = reasons[key] ?? (key.startsWith("frame") ? value < lo ? "too-small" : "too-large" : "pressure-band");
    const at = key === "wobble" ? wobbleAt : key === "engraving" ? engravingAt : undefined;
    issue(code, `${key}: ${value} outside ${lo}–${hi}`, at);
  }
  if (!metrics.texturePlaces.length) issue("no-tooth", "No directional slits in loaded ink");
  if (duplicate) issue("repeated-texture", "Repeated bristle shape", duplicate);
  return { ok: !issues.length, issues, metrics, bands };
}

// Run this module directly to audit the seven calibration readings, not the
// published catalogue as a whole. No generated scene can enter this set.
if (import.meta.main) {
  const base = new URL("../../../styles/ink-illustration/", import.meta.url);
  const read = file => readFileSync(new URL(file, base), "utf8");
  const catalog = Object.values(JSON.parse(read("catalog.json")));
  for (const id of ["A19", "A20", "A01", "A04", "A09", "A10", "A11"]) {
    const d = read(catalog.find(entry => entry.id === id).src).match(/<path\b[^>]*\sd="([^"]+)"/)[1];
    const family = ["A19", "A20"].includes(id) ? "micro-spot" : "compact";
    const { metrics: { texturePlaces, ...metrics }, duplicate } = measure(d, family);
    console.log(id, { ...metrics, places: texturePlaces.length, duplicate });
  }
}
