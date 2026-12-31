export type Point = readonly [number, number];
export interface Outline { ink: string; hide?: string }
export interface CharacterPart extends Outline {
  id: string;
  region?: 'head' | 'eye' | 'object';
  bone?: readonly [string, string];
  pin?: string;
  center?: Point;
  contact?: Point;
  fastView?: Outline;
  middle?: string; side?: number; length?: number;
  when?: string; grips?: Record<string, Point>;
}
export interface Controls {
  shift?: Point; lean?: number; turn?: number; breath?: number; squash?: number;
  look?: Point; blink?: number; targets?: Record<string, Point>;
  bends?: Record<string, number>; object?: string; speed?: number;
  roll?: Record<string, number>; air?: boolean; seat?: boolean;
}
export interface CharacterMaster {
  name: string; width: number; height: number; version: 1;
  joints: Record<string,Point>; plants: readonly string[]; pivot: string; neck: string;
  parts: readonly CharacterPart[]; swapSpeed?: number; ankles?: Record<string,string>;
  poses?: Record<string, Controls>;
}
export interface CharacterFrame {
  parts: (Outline & {id:string})[];
  joints: Record<string, Point>;
  objectGrip?: Point;
  objectGrips: Record<string,Point>;
}
export function createCharacter(master: CharacterMaster): { pose(controls?: Controls): CharacterFrame };
export function bendAlong(p:Point, a:Point, b:Point, start:Point, end:Point, bow?:number): Point;
