import { illustrationCatalog, oneOf, roundTargetWidth, type IllustrationName } from "./ink-core.js"

export const illustrationStates = Object.freeze(["loading", "empty", "offline", "error"] as const)
export type IllustrationState = typeof illustrationStates[number]

export interface StateIllustrationOptions {
  /** Rounded CSS pixels. Use dedicated micro art through 72 px. */
  targetWidth?: number
}

export interface StateIllustrationResolution {
  state: IllustrationState | "unknown"
  /** Null means show text only, not a different state. */
  name: IllustrationName | null
  retry: boolean
}

const scenes = {
  loading: ["loading", "loading-micro"],
  empty: ["empty", null],
  offline: ["offline", "offline-micro"],
  error: ["load-error", "load-error-micro"],
} as const

export function resolveStateIllustration(
  state: IllustrationState | (string & {}) | null | undefined,
  options: StateIllustrationOptions = {},
): StateIllustrationResolution {
  if (!options || typeof options !== "object" || Array.isArray(options)) throw new Error("options must be an object")
  for (const field of Reflect.ownKeys(options)) oneOf(field, "option", ["targetWidth"])
  const { targetWidth } = options
  const micro = targetWidth !== undefined && roundTargetWidth(targetWidth) <= 72
  const key = state as IllustrationState
  if (!illustrationStates.includes(key)) return { state: "unknown", name: null, retry: true }
  const scene = scenes[key][micro ? 1 : 0]
  const name = scene && Object.hasOwn(illustrationCatalog, scene) ? scene as IllustrationName : null
  return { state: key, name, retry: key === "offline" || key === "error" }
}
