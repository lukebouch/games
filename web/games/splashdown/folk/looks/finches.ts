// The Finches: two of them in the same coat in different colours, with the same hat, which one of them knitted.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../../engine/look.ts';
import { HABIT, NAP, WORK } from '../act.ts';
import { HEAD, LB, LEAN, LL, LO, NOD, RB, RL, RO, face, lantern, type Look, type Pose } from '../doll.ts';
import { beat, swing } from '../stances.ts';
import { BRASS, INK, STEEL } from '../things.ts';
import { full, upright } from './dress.ts';

const PINK = '#e8b795';
const WOOL = '#efe3c8';
const BAG = '#7d6a4b';
/** What is not the same about them. */
type Finch = Pick<Look, 'work' | 'habit'> & { enid: boolean; big: number; coat: string; hat: string; sock: string };
/** The same, with the colours that go with those. */
type Dressed = Finch & { trim: string; hair: string };
function finch(f: Finch): Look {
  const { enid, coat, hat } = f;
  const own: Dressed = { ...f, trim: tint(coat, 0.75), hair: enid ? '#dcdad6' : '#c8c3bb' };
  return {
    big: f.big,
    hip: 0.46,
    chest: 0.6,
    neck: 0.64,
    wide: 0.36,
    apart: 0.13,
    deep: 0.23,
    sleeve: coat,
    cuff: own.trim,
    hand: PINK,
    scarf: hat,
    brolly: enid ? '#7d5a86' : '#3f5f63',
    work: f.work,
    habit: f.habit,
    leg: (r, p, _s, hip) => legOf(r, p, hip, f.sock),
    trunk: (r, p) => trunk(r, p, own),
    head: (r, p) => head(r, p, own),
    hold: (r, p, s) => hold(r, p, s, enid),
  };
}
function legOf(r: Rig, p: Pose, hip: number, sock: string) {
  if (p.far > 1) {
    r.box(0.19, hip, 0.22, sock, 0, -hip / 2, 0);
    return;
  }
  r.box(0.23, 0.2, 0.25, '#8d7a58', 0, -0.08, 0)
    .box(0.15, 0.1, 0.16, PINK, 0, -0.2, 0)
    .box(0.18, 0.2, 0.19, sock, 0, -hip + 0.18, 0)
    .box(0.2, 0.05, 0.21, WOOL, 0, -hip + 0.27, 0)
    .box(0.22, 0.12, 0.35, '#5c4030', 0, -hip + 0.06, -0.06);
}
function trunk(r: Rig, p: Pose, { coat, trim: dk, enid }: Dressed) {
  r.up(0.6, 0.62, 0.42, coat, 0, 0.02, 0).up(0.68, 0.2, 0.48, coat, 0, -0.1, 0);
  r.box(0.42, 0.44, 0.24, BAG, 0, 0.36, 0.32);
  if (p.far > 1) return;
  r.box(0.5, 0.15, 0.15, enid ? '#b46a55' : '#6c7f9a', 0, 0.65, 0.33).box(0.48, 0.12, 0.3, dk, 0, 0.62, 0.02);
  if (p.far) return;
  r.box(0.04, 0.6, 0.02, WOOL, 0, 0.3, -0.216).box(0.7, 0.04, 0.5, dk, 0, -0.08, 0);
  for (const s of [-1, 1])
    r.box(0.17, 0.14, 0.03, dk, s * 0.18, 0.14, -0.215).box(0.06, 0.5, 0.03, '#5d4d36', s * 0.2, 0.38, -0.215);
  r.box(0.14, 0.18, 0.1, STEEL, enid ? -0.27 : 0.27, 0.24, 0.36)
    .box(0.1, 0.05, 0.08, '#c0503e', enid ? -0.27 : 0.27, 0.35, 0.36)
    .box(0.2, 0.18, 0.06, tint(BAG, 0.8), 0, 0.28, 0.46);
  // Every badge from every reserve.
  for (const [x, y, c] of [
    [-0.2, 0.47, '#c0503e'],
    [-0.12, 0.42, BRASS],
    [-0.21, 0.36, '#5f8fae'],
  ] as const)
    r.box(0.06, 0.06, 0.03, c, x, y, -0.222);
}
function head(r: Rig, p: Pose, own: Dressed) {
  r.up(0.48, 0.46, 0.46, PINK, 0, 0.02, 0);
  if (p.far < 2) {
    hairdo(r, own);
    face(r, p, {
      skin: PINK,
      at: 0.29,
      front: 0.235,
      brow: own.hair,
      nose: '#dc9379',
      cheeks: '#e39c86',
      mouth: own.enid ? 0.11 : 0.085,
    });
  }
  if (!p.far) spectacles(r);
  knitted(r, p, own.hat);
  if (p.act === WORK && p.rest >= 0) glasses(r, p);
  else if (p.far < 2 && p.act !== NAP) {
    r.push().move(0, -0.2, -0.31).scale(0.72);
    glasses(r, p);
    r.pop();
  }
}
function hairdo(r: Rig, { enid, hair }: Dressed) {
  if (enid)
    r.up(0.54, 0.3, 0.34, hair, 0, 0.08, 0.1)
      .box(0.06, 0.24, 0.2, hair, 0.25, 0.18, -0.08)
      .box(0.06, 0.24, 0.2, hair, -0.25, 0.18, -0.08)
      .box(0.44, 0.07, 0.05, hair, 0, 0.4, -0.23);
  else
    r.box(0.5, 0.12, 0.3, hair, 0, 0.22, 0.09)
      .box(0.26, 0.07, 0.07, hair, 0, 0.155, -0.27)
      .box(0.07, 0.07, 0.06, hair, 0.14, 0.13, -0.26)
      .box(0.07, 0.07, 0.06, hair, -0.14, 0.13, -0.26);
}
function spectacles(r: Rig) {
  for (const s of [-1, 1])
    r.box(0.17, 0.02, 0.02, INK, s * 0.12, 0.365, -0.265)
      .box(0.17, 0.02, 0.02, INK, s * 0.12, 0.22, -0.265)
      .box(0.02, 0.15, 0.02, INK, s * 0.2, 0.29, -0.265)
      .box(0.02, 0.15, 0.02, INK, s * 0.04, 0.29, -0.265)
      .box(0.02, 0.02, 0.25, INK, s * 0.25, 0.3, -0.14);
}
/** Rolled up at the edge, in stripes, with a bobble as big as a fist. */
function knitted(r: Rig, p: Pose, hat: string) {
  r.up(0.53, 0.11, 0.51, WOOL, 0, 0.42, 0)
    .up(0.51, 0.1, 0.49, hat, 0, 0.52, 0)
    .up(0.46, 0.08, 0.44, p.far > 1 ? hat : WOOL, 0, 0.62, 0)
    .up(0.38, 0.09, 0.36, hat, 0, 0.7, 0)
    .up(0.22, 0.2, 0.22, WOOL, 0, 0.78, 0);
  if (!p.far) r.push().move(0, 0.88, 0).ry(0.8).rz(0.8).box(0.2, 0.2, 0.2, WOOL).pop();
}
function hold(r: Rig, p: Pose, s: number, enid: boolean) {
  if (s < 0 && p.dark && !full(p)) {
    lantern(r, p);
    return;
  }
  if (p.act !== HABIT || p.rest < 0 || p.far) return;
  upright(r, p, s);
  if (enid) {
    if (s < 0) r.rx(-0.6).box(0.3, 0.03, 0.4, '#a8483c', 0, 0, -0.1).box(0.26, 0.03, 0.36, WOOL, 0, 0.025, -0.1);
    else r.box(0.025, 0.2, 0.025, BRASS, 0, 0.04, -0.02);
  } else if (s > 0) r.box(0.11, 0.12, 0.11, '#c0503e', 0, 0.04, -0.04);
  else if (p.less !== 'flask')
    r.box(0.15, 0.36, 0.15, STEEL, 0, 0.05, -0.03).box(0.155, 0.1, 0.155, '#4c6b4a', 0, 0.05, -0.03);
}
/** Larger than their heads, held up to their eyes. */
function glasses(r: Rig, p: Pose) {
  const y = 0.29;
  const z = -0.4;
  if (p.far > 1) {
    r.box(0.46, 0.2, 0.34, INK, 0, y, z);
    return;
  }
  for (const s of [-1, 1])
    r.box(0.2, 0.2, 0.3, '#3a3630', s * 0.13, y, z)
      .box(0.24, 0.24, 0.1, '#4a453c', s * 0.13, y, z - 0.2)
      .box(0.18, 0.18, 0.02, '#8fd0e6', s * 0.13, y, z - 0.255)
      .box(0.06, 0.06, 0.02, '#ffffff', s * 0.13 - 0.04, y + 0.04, z - 0.265);
  r.box(0.1, 0.09, 0.16, BRASS, 0, y + 0.03, z);
}
const peer =
  (off: number): Look['work'] =>
  (j, p) => {
    j[LL] = j[RL] = 2.05;
    j[LO] = j[RO] = -0.2;
    j[LB] = j[RB] = 1.05;
    j[HEAD] = Math.sin(p.t * 0.45 + off) * 0.5;
    j[NOD] = 0.14 + Math.sin(p.t * 0.8 + off) * 0.16;
    j[LEAN] = 0.1;
  };
export const enid = finch({
  enid: true,
  coat: '#b0843a',
  hat: '#a8483c',
  sock: '#8c5a6b',
  big: 0.97,
  work: peer(0),
  habit(j, p) {
    j[LL] = 1.15;
    j[LB] = 0.9;
    j[LO] = -0.15;
    j[RL] = 1.2;
    j[RB] = 1.05 + Math.sin(p.t * 14) * 0.05;
    j[RO] = -0.25;
    j[NOD] = -0.3;
  },
});
export const arthur = finch({
  enid: false,
  coat: '#4f7a78',
  hat: '#4a6a8c',
  sock: '#b08a4a',
  big: 1.05,
  work: peer(1.9),
  habit(j, p) {
    const u = swing(beat(p.t, 4));
    j[LL] = 0.8;
    j[LB] = 0.8;
    j[LO] = -0.1;
    j[RL] = 1 + u * 1;
    j[RB] = 0.9 + u * 0.55;
    j[RO] = -0.2 * u;
    j[NOD] = u * 0.22;
  },
});
