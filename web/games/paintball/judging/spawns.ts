// Whether there are enough spawns, on level ground, apart, and out of sight of the other side's.
import { groundAt, lieAt, sees, type Spawn, type World } from '../../../engine/world.ts';
import { EYE, EYE_LOW } from '../rules.ts';
import { capital, nameOf, SIDE, type Say } from './report.ts';

const LEAST = 8;
const ABOUT = [-1, 0, 1];

function isLevel(w: World, { x, y, z }: Spawn) {
  const lie = lieAt(w, x, z);
  if (y !== lie || groundAt(w, x, z) !== lie) return false;
  return ABOUT.every(i => ABOUT.every(j => lieAt(w, x + i, z + j) === lie));
}
export function judgeSpawns(w: World, sides: readonly Spawn[][], say: Say, defense = false) {
  for (const [side, { length }] of sides.entries()) {
    const has = `${length} spawn${length === 1 ? '' : 's'}`;
    if (length < LEAST) say('spawns', `The ${SIDE[side]} side has ${has} and needs at least ${LEAST}.`);
  }
  for (const s of w.spawns) {
    const name = capital(nameOf(s));
    if (!defense && !isLevel(w, s))
      say('spawns', `${name} isn't on level ground. Spawns go on the ground, where nothing has been raised or dug.`, s);
    if (w.spawns.some(t => t !== s && Math.hypot(t.x - s.x, t.z - s.z) < 2))
      say('spawns', `${name} is within 2 m of another. Spread them out.`, s);
  }
}
export function judgeSight(w: World, [reds, blues]: readonly Spawn[][], say: Say) {
  const isSeen = (a: Spawn, b: Spawn) => [0.5, EYE_LOW, EYE].some(h => sees(w, a.x, a.y + EYE, a.z, b.x, b.y + h, b.z));
  for (const a of reds) {
    for (const b of blues) {
      if (isSeen(a, b) || isSeen(b, a))
        say('sight', `${capital(nameOf(a))} and ${nameOf(b)} can see each other. Put something between them.`, a);
    }
  }
}
