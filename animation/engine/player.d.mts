export interface IllustrationStory {
  key: string;
  style: "ink" | "filled" | "study";
  name: string;
  id: string;
  title: string;
  src: string;
  format: string;
  rung: number;
  rungWhy: string;
  means: string;
  says: string;
  trigger: string;
  holds: boolean;
  duration: number;
  reducedMotion: string;
  beats: ReadonlyArray<{ at: number; label: string }>;
  rig: Record<string, unknown>;
  /** A method, so a story can name the types of its own `stage` and `IllustrationRun` parameters. */
  animate(stage: unknown, ctx: unknown): void;
}

export interface PlayerOptions {
  /** Where `styles/` is served. Default `"."`. */
  baseUrl?: string;
  /** End a run when its slot scrolls off screen. Default `true`. */
  pauseOffscreen?: boolean;
  /** Pause while the tab is hidden. Default `true`. */
  respectVisibility?: boolean;
  /**
   * `true` keeps the static picture: no download and no playback. Asked before every play; an explicit seek ignores it.
   * A function that throws counts as `false`. Default: `navigator.connection?.saveData === true`.
   */
  lowPower?: boolean | (() => boolean);
}

export interface PlaySlotOptions {
  restart?: boolean;
  releaseAfterHold?: boolean;
  seekMs?: number | null;
  intent?: "hover" | "programmatic" | "seek";
}

export interface PlayerStats {
  activeRuns: number;
  pendingBuilds: number;
  boundSlots: number;
  destroyed: boolean;
}

export type RunState = "idle" | "running" | "paused" | "held" | "reversing" | "seeking" | "finished" | "cancelled";

/** Curve names, or a function from progress 0..1 to progress 0..1. */
export type RunEase = "linear" | "out" | "outSoft" | "inOut" | "soft" | "draw" | "cinematic" | ((u: number) => number);

/** Values over story time in ms. Lengths are viewBox units, angles are degrees. */
export type RunTracks = Partial<
  Record<"x" | "y" | "rotate" | "scaleX" | "scaleY" | "skewX" | "opacity", (ms: number) => number>
>;

/** Hover intent delay in ms. */
export const INTENT_MS: number;
/** Speed of the way back, against the way forward. */
export const LEAVE_RATE: number;
export function prefersReducedMotion(): boolean;

/** One playback of one story in one slot. A player creates it; a story receives it as `ctx`. */
export class IllustrationRun {
  private constructor();
  readonly slot: Element;
  /** The host's picture. It stays in the slot during the whole run. */
  readonly staticNode: Element;
  readonly story: IllustrationStory;
  readonly state: RunState;
  readonly holds: boolean;
  readonly duration: number;
  readonly currentTime: number;

  actor(name: string): SVGElement | null;
  extra(name: string): SVGElement | null;
  revealRect(name: string): SVGRectElement | null;
  track(target: string | Element, tracks: RunTracks, duration?: number, options?: { holds?: boolean; delay?: number }): Animation | null;
  waapi(
    target: string | Element,
    keyframes: Keyframe[],
    options?: { duration?: number; delay?: number; easing?: string; fill?: FillMode }
  ): Animation | null;
  sweepReveal(
    name: string,
    options?: { axis?: string; from?: number; to?: number; duration?: number; delay?: number; ease?: RunEase; retractFirst?: boolean }
  ): unknown;
  drawExtra(name: string, options?: { duration?: number; delay?: number; ease?: RunEase }): Animation | null;
  tween(options: { duration?: number; delay?: number; onUpdate: (progress: number, ms: number) => void }): unknown;

  pause(): void;
  resume(): void;
  seek(ms: number): void;
  setRate(rate: number): void;
  /** Play a held story backwards to rest. */
  release(options?: { force?: boolean }): void;
  resumeForward(): void;
  /** End now and show the picture again. */
  cancel(): void;
  onTime(callback: (ms: number, duration: number, state: RunState) => void): void;
  onHeld(callback: () => void): void;
  onDone(callback: (state: "finished" | "cancelled") => void): void;
}

export class IllustrationMotionPlayer {
  readonly baseUrl: string;
  readonly pauseOffscreen: boolean;
  readonly respectVisibility: boolean;
  enabled: boolean;
  playbackRate: number;
  constructor(storiesByKey?: Record<string, IllustrationStory>, options?: PlayerOptions);
  setPlaybackRate(rate: number): void;
  setEnabled(enabled: boolean): void;
  bindHost(host: Element, slot: Element, storyKey: string): () => void;
  playSlot(slot: Element, options?: PlaySlotOptions): Promise<IllustrationRun | null>;
  seekKey(storyKey: string, ms: number | "rest" | null): Promise<IllustrationRun | null>;
  stopSlot(slot: Element): void;
  stopAll(): void;
  getStats(): PlayerStats;
  destroy(): void;
  dispose(): void;
}
