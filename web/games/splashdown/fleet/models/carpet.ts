// A flying carpet: a strip of cloth after another, each on the wave that runs through it, with tassels at both ends.
import type { Rig } from '../../../../kit/three/rig.ts';
import { BRASS, SIDES, TEAL, cream, type Look } from './parts.ts';

const WIDE = 1.8;
const LONG = 2.9;
/** How high the cloth hangs, and how thick it is. */
const HANGS = 0.36;
const THICK = 0.06;
const STRIPS = 11;
const NIGHT = '#3b2464';
/** How wide the star in the middle is on each strip, and the smaller one in that, from the middle out. */
const STAR = [1.1, 0.8, 0.46, 0.16];
const HEART = [0.56, 0.28];

/** How high the cloth is over where it hangs, `z` along it. It ripples more at the back, and hardly where they sit. */
function wave(l: Look, z: number) {
  const fast = Math.min(1, Math.abs(l.speed) / 12);
  const big = (l.manned ? 0.025 + fast * 0.02 : 0.035) * (0.7 + Math.abs(z) * 0.6);
  return Math.sin(l.t * (2.4 + fast * 5) - z * 2.6) * big;
}

export function carpet(r: Rig, l: Look, c: string) {
  const strips = l.far > 1 ? 3 : STRIPS;
  const deep = LONG / strips;
  for (let i = 0; i < strips; i++) {
    const z = (i + 0.5) * deep - LONG / 2;
    const tip = Math.atan2(wave(l, z - deep / 2) - wave(l, z + deep / 2), deep);
    r.push()
      .move(0, HANGS + wave(l, z), z)
      .rx(tip);
    strip(r, l, c, i, deep + 0.02);
    r.pop();
  }
  if (l.far > 1) return;
  for (const s of SIDES) tassels(r, l, s);
  if (l.manned) sparks(r, l);
}
/** The cloth, then a hem round it, a line inside that, and a star in the middle. */
function strip(r: Rig, l: Look, c: string, i: number, deep: number) {
  r.box(WIDE, THICK, deep, BRASS);
  if (l.far > 1) {
    r.box(WIDE * 0.8, THICK + 0.01, deep, c);
    return;
  }
  const off = Math.abs(i - (STRIPS - 1) / 2);
  const end = (STRIPS - 1) / 2 - off;
  if (!end) return;
  r.box(WIDE - 0.24, THICK + 0.01, deep, end === 1 ? NIGHT : c);
  if (end === 1) return;
  for (const s of SIDES) r.box(0.14, THICK + 0.02, deep, NIGHT, s * 0.71, 0, 0);
  if (STAR[off]) r.box(STAR[off], THICK + 0.02, deep, TEAL);
  if (HEART[off]) r.box(HEART[off], THICK + 0.03, deep, cream);
  if (!l.far && off === 3) for (const s of SIDES) r.box(0.12, THICK + 0.02, 0.12, BRASS, s * 0.45, 0, 0);
}
function tassels(r: Rig, l: Look, s: number) {
  const n = l.far ? 3 : 7;
  const z = s * (LONG / 2);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * (WIDE - 0.12);
    r.push()
      .move(x, HANGS + wave(l, z), z)
      .rx(s * (0.5 + Math.sin(l.t * 5 + i * 1.7) * 0.2))
      .box(0.06, 0.05, 0.2, i & 1 ? cream : BRASS, 0, 0, s * 0.1)
      .pop();
  }
}
/** What glints behind it as it flies. */
function sparks(r: Rig, l: Look) {
  const n = l.far ? 4 : 10;
  for (let i = 0; i < n; i++) {
    const age = (l.t * 0.9 + i / n) % 1;
    const size = 0.09 * (1 - age);
    r.push()
      .move(
        Math.sin(i * 2.4) * 0.8,
        HANGS - 0.05 - age * 0.5 + Math.sin(i * 4 + l.t * 3) * 0.05,
        LONG / 2 + 0.1 + age * (0.5 + Math.max(0, l.speed) * 0.14),
      )
      .ry(l.t * 4 + i)
      .rx(i)
      .box(size, size, size, i % 3 ? '#ffe27a' : '#fffbe6')
      .pop();
  }
}
