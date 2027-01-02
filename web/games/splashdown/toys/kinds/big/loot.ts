// What the bigger toys and the secrets hand over, and what being near one can cost.
import type { Kind as Find } from '../../../gear.ts';
import { out, type Toy, type Works } from '../../toy.ts';

/** What is worth good shooting. */
export const GOOD: readonly Find[] = ['boots', 'climbers', 'smock', 'radar', 'hook', 'jets', 'sniper', 'sentry'];
export const SMALL: readonly Find[] = ['paint', 'grenades', 'paint'];

/**
 * Everyone within reach of a spot by it loses the gun in their hands, which lands a little way off for whoever is
 * quickest.
 */
export function knock(t: Toy, w: Works, x: number, z: number, reach: number) {
  const at = out(t, x, 0, z);
  for (const p of w.host.players) {
    const b = p.body;
    const dx = b.x - at.x;
    const dz = b.z - at.z;
    const d = Math.hypot(dx, dz);
    if (!p.alive || d > reach || Math.abs(b.y - at.y) > 3) continue;
    const gun = w.host.disarm(p);
    const k = d > 0.1 ? 2.6 / d : 0;
    if (gun) w.host.lay(gun.kind, [b.x + dx * k, b.y, b.z + dz * k], gun.n);
  }
}
