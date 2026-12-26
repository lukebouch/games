// Where an avalanche will get to and when, looked at ahead of it a few steps at a time: for robots and whoever else has
// to get out of its way, for the map, and for the music.
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { CELL } from './flow.ts';
import { CRACK, EVERY, SIDE, Slide } from './slide.ts';

/** How deep it has to be to count as there, in metres, and how often that is looked at, in steps. */
const THERE = 0.25;
const OFTEN = 4;

export class Ahead {
  readonly s: Slide;
  /** The step it first gets to each cell, or -1. */
  readonly when = new Int16Array(SIDE * SIDE).fill(-1);
  constructor(w: World, face: number) {
    this.s = new Slide(w, face);
  }
  get done() {
    return this.s.done;
  }
  /** So many steps more, or as many as there is time for, in milliseconds. */
  look(steps: number, ms = Infinity) {
    const { s, when } = this;
    const until = ms === Infinity ? ms : performance.now() + ms;
    for (let j = 0; j < steps && !s.done && (ms === Infinity || performance.now() < until); j++) {
      s.reach(s.n + 1);
      const { deep, i0, i1, k0, k1 } = s.flow;
      if (s.n % OFTEN === 0) {
        for (let k = k0; k < k1; k++) {
          for (let i = i0; i < i1; i++) {
            const c = k * SIDE + i;
            if (when[c] < 0 && deep[c] > THERE) when[c] = s.n;
          }
        }
      }
    }
  }
  /** Seconds from the crack until it gets within `room` cells of a spot, or Infinity. */
  reaches(x: number, z: number, room = 2) {
    const { s, when } = this;
    const i = Math.floor((x - s.x0) / CELL);
    const k = Math.floor((z - s.z0) / CELL);
    let first = Infinity;
    for (let q = Math.max(0, k - room); q <= Math.min(SIDE - 1, k + room); q++) {
      for (let p = Math.max(0, i - room); p <= Math.min(SIDE - 1, i + room); p++) {
        const n = when[q * SIDE + p];
        if (n >= 0 && n < first) first = n;
      }
    }
    return first * EVERY * TICK + CRACK * TICK;
  }
}
