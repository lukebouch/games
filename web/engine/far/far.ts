// What is out at sea kilometres from a map (surroundings.ts `far`), put together where the map is baked. look.ts draws
// it.
import type { Sight, Surroundings } from '../surroundings.ts';
import { atoll, berg, desert, floating, giant, isle, jungle, karst, range, snow, volcano } from './isles.ts';
import { Sheet, type Far } from './sheet.ts';
import { abbey, castaway, city, stack, statue, viaduct } from './works.ts';

const makes: { [K in Sight['kind']]: (s: Sheet, f: Sight & { kind: K }) => void } = {
  volcano,
  snow,
  berg,
  jungle,
  karst,
  floating,
  desert,
  giant,
  range,
  viaduct,
  city,
  statue,
  abbey,
  stack,
  atoll,
  isle,
  castaway,
};
/** The way round that has it facing the middle of the map, as a yaw. */
export const facing = (f: Sight) => Math.atan2(-f.x, -f.z) + (f.turn ?? 0);
/** Which eighth of the way round something is. */
const wedge = (f: Sight) => (Math.round(Math.atan2(f.x, -f.z) / (Math.PI / 4)) + 8) % 8;
/** All of it, in a mesh for each eighth of the way round that has any, so that what is behind you isn't drawn. */
export function farOf(land: Pick<Surroundings, 'far' | 'water'>, sun: readonly [number, number, number]): Far[] {
  const sheets = new Map<number, Sheet>();
  for (const f of land.far?.seen ?? []) {
    let s = sheets.get(wedge(f));
    if (!s) sheets.set(wedge(f), (s = new Sheet(sun)));
    s.rig.reset().move(f.x, land.water, f.z).ry(facing(f));
    (makes[f.kind] as (s: Sheet, f: Sight) => void)(s, f);
  }
  return [...sheets.values()].filter(s => s.faces).map(s => s.done());
}
