import {
  illustrationStates, resolveStateIllustration, type IllustrationName, type IllustrationState,
  type StateIllustrationOptions, type StateIllustrationResolution,
} from "@phil8-li/open-illustration/catalog"
import { Illustration, MicroSpotIllustration } from "@phil8-li/open-illustration/react"

const known: IllustrationState = illustrationStates[0]
const options: StateIllustrationOptions = { targetWidth: 320 }
const result: StateIllustrationResolution = resolveStateIllustration(known, options)
const state: IllustrationState | "unknown" = result.state
const scene: IllustrationName | null = result.name
const retry: boolean = result.retry
const art = scene && <Illustration name={scene} retryKey={0} />
const micro = <MicroSpotIllustration action="add-note" retryKey="next" />

declare const incoming: string | null | undefined
resolveStateIllustration(incoming)
// @ts-expect-error External strings can be resolved but are not necessarily known states.
const unknown: IllustrationState = "timeout"
// @ts-expect-error State is not a search query.
resolveStateIllustration("empty", { text: "offline" })
// @ts-expect-error The renderer needs a real scene or the host must show text only.
const missing = <Illustration name={result.name} />
// @ts-expect-error Retry keys are strings or numbers, not flags.
const invalid = <MicroSpotIllustration action="add-note" retryKey={true} />
