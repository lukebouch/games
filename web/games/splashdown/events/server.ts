// One island event per match. Like the great wave and the storms it has the island to itself.
import { block } from '../../../engine/nav.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { HALF } from '../fight/numbers.ts';
import { ridesOf } from '../rides/lines.ts';
import type { Player } from '../fight/players.ts';
import { CINDER, ISLAND, PARROT } from '../maps.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { claim, release } from '../tempest/great.ts';
import { ANNOUNCE, islandOf, LASTS, NOTICE, type Told, within } from './islands.ts';
import { ebb, exposed, offsetAt, tidalWater, TREASURE } from './keys.ts';
import { carryOn, PADS, TRIP } from './midway.ts';
import { Eruption, PREHEAT } from './peak.ts';

export function signature(host: Host, world: World, island: World | null): Part & { signature: true } {
  const map = island ? islandOf(island) : -1;
  const w = host.world;
  if (map === CINDER) ridesOf(world).geysers = ridesOf(w).geysers;
  if (map === PARROT) {
    const water = tidalWater(w);
    Object.assign(w, water);
    Object.assign(world, water);
  }
  let start = 0,
    dug = 0;
  let done = false;
  let eruption: Eruption | null = null;
  const detours = new Map<number, () => void>();
  const prizes = new Map<number, number>();
  const age = () => (host.ticks - start) * TICK;
  const open = () => !!start && age() >= 0 && age() < LASTS;

  function peak(t: number) {
    const lava = (eruption ??= new Eruption(w, start));
    lava.step(t);
    world.high = w.high;
    // Close the affected nodes only on this match's copy of the navigation graph.
    for (const [i, q] of lava.channels.entries()) {
      const { x, z, at } = q;
      if (!host.guide || t < at - 2 || detours.has(i)) continue;
      detours.set(
        i,
        block(
          host.guide,
          x - 11,
          z - 9,
          x + 11,
          z + 9,
          (a, y, b) =>
            Math.abs(y - groundAt(w, a, b)) < 6 &&
            q.cells.some(c => c.depth > 0 && Math.abs(c.x - a) < 1.1 && Math.abs(c.z - b) < 1.1),
        ),
      );
    }
    // Carry anyone standing on the rising crust up with it, even if no control came in.
    if (!w.high) return;
    for (const p of host.players) {
      const b = jumper(p);
      if (!p.alive || b.rail || b.ride || b.drive || b.seat || b.aboard || b.air) continue;
      for (const { x, z } of lava.channels) {
        if (Math.abs(b.x - x) > 11 || Math.abs(b.z - z) > 11) continue;
        for (const dx of [-HALF, HALF])
          for (const dz of [-HALF, HALF]) {
            const top = groundAt(w, b.x + dx, b.z + dz);
            if (top > b.y && top - b.y < 0.2) b.y = top;
          }
      }
    }
  }

  function fair() {
    for (const p of host.players) {
      const b = jumper(p);
      const r = b.rail;
      if (!p.alive || r?.on !== 'fair') continue;
      if (host.ticks - r.start < TRIP / TICK) {
        if (r.t < host.ticks - r.start) carryOn(b, r, host.ticks);
        continue;
      }
      delete b.rail;
      const { x, y, z, prize } = PADS[r.n];
      Object.assign(b, { x, y, z, ground: true, vx: 0, vy: 0, vz: 0 });
      const had = prizes.get(p.id) ?? 0;
      if (had & (1 << r.n)) continue;
      prizes.set(p.id, had | (1 << r.n));
      host.lay(prize, [x, y, z]);
    }
  }

  /** One person per ride and one winner per treasure. Check again on the press itself. */
  function available(p: Player) {
    if (!open() || !p.alive) return -1;
    const b = jumper(p);
    if (map === PARROT && exposed(age())) return TREASURE.findIndex((q, i) => !(dug & (1 << i)) && within(w, b, q));
    if (map === ISLAND && age() + TRIP < LASTS)
      return PADS.findIndex(
        (q, i) =>
          within(w, b, q) &&
          !host.players.some(o => {
            const r = jumper(o).rail;
            return r?.on === 'fair' && r.n === i;
          }),
      );
    return -1;
  }

  const event = {
    signature: true as const,
    is: 'island-event',
    tick() {
      if (done || map < 0 || host.played < ANNOUNCE) return;
      if (!start) {
        if (!claim(w, event)) return;
        start = host.ticks + NOTICE / TICK;
      }
      const t = age();
      if (t >= LASTS) {
        eruption?.end();
        if (eruption) world.high = w.high;
        for (const reopen of detours.values()) reopen();
        detours.clear();
        eruption = null;
        if (map === PARROT) ebb(w, 0);
        release(w, event);
        done = true;
        start = 0;
        return;
      }
      if (map === CINDER && t >= -PREHEAT) peak(t);
      if (map === PARROT) ebb(w, offsetAt(t));
      if (map === ISLAND && t >= 0) fair();
    },
    reach(p: Player) {
      const i = available(p);
      return i < 0 ? null : (map === ISLAND ? PADS : TREASURE)[i];
    },
    press(p: Player) {
      const i = available(p);
      if (i < 0) return false;
      if (map === PARROT) {
        dug |= 1 << i;
        const { x, y, z, prize } = TREASURE[i];
        host.lay(prize, [x, y, z]);
        host.lay('smock', [x + 0.75, y, z]);
        host.did(p, 'dig', i);
      } else {
        carryOn(jumper(p), { on: 'fair', n: i, t: 0, start: host.ticks }, host.ticks);
      }
      return true;
    },
    view(): Told {
      return { islandEvent: start ? [start, dug] : [] };
    },
    own(id: number) {
      return prizes.has(id) ? { tickets: prizes.get(id) } : {};
    },
  };
  return event;
}
