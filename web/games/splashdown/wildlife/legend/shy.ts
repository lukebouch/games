// The one that never fights: it keeps just out of reach, stops to see whether anybody is still coming, and is off
// again.
import type { Player } from '../../fight/players.ts';
import { BOLT, CALM, GO, LOOK, ticks } from '../way.ts';
import type { Body } from './body.ts';
import { roam } from './lair.ts';

/** How near somebody comes before it looks up, and before it goes, in metres. */
export const WARY = 26;
const FLEES = 15;

/** `p` is whoever is nearest, if anybody is near. */
export function flit(b: Body, now: number, p: Player | null) {
  const { at, act } = b;
  const { rnd } = b.host;
  const going = at.rest < 0;
  if (p && !(act[0] === BOLT && at.rest < -0.35)) {
    if ((b.off(p) < FLEES || now < b.cross) && dart(b, p)) return;
    if (act[0] !== LOOK && !going) b.face(LOOK, p.body, 1.5);
    return;
  }
  if (now < b.until || going) return;
  if (rnd() < 0.4) {
    b.set(LOOK, [Math.round(rnd() * 628)], 1 + rnd() * 2);
    return;
  }
  const to = roam(b);
  if (!to || !b.send(rnd() < 0.5 ? GO : CALM, to, 1 + rnd() * 3)) b.until = now + ticks(1);
}
/** Off, whichever way takes it furthest from them. False if there is no way at all. */
function dart(b: Body, p: Player): boolean {
  const { rnd } = b.host;
  b.from();
  const best = bestWay(b, p);
  if (best) {
    b.set(BOLT, best, 0.15 + rnd() * 0.5);
    return true;
  }
  // Cornered: round whoever it is by any way there is.
  const out = roam(b);
  return !!out && b.send(BOLT, out, 0.2);
}
function bestWay(b: Body, p: Player): [x: number, z: number] | null {
  const {
    k,
    home: [hx, hz, wide],
    host: { rnd },
  } = b;
  const { x: x0, z: z0 } = b.spot;
  const { x: px, z: pz } = p.body;
  const strayed = Math.hypot(hx - x0, hz - z0) > wide * 1.4;
  const lead = strayed ? Math.atan2(hx - x0, hz - z0) : Math.atan2(x0 - px, z0 - pz);
  let best: [number, number] | null = null;
  let most = -Infinity;
  for (let i = 0; i < 10; i++) {
    const a = lead + (rnd() - 0.5) * (i < 6 ? 2.4 : 5);
    const end = b.straight(k.needs, Math.sin(a), Math.cos(a), 9 + rnd() * 9, 4);
    if (!end) continue;
    const x = end[0] / 10;
    const z = end[1] / 10;
    const score =
      Math.hypot(x - px, z - pz) +
      Math.hypot(x - x0, z - z0) * 0.6 -
      Math.max(0, Math.hypot(x - hx, z - hz) - wide * 1.3) * 1.5;
    if (score > most) {
      most = score;
      best = end;
    }
  }
  return best;
}
