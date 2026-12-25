// What a small animal does with itself while its person stands still: sits by them, goes to sniff at something near by,
// says hello to another, climbs up on something, or leaps about for no reason at all.
import { hash } from '../../../engine/kit.ts';
import { cast, type World } from '../../../engine/world.ts';
import { clear, found, tread } from './ground.ts';
import { BEG, DIG, GREET, HOP, LIE, LOOK, SIT, SLEEP, SNIFF, SPIN, type Doing, type Kind } from './kinds.ts';
import { GROUND, aims, faces, type Lead, type Moment, type Pal, type Spot } from './pal.ts';
import { halts, leapTo, walk } from './walk.ts';

/** Seconds they have stood still before it goes to sleep. */
const DOZES = 30;
/** How far round a fire it lies, in metres. */
const WARM = 1.35;
/**
 * Seconds from one leap for joy to the next, and how long it goes on with that, or with going round after its own tail.
 */
const BOUNCES = 0.7;
const CAPERS = 3.6;
const ROUND = 2.8;
const TAU = 6.283;

/** A number from 0 to 1 for one of the whiles it is in, `k` being which, and the same wherever that is worked out. */
export const roll = (p: Pal, epoch: number, k: number) => hash(p.n * 31 + 7, epoch, k);

/** What it does with itself for the next while, now that nobody is going anywhere, and where. */
export function idles(p: Pal, now: Moment, lead: Lead, epoch: number) {
  const first = p.epoch < 0;
  const { kind } = p;
  const { fire } = now;
  p.epoch = epoch;
  p.since = 0;
  p.mate = -1;
  p.faces = false;
  // The first thing is only to sit down where it is and look at them.
  if (first && Math.hypot(p.x - lead.x, p.z - lead.z) < 3.4) {
    p.doing = !kind.shoulder && roll(p, epoch, 1) < 0.6 ? SIT : LOOK;
    aims(p, p.x, p.z);
    faces(p, lead.x, lead.z);
    return;
  }
  const mate = roll(p, epoch, 2) < 0.5 ? now.others.find(o => canGreet(p, o)) : undefined;
  if (mate && !kind.flies) {
    p.doing = GREET;
    p.mate = mate.n;
    return;
  }
  p.doing = p.still > DOZES && !kind.shoulder ? SLEEP : picks(kind, roll(p, epoch, 3));
  if (kind.climbs && !fire && p.doing !== SLEEP && roll(p, epoch, 5) < 0.4 && high(now.world, p, epoch)) {
    p.doing = LOOK;
    leapTo(p, top.x, top.y, top.z);
    aims(p, top.x, top.z);
    return;
  }
  const by = p.doing === DIG ? null : fire;
  findsRoom(p, now, epoch, by, lead);
  settles(p, by, lead);
}
const canGreet = (p: Pal, o: Pal) =>
  o !== p &&
  o.here &&
  o.place === GROUND &&
  !o.leap &&
  o.still > 1 &&
  !o.kind.flies &&
  Math.hypot(o.x - p.x, o.z - p.z) < 6 &&
  Math.abs(o.y - p.y) < 1;
/** One of the things its kind does, each as often as kinds.ts says. `at` is from 0 to 1. */
function picks(kind: Kind, at: number): Doing {
  let all = 0;
  for (const [, often] of kind.idles) all += often;
  const pick = at * all;
  let sum = 0;
  for (const [doing, often] of kind.idles) {
    sum += often;
    if (pick < sum) return doing;
  }
  return SIT;
}
/** Off to somewhere it can get straight to, round the fire or else its person, or it stays where it is. */
function findsRoom(p: Pal, { world, tide }: Moment, epoch: number, fire: Spot | null, lead: Lead) {
  const wide = p.doing === SNIFF || p.doing === DIG ? 3.6 : 2.2;
  const { x: midX, z: midZ } = fire ?? lead;
  for (let i = 0; i < 4; i++) {
    const a = roll(p, epoch, 4 + i) * TAU;
    const d = fire ? WARM : 1.2 + roll(p, epoch, 8 + i) * (wide - 1.2);
    const x = midX + Math.sin(a) * d;
    const z = midZ + Math.cos(a) * d;
    if (p.kind.flies || (clear(world, p, x, z, tide) && !found.swims)) {
      aims(p, x, z);
      return;
    }
  }
  aims(p, p.x, p.z);
}
/** Which way it turns once it is there. */
function settles(p: Pal, fire: Spot | null, lead: Lead) {
  if (fire) {
    p.doing = byFire(p);
    faces(p, fire.x, fire.z);
    p.faces = p.doing !== SLEEP;
  } else if (p.doing === SIT || p.doing === BEG) faces(p, lead.x, lead.z);
  // Away from them, at whatever is over there.
  else if (p.doing === LOOK) faces(p, p.goalX * 2 - lead.x, p.goalZ * 2 - lead.z);
}
/** It hopes for some of whatever that is, and then lies down, and that is the last anybody hears of it. */
function byFire({ kind, still }: Pal): Doing {
  if (kind.shoulder) return SIT;
  if (still > 16) return SLEEP;
  if (still > 8) return LIE;
  return kind.long < 0.3 ? SIT : BEG;
}

const top: Spot = { x: 0, y: 0, z: 0 };
/** Somewhere near by to get up on, for one that would sooner stand on something: `top` is filled in with where. */
function high(w: World, p: Pal, epoch: number): boolean {
  for (let i = 0; i < 9; i++) {
    const a = roll(p, epoch, 30 + i) * TAU;
    const d = 1.1 + roll(p, epoch, 40 + i) * 2.1;
    const x = p.x + Math.sin(a) * d;
    const z = p.z + Math.cos(a) * d;
    const h = cast(w, x, p.y + 1.8, z, 0, -1, 0, 1.45);
    if (!h || h.dist < 0.05) continue;
    // With room for all four feet, and nothing between here and there that is higher.
    const flat = (dx: number, dz: number) => {
      const under = cast(w, x + dx, h.y + 0.3, z + dz, 0, -1, 0, 0.5);
      return !!under && Math.abs(under.y - h.y) < 0.06;
    };
    const between = (u: number) => cast(w, p.x + (x - p.x) * u, h.y + 0.75, p.z + (z - p.z) * u, 0, -1, 0, 0.55);
    if (flat(0.17, 0) && flat(-0.17, 0) && flat(0, 0.17) && flat(0, -0.17) && !between(0.35) && !between(0.65)) {
      top.x = x;
      top.y = h.y;
      top.z = z;
      return true;
    }
  }
  return false;
}

/** Leaps about for no reason at all, or goes round after its own tail. True while it does. */
export function capers(p: Pal, now: Moment): boolean {
  if (p.since <= 0 || p.kind.long < 0.3) return false;
  if (p.doing === SPIN && p.since < ROUND) {
    const a = p.yaw + (p.n & 1 ? 1.2 : -1.2);
    walk(p, now, -Math.sin(a) * 0.95, -Math.cos(a) * 0.95);
    aims(p, p.x, p.z);
    p.since += now.dt;
    return true;
  }
  if (p.doing !== HOP || p.since > CAPERS) return false;
  const was = Math.floor(p.since / BOUNCES);
  p.since += now.dt;
  halts(p, now);
  if (Math.floor(p.since / BOUNCES) !== was) bounces(p, now, was);
  return true;
}
/** One leap, the `n`th of them. A fox comes down on whatever it heard under the grass, and the rest only like the air. */
function bounces(p: Pal, { world, tide }: Moment, n: number) {
  const k = p.epoch * 8 + n;
  const pounces = p.kind.hip < 0.34 && p.kind.long > 0.4;
  if (pounces && n % 2) return;
  const a = p.yaw + (roll(p, k, 50) - 0.5) * (pounces ? 1.2 : 4);
  const d = pounces ? 1.3 : 0.3 + roll(p, k, 51) * 0.5;
  const x = p.x - Math.sin(a) * d;
  const z = p.z - Math.cos(a) * d;
  if (!clear(world, p, x, z, tide) || found.swims) return;
  leapTo(p, x, tread(world, p.kind, x, z, p.y, tide), z);
  if (p.leap) p.leap.up += pounces ? 0.42 : 0.1 + roll(p, k, 52) * 0.16;
  aims(p, x, z);
}
