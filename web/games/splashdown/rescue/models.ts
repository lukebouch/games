// How someone down on their hands and knees is held, and the towel they are dried with.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Hang } from '../screen/given.ts';

/** How far over they lean, in radians, and how high their chest is, in metres. */
const LEAN = 1.2;
const CHEST = 0.55;
/** Their thighs straight down and shins flat behind them, and how far each knee goes either way as they crawl. */
const THIGH = LEAN;
const SHIN = -1.5;
const KNEE = 0.34;
/** A hand on the ground, from the middle of their hips, how far each reaches, and which way along the ground is. */
const HAND = { x: 0.27, y: 0.3, z: -0.47 };
const REACH = 0.15;
const ALONG = { y: Math.sin(LEAN), z: -Math.cos(LEAN) };
/** How far their head hangs. */
const HANGS = 0.25;

/** `way` is how far they have crawled, in radians: a hand goes with the knee across from it. */
export function crawling(way: number): Hang {
  const go = Math.sin(way);
  const hand = (s: -1 | 1) => {
    const on = s * go * REACH;
    return [s * HAND.x, HAND.y + on * ALONG.y, HAND.z + on * ALONG.z] as const;
  };
  return {
    yaw: 0,
    pitch: -LEAN,
    roll: go * 0.05,
    up: CHEST,
    // Turned the way they look, as a swimmer is.
    swim: { stroke: way, hard: 0, flat: 1, follow: 0 },
    legs: [
      [THIGH + go * KNEE, SHIN],
      [THIGH - go * KNEE, SHIN],
    ],
    hands: [hand(-1), hand(1)],
    nod: HANGS,
  };
}

const TOWEL = '#fff6e0';
const STRIPE = '#ff7a4f';
/** On the back of someone crawling, their feet at the rig, `t` seconds into being rubbed. */
export function towel(r: Rig, t: number) {
  const side = Math.sin(t * 9) * 0.16;
  r.move(side, 0.72, 0.12).rz(side * 0.9);
  r.box(0.62, 0.05, 0.4, TOWEL);
  for (const s of [-1, 1]) {
    r.box(0.06, 0.055, 0.41, STRIPE, s * 0.2);
    r.box(0.04, 0.2, 0.38, TOWEL, s * 0.31, -0.1);
  }
}

const BACKING = '#10243a';
/** A bar over someone's head, `n` of it full, facing whoever looks from `yaw`. */
export function bar(r: Rig, n: number, c: string, size: number, yaw: number) {
  const wide = 0.9;
  r.ry(yaw).scale(size);
  r.box(wide + 0.08, 0.2, 0.02, BACKING);
  if (n > 0) r.box(wide * n, 0.12, 0.03, c, ((n - 1) * wide) / 2, 0, 0.02);
}
