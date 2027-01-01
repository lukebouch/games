// The server's side of the small animals that take to people: what G does about one, and what they make of balls,
// bangs and whoever goes out. What each has made up its mind to do is in minds.ts and what it is good at in talents.ts.
// Where one goes from there every browser works out for itself, and so does this (go.ts).
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import type { Herds } from '../wildlife/herds.ts';
import { cellAt } from '../wildlife/land.ts';
import { takes } from './comings.ts';
import { free } from './eyes.ts';
import { CRAB, PARROT } from './kinds.ts';
import { Minds } from './minds.ts';
import { Pack, type One } from './pack.ts';
import { GROUND } from './pal.ts';
import { deal, type Taken } from './place.ts';
import { Talents } from './talents.ts';
import { BOOM, CREAK, HEEL, PATS, REACH, STAY, WAIT, WAY, tenth } from './told.ts';

/** Seconds one stays by somebody who is out. */
const MOURNS = [28, 40] as const;
/**
 * The most of them that robots have between them, how near one has to come by, in metres, and how likely it is to stop
 * for one each second then.
 */
const ROBOTS = 2;
const PASSES = 3.4;
const FANCIES = 0.2;
/** How far off a parrot hears something go off, and the lid of a chest, in metres. */
const BOOMS = 70;
const CREAKS = 30;
/** Ticks after being soaked before one can be again. */
const SOAKS = 40;
/** Further off than anything else that G could be for, in metres. */
const LAST = 1e4;

export type Pals = Part & { readonly all: readonly One[]; take(p: Player, o: One): void };
/** `taken` is whatever else has been put about for this match, and `only` which kinds there may be. */
export function* pals(
  h: Host,
  taken: readonly Taken[] = [],
  wild?: Herds,
  only?: readonly number[],
): Generator<void, Pals> {
  const dealt = yield* deal(h.world, h.rnd, taken, only);
  yield;
  const pack = new Pack(h, dealt);
  const talents = new Talents(pack);
  const minds = new Minds(pack, talents);
  const { all } = pack;
  /** What G would do about one of them for each person (told.ts ToldOne). */
  const offered = new Map<number, number>();

  function take(p: Player, o: One) {
    takes(pack, p, o);
    offered.delete(p.id);
  }
  /** A robot takes one that it happens to be going by, if it has none. */
  function fancies(p: Player) {
    if (pack.of(p.id) || !free(p) || all.filter(o => isRobot(o.by)).length >= ROBOTS) return;
    const o = all.find(one => one.act[0] === WAIT && off(p, one) < PASSES);
    if (o && h.rnd() < FANCIES) take(p, o);
  }
  function offers(p: Player) {
    const o = p.alive ? nearest(all, p) : null;
    const mine = o || !p.alive ? null : patted(pack, p);
    if (o) offered.set(p.id, o.n + 1);
    else if (mine) offered.set(p.id, -mine.n - 1);
    else offered.delete(p.id);
  }
  /** What one does for its person whatever else it is about. */
  function performs(o: One) {
    const { kind } = o.dealt;
    // Whatever it last heard, it says, wherever it is.
    if (kind === PARROT && h.ticks > o.next && o.pal.here) talents.repeats(o);
    if (kind === CRAB && h.ticks % 2 && o.pal.place !== GROUND) breathes(h.find(o.by));
  }

  return {
    is: 'pal',
    all,
    take,
    // Patting their own is as far off as can be, so that it comes after everything else that G would do.
    reach(p) {
      const o = nearest(all, p);
      if (o) return at(o);
      return patted(pack, p) && { x: p.body.x + LAST, y: p.body.y, z: p.body.z };
    },
    press(p) {
      const o = nearest(all, p);
      if (o) {
        take(p, o);
        return true;
      }
      const mine = patted(pack, p);
      if (mine) pack.gladdens(mine);
      return !!mine;
    },
    tick() {
      const now = h.ticks;
      const playing = h.played && !h.over;
      if (playing) {
        for (const p of h.players) {
          if (p.fired) talents.fired(p);
          if (isRobot(p.id) && (now + p.id * 7) % 60 === 0) fancies(p);
        }
      }
      for (const o of all) {
        if ((now + o.n) % 2 === 0) minds.step(o);
        if (o.by) performs(o);
      }
      // On the same tick as what G is for is worked out, and after they have moved.
      if (playing) {
        for (const p of h.players) {
          if ((now + p.id) % 3 === 0 && !isRobot(p.id)) offers(p);
        }
      }
      if (wild && now % 45 === 0) {
        for (const o of all) {
          if (o.by && o.dealt.kind === PARROT) talents.overhears(o, wild);
        }
      }
      pack.settle();
    },
    // Balls go straight through one, but not without wetting it.
    blocks(ox, oy, oz, dx, dy, dz) {
      for (const o of all) {
        if (o.pal.here && pack.dryFor(o) >= SOAKS && isHit(o, ox, oy, oz, dx, dy, dz)) pack.soaks(o);
      }
      return null;
    },
    boom(_, [x, y, z], reach) {
      talents.hears(BOOM, x, z, BOOMS);
      for (const o of all) {
        const { pal } = o;
        if (pal.here && Math.hypot(pal.x - x, pal.y - y, pal.z - z) < reach && pack.dryFor(o) > SOAKS) pack.soaks(o);
      }
    },
    did(p, what, which) {
      if (what !== 'chest') return;
      talents.opens(which);
      talents.hears(CREAK, p.body.x, p.body.z, CREAKS);
    },
    out(p) {
      offered.delete(p.id);
      minds.forgets(p.id);
      talents.forgets(p.id);
      const o = pack.of(p.id);
      if (!o) return;
      pack.parts(o);
      // It sits where they were, for a while, if that is anywhere it can get to.
      if (o.pal.here && Math.hypot(o.pal.x - p.body.x, o.pal.z - p.body.z) < 40 && isOnLand(pack, p)) {
        pack.act(o, STAY, tenth(p.body.x), tenth(p.body.z));
        o.till = pack.within(MOURNS);
      } else pack.vanishes(o);
    },
    own(id) {
      const pal = offered.get(id);
      return pal ? { pal } : {};
    },
    view: () => ({ pals: pack.view }),
  };
}

// ---- G
const at = ({ pal: { x, y, z } }: One): Spot => ({ x, y, z });
const off = ({ body }: Player, { pal: { x, y, z } }: One): number =>
  Math.abs(y - body.y) < 2.6 ? Math.hypot(x - body.x, z - body.z) : Infinity;
const waits = ({ by, act: [what], pal }: One): boolean =>
  !by && (what === WAIT || what === STAY || (what === WAY && pal.here));
/** The nearest that is nobody's, if G would reach it. */
function nearest(all: readonly One[], p: Player): One | null {
  if (!free(p)) return null;
  let best: One | null = null;
  let near = REACH;
  for (const o of all) {
    if (!waits(o)) continue;
    const d = off(p, o);
    if (d < near) {
      near = d;
      best = o;
    }
  }
  return best;
}
/** Their own, if it is close enough to pat. */
function patted(pack: Pack, p: Player): One | null {
  const o = pack.of(p.id);
  if (!o || !free(p) || o.act[0] !== HEEL) return null;
  const { pal } = o;
  const settled = pal.here && pal.place === GROUND && !pal.leap;
  return settled && off(p, o) < PATS && Math.hypot(p.body.vx, p.body.vz) < 2 ? o : null;
}

// ---- What comes of it
/** A small breath of the air in a crab's cup, now and then. */
function breathes(p: Player | undefined) {
  const body = p && jumper(p);
  if (body?.breath && body.breath > 0 && body.swim?.under) body.breath += 1;
}
/** Whether a ball going by that way this tick goes through it. */
function isHit({ pal }: One, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): boolean {
  const [long, , tall] = pal.kind.size;
  const x = (pal.x + pal.hx) / 2 - ox;
  const y = pal.y + tall / 2 - oy;
  const z = (pal.z + pal.hz) / 2 - oz;
  const d2 = dx * dx + dy * dy + dz * dz || 1;
  const u = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / d2));
  const a = x - dx * u;
  const b = y - dy * u;
  const c = z - dz * u;
  return Math.abs(b) < tall / 2 + 0.1 && a * a + c * c < (long * 0.4 + 0.1) ** 2;
}
/** Whether they went out somewhere it can get to. */
function isOnLand({ land }: Pack, { body }: Player): boolean {
  const cell = cellAt(land, body.x, body.z);
  return cell >= 0 && Math.abs(land.y[cell] - body.y) < 1.2;
}
