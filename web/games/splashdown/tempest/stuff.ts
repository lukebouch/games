// The stuff of clouds, for whichever of the two needs it first: made once, a millisecond or so in each frame, and kept.
import type { Data3DTexture } from 'three';
import { noise } from './noise.ts';

/** Milliseconds a frame may spend on it. */
const SPARE = 1.5;
let made: Data3DTexture | null = null;
let making: Generator<void, Data3DTexture> | null = null;
/** It, or null until it is done. Ask again next frame. */
export function stuff(): Data3DTexture | null {
  if (made) return made;
  making ??= noise();
  for (const until = performance.now() + SPARE; performance.now() < until;) {
    const r = making.next();
    if (r.done) {
      made = r.value;
      making = null;
      return made;
    }
  }
  return null;
}
