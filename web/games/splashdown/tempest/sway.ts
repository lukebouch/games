// What the twister and an avalanche do to whatever there is to drive, with someone at the wheel or without: carts,
// boats and the balloon are pushed about by the wind, the light ones go up in it, and snow takes along what it meets.
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SPEC } from '../fleet/craft.ts';
import type { Drive } from '../fleet/drive.ts';
import { snowAt, type Slip } from './slide.ts';
import { CORE, WIDENS, leanAt, newFoot, newWind, twisterOf, windAt, type Gale } from './wind.ts';

/** What is on now in a match, for what nobody is in: the server's. */
export type Now = { gale?: Gale; slip?: Slip };
const nows = new WeakMap<World, Now>();
export const nowOf = (w: World): Now | undefined => nows.get(w);
export function setNow(w: World, n: Now) {
  nows.set(w, { ...nows.get(w), ...n });
}

/** Heavier than this, beside the others, it stays down whatever blows. */
const HEAVY = 2.5;
/** Wind this hard takes a light one up, in metres a second, and lets it go this high over the foot, in metres. */
const TAKES = 20;
const LETS = 30;
/** How fast it then goes round and up, in metres a second. */
const ROUND = 14;
const RISES = 8;
/** How deep snow has to be to take one along, in metres. */
const DEEP = 0.4;

const f = newFoot();
const o = newWind();
/** Whether either of them has anything to do with one there, asleep or not. */
export function stirs(w: World, q: Drive): boolean {
  const n = nows.get(w);
  if (n?.gale && windAt(twisterOf(w, n.gale.id).at(n.gale.t, f), q.x, q.y + 0.8, q.z, o).v > 5) return true;
  const s = n?.slip && snowAt(w, q.x, q.z, n.slip);
  return !!s && s.deep > DEEP && s.vx * s.vx + s.vz * s.vz > 0.4;
}
/** Whether it blows too hard there for anyone to keep their seat. */
export const torn = (w: World, q: Drive) => {
  const g = nows.get(w)?.gale;
  return !!g && q.kind !== 'sub' && windAt(twisterOf(w, g.id).at(g.t, f), q.x, q.y + 0.8, q.z, o).v > TAKES + 1;
};

/** `q` as those leave it, after a tick of its own. It is changed, and given back. */
export function sway(w: World, q: Drive, gale?: Gale, slip?: Slip): Drive {
  if (gale && q.kind !== 'sub') {
    const { mass } = SPEC[q.kind];
    windAt(twisterOf(w, gale.id).at(gale.t, f), q.x, q.y + 0.8, q.z, o);
    if (o.v > 3) {
      const up = q.y - f.y;
      const k = leanAt(up > 0 ? up : 0);
      const dx = q.x - f.x - f.lx * k;
      const dz = q.z - f.z - f.lz * k;
      const r = Math.sqrt(dx * dx + dz * dz) || 0.001;
      if (o.v > TAKES && mass < HEAVY && up < LETS) {
        const ux = dx / r;
        const uz = dz / r;
        const at = (CORE + WIDENS * (up > 0 ? up : 0)) * f.wide + 3;
        const in_ = Math.max(-8, Math.min(8, (at - r) * 2));
        const e = 5 * TICK;
        q.vx += (-uz * ROUND + ux * in_ - q.vx) * e;
        q.vz += (ux * ROUND + uz * in_ - q.vz) * e;
        q.vy += (RISES + 3 - q.vy) * e;
        q.turn += (3.2 - q.turn) * 2 * TICK;
      } else {
        // What has wheels or a keel only gives way to it.
        const e = Math.min(1, ((Math.min(1, o.v / 24) * 2.2) / mass) * TICK);
        q.vx += (o.x - q.vx) * e;
        q.vz += (o.z - q.vz) * e;
      }
    }
  }
  const s = slip && snowAt(w, q.x, q.z, slip);
  if (s && s.deep > DEEP && q.y < s.y - 0.1) {
    const v = s.vx * s.vx + s.vz * s.vz;
    if (v > 0.4) {
      const e = Math.min(1, 5 * TICK * Math.min(1, s.deep));
      q.vx += (s.vx - q.vx) * e;
      q.vz += (s.vz - q.vz) * e;
      const want = s.y - Math.min(s.deep, 0.5);
      if (q.y < want) {
        q.y = Math.min(want, q.y + 6 * TICK);
        q.vy = Math.max(q.vy, 0);
      }
    }
  }
  return q;
}
