// How things are heard: how loud, how high and from which side, and the scale a run of washing goes up. Only arithmetic, so tests can go through it.
import { clamp } from '../../kit/math.ts';

/** Engines are heard this far off, in metres. */
export const FAR = 230;
const SOUND = 340;
/** How much of an engine is left at a distance. */
export const carried = (d: number) => Math.max(0, 1 / (1 + (d / 24) ** 2) - 1 / (1 + (FAR / 24) ** 2));
/** How much higher or lower something sounds that comes nearer at `closing` metres a second. */
export const doppler = (closing: number) => clamp(SOUND / (SOUND - clamp(closing, -160, 120)), 0.68, 1.5);
/** How far to the right of straight ahead something `d` off is, -1 to 1. */
export const side = (cam: { x: number; z: number; yaw: number }, x: number, z: number, d: number) => ((x - cam.x) * Math.cos(cam.yaw) - (z - cam.z) * Math.sin(cam.yaw)) / Math.max(8, d);

/** A run of things taken: each is the next note up the scale, until it is broken off, or gets too high and goes round again. */
export class Run {
  private pitch = 0; private last = -9;
  /** The next one, in hertz, at `t`. `up` gives the notes of the scale from the root of the chord playing, and it begins `from` that many up. */
  next(up: (i: number) => number, t: number, from: number) {
    let hz = up(from);
    if (t - this.last < 1.5 && this.pitch < 1500) for (let i = 0; i < 24 && (hz = up(i)) < this.pitch * 1.03; i++);
    this.pitch = hz; this.last = t;
    return hz;
  }
}
/** Things that come all at once, heard one after another instead, quickly. */
export class Handful {
  private last = -9; private i = 0;
  /** Which of them this is, from 0, and how many seconds it should wait. Nothing if there have been enough. */
  next(t: number) {
    const i = t > this.last + 0.16 ? 0 : this.i + 1, at = i ? Math.max(t, this.last + 0.07) : t;
    if (at - t > 0.36) return null;
    this.last = at; this.i = i;
    return { i, wait: at - t };
  }
}
