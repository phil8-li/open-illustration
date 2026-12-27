import {
  IllustrationMotionPlayer,
  type BindHostOptions,
  type IllustrationStory,
  type PlayerOptions,
} from "./engine/player.mjs";

export type { BindHostOptions, EntranceMode, EntranceOptions, IllustrationRun, IllustrationStory, PlaySlotOptions, PlayerOptions, PlayerStats } from "./engine/player.mjs";

export type StoryLoader = (storyKey: string, relativePath: string) => Promise<IllustrationStory | { default: IllustrationStory }> | IllustrationStory | { default: IllustrationStory };

export interface LazyPlayerOptions extends PlayerOptions {
  storyLoader?: StoryLoader | null;
  stories?: Record<string, IllustrationStory>;
}

export interface AttachAnimationOptions extends Omit<LazyPlayerOptions, "stories"> {
  playbackRate?: number;
  /** A click on the host starts the scene and keeps a loop playing, and the next click brings it to rest. Default `true`. */
  clickToReplay?: boolean;
  /** Play the entrance of the scene: `true` or `"viewport"` when it comes into view, `"mount"` at once. Default `false`. */
  entrance?: BindHostOptions["entrance"];
}

export type DetachAnimation = (() => void) & {
  /** Missing when the slot had no picture, because then nothing was attached. */
  player?: LazyIllustrationPlayer;
};

export function storyModuleRelativePath(storyKey: string): string | null;
export function loadIllustrationStory(storyKey: string, options?: { loader?: StoryLoader }): Promise<IllustrationStory>;
export function clearStoryCache(loader?: StoryLoader | null): void;

/** Loads each story, and the code that plays it, on the first play. */
export class LazyIllustrationPlayer extends IllustrationMotionPlayer {
  constructor(options?: LazyPlayerOptions);
  ensureStoryLoaded(storyKey: string): Promise<IllustrationStory | null>;
}

export function createLazyIllustrationPlayer(options?: Omit<LazyPlayerOptions, "stories">): LazyIllustrationPlayer;
export function attachIllustrationAnimation(
  host: Element,
  slot: Element,
  storyKey: string,
  options?: AttachAnimationOptions
): DetachAnimation;
