// Small things that fly off, whatever they are: where each is, how it goes and how long it lasts.
import { Color, type Vector3 } from 'three';
import { tint } from './tint.ts';
import { clamp } from '../../../kit/math.ts';

export type Speck = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  /** How long it has been there, and how long it lasts, in seconds. */
  age: number;
  life: number;
  color: Color;
  /** Which of the scraps it is (scraps.ts). */
  kind: number;
  /** Luck of its own, so that no two go alike. */
  seed: number;
};
/** Where the next one comes from, and how it goes. */
export type Start = Pick<Speck, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz'>;

/** A fixed number of them, used over and over, so that nothing is made while the match is on. */
export class Pool {
  readonly all: Speck[];
  n = 0;
  constructor(most: number) {
    this.all = Array.from({ length: most }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 0,
      age: 0,
      life: 0,
      color: new Color(),
      kind: 0,
      seed: 0,
    }));
  }
  /** Another, unless there are as many as there can be. */
  add(from: Start, size: number, life: number, color: string, kind = 0) {
    if (this.n >= this.all.length) return;
    const speck = this.all[this.n++];
    speck.x = from.x;
    speck.y = from.y;
    speck.z = from.z;
    speck.vx = from.vx;
    speck.vy = from.vy;
    speck.vz = from.vz;
    speck.size = size;
    speck.age = 0;
    speck.life = life;
    speck.color.copy(tint(color));
    speck.kind = kind;
    speck.seed = Math.random() * 6.28;
  }
  drop(i: number) {
    const { all } = this;
    const gone = all[i];
    all[i] = all[--this.n];
    all[this.n] = gone;
  }
}

/**
 * Nothing is ever drawn across the view: it is gone by the first of these from the camera, and whole from the second.
 */
const GONE = 7;
const WHOLE = 15;
/** How much of something so far round is drawn, 0 to 1. */
export const clearOf = (cam: Vector3, { x, y, z }: Speck, round: number) =>
  clamp((Math.hypot(x - cam.x, y - cam.y, z - cam.z) - round - GONE) / (WHOLE - GONE), 0, 1);
