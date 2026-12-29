import type { IllustrationRun, RunStage } from "./player.mjs";

export type MotionKeyframe =
  | readonly [number, number]
  | readonly [number, number, number, number, number, number];

export type MotionTrack = readonly MotionKeyframe[];

export interface MotionBendShape {
  ink: string;
  hide?: string | null;
}

export interface MotionPart {
  id: string;
  parent?: string | null;
  pivot: readonly [number, number];
  ink: string;
  hide?: string | null;
  draw?: { d: string; width: number };
  bend?: readonly MotionBendShape[];
  tracks: {
    x?: MotionTrack;
    y?: MotionTrack;
    rotate?: MotionTrack;
    opacity?: MotionTrack;
    drawOn?: MotionTrack;
    bend?: MotionTrack;
  };
}

export interface MotionScene {
  version: 1;
  name: string;
  format: "micro-spot" | "compact" | "canvas";
  width: number;
  height: number;
  durationMs: number;
  loop: boolean;
  parts: readonly MotionPart[];
}

export interface PartPose {
  matrix: readonly [number, number, number, number, number, number];
  opacity: number;
  draw: number;
  bend: number;
}

/** Pure world-space pose evaluator (no DOM). Parent carries position and rotation, not opacity. */
export function poseAt(motion: MotionScene, ms: number): Map<string, PartPose>;

/** Drive a `motion.json` v1 scene on an `svg-rig` stage using one zero-WAAPI `ctx.tween`. */
export function playMotion(stage: Partial<RunStage> & Record<string, unknown>, ctx: IllustrationRun, motion: MotionScene): unknown;
