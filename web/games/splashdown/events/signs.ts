// The map is useful from the first announcement, while there is still time to go there.
import { CINDER, ISLAND, PARROT } from '../maps.ts';
import type { World } from '../../../engine/world.ts';
import type { Pin } from '../screen/minimap.ts';
import { ridesOf } from '../rides/lines.ts';
import { BARS, TREASURE } from './keys.ts';
import { PADS } from './midway.ts';
import { FLOWS } from './peak.ts';

const GOLD = '#ffcf41';
const STEAM = '#a5faff';
const LAVA = '#ff572c';
type Point = readonly [number, number];

function line(path: readonly Point[], c: string): Pin {
  const p = new Path2D();
  p.moveTo(...path[0]);
  for (let i = 1; i < path.length; i++) p.lineTo(...path[i]);
  return { x: path[0][0], z: path[0][1], kind: 'line', path: p, c, wide: 4 };
}
const mark = (p: { x: number; z: number }, name: string, c: string): Pin => ({ x: p.x, z: p.z, kind: 'spot', name, c });

export function signs(w: World, map: number, dug: number): Pin[] {
  if (map === CINDER)
    return [
      ...FLOWS.map(q => line(q.path, LAVA)),
      ...FLOWS.map(({ cross: [x, z] }) => mark({ x, z }, 'Lava', LAVA)),
      ...ridesOf(w).geysers.map(q => mark(q, 'Geyser', STEAM)),
    ];
  if (map === PARROT)
    return [
      ...BARS.map(path => line(path, GOLD)),
      ...TREASURE.flatMap((q, i): Pin[] =>
        dug & (1 << i)
          ? []
          : [{ x: q.x, z: q.z, kind: 'spot', cross: true, c: GOLD, name: 'name' in q ? q.name : undefined }],
      ),
    ];
  if (map === ISLAND) return PADS.map(q => mark(q, q.name, GOLD));
  return [];
}

export function bulletin(map: number, soon: boolean) {
  if (map === CINDER)
    return soon
      ? 'Cinder Peak is rumbling. Stay off the red routes on your map. The geysers are about to blow!'
      : 'Cinder Peak is erupting! Steer clear of the lava. Ride a geyser over the blocked roads.';
  if (map === PARROT)
    return soon
      ? 'Low tide is coming. Watch for the sandbars and two hidden grottoes on your map.'
      : 'Low tide in the Keys! Follow the sandbars and dig at the gold crosses for buried treasure.';
  return soon
    ? 'The carnival is coming to Boardwalk Park. Look for the two gold pins on your map.'
    : 'Boardwalk Carnival is open! Ride the Sky Saucer and Star Drop all the way back to win prizes.';
}
