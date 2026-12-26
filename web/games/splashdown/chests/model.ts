// A pirate's chest that opens, and the golden key, out of boxes like all the rest. A chest's front is to the south
// (+z), its hinge along the back.
import type { Rig } from '../../../kit/three/rig.ts';

type Look = {
  boards: readonly [string, string, string];
  band: string;
  lit: string;
  stud: string;
  lining: string;
  foot: string;
};
const WOOD: Look = {
  boards: ['#8a5238', '#9c6244', '#7a4630'],
  band: '#444c60',
  lit: '#5d677f',
  stud: '#e0b04a',
  lining: '#4b2c22',
  foot: '#3b4152',
};
const GILT: Look = {
  boards: ['#a3243a', '#b83148', '#8c1c30'],
  band: '#ffc21a',
  lit: '#ffe07a',
  stud: '#fff2b8',
  lining: '#5c1424',
  foot: '#d9930f',
};
const GEMS = ['#38c6f4', '#4fd06a', '#ff5a7a'];
const COIN = '#ffc93c';
const PALE = '#ffe79a';
const DARK = '#1f1613';
/** How high its sides are, and how far out from the wood its iron stands. */
const SIDE = 0.5;
const W = 1.3;
const D = 0.8;
/** How far back the lid leans once it is open, in radians. */
export const WIDE = 1.85;

function body(r: Rig, l: Look, gilded: boolean, near: boolean) {
  // Front, back and ends of three boards each, round a hollow.
  for (let i = 0; i < 3; i++) {
    const y = 0.05 + i * 0.15;
    const c = l.boards[i];
    const in_ = i === 1 ? 0.012 : 0;
    r.up(W - 0.04, 0.146, 0.07, c, 0, y, D / 2 - 0.045 - in_).up(W - 0.04, 0.146, 0.07, c, 0, y, -D / 2 + 0.045 + in_);
    for (const s of [-1, 1]) r.up(0.07, 0.146, D - 0.1, c, s * (W / 2 - 0.045 - in_), y, 0);
  }
  r.up(W - 0.12, 0.06, D - 0.12, l.lining, 0, 0.03, 0);
  // A rim along the top, bands up the front, and irons at the corners.
  for (const s of [-1, 1]) {
    r.up(W + 0.02, 0.06, 0.09, l.band, 0, SIDE - 0.05, s * (D / 2 - 0.035)).up(
      0.09,
      0.06,
      D - 0.1,
      l.band,
      s * (W / 2 - 0.035),
      SIDE - 0.05,
      0,
    );
    r.up(0.12, SIDE, 0.03, l.band, s * 0.38, 0.02, D / 2).up(0.12, SIDE, 0.03, l.band, s * 0.38, 0.02, -D / 2);
    for (const e of [-1, 1])
      r.up(0.13, 0.1, 0.13, l.foot, s * (W / 2 - 0.06), 0, e * (D / 2 - 0.06)).up(
        0.1,
        SIDE - 0.02,
        0.1,
        l.band,
        s * (W / 2 - 0.045),
        0.02,
        e * (D / 2 - 0.045),
      );
    if (!near) continue;
    for (const y of [0.12, 0.27, 0.41]) r.box(0.05, 0.05, 0.03, l.stud, s * 0.38, y, D / 2 + 0.02);
    // A ring to lift it by at each end.
    r.box(0.03, 0.12, 0.2, l.lit, s * (W / 2 + 0.005), 0.32, 0).box(
      0.05,
      0.05,
      0.24,
      l.band,
      s * (W / 2 + 0.035),
      0.25,
      0,
    );
    if (gilded)
      r.push()
        .move(s * 0.55, 0.25, D / 2 + 0.005)
        .rz(Math.PI / 4)
        .box(0.11, 0.11, 0.04, GEMS[s > 0 ? 0 : 1])
        .box(0.05, 0.05, 0.05, '#e9fbff')
        .pop();
  }
}
/** The lid from its hinge, reaching south, in three steps up to a round top. */
function lid(r: Rig, l: Look, gilded: boolean, near: boolean, open: boolean) {
  const steps = [
    [0, 0.11, D],
    [0.11, 0.1, D - 0.14],
    [0.21, 0.08, D - 0.36],
  ] as const;
  for (const [i, [y, h, d]] of steps.entries()) {
    r.up(W, h, d, l.boards[i], 0, y, D / 2);
    for (const s of [-1, 1])
      r.up(0.12, h + 0.02, d + 0.03, l.band, s * 0.38, y, D / 2).up(
        0.07,
        h + 0.015,
        d + 0.02,
        l.band,
        s * (W / 2 - 0.02),
        y,
        D / 2,
      );
  }
  r.up(W + 0.02, 0.05, D + 0.02, l.band, 0, 0, D / 2);
  if (open) r.box(W - 0.16, 0.02, D - 0.16, l.lining, 0, -0.005, D / 2);
  if (gilded)
    r.up(0.2, 0.06, 0.2, l.lit, 0, 0.29, D / 2)
      .push()
      .move(0, 0.37, D / 2)
      .ry(Math.PI / 4)
      .box(0.13, 0.08, 0.13, GEMS[2])
      .box(0.07, 0.13, 0.07, '#ff9db1')
      .pop();
  // The hasp that comes down over the lock.
  r.box(0.2, 0.14, 0.05, l.lit, 0, 0.02, D + 0.02);
  if (near) {
    for (const x of [-0.19, 0.19]) r.box(0.05, 0.05, 0.03, l.stud, x, 0.055, D + 0.01);
  }
}
/** Coins heaped in it, `full` of the way up. */
function coins(r: Rig, full: number) {
  const h = 0.06 + 0.26 * full;
  r.up(W - 0.2, h, D - 0.2, '#e8a92a', 0, 0.08, 0);
  for (let i = 0; i < 9; i++) {
    const x = (((i * 0.37) % 1) - 0.5) * (W - 0.4);
    const z = (((i * 0.61) % 1) - 0.5) * (D - 0.36);
    r.push()
      .move(x, 0.08 + h + 0.015, z)
      .ry(i)
      .rx(0.25 * ((i % 3) - 1))
      .box(0.15, 0.045, 0.15, i % 3 ? COIN : PALE)
      .pop();
  }
}
/** Standing at the rig. `open` is how far its lid is, 0 to 1 and a little over, and `full` how much is still in it. */
export function chest(r: Rig, gilded: boolean, open: number, full: number, near: boolean) {
  const l = gilded ? GILT : WOOD;
  body(r, l, gilded, near);
  if (open > 0.02 && near) coins(r, full);
  // The lock, with a keyhole big enough to say what it wants.
  const k = gilded ? 1.35 : 1;
  r.box(0.24 * k, 0.24 * k, 0.05, gilded ? l.lit : l.band, 0, 0.34, D / 2 + 0.025);
  if (near)
    r.box(0.07 * k, 0.07 * k, 0.02, DARK, 0, 0.37, D / 2 + 0.047).box(
      0.035 * k,
      0.12 * k,
      0.02,
      DARK,
      0,
      0.32,
      D / 2 + 0.046,
    );
  r.push()
    .move(0, SIDE, -D / 2)
    .rx(-open * WIDE);
  lid(r, l, gilded, near, open > 0.02);
  r.pop();
}
/** The key by the middle of its shaft, standing on its teeth, `k` times as big as one that goes in a lock. */
export function key(r: Rig, k = 1) {
  const gold = '#ffc21a';
  const pale = '#ffe88a';
  const deep = '#d9930f';
  r.push().scale(k);
  // A bow of three rings' worth of boxes with a ruby in it, a shaft, and two teeth.
  r.box(0.4, 0.1, 0.09, gold, 0, 0.5, 0).box(0.4, 0.1, 0.09, deep, 0, 0.2, 0);
  for (const s of [-1, 1]) r.box(0.1, 0.4, 0.09, gold, s * 0.2, 0.35, 0).box(0.09, 0.09, 0.1, pale, s * 0.2, 0.5, 0);
  r.push()
    .move(0, 0.35, 0)
    .rz(Math.PI / 4)
    .box(0.14, 0.14, 0.08, '#ff4d6d')
    .box(0.06, 0.06, 0.1, '#ffc2cd')
    .pop();
  r.box(0.18, 0.06, 0.13, pale, 0, 0.12, 0)
    .box(0.1, 0.62, 0.09, gold, 0, -0.2, 0)
    .box(0.14, 0.06, 0.11, deep, 0, -0.12, 0);
  r.box(0.18, 0.09, 0.07, gold, 0.12, -0.44, 0)
    .box(0.13, 0.08, 0.07, gold, 0.1, -0.28, 0)
    .box(0.05, 0.05, 0.075, pale, 0.19, -0.42, 0);
  r.pop();
}
