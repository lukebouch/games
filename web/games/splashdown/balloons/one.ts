// One of the match's balloons, as the server keeps it.
import type { Balloon } from './fly.ts';
import type { Course } from './helm.ts';
import type { Stands } from './told.ts';

export type One = {
  at: Balloon;
  readonly design: number;
  guest: number;
  /** Who is in it, whoever has the burner first. */ in: number[];
  torn: number[];
  /** How far it has gone flat, and for how many ticks it has had nothing left to fly with. */ flat: number;
  spent: number;
  /** Ticks it has stood there with somebody in it. */ waits: number;
  /** What its `reel` was the tick before. */ reeled: number;
  /** Where it was the last few ticks, oldest first. */ trail: Stands[];
  now: Stands;
  /** Where it drifts to by itself, and until when it stays up. */ course:
    | (Course & { /** How high it keeps till then. */ up: number })
    | null;
  till: number;
  /** Where it keeps robots from walking, while it stands there. */ kept?: { x: number; z: number; free(): void };
};
export const standsAt = (q: Balloon): Stands => ({
  x: q.x,
  y: q.y,
  z: q.z,
  yaw: Math.atan2(q.s, q.c),
  ax: q.ax,
  az: q.az,
});
export const newOne = (at: Balloon, design: number, guest: number, course: One['course']): One => ({
  at,
  design,
  guest,
  in: [],
  torn: [],
  flat: 0,
  spent: 0,
  waits: 0,
  reeled: 0,
  trail: [],
  now: standsAt(at),
  course,
  till: 0,
});
