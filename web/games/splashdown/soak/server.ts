// The server's side of getting wet: how soaked everyone is, what raincoats still keep off, and tanks filling up from
// whatever water their owner stands in.
import * as P from '../fight/guns.ts';
import { fixed } from '../../../shared/delta.ts';
import { waterAt } from '../../../engine/world.ts';
import { ticks } from '../../../engine/numbers.ts';
import { type Gun } from '../fight/numbers.ts';
import { FIRE } from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { LOAD } from '../gear.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { COAT, DRIES, DRIPS, FILLS, TOPS, hitOf } from './rules.ts';

export type Told = {
  /** Everyone who is wet at all, SOAK numbers each (rules.ts): their id, and how wet, in hundredths. */
  soaks: number[];
};
/** Ticks between two goes at filling up, and how long after firing it starts, so that nobody has an endless hose. */
const SIP = 6;
const WAIT = ticks(0.5);
/** How much of `n` has come in between two moments, in whole ones, if all of it takes `whole` ticks. */
const share = (n: number, was: number, now: number, whole: number) =>
  Math.floor((n * now) / whole) - Math.floor((n * was) / whole);

export type Soaking = Part & {
  /**
   * One more hit from that gun, or a grenade if undefined. True if they are only wetter for it, and false if they are
   * soaked through.
   */
  douse(p: Player, gun: Gun | undefined): boolean;
  /** How wet they are, from 0 to 1. */ of(id: number): number;
  /** Leaves them this wet from now on. */ leave(id: number, n: number): void;
};
const EMPTY_SOAKS: number[] = fixed([]);
/** `coats` is who wears a raincoat. One that has taken all it can comes off. */
export const soaking = (h: Host, coats: Set<number>): Soaking => {
  const wet = new Map<number, { n: number; at: number }>();
  const worn = new Map<number, number>();
  /** Ticks each has stood in water without firing. */
  const dips = new Map<number, number>();
  /** Whether water is there to be scooped up: they wade or swim, on foot. */
  const bathing = (p: Player) => {
    const b = jumper(p);
    return (
      !b.aboard &&
      !b.air &&
      !b.drive &&
      !b.seat &&
      !b.rail &&
      !b.ride &&
      !b.mount &&
      (b.wade || !!b.swim || waterAt(h.world, b.x, b.y + 0.1, b.z) !== undefined)
    );
  };
  function fill(p: Player, was: number, now: number) {
    const m = p.weapon;
    const bag = P.bagOf(m);
    if (!m.reload && m.ammo < m.hopper) m.ammo = Math.min(m.hopper, m.ammo + share(m.hopper, was, now, FILLS));
    // Only as much to spare as a jug holds, or nobody would ever want one.
    if (!bag.some(g => g.spare < LOAD[g.gun])) return;
    m.bag = bag.map(g =>
      g.spare < LOAD[g.gun] ? { ...g, spare: Math.min(LOAD[g.gun], g.spare + share(LOAD[g.gun], was, now, TOPS)) } : g,
    );
    m.spare = m.bag.find(g => g.gun === m.gun)!.spare;
  }
  /** Nobody dries lying in a puddle. */
  const isFloored = (id: number) => {
    const p = h.find(id);
    return !!p && !!jumper(p).floored;
  };
  return {
    of: id => wet.get(id)?.n ?? 0,
    leave(id, n) {
      wet.set(id, { n, at: h.ticks });
    },
    douse(p, gun) {
      let n = hitOf(gun);
      if (coats.has(p.id)) {
        const left = worn.get(p.id) ?? COAT;
        const off = Math.min(left, n);
        n -= off;
        if (left - off > 1e-6) {
          worn.set(p.id, left - off);
        } else {
          coats.delete(p.id);
          worn.delete(p.id);
        }
      }
      const s = wet.get(p.id) ?? { n: 0, at: 0 };
      s.n += n;
      s.at = h.ticks;
      // A hair short of soaked is soaked: five hits of a fifth are.
      if (s.n >= 1 - 1e-6) return false;
      if (s.n > 0) wet.set(p.id, s);
      return true;
    },
    moved(p, k) {
      if (k.b & FIRE && p.weapon.cool) dips.set(p.id, -WAIT);
    },
    tick() {
      for (const [id, s] of wet) {
        if (isFloored(id)) continue;
        if (h.ticks - s.at > DRIPS && (s.n -= DRIES) <= 0) wet.delete(id);
      }
      for (const p of h.players) {
        if (!p.alive || !bathing(p)) {
          dips.delete(p.id);
          continue;
        }
        const was = dips.get(p.id) ?? 0;
        const now = was + 1;
        dips.set(p.id, now);
        if (now > 0 && now % SIP === 0) fill(p, now - SIP, now);
      }
    },
    out(p) {
      wet.delete(p.id);
      worn.delete(p.id);
      dips.delete(p.id);
    },
    view: () => ({
      soaks: wet.size ? [...wet].flatMap(([id, s]) => [id, Math.max(1, Math.round(s.n * 100))]) : EMPTY_SOAKS,
    }),
  };
};
