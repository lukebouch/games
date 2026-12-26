// What a ball of paint meets of all this, which is only a puffball that is full, and what it makes of one. The server
// goes by it for what goes off, and browsers for where a ball stops.
import type { Prop } from '../arms/rules.ts';
import type { Grown } from './place.ts';

/** The cloud one has become, as if somebody had thrown it. */
export const cloudOf = (g: Grown, at: number): Prop => ({
  id: g.n,
  kind: 'smoke',
  by: 0,
  at,
  x: g.x,
  y: g.y - 0.3,
  z: g.z,
  yaw: 0,
  n: 0,
});

/** Half as wide as one is to a ball, and how tall, in metres. */
const HALF = 0.36;
const TALL = 0.62;
/** The first of those still there that a ball meets on its way this tick, and how far along it, 0 to 1. */
export function met(
  balls: readonly Grown[],
  gone: ReadonlySet<number>,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): { f: number; g: Grown } | null {
  let near: { f: number; g: Grown } | null = null;
  for (const g of balls) {
    if (Math.abs(g.x - ox) > 6 || Math.abs(g.z - oz) > 6 || gone.has(g.n)) continue;
    let from = 0;
    let to = 1;
    const cut = (o: number, d: number, lo: number, hi: number) => {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) to = -1;
        return;
      }
      const a = (lo - o) / d;
      const b = (hi - o) / d;
      from = Math.max(from, Math.min(a, b));
      to = Math.min(to, Math.max(a, b));
    };
    cut(ox, dx, g.x - HALF, g.x + HALF);
    cut(oy, dy, g.y, g.y + TALL);
    cut(oz, dz, g.z - HALF, g.z + HALF);
    if (from <= to && (!near || from < near.f)) near = { f: from, g };
  }
  return near;
}
