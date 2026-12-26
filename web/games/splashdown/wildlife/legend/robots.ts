// What robots make of a legend: which way to go to be out of its way, and whether to go for what it left.
import { TICK } from '../../../../shared/protocol.ts';
import type { Player } from '../../fight/players.ts';
import type { Spot } from '../../parts.ts';
import { BESIDE, BLOWS, RING, RINGS, SPLAT, STRUCK, WIND } from '../legends.ts';
import { CHARGE, SPOUT, STAMP, WARN } from '../way.ts';
import type { Body } from './body.ts';

/** How far robots come from to see what it left, in metres, and for how many ticks. */
const DRAWN = 130;
const WORTH = 1500;

/** Which way to go, and whether to jump. */
export type Way = { x: number; z: number; jump?: true };
/** Out of the way of what it is about to do, or null if there is nothing to get out of the way of. */
export function dodge(b: Body, p: Player): Way | null {
  if (b.gone || b.over) return null;
  const { act, at } = b;
  const { x: px, z: pz } = p.body;
  const falls = underFall(b, px, pz);
  if (falls) return falls;
  const t = (b.host.ticks - act[1]) * TICK;
  const x = px - at.x;
  const z = pz - at.z;
  const d = Math.hypot(x, z) || 1;
  const along = x * at.dx + z * at.dz;
  const across = z * at.dx - x * at.dz;
  const s = across < 0 ? -1 : 1;
  const aside: Way = { x: -at.dz * s, z: at.dx * s };
  const back: Way = { x: x / d, z: z / d };
  switch (act[0]) {
    case STAMP:
      return overRing(back, d, t);
    case SPOUT: {
      const inIt = along > 0 && along < act[5] / 10 + 1 && Math.abs(across) < BESIDE + 1.4;
      return inIt && t < WIND.spout + BLOWS ? aside : null;
    }
    case CHARGE: {
      const wide = Math.max(b.k.size[0], b.k.size[1]) / 2 + 1.6;
      return at.v > 1 && along > -2 && along < 22 && Math.abs(across) < wide ? aside : null;
    }
    case WARN:
      if (d >= 16) return null;
      return b.rushing === p ? aside : back;
    default:
      return null;
  }
}
/** Out from under what is about to come down there. */
function underFall({ marks, flies, host: { ticks: now } }: Body, x: number, z: number): Way | null {
  const near = (flies ? STRUCK : SPLAT) + 1.2;
  for (let i = 0; i < marks.length; i += 4) {
    const dx = x - marks[i] / 10;
    const dz = z - marks[i + 1] / 10;
    const r = Math.hypot(dx, dz) || 1;
    if (now < marks[i + 3] && r < near) return { x: dx / r, z: dz / r };
  }
  return null;
}
/** Away from it until it stamps, and over the ring as that comes by. */
function overRing(back: Way, d: number, t: number): Way | null {
  if (d >= RINGS + 1) return null;
  const due = WIND.stamp + d / RING - t;
  if (due > 0.02 && due < 0.2) return { ...back, jump: true };
  return t < WIND.stamp ? back : null;
}
/** Every other robot that is not far off goes to see what it left. */
export function quest({ prize, host, laid }: Body, p: Player): Spot | null {
  if (!prize.length || !(p.id & 1) || host.ticks > prize[3] + WORTH) return null;
  if (host.ticks > prize[3] && !laid.some(id => host.lying.some(f => f.id === id))) return null;
  const x = prize[0] / 10;
  const z = prize[1] / 10;
  if (Math.hypot(x - p.body.x, z - p.body.z) >= DRAWN || !host.inside(x, z, 20)) return null;
  return { x, y: prize[2] / 10, z };
}
