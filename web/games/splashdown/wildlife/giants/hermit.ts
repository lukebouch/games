// The hermit crab as big as the beach hut it lives in.
import type { Rig } from '../../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, mix } from '../bones.ts';
import { WIND } from '../legends.ts';
import { HIDE, STAMP, WARN, YIELD } from '../way.ts';
import { hut } from './hut.ts';
import { hump, smooth, type Big } from './parts.ts';

const CRAB = ['#ee6a3f', '#d04f2d', '#ff9a63'] as const;
/** How far into each thing it does it is, 0 to 1. It is worked out once, for all of it to go by. */
const does = {
  roar: 0,
  /** Lifting its claws and bringing them down. */
  slam: 0,
  hit: 0,
  /** Out of its hut, once it has given up. */
  bare: 0,
  tired: 0,
  /** Shut up in its hut, with only two eyes looking out from under it, while nobody is about. */
  shut: 0,
};
function work(p: Big) {
  const { act, at } = p;
  const { stamp } = WIND;
  const slams = act === STAMP;
  const roars = act === WARN;
  does.roar = roars ? hump(at, 0, 0.3, 1.1, 1.4) : 0;
  does.slam = slams ? hump(at, 0, stamp * 0.65, stamp * 0.88, stamp) : 0;
  does.hit = slams ? hump(at, stamp - 0.02, stamp, stamp + 0.2, stamp + 0.6) : 0;
  does.bare = bareBy(p);
  does.tired = p.hurt > 0.5 && !p.over ? p.hurt - 0.5 : 0;
  does.shut = !p.cross && !p.over && p.go < 0.3 && !roars && !slams ? 1 - p.go / 0.3 : 0;
}
function bareBy({ over, act, at }: Big): number {
  if (!over) return 0;
  return act === YIELD ? smooth((at - 1) / 0.5) : 1;
}

export function hermit(r: Rig, p: Big) {
  work(p);
  const { act, at, t } = p;
  const { roar, slam, hit, bare, tired, shut } = does;
  const sunk = act === HIDE ? smooth(at / 2.4) * 3 : 0;
  const y =
    mix(1.35, 0.25, shut) +
    roar * 0.45 +
    slam * 0.5 -
    hit * 0.5 -
    tired * 0.6 +
    Math.abs(Math.sin(p.s * 1.6)) * 0.16 * p.go;
  r.move(0, -sunk, 0);
  if (shut < 0.9) {
    for (const s of SIDES) {
      for (let i = 0; i < 3; i++) foot(r, p, s, i, y);
    }
  }
  r.push()
    .move(0, y, 0)
    .rz(Math.sin(p.s * 1.6) * 0.05 * p.go + (act === YIELD ? Math.sin(at * 14) * 0.04 * (1 - bare) : 0))
    .rx(roar * 0.12 + slam * 0.22 - hit * 0.2);
  r.box(3, 0.9, 2.5, CRAB[0], 0, 0.35, -0.3)
    .box(2.4, 0.3, 2, CRAB[2], 0, 0.86, -0.3)
    .box(2.6, 0.26, 2.2, '#ffd9b0', 0, -0.14, -0.3);
  if (bare) curled(r);
  else {
    r.push()
      .move(0, 0.7, 0.35)
      .rx(-0.05)
      .rz(Math.sin(t * 0.9) * 0.012 + Math.sin(p.s * 1.6 - 0.6) * 0.05 * p.go);
    hut(r, p, p.far, 0);
    r.pop();
  }
  for (const s of SIDES) stalk(r, p, s);
  if (!p.far) mouth(r, t);
  if (shut < 0.85) {
    for (const s of SIDES) claw(r, p, s, sunk > 0);
  }
  r.pop();
}
/**
 * The `i`th of its legs on side `s`, planted a while and then on to the next place, the way it goes being sideways. `y`
 * is how high up its body is.
 */
function foot(r: Rig, p: Big, s: number, i: number, y: number) {
  const { shut } = does;
  const u = (((p.s * 0.42 + i * 0.37 + (s > 0 ? 0.5 : 0)) % 1) + 1) % 1;
  const planted = u < 0.6;
  const go = (planted ? 0.5 - u / 0.6 : (u - 0.6) / 0.4 - 0.5) * 1.5 * p.go;
  const up = planted ? 0 : Math.sin(((u - 0.6) / 0.4) * Math.PI) * 0.8 * p.go;
  const x = s * mix(3, 1.6, shut) + go * (p.lean < 0 ? -1 : 1);
  const z = (i - 1) * 1.35 + 0.3;
  const fy = p.floor(x, z) + up;
  const kx = s * mix(2.35, 1.4, shut);
  const ky = y + 1.1 - shut * 0.8;
  r.limb(s * 1.35, y + 0.1, z * 0.6, kx, ky, z * 0.9, 0.42, CRAB[0]).limb(
    kx,
    ky,
    z * 0.9,
    x,
    fy + 0.1,
    z,
    0.28,
    CRAB[1],
  );
  if (p.far < 2) r.box(0.24, 0.3, 0.24, '#5a2a24', x, fy + 0.1, z).box(0.5, 0.4, 0.5, CRAB[2], kx, ky, z * 0.9);
}
/** What it kept in there, pink and curled, and nobody was meant to see it. */
function curled(r: Rig) {
  for (let i = 0; i < 5; i++) {
    const a = i * 0.62;
    r.box(
      1.5 - i * 0.24,
      1 - i * 0.14,
      0.7,
      i & 1 ? '#ffb7b0' : '#f79a98',
      0,
      0.75 + Math.sin(a) * 1.1,
      0.7 + (1 - Math.cos(a)) * 0.9,
    );
  }
}
/** An eye on a stalk. */
function stalk(r: Rig, p: Big, s: number) {
  const { roar, tired, shut } = does;
  const wide = 0.62 + roar * 0.2;
  const a = Math.sin(p.t * 1.1 + s) * 0.12;
  const look = p.turn * 0.2;
  r.push()
    .move(s * 0.55, 0.7, -1.5)
    .rz(-s * (0.12 + a))
    .rx(-0.12 + tired)
    .up(0.2, mix(1.05, 0.7, shut), 0.2, CRAB[1])
    .move(look, mix(1.25, 0.9, shut), 0)
    .box(0.56, wide, 0.5, '#fffaf0');
  if (p.far < 2) r.box(0.26, 0.32, 0.06, INK, look, 0, -0.27).box(0.1, 0.1, 0.06, GLINT, look + 0.06, 0.09, -0.29);
  if (!p.far) {
    r.box(0.62, 0.2, 0.56, CRAB[0], 0, 0.3 - (p.over ? 0.1 : 0), 0.02);
    if (p.cross)
      r.push()
        .move(0, 0.36, -0.2)
        .rz(s * 0.4)
        .box(0.7, 0.14, 0.3, CRAB[1])
        .pop();
  }
  r.pop();
}
/** Its mouth, what hangs about that, and its feelers. */
function mouth(r: Rig, t: number) {
  const { roar } = does;
  r.box(0.9, 0.1 + roar * 0.3, 0.08, '#5a1f24', 0, 0.22, -1.56);
  for (const s of SIDES)
    r.push()
      .move(s * 0.35, 0.1, -1.6)
      .rx(Math.sin(t * 6 + s) * 0.2)
      .box(0.12, 0.5, 0.12, CRAB[2], 0, -0.1, 0)
      .pop();
  for (const s of SIDES) r.limb(s * 0.3, 0.7, -1.5, s * 1.3, 1.6 + Math.sin(t * 2 + s) * 0.2, -2.2, 0.06, CRAB[1]);
}
/**
 * One of its claws: one big, one very big. They clack when it is cross, and one of them has a flag in it at the end.
 */
function claw(r: Rig, p: Big, s: number, sunk: boolean) {
  const { roar, slam, hit } = does;
  const { at, t } = p;
  const k = s > 0 ? 1.3 : 0.95;
  const high = roar * 1.5 + slam * 2.6 - hit * 1 + (p.over && s > 0 && !sunk ? 1.6 : 0);
  const clack = p.cross || roar ? Math.max(0, Math.sin(t * (roar ? 17 : 5) + s)) : 0.25;
  const x = s * (1.9 + roar * 0.4 - hit * 0.4);
  const hy = 0.6 + high;
  const z = -2.1 - hit * 0.5 + slam * 0.6;
  r.limb(s * 1.3, 0.3, -1.1, s * 2.1, 0.5 + high * 0.45, -1.5, 0.46, CRAB[0]).limb(
    s * 2.1,
    0.5 + high * 0.45,
    -1.5,
    x,
    hy,
    z,
    0.4,
    CRAB[1],
  );
  r.push()
    .move(x, hy, z)
    .ry(s * 0.32)
    .rx(0.25 + high * 0.28)
    .box(1 * k, 0.8 * k, 1 * k, CRAB[0], 0, 0, -0.4 * k)
    .push()
    .move(0, 0.2 * k, -0.85 * k)
    .rx(clack * 0.75)
    .box(0.8 * k, 0.36 * k, 1.1 * k, CRAB[2], 0, 0.05, -0.45 * k);
  if (p.far < 2) r.box(0.6 * k, 0.12 * k, 0.8 * k, '#fff2d8', 0, -0.16 * k, -0.45 * k);
  r.pop();
  r.box(0.6 * k, 0.26 * k, 0.95 * k, CRAB[1], 0, -0.26 * k, -1.1 * k);
  if (p.over && s > 0)
    r.push()
      .move(0, 0.1, -1.2)
      .rz(Math.sin(at * 7) * 0.35)
      .up(0.09, 2, 0.09, '#a97c52')
      .box(1.1, 0.75, 0.05, '#ffffff', 0.58, 1.6, 0)
      .pop();
  r.pop();
}
