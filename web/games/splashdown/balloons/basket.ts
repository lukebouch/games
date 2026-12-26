// Everything of a balloon under its cloth, out of boxes: the basket, its burner and flame, its bottles of gas and its
// ropes. Each is drawn at the middle of the basket's floor, in the same wicker as the baskets at the balloon meet.
import type { Rig } from '../../../kit/three/rig.ts';
import { BASKET } from './shape.ts';
import type { Blow } from './wind.ts';

const WICKER = '#b98548';
const WICKER2 = '#a06f38';
const DARK = '#7d5529';
const LEATHER = '#5f3b22';
const STEEL = '#b9c4cc';
const IRON = '#5b6670';
const ROPE = '#e8d5a8';
const SACK = '#d3b67e';
const WHITE = '#fffdf6';
const INK = '#26282f';
const GOLD = '#ffc93c';
const RED = '#e2413a';
const ORANGE = '#f58a2c';
const both = [-1, 1] as const;
const { half: H, high, floor } = BASKET;
/** How high the burner's frame is, and where the cloth's mouth is and how wide. */
const FRAME = 2.42;
const MOUTH = 5.65;
const LIP = 1.12;

/** What of it is drawn: 0 is near, 1 further off and 2 far away. */
export type Far = 0 | 1 | 2;
/** How high its sides are under the rim, and how many rows they are woven in. */
const SIDES = high - 0.12;
const ROWS = 7;

export function basket(r: Rig, far: Far, gas: number, trim: string) {
  r.box(H * 2, 0.16, H * 2, DARK, 0, 0.08, 0);
  if (far) plainSides(r);
  else wovenSides(r);
  rim(r, trim);
  if (far === 2) return;
  bottles(r, gas);
  sandbags(r, trim, far);
}
function plainSides(r: Rig) {
  for (const s of both) {
    r.box(H * 2, SIDES, 0.14, WICKER, 0, SIDES / 2, s * (H - 0.07));
    r.box(0.14, SIDES, H * 2 - 0.28, WICKER, s * (H - 0.07), SIDES / 2, 0);
  }
}
/** Rows that stand a little proud of each other, turn about, and uprights over them. */
function wovenSides(r: Rig) {
  const row = (SIDES - 0.1) / ROWS;
  for (let i = 0; i < ROWS; i++) {
    const odd = i % 2 === 1;
    const proud = odd ? 0 : 0.035;
    const y = 0.1 + (i + 0.5) * row;
    for (const s of both) {
      r.box(H * 2 + proud, row, 0.12, odd ? WICKER : WICKER2, 0, y, s * (H - 0.06));
      r.box(0.12, row, H * 2 - 0.24, odd ? WICKER2 : WICKER, s * (H - 0.06 + proud / 2), y, 0);
    }
  }
  for (const s of both) {
    for (const along of [-0.55, 0, 0.55]) {
      r.box(0.07, SIDES, 0.05, DARK, along, SIDES / 2, s * (H + 0.005));
      r.box(0.05, SIDES, 0.07, DARK, s * (H + 0.005), SIDES / 2, along);
    }
  }
}
/** Padded, in the balloon's own colour at the corners, with the posts of the burner's frame on it. */
function rim(r: Rig, trim: string) {
  for (const s of both) {
    r.box(H * 2 + 0.1, 0.16, 0.2, LEATHER, 0, high - 0.06, s * (H - 0.06));
    r.box(0.2, 0.16, H * 2 - 0.2, LEATHER, s * (H - 0.06), high - 0.06, 0);
  }
  for (const x of both) {
    for (const z of both) {
      r.box(0.26, 0.2, 0.26, trim, x * (H - 0.06), high - 0.05, z * (H - 0.06));
      r.box(0.09, FRAME - high, 0.09, LEATHER, x * (H - 0.1), (FRAME + high) / 2, z * (H - 0.1));
    }
  }
}
const gaugeOf = (gas: number) => {
  if (gas > 0.5) return '#6cc04a';
  return gas > 0.2 ? GOLD : RED;
};
/** Two, strapped in the back corners, with how full they are to be seen on the outside of the basket as well. */
function bottles(r: Rig, gas: number) {
  for (const s of both) {
    r.box(0.34, 0.86, 0.34, STEEL, s * 0.82, floor + 0.43, 0.82);
    r.box(0.2, 0.1, 0.2, IRON, s * 0.82, floor + 0.91, 0.82);
    r.box(0.36, 0.06, 0.36, LEATHER, s * 0.82, floor + 0.6, 0.82);
  }
  const gauge = gaugeOf(gas);
  for (const s of both) {
    r.box(0.09, 0.72, 0.03, INK, 0.3 * s, 0.56, s * (H + 0.045));
    if (gas > 0) r.box(0.055, 0.66 * gas, 0.035, gauge, 0.3 * s, 0.23 + 0.33 * gas, s * (H + 0.05));
  }
}
/** Over the side. */
function sandbags(r: Rig, trim: string, far: Far) {
  for (const s of both) {
    for (const along of [-0.72, 0.72]) {
      r.box(0.03, 0.34, 0.03, ROPE, s * (H + 0.07), high - 0.2, along);
      r.box(0.2, 0.3, 0.28, SACK, s * (H + 0.13), 0.62, along);
      if (far) continue;
      r.box(0.14, 0.07, 0.18, '#b89a63', s * (H + 0.13), 0.8, along);
      r.box(0.03, 0.06, 0.16, trim, s * (H + 0.24), 0.62, along);
    }
  }
}

/** How it burns: how hard, 0 to 1, with the little flame that is always lit, and the time, which runs on. */
type Burning = { lit: number; pilot: boolean; t: number };
/** Half how wide its frame is. */
const W = H - 0.1;
/**
 * The burner on its frame, and the ropes up to the cloth, which leans with the basket. `glow` is told before what shines
 * is drawn, and after.
 */
export function burner(r: Rig, far: Far, { lit, pilot, t }: Burning, glow: (on: boolean) => void) {
  for (const s of both) {
    r.box(W * 2 + 0.1, 0.08, 0.08, IRON, 0, FRAME, s * W);
    r.box(0.08, 0.08, W * 2, IRON, s * W, FRAME, 0);
  }
  if (far < 2) nozzles(r, far);
  ropes(r, far);
  if (lit <= 0.02 && !pilot) return;
  glow(true);
  for (const s of both) {
    if (lit > 0.02) flame(r, s, lit, t);
    else r.box(0.07, 0.13 + 0.03 * Math.sin(t * 17 + s), 0.07, '#7fc4ff', s * 0.24, FRAME + 0.42, 0);
  }
  glow(false);
}
function nozzles(r: Rig, far: Far) {
  r.box(W * 2, 0.06, 0.08, IRON, 0, FRAME, 0);
  for (const s of both) {
    r.box(0.3, 0.34, 0.3, STEEL, s * 0.24, FRAME + 0.16, 0);
    r.box(0.38, 0.05, 0.38, IRON, s * 0.24, FRAME + 0.34, 0);
    if (far) continue;
    r.box(0.05, 0.05, 0.5, GOLD, s * 0.24, FRAME - 0.09, 0.1);
    r.box(0.04, 0.4, 0.04, RED, s * 0.24, FRAME - 0.26, 0.32);
  }
}
function ropes(r: Rig, far: Far) {
  for (const x of both) {
    for (const z of both) {
      r.limb(x * W, FRAME, z * W, x * LIP * 0.75, MOUTH, z * LIP * 0.75, far ? 0.06 : 0.04, ROPE);
      if (far) continue;
      r.limb(x * W, FRAME, z * W, x * LIP, MOUTH, 0, 0.03, ROPE);
      r.limb(x * W, FRAME, z * W, 0, MOUTH, z * LIP, 0.03, ROPE);
    }
  }
}
function flame(r: Rig, s: number, lit: number, t: number) {
  const x = s * 0.24;
  const flicker = 0.86 + 0.14 * Math.sin(t * 41 + s) * Math.sin(t * 23);
  const h = lit * 2.9 * flicker;
  r.box(0.34, h * 0.42, 0.34, ORANGE, x, FRAME + 0.36 + h * 0.21, 0);
  r.box(0.25, h * 0.4, 0.25, GOLD, x + 0.03 * Math.sin(t * 31), FRAME + 0.36 + h * 0.5, 0);
  r.box(0.13, h * 0.34, 0.13, '#fff3b8', x + 0.05 * Math.sin(t * 37 + 1), FRAME + 0.36 + h * 0.8, 0);
  r.box(0.3, 0.16, 0.3, '#6fb7ff', x, FRAME + 0.44, 0);
}

/** How far out its pegs are. */
const PEGS = 2.3;
/** Its ropes to four pegs while it is tied down. `ground` is how high that is out there, from the basket's floor. */
export function tethers(r: Rig, trim: string, ground: (x: number, z: number) => number) {
  for (const x of both) {
    for (const z of both) {
      const y = ground(x * PEGS, z * PEGS);
      r.limb(x * (H - 0.02), high - 0.05, z * (H - 0.02), x * PEGS, y + 0.18, z * PEGS, 0.05, ROPE);
      r.push()
        .move(x * PEGS, y + 0.14, z * PEGS)
        .rz(-x * 0.3)
        .rx(z * 0.3)
        .box(0.12, 0.46, 0.12, trim)
        .box(0.17, 0.09, 0.17, WHITE, 0, 0.17, 0)
        .pop();
    }
  }
}
/** What is left of them hanging from it once it is up, `long` of it. */
export function looseEnds(r: Rig, long: number) {
  if (long <= 0.3) return;
  const l = Math.min(1.3, long);
  for (const x of both) {
    for (const z of both) r.box(0.045, l, 0.045, ROPE, x * (H + 0.06), high - 0.1 - l / 2, z * (H + 0.06));
  }
}
/** How a flag or a ribbon is cut. */
type Cut = { long: number; wide: number };
/** Something that streams out along the wind it feels from where the rig is: it hangs when there is none. */
export function streamer(r: Rig, { x, z }: Blow, { long, wide }: Cut, c: string, t: number, bits: number) {
  const v = Math.sqrt(x * x + z * z);
  const out = Math.min(1, v / 2.2);
  const hang = 1.45 * (1 - out) + 0.06;
  const l = long / bits;
  r.push().ry(v > 0.02 ? Math.atan2(-x, -z) : 0);
  for (let i = 0; i < bits; i++) {
    r.rx((i ? 0 : -hang) + Math.sin(t * (5 + v) - i * 1.1) * 0.13 * (0.25 + out));
    r.box(wide * (1 - (i / bits) * 0.55), 0.03, l * 1.04, c, 0, 0, -l / 2).move(0, 0, -l);
  }
  r.pop();
}
/** A child's balloon on its string, let go to see which way it goes. */
export function toy(r: Rig, c: string, t: number) {
  r.rz(Math.sin(t * 1.7) * 0.08);
  r.box(0.36, 0.4, 0.36, c)
    .box(0.24, 0.5, 0.24, c, 0, -0.01)
    .box(0.42, 0.24, 0.24, c, 0, 0.03)
    .box(0.24, 0.24, 0.42, c, 0, 0.03)
    .box(0.08, 0.06, 0.08, c, 0, -0.27)
    .box(0.1, 0.1, 0.03, WHITE, 0.09, 0.1, -0.2)
    .box(0.02, 0.8, 0.02, ROPE, 0, -0.7);
}
