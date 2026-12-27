import type { House, Panel } from '../house.ts';
import { LENGTH } from '../house.ts';

// How far east the second house stands, and where its half of the lot begins.
const OVER = 22, SECOND = OVER + 1;

/**
 * The lot for a crew too big for one house: the same house twice on a wider street, with a truck twice as long between
 * them. Its road is deep enough to carry anything out of either front door and along the side of the truck.
 */
export function pair(one: House, name: string): House {
  const w = one.w + OVER, h = one.h + 3, truck = { x: 23, y: 18 };
  const over = <T extends { x0: number; x1: number }>(r: T): T => ({ ...r, x0: r.x0 + OVER, x1: r.x1 + OVER });
  // build.ts lays the land and the road first.
  const [land, road, ...ground] = one.ground;
  const house: House = {
    ...one, name, w, h, truck, second: SECOND, bed: LENGTH * 2,
    ground: [{ ...land, x1: w, y1: h }, { ...road, x1: w, y1: h },
      ...ground.map(g => ({ ...g, x1: Math.min(g.x1, SECOND + 1) })), ...ground.map(over)],
    panels: [...one.panels, ...one.panels.map(over<Panel>)],
    rooms: [...one.rooms, ...one.rooms.map(r => ({ ...r, at: over(r.at) }))],
    spots: [...one.spots, ...one.spots.map(s => ({ ...s, x: s.x + OVER }))],
    starts: Array.from({ length: 16 }, (_, i) => ({ x: 14 + i % 4, y: 14.55 + 1.25 * Math.floor(i / 4) })),
    nav: [],
  };
  const { nav } = house;
  const add = (x: number, y: number) => nav.push({ x, y, links: [] }) - 1;
  const link = (...ids: number[]) => ids.slice(1).forEach((b, n) => {
    const a = ids[n];
    if (!nav[a].links.includes(b)) { nav[a].links.push(b); nav[b].links.push(a); }
  });
  // Everything but the way round the old truck, which hangs off (16.5, 15).
  const gate = one.nav.findIndex(n => n.x === 16.5 && n.y === 15);
  const theirs = one.nav.map((n, i) => i === gate || !(n.y >= 15 && n.x > 16.5));
  for (const x of [0, OVER]) {
    const ids = one.nav.map((n, i) => theirs[i] ? add(n.x + x, n.y) : -1);
    one.nav.forEach((n, i) => { for (const j of n.links) if (theirs[i] && theirs[j]) link(ids[i], ids[j]); });
  }
  // One pavement past both front doors, then round to the ramp and the cab.
  const turn = add(truck.x - 3.5, 15), { x, y } = truck;
  link(...nav.map((_, i) => i).filter(i => nav[i].y === 15).sort((a, b) => nav[a].x - nav[b].x));
  const tail = add(x - 3.5, y);
  link(turn, tail, add(x - 2, y), add(x, y), add(x + 3, y));
  link(tail, add(x - 2, y + 2), add(x + LENGTH * 2 + .9, y + 1.85));
  return house;
}
