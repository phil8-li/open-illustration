import type { MotionScene, PartPose } from './motion-player.mjs';

export function approachScale(from: number, to: number, progress: number): number;
export interface StoryTimeline {
  durationMs: number;
  pose(ms: number): Map<string, PartPose>;
}
export interface StoryMount {
  exit(): void;
  detach(): void;
  setCovered(covered: boolean): void;
}
export interface InterruptibleStory extends StoryTimeline {
  beginExit(fromTime: number): StoryTimeline & { timeAt(elapsed: number): number };
  mount(svg: SVGSVGElement, base?: SVGElement): StoryMount;
}
export function createInterruptibleStory(motion: MotionScene, options?: {
  reducedMotion?: boolean;
  exitMs?: number;
  exclusiveGroup?: string | symbol;
}): InterruptibleStory;
