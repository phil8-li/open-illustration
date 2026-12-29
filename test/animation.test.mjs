import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import { total } from "./fixtures/scene-counts.mjs";
import { markOf } from "../animation/engine/svg-rig.mjs"
import { sampleKeyframes } from "../animation/engine/timeline.mjs"

const root = new URL("../", import.meta.url)
const readUtf8 = (rel) => readFile(new URL(rel, root), "utf8")

const manifest = JSON.parse(await readUtf8("animation/manifest.json"))
const inkCatalog = JSON.parse(await readUtf8("styles/ink-illustration/catalog.json"))
const EXPECTED_INK = total

test("animation manifest covers all illustrations with valid metadata", async () => {
  assert.ok(EXPECTED_INK >= 30, "catalog must preserve at least the 30 baseline scenes")
  assert.equal(Object.keys(inkCatalog).length, EXPECTED_INK)
  assert.equal(manifest.count, EXPECTED_INK)
  assert.equal(manifest.stories.length, EXPECTED_INK)

  const expectedKeys = Object.keys(inkCatalog).map((name) => `ink/${name}`).sort()

  const actualKeys = manifest.stories.map((story) => story.key)
  assert.equal(new Set(actualKeys).size, EXPECTED_INK, "manifest keys must be unique")
  assert.deepEqual([...actualKeys].sort(), expectedKeys)

  for (const story of manifest.stories) {
    assert.equal(story.style, "ink", `unexpected style "${story.style}" on ${story.key}`)
    assert.equal(story.key, `${story.style}/${story.name}`)

    for (const field of ["id", "title", "src", "format", "means", "says", "rungWhy", "trigger", "reducedMotion"]) {
      assert.equal(typeof story[field], "string", `${story.key}.${field} must be a string`)
      assert.ok(story[field].trim().length > 0, `${story.key}.${field} must be non-empty`)
    }

    assert.ok([1, 2, 3].includes(story.rung), `${story.key}.rung must be 1, 2, or 3`)
    assert.ok(["hover", "hover+click"].includes(story.trigger), `${story.key}.trigger must be "hover" or "hover+click"`)
    assert.equal(typeof story.holds, "boolean", `${story.key}.holds must be boolean`)
    assert.equal(typeof story.loop, "boolean", `${story.key}.loop must be boolean`)
    assert.equal(typeof story.duration, "number", `${story.key}.duration must be a number`)
    assert.ok(
      Number.isFinite(story.duration) && story.duration >= 400 && story.duration <= 8000,
      `${story.key}.duration (${story.duration}) out of expected range`
    )

    assert.ok(Array.isArray(story.beats) && story.beats.length > 0, `${story.key}.beats must be non-empty`)
    let prevAt = -1
    for (const beat of story.beats) {
      assert.equal(typeof beat.at, "number", `${story.key} beat.at must be a number`)
      assert.ok(
        Number.isFinite(beat.at) && beat.at >= 0 && beat.at <= story.duration,
        `${story.key} beat.at (${beat.at}) must be within 0..${story.duration}`
      )
      assert.ok(beat.at >= prevAt, `${story.key} beats must be in chronological order`)
      prevAt = beat.at
      assert.equal(typeof beat.label, "string")
      assert.ok(beat.label.trim().length > 0, `${story.key} beat.label must be non-empty`)
    }

    const svgText = await readUtf8(`styles/ink-illustration/${story.src}`)
    assert.match(svgText, /<svg\b/, `${story.key} static fallback SVG must exist`)
  }
})

test("every Ink topology JSON preserves 100% of static SVG subpaths and every story references valid island IDs", async () => {
  const { storiesByName: inkStories } = await import("../styles/ink-illustration/animation/index.mjs")
  const inkNames = Object.keys(inkCatalog)
  assert.equal(inkNames.length, EXPECTED_INK)

  for (const name of inkNames) {
    const asset = inkCatalog[name]
    const svgText = await readUtf8(`styles/ink-illustration/${asset.src}`)
    const dMatch = svgText.match(/\bd="([^"]+)"/)
    assert.ok(dMatch, `${name}: static SVG must contain a path d attribute`)
    const rawParts = dMatch[1]
      .trim()
      .split(/(?=M\s)/)
      .map((s) => s.trim())
      .filter(Boolean)

    const topology = JSON.parse(await readUtf8(`styles/ink-illustration/animation/topology/${name}.json`))
    assert.equal(topology.name, name)
    assert.equal(topology.mark, markOf(dMatch[1]), `${name}: topology mark must match SVG`)
    assert.equal(topology.src, asset.src)
    assert.equal(topology.width, asset.width)
    assert.equal(topology.height, asset.height)
    assert.equal(topology.subpathCount, rawParts.length, `${name}: topology subpathCount must match SVG`)
    assert.equal(topology.islandCount, topology.islands.length, `${name}: topology islandCount must match islands.length`)

    const seenSubpaths = new Set()
    const validIds = new Set()
    for (let i = 0; i < topology.islands.length; i++) {
      const island = topology.islands[i]
      assert.equal(island.id, i, `${name}: island IDs must be contiguous 0..N-1`)
      validIds.add(island.id)
      assert.ok(Array.isArray(island.subpaths) && island.subpaths.length > 0, `${name}: island #${i} needs subpaths`)
      for (const idx of island.subpaths) {
        assert.ok(
          Number.isInteger(idx) && idx >= 0 && idx < rawParts.length,
          `${name}: island #${i} subpath index ${idx} out of bounds 0..${rawParts.length - 1}`
        )
        assert.ok(!seenSubpaths.has(idx), `${name}: duplicate subpath index ${idx}`)
        seenSubpaths.add(idx)
      }
    }
    assert.equal(
      seenSubpaths.size,
      rawParts.length,
      `${name}: topology must preserve 100% of static SVG subpaths (${seenSubpaths.size}/${rawParts.length})`
    )

    const story = inkStories[name]
    assert.ok(story, `${name}: missing Ink story module`)
    const rig = story.rig ?? {}

    for (const actor of rig.actors ?? []) {
      assert.equal(typeof actor.name, "string")
      assert.ok(Array.isArray(actor.islands) && actor.islands.length > 0, `${name}: actor "${actor.name}" needs islands`)
      for (const id of actor.islands) {
        assert.ok(validIds.has(id), `${name}: actor "${actor.name}" references invalid island ID ${id}`)
      }
    }

    for (const cut of rig.cuts ?? []) {
      assert.equal(typeof cut.name, "string")
      if (cut.fromIsland != null) {
        assert.ok(validIds.has(cut.fromIsland), `${name}: cut "${cut.name}" references invalid fromIsland ${cut.fromIsland}`)
      }
      for (const id of cut.includeIslands ?? []) {
        assert.ok(validIds.has(id), `${name}: cut "${cut.name}" references invalid includeIsland ${id}`)
      }
      for (const polyKey of ["polygon", "baseExcludePolygon", "slotClip"]) {
        if (cut[polyKey] !== undefined) {
          assert.ok(
            Array.isArray(cut[polyKey]) && cut[polyKey].length >= 3,
            `${name}: cut "${cut.name}".${polyKey} needs at least 3 points`
          )
          for (const pt of cut[polyKey]) {
            assert.ok(
              Array.isArray(pt) && pt.length === 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]),
              `${name}: cut "${cut.name}".${polyKey} contains invalid point`
            )
          }
        }
      }
    }
  }
})

/** The first and the last frame of a loop look the same. A whole number of turns is the same angle. */
function assertSeamless(tracks, duration, what) {
  const wrapped = { ...tracks }
  if (tracks.rotate) wrapped.rotate = (ms) => (Math.abs(tracks.rotate(ms)) > 359.999 ? tracks.rotate(ms) % 360 : tracks.rotate(ms))
  const frames = sampleKeyframes(wrapped, duration, { loop: true })
  const [first, last] = [frames[0], frames.at(-1)]
  assert.equal(last.transform, first.transform, `${what} does not end where it starts`)
  assert.equal(last.opacity, first.opacity, `${what} does not end with the opacity of its start`)
}

/** The loop check for tracks of `move` and `drive` in `engine/cinema.mjs`, which records them in `ctx.moves`. */
function assertMoves(moves, story, declaredActors) {
  for (const [target, tracks] of moves) {
    if (typeof target === "string") assert.ok(declaredActors.has(target), `${story.key}: move targets undeclared actor "${target}"`)
    if (story.loop) assertSeamless(tracks, story.duration, `${story.key}: move "${target}"`)
  }
}

test("tracks of move and drive are held to the same seamless loop", async () => {
  const { drive, move } = await import("../animation/engine/cinema.mjs")
  const story = { key: "ink/x", loop: true, duration: 1000 }
  const ctx = { moves: [], actor: () => null }
  move(ctx, "a", { x: (ms) => Math.sin((Math.PI * ms) / 1000) })
  assertMoves(ctx.moves, story, new Set(["a"]))
  drive(ctx, "a", { rotate: (ms) => ms / 100 })
  assert.throws(() => assertMoves(ctx.moves, story, new Set(["a"])), /does not end where it starts/)
})

test("every story module imports cleanly, matches manifest metadata, and exports animate(stage, ctx)", async () => {
  const { storyList, storiesByKey } = await import("../animation/index.mjs")
  assert.equal(storyList.length, EXPECTED_INK)
  assert.equal(Object.keys(storiesByKey).length, EXPECTED_INK)

  const manifestByKey = new Map(manifest.stories.map((entry) => [entry.key, entry]))

  for (const story of storyList) {
    assert.equal(typeof story.animate, "function", `${story.key} must export animate(stage, ctx)`)
    assert.equal(story.animate.length, 2, `${story.key}.animate must accept (stage, ctx)`)

    const meta = manifestByKey.get(story.key)
    assert.ok(meta, `${story.key} missing from animation/manifest.json`)
    for (const field of [
      "key",
      "style",
      "name",
      "id",
      "title",
      "src",
      "format",
      "rung",
      "rungWhy",
      "means",
      "says",
      "trigger",
      "holds",
      "duration",
      "reducedMotion",
      "beats",
    ]) {
      assert.deepEqual(story[field], meta[field], `${story.key}.${field} drifted from animation/manifest.json`)
    }
    assert.equal(Boolean(story.loop), meta.loop, `${story.key}.loop drifted from animation/manifest.json`)

    // Collect valid actor, reveal, and extra names declared by the story rig
    const declaredActors = new Set(["base"])
    const declaredReveals = new Set()
    const declaredExtras = new Set()

    for (const a of story.rig?.actors ?? []) {
      declaredActors.add(a.name)
      if (a.reveal) declaredReveals.add(a.reveal.name ?? a.name)
    }
    for (const c of story.rig?.cuts ?? []) {
      declaredActors.add(c.name)
      if (c.reveal) declaredReveals.add(c.reveal.name ?? c.name)
    }
    for (const cn of story.rig?.continuations ?? []) {
      declaredActors.add(cn.name)
      declaredExtras.add(cn.name)
    }
    for (const ex of story.rig?.extras ?? []) {
      declaredActors.add(ex.name)
      declaredExtras.add(ex.name)
    }

    // Dry-run animate(stage, ctx) to ensure every call targets declared rig actors/reveals/extras cleanly
    let callCount = 0
    const moves = []
    const mockStage = {
      svg: {
        querySelector: () => null,
        querySelectorAll: () => [],
      },
      actors: new Map([...declaredActors].map((n) => [n, { name: n }])),
      reveals: new Map([...declaredReveals].map((n) => [n, { name: n }])),
      extras: new Map([...declaredExtras].map((n) => [n, { name: n }])),
      width: 1448,
      height: 1086,
    }
    const mockCtx = {
      moves,
      actor: (n) => mockStage.actors.get(n) ?? null,
      revealRect: (n) => mockStage.reveals.get(n) ?? null,
      extra: (n) => mockStage.extras.get(n) ?? null,
      track(target, tracks, duration = story.duration) {
        if (typeof target === "string") {
          assert.ok(declaredActors.has(target), `${story.key}: ctx.track targets undeclared actor "${target}"`)
        }
        assert.ok(tracks && typeof tracks === "object", `${story.key}: ctx.track needs tracks object`)
        assert.ok(Number.isFinite(duration) && duration > 0, `${story.key}: ctx.track needs positive duration`)
        // Sample start, mid, and end to catch NaN/throws in track evaluators
        for (const t of [0, duration * 0.5, duration]) {
          for (const [prop, fn] of Object.entries(tracks)) {
            if (typeof fn === "function") {
              const v = fn(t)
              assert.ok(Number.isFinite(v), `${story.key}: track "${target}".${prop}(${t}) returned non-finite ${v}`)
            }
          }
        }
        // A loop goes from its last frame to its first one, so both must be the picture at rest.
        if (story.loop) assertSeamless(tracks, duration, `${story.key}: track "${target}"`)
        callCount += 1
        return null
      },
      waapi(target) {
        if (typeof target === "string") {
          assert.ok(declaredActors.has(target), `${story.key}: ctx.waapi targets undeclared actor "${target}"`)
        }
        callCount += 1
        return null
      },
      sweepReveal(name, opts = {}) {
        assert.ok(declaredReveals.has(name), `${story.key}: ctx.sweepReveal targets undeclared reveal "${name}"`)
        if (typeof opts.ease === "function") {
          for (const k of [0, 0.5, 1]) {
            const v = opts.ease(k)
            assert.ok(Number.isFinite(v), `${story.key}: sweepReveal "${name}" ease(${k}) returned non-finite ${v}`)
          }
        }
        callCount += 1
        return null
      },
      drawExtra(name) {
        assert.ok(declaredExtras.has(name), `${story.key}: ctx.drawExtra targets undeclared extra "${name}"`)
        callCount += 1
        return null
      },
      tween() {
        callCount += 1
        return null
      },
    }

    story.animate(mockStage, mockCtx)
    assert.ok(callCount > 0, `${story.key}.animate must register at least one animation track`)
    assertMoves(moves, story, declaredActors)
  }
})

test("physics primitives preserve C1 progress-coupled arcs, smooth strideBob, and impulse settleMs", async () => {
  const {
    SPRINGS,
    arc,
    poisedArc,
    strideBob,
    settleMs,
    twoBoneIK,
    hingeAffine,
    physicalSpring,
  } = await import("../animation/engine/physics.mjs")
  const { validateRig } = await import("../animation/engine/svg-rig.mjs")
  const { storiesByName: inkStories } = await import("../styles/ink-illustration/animation/index.mjs")

  // 1. Progress-coupled arc has zero velocity hook at endpoints (no 103 u/s linear-u jump)
  const a = poisedArc(66, -106, { bow: 32, at: 0, within: 960, spring: SPRINGS.poised })
  const dxStart = Math.abs(a.x(1) - a.x(0))
  assert.ok(dxStart < 0.05, `poisedArc initial x jump (${dxStart}) must stay smooth near zero`)
  assert.ok(Math.abs(a.x(960) - 66) < 1e-3 && Math.abs(a.y(960) - -106) < 1e-3, "poisedArc lands on exact target")

  // 2. Legacy arc() also uses progress-coupled bow with exact endpoints
  const b = arc(60, -80, { bow: 20, at: 0, dur: 600, ease: "inOut" })
  assert.equal(b.x(0), 0)
  assert.equal(b.y(0), 0)
  assert.ok(Math.abs(b.x(600) - 60) < 1e-3 && Math.abs(b.y(600) - -80) < 1e-3)

  // 3. strideBob has C1 zero-velocity ground touch at mid-step (no sharp abs-sin cusp)
  const sb = strideBob({ dx: 60, steps: 2, stepHeight: 14, dur: 800, ease: "linear" })
  const midSlope = Math.abs((sb.y(401) - sb.y(399)) / 2)
  assert.ok(midSlope < 0.01, `strideBob mid-step ground slope (${midSlope}) must be C1 smooth`)

  // 4. Critical-damping zero-displacement impulse does not truncate before its peak (tPeak = 1/(2*pi*1.5) ≈ 106ms)
  const impMs = settleMs(SPRINGS.critical, 0, 100)
  assert.ok(impMs > 300, `critical impulse settleMs (${impMs}) must extend past peak and decay cleanly`)

  // 5. physicalSpring & twoBoneIK & hingeAffine return finite, physically valid outputs
  const ps = physicalSpring({ mass: 2, stiffness: 180, damping: 24 })
  assert.ok(ps.freq > 0 && ps.zeta > 0)
  const ik = twoBoneIK({ root: [0, 0], target: [120, 0], upperLen: 80, lowerLen: 80, bend: 1 })
  assert.ok(Math.hypot(ik.end[0] - 120, ik.end[1]) < 1e-3 && ik.reachError === 0)
  const aff = hingeAffine({ hingeL: [0, 0], hingeR: [100, 0], gripRest: [0, -100] }, [0, -100])
  assert.deepEqual(aff, { rotate: 0, skewX: 0, scaleX: 1, scaleY: 1 })

  // 6. validateRig passes on all 30 stories
  for (const [name, story] of Object.entries(inkStories)) {
    const topology = JSON.parse(await readUtf8(`styles/ink-illustration/animation/topology/${name}.json`))
    const res = validateRig(story, topology)
    assert.ok(res.valid, `validateRig failed for ${name}: ${res.errors.join("; ")}`)
  }
})

test("the loop helpers are exactly 0 at both ends and move without a jump", async () => {
  const p = await import("../animation/engine/physics.mjs")
  const end = 1600
  const tracks = {
    loopEnvelope: (ms) => p.loopEnvelope(ms, 200, end - 200),
    loopBeat: (ms) => p.loopBeat(ms, { at: 100, amp: 12 }),
    loopPendulum: (ms) => p.loopPendulum(ms, { peak: 10, dur: end }),
    loopWave: (ms) => p.loopWave(ms, { amp: 3, phase: 1, dur: end }),
    multiBeat: p.multiBeat([
      { at: 100, out: 300, hold: 100, back: 300, amp: 5 },
      { at: 600, out: 300, hold: 0, back: 500, amp: -4 },
    ]),
    "loopArc x": p.loopArc(60, -40).x,
    "loopArc y": p.loopArc(60, -40).y,
  }
  for (const [name, track] of Object.entries(tracks)) {
    // Strict: not -0 and not 1e-17, so the transform string is that of the picture at rest.
    for (const ms of [-5000, 0, end, end + 5000]) assert.equal(track(ms), 0, `${name}(${ms})`)
    let peak = 0
    for (let ms = 1; ms <= end; ms++) {
      assert.ok(Math.abs(track(ms) - track(ms - 1)) < 0.6, `${name} jumps at ${ms}`)
      peak = Math.max(peak, Math.abs(track(ms)))
    }
    assert.ok(peak >= 0.99, `${name} moves, peak ${peak}`)
  }

  assert.equal(p.loopEnvelope(800, 200, 1400), 1)
  assert.equal(p.loopBeat(600, { at: 100, out: 400, hold: 200, amp: 12 }), 12)
  const swing = Array.from({ length: end }, (_, ms) => tracks.loopPendulum(ms))
  assert.ok(Math.abs(Math.max(...swing) - 10) < 0.2, `peak of the pendulum: ${Math.max(...swing)}`)

  // Speed and acceleration are continuous where beats start, meet and end.
  const second = (f, ms, h = 2) => (f(ms + h) - 2 * f(ms) + f(ms - h)) / h ** 2
  for (const ms of [100, 400, 500, 800, 900, 1400]) {
    assert.ok(Math.abs(second(tracks.multiBeat, ms - 3) - second(tracks.multiBeat, ms + 3)) < 5e-5, `multiBeat at ${ms}`)
  }

  // The arc arrives, and comes home on the other side unless `returnBow` says where.
  const arc = p.loopArc(100, 0, { bow: -20 })
  assert.deepEqual([arc.x(600), arc.y(600)], [100, 0])
  const highest = (track, from, to) => Math.max(...Array.from({ length: to - from }, (_, i) => track(from + i)))
  const lowest = (track, from, to) => -highest((ms) => -track(ms), from, to)
  assert.ok(Math.abs(highest(arc.y, 0, 500)) > 19 && lowest(arc.y, 0, 500) >= 0, "out on one side")
  assert.ok(lowest(arc.y, 700, 1250) < -9 && highest(arc.y, 700, 1250) <= 0, "home on the other side")
  assert.ok(highest(p.loopArc(100, 0, { bow: -20, returnBow: -20 }).y, 700, 1250) > 19)
})

test("a loop is sampled to its last frame, and a one-shot rests there", () => {
  const duration = 1200
  const turn = { rotate: (ms) => (360 * ms) / duration }
  const angle = (frame) => Number(/rotate\(([-\d.]+)deg\)/.exec(frame.transform)[1])
  const loop = sampleKeyframes(turn, duration, { loop: true }).map(angle)
  const steps = loop.slice(1).map((deg, i) => deg - loop[i])
  assert.ok(Math.max(...steps) - Math.min(...steps) < 0.01, "the speed is the same in every frame")
  assert.equal(loop[0], 0)
  assert.equal(loop.at(-1), 360)
  assert.deepEqual(sampleKeyframes(turn, duration).slice(-3).map(angle), [360, 360, 360])
})
