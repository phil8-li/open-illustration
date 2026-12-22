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
  animate: (stage: unknown, ctx: unknown) => void;
}

export type StoryLoader = (storyKey: string, relativePath: string) => Promise<IllustrationStory | { default: IllustrationStory }> | IllustrationStory | { default: IllustrationStory };

export interface LazyPlayerOptions {
  baseUrl?: string;
  pauseOffscreen?: boolean;
  respectVisibility?: boolean;
  storyLoader?: StoryLoader | null;
  stories?: Record<string, IllustrationStory>;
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

export interface AttachAnimationOptions extends Omit<LazyPlayerOptions, "stories"> {
  playbackRate?: number;
  clickToReplay?: boolean;
}

export type DetachAnimation = (() => void) & {
  player?: LazyIllustrationPlayer;
};

export function storyModuleRelativePath(storyKey: string): string | null;
export function loadIllustrationStory(storyKey: string, options?: { loader?: StoryLoader }): Promise<IllustrationStory>;
export function clearStoryCache(loader?: StoryLoader | null): void;

export class LazyIllustrationPlayer {
  readonly baseUrl: string;
  readonly pauseOffscreen: boolean;
  readonly respectVisibility: boolean;
  enabled: boolean;
  playbackRate: number;
  constructor(options?: LazyPlayerOptions);
  setPlaybackRate(rate: number): void;
  setEnabled(enabled: boolean): void;
  ensureStoryLoaded(storyKey: string): Promise<IllustrationStory | null>;
  bindHost(host: Element, slot: Element, storyKey: string): () => void;
  playSlot(slot: Element, options?: PlaySlotOptions): Promise<unknown>;
  seekKey(storyKey: string, ms: number | "rest" | null): Promise<unknown>;
  stopSlot(slot: Element): void;
  stopAll(): void;
  getStats(): PlayerStats;
  destroy(): void;
  dispose(): void;
}

export function createLazyIllustrationPlayer(options?: Omit<LazyPlayerOptions, "stories">): LazyIllustrationPlayer;
export function attachIllustrationAnimation(
  host: Element,
  slot: Element,
  storyKey: string,
  options?: AttachAnimationOptions
): DetachAnimation;
