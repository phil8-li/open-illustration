import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import test from "node:test"

import { markOf } from "../animation/engine/svg-rig.mjs"

const root = new URL("../", import.meta.url)
const readUtf8 = (rel) => readFile(new URL(rel, root), "utf8")

const manifest = JSON.parse(await readUtf8("animation/manifest.json"))
const inkCatalog = JSON.parse(await readUtf8("styles/command-space-ink/catalog.json"))
const filledArchiveFiles = (await readdir(new URL("styles/command-space-filled/archive/", root)))
  .filter((name) => name.endsWith(".svg"))
  .map((name) => name.slice(0, -4))
  .sort()

const STYLE_DIRS = {
  ink: "styles/command-space-ink/",
  filled: "styles/command-space-filled/",
  study: "styles/interface-studies/",
}

const EXPECTED_INK = Object.keys(inkCatalog).length
const EXPECTED_TOTAL = EXPECTED_INK + filledArchiveFiles.length + 1

test("animation manifest covers all illustrations with valid metadata", async () => {
  assert.equal(manifest.count, EXPECTED_TOTAL)
  assert.equal(manifest.stories.length, EXPECTED_TOTAL)

  const expectedKeys = [
    ...Object.keys(inkCatalog).map((name) => `ink/${name}`),
    ...filledArchiveFiles.map((name) => `filled/${name}`),
    "study/banner-in-context",
  ].sort()

  const actualKeys = manifest.stories.map((story) => story.key)
  assert.equal(new Set(actualKeys).size, EXPECTED_TOTAL, "manifest keys must be unique")
  assert.deepEqual([...actualKeys].sort(), expectedKeys)

  const counts = { ink: 0, filled: 0, study: 0 }
  for (const story of manifest.stories) {
    assert.ok(story.style in counts, `unexpected style "${story.style}" on ${story.key}`)
    counts[story.style] += 1
    assert.equal(story.key, `${story.style}/${story.name}`)

    for (const field of ["id", "title", "src", "format", "means", "says", "rungWhy", "trigger", "reducedMotion"]) {
      assert.equal(typeof story[field], "string", `${story.key}.${field} must be a string`)
      assert.ok(story[field].trim().length > 0, `${story.key}.${field} must be non-empty`)
    }

    assert.ok([1, 2, 3].includes(story.rung), `${story.key}.rung must be 1, 2, or 3`)
    assert.equal(story.trigger, "hover", `${story.key}.trigger must be "hover"`)
    assert.equal(typeof story.holds, "boolean", `${story.key}.holds must be boolean`)
    assert.equal(typeof story.duration, "number", `${story.key}.duration must be a number`)
    assert.ok(
      Number.isFinite(story.duration) && story.duration >= 400 && story.duration <= 3500,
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

    const svgText = await readUtf8(STYLE_DIRS[story.style] + story.src)
    assert.match(svgText, /<svg\b/, `${story.key} static fallback SVG must exist`)
  }

  assert.deepEqual(counts, { ink: EXPECTED_INK, filled: filledArchiveFiles.length, study: 1 })
})

test("every Ink topology JSON preserves 100% of static SVG subpaths and every story references valid island IDs", async () => {
  const { storiesByName: inkStories } = await import("../styles/command-space-ink/animation/index.mjs")
  const inkNames = Object.keys(inkCatalog)
  assert.equal(inkNames.length, EXPECTED_INK)

  for (const name of inkNames) {
    const asset = inkCatalog[name]
    const svgText = await readUtf8(`styles/command-space-ink/${asset.src}`)
    const dMatch = svgText.match(/\bd="([^"]+)"/)
    assert.ok(dMatch, `${name}: static SVG must contain a path d attribute`)
    const rawParts = dMatch[1]
      .trim()
      .split(/(?=M\s)/)
      .map((s) => s.trim())
      .filter(Boolean)

    const topology = JSON.parse(await readUtf8(`styles/command-space-ink/animation/topology/${name}.json`))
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

test("every story module imports cleanly, matches manifest metadata, and exports animate(stage, ctx)", async () => {
  const { storyList, storiesByKey } = await import("../animation/index.mjs")
  assert.equal(storyList.length, EXPECTED_TOTAL)
  assert.equal(Object.keys(storiesByKey).length, EXPECTED_TOTAL)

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

    // Collect valid actor, reveal, and extra names declared by the story rig
    const declaredActors = new Set(["base"])
    const declaredReveals = new Set()
    const declaredExtras = new Set()

    if (story.style === "ink") {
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
    } else if (story.style === "filled") {
      const svgText = await readUtf8(`styles/command-space-filled/${story.src}`)
      const layerMatches = [...svgText.matchAll(/data-layer="([^"]+)"/g)].map((m) => m[1])
      const existingLayers = new Set(layerMatches)
      for (const [layerName, spec] of Object.entries(story.rig?.layers ?? {})) {
        assert.ok(existingLayers.has(layerName), `${story.key}: rig layer "${layerName}" missing from ${story.src}`)
        declaredActors.add(layerName)
        for (const sub of spec.subActors ?? []) declaredActors.add(sub.name)
      }
    } else if (story.style === "study") {
      for (const grp of story.rig?.groups ?? []) {
        declaredActors.add(grp.name)
        assert.ok(Array.isArray(grp.indices) && grp.indices.length > 0, `${story.key}: group "${grp.name}" needs indices`)
      }
    }

    // Dry-run animate(stage, ctx) to ensure every call targets declared rig actors/reveals/extras cleanly
    let callCount = 0
    const mockStage = {
      svg: {
        querySelector: () => null,
        querySelectorAll: () => [],
      },
      actors: new Map([...declaredActors].map((n) => [n, { name: n }])),
      reveals: new Map([...declaredReveals].map((n) => [n, { name: n }])),
      extras: new Map([...declaredExtras].map((n) => [n, { name: n }])),
      width: story.style === "study" ? 1600 : story.style === "filled" ? 400 : 1448,
      height: story.style === "study" ? 900 : story.style === "filled" ? 300 : 1086,
    }
    const mockCtx = {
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
  const { storiesByName: inkStories } = await import("../styles/command-space-ink/animation/index.mjs")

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

  // 6. validateRig passes on all 20 Ink stories
  for (const [name, story] of Object.entries(inkStories)) {
    const topology = JSON.parse(await readUtf8(`styles/command-space-ink/animation/topology/${name}.json`))
    const res = validateRig(story, topology)
    assert.ok(res.valid, `validateRig failed for ${name}: ${res.errors.join("; ")}`)
  }
})
