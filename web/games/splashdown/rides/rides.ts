// The server's side of the rides: whose turn it is, who is on what, and what stops a ball. Everything else follows from
// the world and the match's ticks.
import * as K from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { isRobot } from '../../../kit/robots.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { ridesOf, stretchAt } from './lines.ts';
import { hitCar } from './hull.ts';
import { ridden, type Rail } from './step.ts';

/** How many numbers each has in Told.riders. */
export const EACH = 5;
/** What Told.riders calls each way of being carried. */
export const ON = ['zip', 'car', 'barrel', 'shot', 'flung'] as const satisfies readonly Rail['on'][];
export type Told = {
  /**
   * Who is on something, EACH numbers each: their id, which of ON, its place as in step.ts Rail (twice that for a car,
   * and one more for a line's second), then how far along a line they are and nothing, or where in a car, or ticks
   * since the rest began and nothing.
   */
  riders: number[];
};
/** Someone doing nothing. */
const still = (p: Player): K.Control => ({ ...K.IDLE, b: K.holding(p.weapon.gun), yaw: p.yaw, pitch: p.pitch });
/** Metres of a line there must be between one and the next, and ticks before a cannon takes another. */
const APART = 8;
const NEXT = 80;

export function rides(host: Host): Part {
  const all = ridesOf(host.world);
  if (all.none) return { view: () => ({ riders: [] }) };
  /** When each cannon was last in use. */
  const used = new Map<number, number>();
  const cents = (n: number) => Math.round(n * 100) / 100;
  return {
    tick() {
      const on = host.players.filter(p => p.alive);
      for (const p of on) {
        const b = jumper(p);
        const r = b.rail;
        // Someone whose controls are late is still carried on.
        if (r?.on === 'car' && b.by && b.by.t < host.ticks)
          ridden(host.world, b, { ...p.weapon }, still(p), host.ticks);
        if (r?.on === 'barrel') used.set(r.n, host.ticks);
        if (!b.by) continue;
        const q = all.zips.find(z => (b.x - z.x0) ** 2 + (b.z - z.z0) ** 2 < 64);
        const busy = q
          ? on.some(o => {
              const l = jumper(o).rail;
              return o !== p && l?.on === 'zip' && l.n === q.n && l.u * stretchAt(q, l.u) < APART;
            })
          : isRobot(p.id);
        if (busy !== !!b.by.busy) b.by = busy ? { t: b.by.t, busy } : { t: b.by.t };
      }
      for (const c of all.cannons) {
        if (host.ticks - (used.get(c.n) ?? -NEXT) < NEXT) continue;
        const p = on.find(p => {
          const b = jumper(p);
          return (
            !isRobot(p.id) &&
            b.ground &&
            !b.rail &&
            !b.air &&
            !b.aboard &&
            !b.drive &&
            !b.seat &&
            Math.abs(b.x - c.at.x) < 0.8 &&
            Math.abs(b.z - c.at.z) < 0.8 &&
            Math.abs(b.y - c.at.y) < 0.7
          );
        });
        if (!p) continue;
        const b = jumper(p);
        b.rail = { on: 'barrel', n: c.n, t: 0, x: b.x, y: b.y, z: b.z };
        b.vx = b.vy = b.vz = 0;
        used.set(c.n, host.ticks);
      }
    },
    steps(p) {
      // They hold on to whatever has them, and look where it is taking them.
      const r = jumper(p).rail;
      if (r?.on !== 'zip') return null;
      const q = all.zips.find(z => z.n === r.n);
      return q ? [{ seq: 1, k: K.tidy({ ...still(p), yaw: Math.atan2(-q.dx, -q.dz) }) }] : null;
    },
    safe: p => jumper(p).rail?.on === 'barrel',
    out(p) {
      const b = jumper(p);
      delete b.rail;
      delete b.by;
    },
    blocks: (...way) => hitCar(all, host.ticks, ...way),
    view() {
      const riders: number[] = [];
      for (const p of host.players) {
        const r = p.alive ? jumper(p).rail : undefined;
        if (r && r.on !== 'balloon')
          riders.push(
            p.id,
            ON.indexOf(r.on),
            r.on === 'car' ? r.n * 2 + r.c : r.n,
            r.on === 'zip'
              ? Math.round(r.u * 1e5) / 1e5
              : r.on === 'car'
                ? cents(r.f)
                : r.on === 'barrel'
                  ? r.t
                  : Math.min(r.t, 200),
            r.on === 'car' ? cents(r.g) : 0,
          );
      }
      return { riders };
    },
  };
}
