// The one nobody can catch: a golden jackalope.
import type { Rig } from '../../../../kit/three/rig.ts';
import { SIDES, nowAndThen } from '../bones.ts';
import { eyes } from '../faces.ts';
import { beast, type Bones } from '../fourlegs.ts';
import { HIDE, LOOK, YIELD } from '../way.ts';
import { GOLD } from './prints.ts';
import { LET, hump, smooth, type Big } from './parts.ts';

const JACKALOPE: Bones = {
  hip: 0.36,
  fore: 0.22,
  hind: 0.24,
  out: 0.15,
  thick: 0.14,
  thin: 0.1,
  hoof: [0.07, 0.2],
  legs: [GOLD[0], GOLD[0], GOLD[1]],
  bound: 0.55,
  neck: { y: 0.24, z: -0.28, long: 0.1, up: 0.75, w: 0.24, h: 0.26, c: GOLD[0] },
  low: 0.5,
  size: [1, 0.6, 0.9],
  skin: [
    [0.36, 0.34, 0.36, GOLD[0], 0, 0.08, -0.16],
    [0.44, 0.44, 0.44, GOLD[0], 0, 0.1, 0.16],
  ],
  trim: [
    [0.24, 0.24, 0.2, '#ffffff', 0, 0.16, 0.44],
    [0.26, 0.24, 0.06, GOLD[1], 0, 0.04, -0.35],
  ],
  head(r, p) {
    head(r, p as Big);
  },
};
function head(r: Rig, p: Big) {
  const off = p.over && (p.act !== YIELD || p.at > LET);
  const t = p.t;
  r.box(0.34, 0.32, 0.36, GOLD[0], 0, 0.08, -0.08)
    .box(0.2, 0.14, 0.09, GOLD[1], 0, 0.01, -0.29)
    .box(0.08, 0.06, 0.05, '#e8705a', 0, 0.07 + Math.sin(t * 17) * 0.006, -0.34);
  eyes(r, p, 0.34, 0.13, -0.13, 0.09);
  const lay = laidBack(p);
  for (const s of SIDES) {
    r.push()
      .move(s * 0.1, 0.22, 0.06)
      .rz(-s * (0.14 + 0.4 * nowAndThen(p, 3.1 + s, 0.5, s)))
      .rx(0.2 + lay)
      .up(0.12, 0.44, 0.08, GOLD[0])
      .up(0.06, 0.34, 0.03, '#fff1bd', 0, 0.04, -0.035)
      .pop();
    if (!off) antler(r, s);
  }
}
/** How far back its ears lie. */
function laidBack(p: Big): number {
  if (p.gait > 1) return p.go * 1.1;
  return p.over ? 0.9 : 0;
}
/** It keeps those until it owes them to somebody. */
function antler(r: Rig, s: number) {
  r.push()
    .move(s * 0.1, 0.22, -0.06)
    .rz(-s * 0.4)
    .up(0.055, 0.5, 0.055, GOLD[1]);
  for (let i = 0; i < 3; i++)
    r.push()
      .move(0, 0.16 + i * 0.13, 0)
      .rx(i & 1 ? 0.7 : -0.8)
      .rz(-s * 0.2)
      .up(0.045, 0.22, 0.045, GOLD[1])
      .pop();
  r.pop();
}
/** How far up on its hind legs it is, `bow` being how far it bows from there. */
function standsUp({ act, at }: Big, bow: number): number {
  if (act === LOOK) return hump(at, 0, 0.2, 9, 10);
  return act === YIELD ? 1 - bow * 0.5 : 0;
}
export function jackalope(r: Rig, p: Big) {
  const { act, at } = p;
  const bow = act === YIELD ? hump(at, LET, LET + 0.4, 4.6, 5) : 0;
  const sunk = act === HIDE ? smooth(at / 0.9) : 0;
  const up = p.go < 0.05 && !sunk ? standsUp(p, bow) : 0;
  r.move(0, -sunk * 1.1, 0);
  // Up on its hind legs to look at you, thumping one foot, and not in the least worried.
  if (up)
    r.move(0, up * 0.16, 0)
      .rx(up * 0.9 - bow * 0.75)
      .rz(act === LOOK ? Math.sin(p.t * 3) * 0.04 : 0);
  beast(r, p, JACKALOPE);
}
