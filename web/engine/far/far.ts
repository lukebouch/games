// What is out at sea kilometres from a map (surroundings.ts `far`), put together where the map is baked. look.ts draws
// it.
import type { Sight, Surroundings } from '../surroundings.ts';
import { atoll, berg, desert, floating, giant, isle, jungle, karst, range, snow, volcano } from './isles.ts';
import { GLOW, PLAIN, Sheet, type Far } from './sheet.ts';
import { abbey, castaway, city, stack, statue, viaduct } from './works.ts';

const makes: { [K in Sight['kind']]: (s: Sheet, f: Sight & { kind: K }) => void } = {
  coast(s, { step, cols, cells, colours, rock, blocks }) {
    const data = atob(cells);
    const rows = data.length / (2 * cols);
    const at = (x: number, z: number) =>
      2 * ((Math.floor(z / step) + rows / 2) * cols + Math.floor(x / step) + cols / 2);
    const top = (x: number, z: number) => colours[data.charCodeAt(at(x, z) + 1)];
    s.land({
      w: cols * step,
      d: rows * step,
      s: step,
      step: 1,
      high: (x, z) => data.charCodeAt(at(x, z)),
      top,
      side: (x, z, _y, drop) => (drop <= 4 ? top(x, z) : rock),
    });
    for (const [x, y, z, w, h, d, c, glow] of blocks) {
      s.kind = glow ? GLOW : PLAIN;
      s.rig.up(w, h, d, c, x, y, z);
    }
    s.kind = PLAIN;
  },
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
const wedge = (x: number, z: number) => (Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8;
/**
 * All of it, in a mesh for each eighth of the way round that has any, so that what is behind you isn't drawn. A sight
 * at a time.
 */
export function* farOf(
  land: Pick<Surroundings, 'far' | 'water'>,
  sun: readonly [number, number, number],
): Generator<void, Far[]> {
  const sheets = new Map<number, Sheet>();
  const origin = land.far?.origin ?? { x: 0, z: 0 };
  for (const f of land.far?.seen ?? []) {
    const x = f.x - origin.x;
    const z = f.z - origin.z;
    const way = wedge(x, z);
    let s = sheets.get(way);
    if (!s) sheets.set(way, (s = new Sheet(sun)));
    s.rig.reset().move(x, land.water, z).ry(facing(f));
    (makes[f.kind] as (s: Sheet, f: Sight) => void)(s, f);
    yield;
  }
  return [...sheets.values()].filter(s => s.faces).map(s => s.done());
}
