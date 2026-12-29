#!/usr/bin/env node
// Complete styles/ink-illustration/guide.json and generate src/ink-guide-data.ts from it.
// People write intent, emotion, contexts, avoid, keywords and alt. This script derives the other fields.
// Usage: node scripts/build-guide.mjs [--check]
import { readFile, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const inkRoot = join(root, "styles/ink-illustration")
const guidePath = join(inkRoot, "guide.json")
const dataPath = join(root, "src/ink-guide-data.ts")

const args = process.argv.slice(2)
if (args.some(arg => arg !== "--check")) {
  console.error("Usage: node scripts/build-guide.mjs [--check]")
  process.exit(2)
}

// The one list of allowed words. The generated module exports it, and the public types come from there.
const contexts = ["micro", "inline", "empty", "onboarding", "full-page", "loading", "success", "error", "recovery"]
const intents = ["welcome", "start", "create", "write", "organize", "remember", "resume", "invite", "collaborate",
  "converse", "share", "notify", "schedule", "review", "sign-in", "wait", "retry", "reconnect", "search", "recover", "finish", "connect"]
const emotions = ["calm", "warm", "focused", "proud", "curious"]

const colors = { vector: "currentColor", ink: "#262c28", "light-ink": "#f4ecde" }
const densityOf = subpaths => subpaths < 110 ? "low" : subpaths < 180 ? "medium" : "high"
const sizesOf = (format, density) => format === "micro-spot" ? ["micro-spot"]
  : format === "canvas" ? ["canvas", "hero"]
  : density === "high" ? ["spot", "hero"] : ["inline", "compact", "spot", "hero"]

// The same rule as `formatForScene` in build-variants.mjs. The guide runs before the variants of a new scene exist.
const formatOf = scene => scene.endsWith("-micro") ? "micro-spot" : scene.endsWith("-canvas") ? "canvas" : "compact"

const problems = []

function words(value, field, scene, allowed, { required = true } = {}) {
  if (!Array.isArray(value) || value.some(word => typeof word !== "string")) {
    problems.push(`${scene}: ${field} must be a list of words`)
    return []
  }
  if (required && !value.length) problems.push(`${scene}: ${field} needs at least one word`)
  if (new Set(value).size !== value.length) problems.push(`${scene}: ${field} repeats a word`)
  for (const word of value) {
    if (allowed ? !allowed.includes(word) : !/^[a-z0-9]+$/.test(word)) {
      problems.push(`${scene}: ${field} has "${word}". Use ${allowed ? allowed.join(", ") : "one lower-case word per item"}`)
    }
  }
  return value
}

function complete(scene, entry, { format, subpathCount, story }) {
  const { intent, emotion, contexts: fits, avoid, keywords, alt } = entry
  words(intent, "intent", scene, intents)
  words(fits, "contexts", scene, contexts)
  words(avoid, "avoid", scene, contexts, { required: false })
  words(keywords, "keywords", scene)
  words([emotion], "emotion", scene, emotions)
  if (typeof alt !== "string" || !alt.trim() || alt !== alt.trim() || alt.length > 90) {
    problems.push(`${scene}: alt must be a sentence of 1 to 90 characters`)
  }
  if (!Number.isInteger(subpathCount)) problems.push(`${scene}: the topology has no subpathCount`)
  if (story?.key !== `ink/${scene}` || !(story.duration > 0)) problems.push(`${scene}: the story has no key or duration`)

  const density = densityOf(subpathCount)
  const recommendedSizes = sizesOf(format, density)
  const has = context => Array.isArray(fits) && fits.includes(context)
  if (has("inline") && !recommendedSizes.includes("inline")) problems.push(`${scene}: context "inline" needs the inline size, and this drawing is too dense for it`)
  if (has("full-page") && format !== "canvas") problems.push(`${scene}: context "full-page" needs a canvas composition`)
  if (has("micro") !== (format === "micro-spot")) problems.push(`${scene}: context "micro" belongs to every micro composition and to no other`)
  for (const context of Array.isArray(avoid) ? avoid : []) {
    if (has(context)) problems.push(`${scene}: "${context}" is in contexts and in avoid`)
  }
  return {
    intent, emotion, contexts: fits, avoid, keywords, alt, density, recommendedSizes, colors,
    motion: { story: story?.key, durationMs: story?.duration, holds: story?.holds === true, fallback: "static" },
  }
}

const readJson = async path => JSON.parse(await readFile(path, "utf8"))
const names = Object.keys(await readJson(join(inkRoot, "catalog.json")))
const { assets } = await readJson(join(inkRoot, "provenance.json"))
const pending = names.filter(name => assets[name].review === "Pending review")
const guide = await readJson(guidePath)
if (guide.schemaVersion !== 1 || !guide.scenes) throw new Error("guide.json needs schemaVersion 1 and scenes")
for (const scene of Object.keys(guide.scenes)) if (!names.includes(scene)) problems.push(`${scene}: not in catalog.json`)

const scenes = {}
const altOwners = new Map()
for (const scene of names) {
  const entry = guide.scenes[scene]
  if (!entry) {
    problems.push(`${scene}: no entry in guide.json`)
    continue
  }
  const topology = await readJson(join(inkRoot, `animation/topology/${scene}.json`))
  const { default: story } = await import(pathToFileURL(join(inkRoot, `animation/stories/${scene}.mjs`)))
  scenes[scene] = complete(scene, entry, { format: formatOf(scene), subpathCount: topology.subpathCount, story })
  const unknown = Object.keys(entry).filter(field => !Object.hasOwn(scenes[scene], field))
  if (unknown.length) problems.push(`${scene}: unknown field ${unknown.join(", ")}`)
  if (altOwners.has(entry.alt)) problems.push(`${scene}: same alt as ${altOwners.get(entry.alt)}`)
  altOwners.set(entry.alt, scene)
}

if (problems.length) {
  console.error(problems.join("\n"))
  process.exit(1)
}

// One line per field keeps a change to one scene readable in a diff.
const inline = value => Array.isArray(value) ? `[${value.map(inline).join(", ")}]`
  : typeof value === "object" ? `{ ${Object.entries(value).map(([field, item]) => `"${field}": ${inline(item)}`).join(", ")} }`
  : JSON.stringify(value)
const guideText = `{\n  "schemaVersion": 1,\n  "scenes": {\n${Object.entries(scenes).map(([scene, entry]) =>
  `    "${scene}": {\n${Object.entries(entry).map(([field, value]) => `      "${field}": ${inline(value)}`).join(",\n")}\n    }`).join(",\n")}\n  }\n}\n`
const list = (name, values) => `export const ${name} = /* @__PURE__ */ frozen(${JSON.stringify(values).replaceAll(",", ", ")} as const)\n`
const dataText = "// Generated by scripts/build-guide.mjs from styles/ink-illustration/guide.json. Do not edit.\n"
  + 'import type { IllustrationName } from "./ink-core.js"\nimport type { IllustrationGuideEntry } from "./ink-guide.js"\n\n'
  // A bundler drops a call that is marked as pure when nobody imports its result.
  + "/** Every search reads this data, so no host may change it. */\nfunction frozen<T extends object>(value: T): T {\n"
  + '  for (const item of Object.values(value)) if (typeof item === "object") frozen(item)\n  return Object.freeze(value)\n}\n\n'
  + list("pendingScenes", pending)
  + list("illustrationContexts", contexts) + list("illustrationIntents", intents) + list("illustrationEmotions", emotions)
  + `\nconst colors = ${JSON.stringify(colors)} as const\n\n`
  // Store each scene name once and derive the story key from it.
  + `type Entry = IllustrationGuideEntry
function entry(name: IllustrationName, intent: Entry["intent"], emotion: Entry["emotion"], contexts: Entry["contexts"], avoid: Entry["avoid"], keywords: Entry["keywords"], info: Pick<Entry, "alt" | "density">, recommendedSizes: Entry["recommendedSizes"], durationMs: number, holds: boolean): [IllustrationName, Entry] {
  return [name, { intent, emotion, contexts, avoid, keywords, ...info, recommendedSizes, motion: { story: "ink/" + name, durationMs, holds, fallback: "static" }, colors }]
}

export const illustrationGuide: Readonly<Record<IllustrationName, IllustrationGuideEntry>> = /* @__PURE__ */ frozen(Object.fromEntries([
`
  + Object.entries(scenes).map(([name, { intent, emotion, contexts, avoid, keywords, alt, density, recommendedSizes, motion }]) => {
    const args = [name, intent, emotion, contexts, avoid, keywords, { alt, density }, recommendedSizes, motion.durationMs, motion.holds]
    return `  entry(${args.map(arg => JSON.stringify(arg)).join(", ")}),\n`
  }).join("")
  + "]) as Readonly<Record<IllustrationName, IllustrationGuideEntry>>)\n"

let stale = 0
for (const [path, text] of [[guidePath, guideText], [dataPath, dataText]]) {
  const current = await readFile(path, "utf8").catch(() => null)
  if (current === text) continue
  stale++
  const file = path.slice(root.length + 1)
  if (args.includes("--check")) console.error(`${file} is out of date. Run: node scripts/build-guide.mjs`)
  else {
    await writeFile(path, text)
    console.log(`Wrote ${file}`)
  }
}
if (args.includes("--check") && stale) process.exit(1)
console.log(`Guide covers ${names.length} scenes`)
