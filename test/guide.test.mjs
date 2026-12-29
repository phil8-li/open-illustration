import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import {
  findIllustrations, illustrationAliases, illustrationContexts, illustrationEmotions, illustrationFormatFor, illustrationGuide, illustrationIntents,
  illustrationNames, selectIllustrationVariant,
} from "@phil8-li/open-illustration/catalog"

import { releasedSet, total } from "./fixtures/scene-counts.mjs"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const guideFile = JSON.parse(await readFile(path.join(root, "styles/ink-illustration/guide.json"), "utf8"))
const names = matches => matches.map(match => match.name)
const releasedOnly = matches => names(matches).filter(name => releasedSet.has(name))

test("the guide file, the generated module and the build agree", () => {
  assert.match(execFileSync(process.execPath, ["scripts/build-guide.mjs", "--check"], { cwd: root, encoding: "utf8" }), new RegExp(`${total} scenes`))
  assert.equal(guideFile.schemaVersion, 1)
  assert.deepEqual(guideFile.scenes, illustrationGuide)
  assert.deepEqual(Object.keys(guideFile.scenes), illustrationNames)
  assert.equal(spawnSync(process.execPath, ["scripts/build-guide.mjs", "--chek"], { cwd: root }).status, 2)
})

test("every scene has legal words, a unique short alt text, and facts that match its files", async () => {
  const alts = new Set()
  for (const name of illustrationNames) {
    const { intent, emotion, contexts, avoid, keywords, alt, density, recommendedSizes, colors, motion } = illustrationGuide[name]
    assert.ok(intent.length && intent.every(word => illustrationIntents.includes(word)), name)
    assert.ok(illustrationEmotions.includes(emotion), name)
    assert.ok(contexts.length && [...contexts, ...avoid].every(word => illustrationContexts.includes(word)), name)
    assert.deepEqual(avoid.filter(word => contexts.includes(word)), [], name)
    assert.ok(keywords.length, name)
    assert.ok(alt.length > 0 && alt.length <= 90, `${name}: ${alt.length} characters`)
    assert.doesNotMatch(alt, /illustration|drawing of|\.$/i)
    alts.add(alt)
    const { subpathCount } = JSON.parse(await readFile(path.join(root, `styles/ink-illustration/animation/topology/${name}.json`), "utf8"))
    assert.equal(density, subpathCount < 110 ? "low" : subpathCount < 180 ? "medium" : "high")
    for (const size of recommendedSizes) assert.equal(selectIllustrationVariant(name, { size }).size, size)
    assert.ok(!contexts.includes("inline") || recommendedSizes.includes("inline"), name)
    assert.ok(!contexts.includes("full-page") || illustrationFormatFor(name) === "canvas", name)
    assert.equal(contexts.includes("micro"), illustrationFormatFor(name) === "micro-spot", name)
    assert.deepEqual(colors, { vector: "currentColor", ink: "#262c28", "light-ink": "#f4ecde" })
    const { default: story } = await import(path.join(root, `styles/ink-illustration/animation/stories/${name}.mjs`))
    assert.deepEqual(motion, { story: story.key, durationMs: story.duration, holds: story.holds === true, fallback: "static" })
  }
  assert.equal(alts.size, total)
})

test("the guide build names every contradiction and refuses to write", async () => {
  const copy = await mkdtemp(path.join(tmpdir(), "guide-"))
  try {
    const ink = path.join(copy, "styles/ink-illustration")
    await mkdir(path.join(copy, "src"))
    for (const part of ["scripts/build-guide.mjs", "package.json", "animation", ...["catalog.json", "provenance.json", "variants/manifest.json", "animation"].map(p => `styles/ink-illustration/${p}`)]) {
      await cp(path.join(root, part), path.join(copy, part), { recursive: true })
    }
    const run = async (scene, change, ...args) => {
      const scenes = structuredClone(guideFile.scenes)
      Object.assign(scenes[scene], change)
      const before = JSON.stringify({ schemaVersion: 1, scenes })
      await writeFile(path.join(ink, "guide.json"), before)
      const result = spawnSync(process.execPath, ["scripts/build-guide.mjs", ...args], { cwd: copy, encoding: "utf8" })
      return { ...result, unchanged: await readFile(path.join(ink, "guide.json"), "utf8") === before }
    }
    for (const [scene, change, message] of [
      ["memory", { contexts: ["inline"] }, /memory: context "inline"/],
      ["welcome", { contexts: ["full-page"] }, /welcome: context "full-page"/],
      ["welcome", { contexts: ["micro"] }, /welcome: context "micro"/],
      ["notifications", { contexts: ["empty"] }, /notifications: "empty" is in contexts and in avoid/],
      ["team", { intent: ["invitation"] }, /team: intent has "invitation"\. Use welcome, start/],
      ["team", { emotion: "sad" }, /team: emotion has "sad"\. Use calm, warm/],
      ["team", { alt: "x".repeat(91) }, /team: alt must be/],
      ["team", { alt: guideFile.scenes.artifacts.alt }, /team: same alt as artifacts/],
      ["team", { mood: "warm" }, /team: unknown field mood/],
    ]) {
      const { status, stderr, unchanged } = await run(scene, change)
      assert.equal(status, 1, stderr)
      assert.match(stderr, message)
      assert.ok(unchanged)
    }
    // The text that people write survives the canonical layout, also when it looks like JSON.
    for (const alt of ['A card labeled "Notes": a pen on a notepad', 'Two cards, "a","b", and a {pen}', "A path C:\\notes"]) {
      const { status, stderr } = await run("note-taking", { alt })
      assert.equal(status, 0, stderr)
      const written = await readFile(path.join(ink, "guide.json"), "utf8")
      assert.equal(JSON.parse(written).scenes["note-taking"].alt, alt)
      assert.ok((await readFile(path.join(copy, "src/ink-guide-data.ts"), "utf8")).includes(`"alt":${JSON.stringify(alt)},`))
      assert.equal(spawnSync(process.execPath, ["scripts/build-guide.mjs", "--check"], { cwd: copy }).status, 0, alt)
    }
    // Derived fields always come from the files, and --check reports a hand edit without repairing it.
    const stale = await run("welcome", { density: "low" }, "--check")
    assert.equal(stale.status, 1)
    assert.match(stale.stderr, /guide\.json is out of date/)
    assert.ok(stale.unchanged)
    assert.equal((await run("welcome", { density: "low" })).status, 0)
    assert.equal(await readFile(path.join(ink, "guide.json"), "utf8"), await readFile(path.join(root, "styles/ink-illustration/guide.json"), "utf8"))
    assert.equal(await readFile(path.join(copy, "src/ink-guide-data.ts"), "utf8"), await readFile(path.join(root, "src/ink-guide-data.ts"), "utf8"))
  } finally {
    await rm(copy, { recursive: true, force: true })
  }
})

test("a question about meaning gets a fitting scene, or none", () => {
  const inbox = findIllustrations({ context: "empty", targetWidth: 320, text: "inbox" }, { limit: 100 })
  assert.ok(inbox.length > 0)
  assert.ok(!names(inbox).includes("notifications"))
  for (const { reasons } of inbox) assert.ok(reasons.includes('does not match the word "inbox"'))
  const [notes] = findIllustrations({ targetWidth: 320, text: "notes" })
  assert.equal(notes.name, "note-taking")
  assert.deepEqual(notes, { name: "note-taking", score: 3, reasons: ['matches the word "note"', "is recommended up to 400 px"] })
  assert.equal(findIllustrations({ context: "empty", targetWidth: 320, text: "notes" })[0].name, "note-taking")
  assert.deepEqual(releasedOnly(findIllustrations({ context: "error" }, { limit: 100 })), ["load-error", "offline", "load-error-micro", "offline-micro"])
  assert.deepEqual(releasedOnly(findIllustrations({ context: "loading" }, { limit: 100 })), ["loading", "loading-micro"])
  assert.deepEqual(findIllustrations({ context: "empty", intent: "retry" }), [])
  assert.deepEqual(findIllustrations({ context: "error", intent: "wait" }), [])
  assert.deepEqual(releasedOnly(findIllustrations({ context: "error", intent: "reconnect" }, { limit: 100 })), ["offline", "offline-micro"])
})

test("only reviewed scenes answer to their own names and aliases", () => {
  for (const [text, name] of [...illustrationNames.map(name => [name, name]), ...Object.entries(illustrationAliases)]) {
    assert.equal(names(findIllustrations({ text }, { limit: 100 })).includes(name), releasedSet.has(name), text)
  }
  assert.deepEqual(names(findIllustrations({ text: "sign in" })), ["sign-in"])
})

test("filters remove scenes, words only rank them, and equal scores keep the catalog order", () => {
  assert.deepEqual(names(findIllustrations({}, { limit: 100 })), illustrationNames.filter(name => releasedSet.has(name)))
  assert.equal(findIllustrations().length, 5)
  assert.deepEqual(releasedOnly(findIllustrations({ intent: "resume" }, { limit: 100 })), ["recents", "recents-canvas"])
  assert.deepEqual(releasedOnly(findIllustrations({ intent: ["review", "notify"] }, { limit: 100 })), ["notifications-canvas", "notifications", "legal-work"])
  assert.deepEqual(releasedOnly(findIllustrations({ emotion: "curious" }, { limit: 100 })), ["first-project"])
  for (const [maxDensity, allowed] of [["low", ["low"]], ["medium", ["low", "medium"]]]) {
    for (const name of names(findIllustrations({ maxDensity }, { limit: 100 }))) assert.ok(allowed.includes(illustrationGuide[name].density))
  }
  // Same rounding as the selector: 72.4 px is a micro width and 72.5 px is a full-scene width.
  assert.deepEqual(releasedOnly(findIllustrations({ targetWidth: 72.4 }, { limit: 100 })), ["add-note-micro", "first-project-micro", "loading-micro", "load-error-micro", "offline-micro"])
  assert.ok(names(findIllustrations({ targetWidth: 72.5 }, { limit: 100 })).includes("welcome"))
  assert.deepEqual(findIllustrations({ targetWidth: 500, context: "empty" })[0].reasons.at(-1), "is legal at 500 px, but recommended only up to 400 px")
  // Words alone must match something, otherwise the first scenes of the catalog would look like an answer.
  assert.deepEqual(findIllustrations({ text: "zebra" }), [])
  assert.deepEqual(findIllustrations({ text: "is the" }), [])
  assert.equal(findIllustrations({ text: "  " }).length, 5)
  assert.deepEqual(findIllustrations({ text: `${" ".repeat(200)}door` }), findIllustrations())
  assert.equal(findIllustrations({ text: "DOORS, door & Door!" })[0].score, 2)
})

test("no host can change the data that every search reads", () => {
  const before = JSON.stringify(findIllustrations({ intent: "write" }))
  const { welcome } = illustrationGuide
  for (const change of [
    () => { welcome.emotion = "calm" }, () => { welcome.intent.push("write") }, () => { welcome.motion.holds = false },
    () => { welcome.colors.ink = "red" }, () => { delete illustrationGuide.welcome }, () => { illustrationIntents.length = 0 },
  ]) assert.throws(change, TypeError)
  assert.equal(JSON.stringify(findIllustrations({ intent: "write" })), before)
})

test("a wrong query says what is allowed", () => {
  assert.throws(() => findIllustrations({}, { limit: 3, offset: 2 }), /^Error: Unknown option "offset"\. Use one of: limit$/)
  for (const [query, message] of [
    [{ context: "empty-state" }, /Unknown context "empty-state".*micro, inline, empty/],
    [{ context: "constructor" }, /Unknown context/],
    [{ intent: ["share", "sell"] }, /Unknown intent "sell".*welcome, start/],
    [{ intent: [] }, /intent is empty.*welcome/],
    [{ intent: null }, /Unknown intent "null"/],
    [{ emotion: 3 }, /Unknown emotion "3".*calm, warm/],
    [{ maxDensity: "none" }, /Unknown maxDensity "none".*low, medium, high/],
    [{ text: ["note"] }, /text must be a string/],
    [{ contexts: "empty" }, /Unknown query field "contexts".*context, intent, emotion, maxDensity, targetWidth, text/],
    ["empty", /must be an object.*context/],
    [null, /must be an object/],
  ]) assert.throws(() => findIllustrations(query), message)
  for (const targetWidth of [0, -1, NaN, Infinity, "320", null]) assert.throws(() => findIllustrations({ targetWidth }), /targetWidth must be finite and positive/)
  for (const limit of [0, 101, 1.5, NaN, "5", null]) assert.throws(() => findIllustrations({}, { limit }), /limit must be an integer from 1 to 100/)
  for (const options of [null, 5, "5", [], true]) assert.throws(() => findIllustrations({}, options), /options must be an object.*limit/)
  assert.deepEqual(findIllustrations({}, undefined), findIllustrations({}, {}))
})

test("2,000 random queries return only legal scenes, best first, in the same order each time", () => {
  let state = 13
  const random = () => { // mulberry32
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  const pick = list => list[Math.floor(random() * list.length)]
  const words = ["notes", "inbox", "Door", "zebra", "the", "project folders", "chat", "", "插画", "calendar?"]
  let found = 0
  for (let round = 0; round < 2000; round++) {
    const query = {
      ...(random() < 0.5 && { context: pick(illustrationContexts) }),
      ...(random() < 0.4 && { intent: random() < 0.5 ? pick(illustrationIntents) : [pick(illustrationIntents), pick(illustrationIntents)] }),
      ...(random() < 0.2 && { emotion: pick(illustrationEmotions) }),
      ...(random() < 0.3 && { maxDensity: pick(["low", "medium", "high"]) }),
      ...(random() < 0.6 && { targetWidth: 1 + random() * 700 }),
      ...(random() < 0.5 && { text: `${pick(words)} ${pick(words)}` }),
    }
    const limit = 1 + Math.floor(random() * 30)
    const matches = findIllustrations(query, { limit })
    found += matches.length
    assert.deepEqual(findIllustrations(structuredClone(query), { limit }), matches)
    assert.deepEqual(findIllustrations(query, { limit: 100 }).slice(0, limit), matches)
    for (const [index, { name, score }] of matches.entries()) {
      const { contexts, avoid, intent } = illustrationGuide[name]
      if (query.targetWidth) assert.doesNotThrow(() => selectIllustrationVariant(name, { targetWidth: query.targetWidth }), JSON.stringify(query))
      if (query.context) assert.ok(contexts.includes(query.context) && !avoid.includes(query.context))
      if (query.intent) assert.ok([query.intent].flat().some(word => intent.includes(word)))
      const previous = matches[index - 1]
      if (previous) assert.ok(previous.score > score || (previous.score === score && illustrationNames.indexOf(previous.name) < illustrationNames.indexOf(name)))
    }
  }
  assert.ok(found > 2000, `only ${found} matches`)
})

test("the renderers never load the meaning data", async () => {
  const load = async (file, seen = new Set()) => {
    if (seen.has(file)) return seen
    seen.add(file)
    for (const [, next] of (await readFile(file, "utf8")).matchAll(/(?:from|import)\s*\(?["'](\.[^"']+)["']/g)) await load(path.resolve(path.dirname(file), next), seen)
    return seen
  }
  const graph = async entry => [...await load(path.join(root, "dist", entry))].map(file => path.basename(file))
  for (const entry of ["html.js", "email.js", "ink.js"]) {
    const files = await graph(entry)
    assert.ok(files.includes("ink-core.js"), entry)
    assert.deepEqual(files.filter(file => /guide|catalog/.test(file)), [], entry)
  }
  assert.ok((await graph("ink-catalog.js")).includes("ink-guide-data.js"))
})

test("the skills and the FAQ send a contributor to the file that holds the scenes, and to the guide", async () => {
  const holds = file => readFile(path.join(root, file), "utf8").then(text => /"welcome": \{\s+"id": "A\d+"/.test(text))
  const scenes = /register(ed)?\b[^\n]*provenance\.json|provenance\.json[^\n]*(before|\*\*before\*\*) analyzing topology/i
  for (const file of ["skills/open-illustration/SKILL.md", "skills/ink-illustration/SKILL.md", "skills/open-illustration/references/part-a-illustration-design.md", "tools/entity.json"]) {
    const text = await readFile(path.join(root, file), "utf8")
    const step = text.split("\n").find(line => scenes.test(line))
    assert.ok(step, `${file} has no step that registers a scene`)
    const [named] = step.match(/src\/[\w-]+\.ts/)
    assert.ok(await holds(named), `${file} names ${named}, which holds no scene`)
    assert.match(text, /guide\.json/, `${file} does not name the guide, so the build stops for a new scene`)
  }
})

test("includePending is an unknown query field for every value", () => {
  for (const includePending of [true, false, undefined, null, 0, 1, "", "yes", "false", [], {}]) {
    assert.throws(() => findIllustrations({ includePending }), /query field.*includePending/)
  }
})
