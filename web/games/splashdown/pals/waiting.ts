// What a small animal does with itself as a browser draws it while it waits to be found, and where it looks: at whoever
// comes near, at its person, or at nothing in particular.
import { BEG, CRAB, DOG, DUCK, FOX, GREET, HOP, KID, LOOK, PARROT, PIGLET, SIT, SLEEP, SNIFF, SPIN } from './kinds.ts';
import type { Doing } from './kinds.ts';
import { GLADLY, GOING, GROUND, MOPES, POINTS, type Pal, type Spot } from './pal.ts';
import type { One } from './seen.ts';
import { WAIT } from './told.ts';

/** Seconds from the start of one round of what it does while it waits to the next. */
const ROUND = 13;

/** What each kind does while it waits, `u` seconds into a round of it, and with somebody by it or not. */
function pastime(kind: number, u: number, seen: boolean): Doing {
  switch (kind) {
    case DOG:
      if (seen) return GREET;
      return u < 5 ? SIT : LOOK;
    case DUCK:
      return u < 8 ? SNIFF : SIT;
    case PARROT:
      return u < 4 ? SPIN : LOOK;
    case FOX:
      return seen ? SIT : SLEEP;
    case PIGLET:
      if (seen) return BEG;
      return u < 7 ? SNIFF : LOOK;
    case KID:
      return !seen && u < 3 ? HOP : LOOK;
    case CRAB:
      return seen ? LOOK : SLEEP;
    default:
      return SIT;
  }
}
/** Waits a frame longer in its scene, `dt` seconds, with `by` whoever is near it. */
export function waits(o: One, time: number, dt: number, by: Spot | null) {
  const { pal, kind } = o;
  const u = (time + o.n * 5.3) % ROUND;
  const doing = pastime(kind, u, !!by);
  if (doing !== pal.doing) {
    pal.doing = doing;
    pal.since = 0;
  }
  const again = (doing === GREET && pal.since > 3.4) || (doing === BEG && pal.since > 5);
  pal.since = again ? 0 : pal.since + dt;
  pal.still = 9;
  pal.speed = 0;
  pal.here = true;
  pal.act = o.act;
  pal.y = pal.hy = o.home.y + (kind === KID && doing === HOP ? bounceAt(u) : 0);
}
/** How high its little jumps on the spot have it, to show that it could if it liked. */
function bounceAt(u: number): number {
  const h = (u % 0.9) / 0.5;
  return h < 1 ? 0.8 * h * (1 - h) : 0;
}

/**
 * Turns its eyes to whatever it looks at now. `person` is whoever it is with, where they are drawn, `by` whoever is
 * near one that nobody has, and `movers` all of them.
 */
export function looks(o: One, time: number, person: Spot | undefined, by: Spot | null, movers: readonly Pal[]) {
  const { pal } = o;
  o.about.look = null;
  if (o.act[0] === WAIT) {
    if (by) looksAt(o, by, 1.5);
    return;
  }
  const { doing } = pal;
  const mate = doing === GREET ? movers.find(q => q.n === pal.mate) : undefined;
  if (mate) looksAt(o, mate, mate.kind.hip * 1.3);
  else if (doing === POINTS) turnsTo(o, pal.faceX, pal.y + 0.7, pal.faceZ);
  else if (doing === MOPES) {
    if (by && Math.hypot(by.x - pal.x, by.z - pal.z) < 7) looksAt(o, by, 1.5);
  } else if (!person) return;
  else if (minds(pal, person)) {
    if (pal.place === GROUND) looksAt(o, person, 1.55);
  }
  // Ahead of them, it looks back to see whether they are coming.
  else if (doing === GOING && (time + o.n * 3.1) % 5.5 < 1.5) looksAt(o, person, 1.4);
}
/** Whether what it does is all about its person. */
const minds = (pal: Pal, person: Spot): boolean =>
  pal.doing === SIT ||
  pal.doing === BEG ||
  pal.doing === GLADLY ||
  (pal.doing === LOOK && pal.faces && Math.hypot(pal.faceX - person.x, pal.faceZ - person.z) < 1.5);
const looksAt = (o: One, { x, y, z }: Spot, up: number) => turnsTo(o, x, y + up, z);
function turnsTo({ pal, about, spot }: One, x: number, y: number, z: number) {
  spot.x = x - pal.x;
  spot.y = y - pal.y;
  spot.z = z - pal.z;
  about.look = spot;
}
