// What it says on the screen about getting into a craft, driving it and getting out.
import { forDevice } from '../../../kit/input/device.ts';
import type { Mine } from '../parts.ts';
import { SPEC } from './craft.ts';
import type { Ship } from './ships.ts';
import { REACH, besideOf, levelWith } from './told.ts';

/** Seconds that how to drive it stays up. */
const TAUGHT = 7;
/** The nearest you could get into from where you are. */
function nearest(m: Mine | null, all: readonly Ship[]): Ship | null {
  if (!m || m.rail || m.mount || (m.swim?.under && !all.some(s => s.kind === 'sub'))) return null;
  let best: Ship | null = null;
  let near = REACH;
  for (const ship of all) {
    if (!levelWith(ship, m.y) || !ship.seats.slice(0, SPEC[ship.kind].seats.length).includes(0)) continue;
    const d = besideOf(ship, m.x, m.z);
    if (d < near) {
      near = d;
      best = ship;
    }
  }
  return best;
}
const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
function teach({ kind }: Ship): string {
  const out = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to get out`;
  if (kind === 'sub') {
    const dives = forDevice({
      keys: 'C dives · Space comes up',
      pad: 'B dives · A comes up',
      touch: 'Crouch dives · Jump comes up',
    });
    return `${dives} · ${out}`;
  }
  if (kind === 'carpet') {
    const flies = forDevice({
      keys: 'Space climbs · C comes down',
      pad: 'A climbs · B comes down',
      touch: 'Jump climbs · Crouch comes down',
    });
    return `${flies} · ${out}`;
  }
  if (SPEC[kind].boost > 1)
    return `${forDevice({ keys: 'Hold Space', pad: 'Hold A', touch: 'Hold Jump' })} for a boost · ${out}`;
  return forDevice({
    keys: `E for the horn · ${out}`,
    pad: `RB for the horn · ${out}`,
    touch: 'Tap Take to get out',
  });
}
/** What to tell `m`, who has been in `own`, if anything, for `long` seconds. */
export function prompt(m: Mine, all: readonly Ship[], own: readonly [Ship, number] | null, long: number) {
  if (!own) {
    const ship = nearest(m, all);
    if (!ship) return null;
    const does = ship.seats[0] ? 'ride in' : 'drive';
    return `${press()} to ${ship.kind === 'carpet' ? 'ride' : does} the ${SPEC[ship.kind].name}`;
  }
  const [ship, n] = own;
  if (!n) return long <= TAUGHT ? teach(ship) : null;
  if (!ship.seats[0]) return `${press()} to ${ship.kind === 'carpet' ? 'fly it' : 'take the wheel'}`;
  return long < TAUGHT ? `${press()} to get out` : null;
}
