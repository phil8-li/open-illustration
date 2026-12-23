import {
  illustrationCatalog, illustrationFormatFor, illustrationNames, illustrationWidths, roundTargetWidth, widthFits,
  type IllustrationName, type IllustrationSize,
} from "./ink-core.js"
import { illustrationContexts, illustrationEmotions, illustrationGuide, illustrationIntents } from "./ink-guide-data.js"

export { illustrationContexts, illustrationEmotions, illustrationGuide, illustrationIntents }

export type IllustrationContext = typeof illustrationContexts[number]
export type IllustrationIntent = typeof illustrationIntents[number]
export type IllustrationEmotion = typeof illustrationEmotions[number]
export type IllustrationDensity = "low" | "medium" | "high"

/** What a scene says and where it fits. `alt` describes the drawing; the host decides whether to use it. */
export interface IllustrationGuideEntry {
  intent: readonly IllustrationIntent[]
  emotion: IllustrationEmotion
  contexts: readonly IllustrationContext[]
  avoid: readonly IllustrationContext[]
  keywords: readonly string[]
  alt: string
  density: IllustrationDensity
  recommendedSizes: readonly IllustrationSize[]
  colors: { vector: "currentColor"; ink: "#262c28"; "light-ink": "#f4ecde" }
  motion: { story: string; durationMs: number; holds: boolean; fallback: "static" }
}

export interface IllustrationQuery {
  context?: IllustrationContext
  /** One word or several. A scene needs at least one of them. */
  intent?: IllustrationIntent | readonly IllustrationIntent[]
  emotion?: IllustrationEmotion
  maxDensity?: IllustrationDensity
  /** CSS pixels, with the rounding and the bounds of `selectIllustrationVariant`. */
  targetWidth?: number
  /** Words that raise the rank. They remove a scene only when the query has no context, intent or emotion. */
  text?: string
}

export interface IllustrationMatch {
  name: IllustrationName
  score: number
  reasons: readonly string[]
}

const densities = ["low", "medium", "high"] as const
const queryFields = ["context", "intent", "emotion", "maxDensity", "targetWidth", "text"]
// Titles are sentences. Without this list "the user has no notes" would match every title with "the" in it.
const fillerWords = new Set("a an and are at for from has have i in is it my no not of off on or that the there this to up we what when where with you your".split(" "))

function oneOf<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) return value as T
  throw new Error(`Unknown ${field} "${String(value)}". Use one of: ${allowed.join(", ")}`)
}

function wordsOf(text: string) {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word && !fillerWords.has(word))
  return new Set(words.map(word => word.length > 1 ? word.replace(/s$/, "") : word))
}

/**
 * Rank the scenes that fit a question about meaning, best first. The same query always gives the same order.
 * An empty list means that no drawing fits. `reasons` explains each result and names the words that did not match.
 */
export function findIllustrations(query: IllustrationQuery = {}, options: { limit?: number } = {}): IllustrationMatch[] {
  if (typeof query !== "object" || query === null || Array.isArray(query)) {
    throw new Error(`A query must be an object with any of: ${queryFields.join(", ")}`)
  }
  for (const field of Object.keys(query)) oneOf(field, "query field", queryFields)
  if (typeof options !== "object" || options === null || Array.isArray(options)) throw new Error("options must be an object, for example { limit: 5 }")
  const { limit = 5 } = options
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError("limit must be an integer from 1 to 100")

  const context = query.context === undefined ? undefined : oneOf(query.context, "context", illustrationContexts)
  const emotion = query.emotion === undefined ? undefined : oneOf(query.emotion, "emotion", illustrationEmotions)
  const maxDensity = query.maxDensity === undefined ? "high" : oneOf(query.maxDensity, "maxDensity", densities)
  const intents = query.intent === undefined ? []
    : [...new Set<unknown>(Array.isArray(query.intent) ? query.intent : [query.intent])].map(word => oneOf(word, "intent", illustrationIntents))
  if (query.intent !== undefined && !intents.length) throw new Error(`intent is empty. Use one or more of: ${illustrationIntents.join(", ")}`)
  const width = query.targetWidth === undefined ? undefined : roundTargetWidth(query.targetWidth)
  if (query.text !== undefined && typeof query.text !== "string") throw new Error("text must be a string of words, for example \"empty notes\"")
  const text = (query.text ?? "").slice(0, 200)
  const words = [...wordsOf(text)]
  const onlyWords = text.trim() !== "" && !context && !emotion && !intents.length

  const matches: IllustrationMatch[] = []
  for (const name of illustrationNames) {
    // A host can add a scene in memory, and its name can be one that every object inherits.
    if (!Object.hasOwn(illustrationGuide, name)) continue
    const guide = illustrationGuide[name]
    if (context && !guide.contexts.includes(context)) continue
    if (emotion && guide.emotion !== emotion) continue
    if (densities.indexOf(guide.density) > densities.indexOf(maxDensity)) continue
    if (width !== undefined && !widthFits(illustrationFormatFor(name), width)) continue
    const shared = intents.filter(intent => guide.intent.includes(intent))
    if (intents.length && !shared.length) continue

    const known = wordsOf([...guide.keywords, illustrationCatalog[name].title].join(" "))
    const found = words.filter(word => known.has(word))
    if (onlyWords && !found.length) continue

    let score = 4 * shared.length + 2 * found.length
    const reasons: string[] = []
    if (context) reasons.push(`fits context "${context}"`)
    if (emotion) reasons.push(`has emotion "${emotion}"`)
    for (const intent of shared) reasons.push(`has intent "${intent}"`)
    for (const word of words) reasons.push(found.includes(word) ? `matches the word "${word}"` : `does not match the word "${word}"`)
    if (width !== undefined) {
      const largest = Math.max(...guide.recommendedSizes.map(size => illustrationWidths[size]))
      if (largest >= width) score++
      reasons.push(largest >= width ? `is recommended up to ${largest} px` : `is legal at ${width} px, but recommended only up to ${largest} px`)
    }
    matches.push({ name, score, reasons })
  }
  // Array sort is stable, so equal scores keep the catalog order.
  return matches.sort((a, b) => b.score - a.score).slice(0, limit)
}
