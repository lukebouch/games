// The browser's side of supply drops: coming down, landed, and on the map.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import type { Extra } from '../../paintball/arena.ts';
import type { Pin } from '../../paintball/minimap.ts';
import { canopy, hung } from '../chute.ts';
import type { View } from '../protocol.ts';
import { ORANGE, crate, smoke } from './models.ts';
import { thump } from './sounds.ts';
import { overGround } from './supply.ts';

/** How far off one is heard to land, in metres. */
const HEARD = 90;

export function drops({ field, tell, say }: Pick<Parameters<Extra['open']>[0], 'field' | 'tell' | 'say'>) {
  /** How many they have been told of, or null before the first view, the moment drawn, in ticks, and those already down. */
  let v: View | null = null, told: number | null = null, shown = 0;
  const down = new Set<number>();
  return {
    view(next: View) {
      v = next;
      if (told !== null && v.crates.length > told) say(`Supply drop! ${forDevice({ keys: 'It is on your map (Y)', pad: 'It is on your map', touch: 'It is on your map' })}, or follow the smoke`, true);
      told = v.crates.length;
    },
    frame(tick: number, part: number) {
      shown = tick + part;
      for (const c of v?.crates ?? []) if (!down.has(c.id) && !overGround(c, shown)) {
        down.add(c.id);
        const at = field.cam.position, far = Math.hypot(c.p[0] - at.x, c.p[1] - at.y, c.p[2] - at.z);
        // Not one that was there already.
        if (overGround(c, shown - 30) && far < HEARD) tell(thump, 0, 1 - far / HEARD);
      }
    },
    draw(now: number) {
      const r = field.things.rig, t = still() ? 0 : now;
      for (const c of v?.crates ?? []) {
        const [x, y, z] = c.p, up = overGround(c, shown);
        if (up && field.inView(x, y + up + 5, z, 12)) {
          const a = { open: 1, head: c.id + t * 0.15, nose: 0, bank: Math.sin(t * 0.9 + c.id) * 0.12, left: 0, right: 0 };
          canopy(hung(r, x, y + up + 1.6, z, a).scale(1.5), a, ORANGE, t);
          crate(hung(r, x, y + up + 1.6, z, a).move(0, -1.6, 0), false);
        } else if (!up && field.inView(x, y, z, 4)) crate(r.reset().move(x, y, z).ry(c.id), true);
        if (!c.done && field.inView(x + 8, y + 22, z, 30)) smoke(r.reset().move(x, y, z), t);
      }
    },
    pins: (): Pin[] => (v?.crates ?? []).filter(c => !c.done).map(c => ({ x: c.p[0], z: c.p[2], c: ORANGE, kind: 'crate' })),
  };
}
