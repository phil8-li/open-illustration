export interface IllustrationStory {
  key: string;
  style: "ink";
  name: string;
  id: string;
  title: string;
  src: string;
  format: string;
  rung: number;
  rungWhy: string;
  means: string;
  says: string;
  /** `"hover"` or `"hover+click"`, for the reader of a story. The player starts every scene in both ways. */
  trigger: string;
  holds: boolean;
  /** Repeat while a pointer or a click keeps the scene. The last frame must equal the first one, the picture at rest. Wins over `holds`. */
  loop?: boolean;
  duration: number;
  reducedMotion: string;
  beats: ReadonlyArray<{ at: number; label: string }>;
  rig: Record<string, unknown>;
  /** Optional entrance duration and legacy choreography settings. */
  entrance?: import("./entrance.mjs").EntranceOverride;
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
  /** Called for each run that a scene or an entrance starts, before its first frame. */
  onRun?: ((run: IllustrationRun) => void) | null;
}

/** `true` is `"viewport"`: once, when the slot comes into view. `"mount"`: once, on bind. */
export type EntranceMode = boolean | "viewport" | "mount";

export interface EntranceOptions {
  /** Default: 300, 380 or 460 ms, by the format of the scene. */
  duration?: number;
  /** Ms before the entrance starts. */
  delay?: number;
  /** @deprecated Contours follow the drawing, regardless of direction. */
  direction?: "ltr" | "rtl" | "btt" | "ttb";
  /** `false` skips a slot that already had its entrance. Default `true` in `playEntrance`. */
  replay?: boolean;
  /** Show this entrance time, paused. */
  seekMs?: number | null;
}

export interface BindHostOptions {
  /** A click on the host calls `toggleClickPlay`, but not a click on a link, a button or a field inside it. Default `true`. */
  playOnClick?: boolean;
  /** Play the entrance of the scene. Default `false`. Its code loads only when this is set. */
  entrance?: EntranceMode | (EntranceOptions & { mode?: "viewport" | "mount" });
}

export interface PlaySlotOptions {
  restart?: boolean;
  /** Go back to rest by itself: a held scene 700 ms after its pose, and a loop after one turn, unless a pointer is on the host. */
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

/** What a run needs from a stage. The stage from `buildStage` in `./svg-rig.mjs` has more. */
export interface RunStage {
  svg: SVGSVGElement;
  actors: Map<string, SVGElement>;
  extras: Map<string, SVGElement>;
  reveals: Map<string, SVGRectElement>;
  /**
   * Lays `svg` over the picture, and returns what takes it away. Without it, `svg` takes the place of the picture in the
   * layout during the run, with its own size and without the name of the picture.
   */
  layOver?(slot: Element, staticNode: Element, onReplaced: () => void): { remove(): void };
}

/** One playback of one story in one slot. A player creates it; a story receives it as `ctx`. */
export class IllustrationRun {
  /** Ends another run on the slot. When `staticNode` is not a child of `slot` after that, the state is `"cancelled"`. */
  constructor(slot: Element, staticNode: Element, stage: RunStage, story: IllustrationStory, playbackRate?: number);
  readonly slot: Element;
  /** The host's picture. It stays in the slot during the whole run. */
  readonly staticNode: Element;
  readonly stage: RunStage;
  readonly story: IllustrationStory;
  /** Called when the run ends, before the picture shows again. */
  readonly cleanups: Array<() => void>;
  readonly state: RunState;
  readonly holds: boolean;
  readonly loop: boolean;
  /** Asked at the end of each turn of a loop: `false` ends the run there. `null` goes on until `release()` or `cancel()`. */
  keepsLooping: (() => boolean) | null;
  /** Set on the run of an entrance. A hover or a click hands off from it to the scene. */
  readonly isEntrance?: boolean;
  /** Entrance runs only: finish within `maxMs`. */
  accelerateFinish?(maxMs?: number): void;
  /** Entrance runs only: resolves when the run is over, and ends it after a little more than `maxMs`. */
  waitForSettle?(maxMs?: number): Promise<void>;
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

  /** Show the scene at `ms`, without a change of the state. The other calls use it too. `NaN` is the start. */
  renderAt(ms: number): void;
  start(): void;
  pause(): void;
  resume(): void;
  /** Pause at `ms`. */
  seek(ms: number): void;
  /** At least 0.05. `NaN` changes nothing. */
  setRate(rate: number): void;
  /** Bring a held story or a loop to rest without a cut. `force` does it also for a one-shot and from a pause. */
  release(options?: { force?: boolean }): void;
  /** Play forward again after `release()`. */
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
  /** As in the options. A new value counts from the next play. */
  lowPower: boolean | (() => boolean);
  enabled: boolean;
  playbackRate: number;
  onRun: ((run: IllustrationRun) => void) | null;
  constructor(storiesByKey?: Record<string, IllustrationStory>, options?: PlayerOptions);
  /** For the scenes that play now and later. At least 0.05. `NaN` changes nothing. */
  setPlaybackRate(rate: number): void;
  setEnabled(enabled: boolean): void;
  bindHost(host: Element, slot: Element, storyKey: string, options?: BindHostOptions): () => void;
  /** The first call starts the scene and keeps a loop playing, the next one brings it to rest. `null` when nothing starts. */
  toggleClickPlay(slot: Element): Promise<IllustrationRun | null>;
  playSlot(slot: Element, options?: PlaySlotOptions): Promise<IllustrationRun | null>;
  /** Play the entrance of the scene on a bound slot. `null` when nothing starts. */
  playEntrance(slot: Element, options?: EntranceOptions): Promise<IllustrationRun | null>;
  seekKey(storyKey: string, ms: number | "rest" | null): Promise<IllustrationRun | null>;
  stopSlot(slot: Element): void;
  stopAll(): void;
  getStats(): PlayerStats;
  destroy(): void;
  dispose(): void;
}
