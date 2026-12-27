import type { EntranceOptions, IllustrationMotionPlayer, IllustrationRun, IllustrationStory, RunStage } from "./player.mjs";

export type { EntranceMode, EntranceOptions } from "./player.mjs";

/** Entrance length in ms for each scene format. */
export const FORMAT_DURATIONS: { "micro-spot": number; compact: number; canvas: number };

/** One island of `animation/topology/<name>.json`. */
export interface Island {
  id: number;
  depth: number;
  enclosingIsland: number | null;
  bbox: [number, number, number, number];
  centroid: [number, number];
  inkArea: number;
  subpaths: number[];
}

/** What a story may set as `story.entrance`, and what `buildEntranceStage` takes as `override`. */
export interface EntranceOverride {
  duration?: number;
  /** Direction and island lists affect classifyTopology only, not the draw-on. */
  direction?: "ltr" | "rtl" | "btt" | "ttb";
  anchor?: number[];
  hero?: number[];
  accents?: number[];
  /** @deprecated The drawing stays in place. */
  heroArc?: { dx?: number; dy?: number; tilt?: number; pivot?: [number, number] };
  /** @deprecated Entrances add no shadows. */
  shadow?: boolean;
}

export interface EntrancePlan {
  mode: "multi-island" | "monolith-sweep";
  anchor: Island[];
  hero: Island[];
  secondary: Island[];
  accents: Island[][];
  brushDir: "ltr" | "rtl" | "btt" | "ttb";
}

export interface EntranceStage extends RunStage {
  width: number;
  height: number;
  story: { key: string; name: string; duration: number; animate(stage: unknown, run: IllustrationRun): void };
}

export function splitSubpaths(d: string): string[];
/** Control polygon length of one line/Bézier subpath (no arcs). */
export function contourLength(part: string): number;
export function classifyTopology(topology: { islands: Island[]; width?: number; height?: number }, override?: EntranceOverride): EntrancePlan;
export function easeSettle(u: number): number;
export function buildEntranceStage(
  storyKey: string,
  options?: { baseUrl?: string; picture?: Element | null; story?: IllustrationStory; override?: EntranceOverride }
): Promise<EntranceStage>;
export function playEntrance(player: IllustrationMotionPlayer, slot: Element, options?: EntranceOptions): Promise<IllustrationRun | null>;
export function bindEntrance(
  player: IllustrationMotionPlayer,
  host: Element,
  slot: Element,
  storyKey: string,
  config: unknown,
  binding: { cleanup?: () => void }
): void;
export function replayEntrances(
  player: IllustrationMotionPlayer,
  slots?: Iterable<Element>,
  options?: { staggerMs?: number; maxConcurrent?: number }
): Promise<void>;
