import { truck, type House, type Panel } from '../house.ts';
import type { ItemKind } from '../items.ts';
import { HOUSE_NAMES } from './names.ts';

export const coral = 0xff9585, butter = 0xffdc80, mint = 0x94dfbd, sky = 0x97d6f1, lilac = 0xceb4ec;
export const desk: ItemKind[] = ['table', 'piano', 'tv', 'wardrobe', 'mirror'];
export const lounge: ItemKind[] = ['sofa', 'rug', 'piano', 'tv', 'table'];
export const bath: ItemKind[] = ['bath', 'mirror', 'wardrobe'];
export const kitchen: ItemKind[] = ['fridge', 'table', 'tv'];
export const bedside: ItemKind[] = ['chair', 'clock', 'lamp', 'box', 'plant'];
export const shelf: ItemKind[] = ['box', 'fishbowl', 'vase', 'plant', 'gnome'];
export const bed: ItemKind[] = ['mattress', 'wardrobe', 'rug'];
type Pair = [number, number];
type Cut = [number, number, 'window'?]; // centre, clear width
export function build(index: number, pet: House['pet']) {
  const boat = pet === 'goose';
  const h: House = {
    name: HOUSE_NAMES[index], pet, w: 28, h: 18, truck: { x: 20, y: 15 },
    panels: [], ground: [], spots: [], rooms: [], nav: [],
    starts: Array.from({ length: 8 }, (_, i) => ({ x: 14 + i % 4, y: 14.55 + 1.25 * Math.floor(i / 4) })),
  };
  function patch(kind: House['ground'][number]['kind'], paint: number, x0: number, y0: number, x1: number, y1: number, z = 0) {
    h.ground.push({ kind, paint, x0, y0, x1, y1, z });
  }
  patch(boat ? 'water' : 'grass', boat ? 0x51bedd : 0x87c86b, 0, 0, 28, 18);
  patch('road', 0x849699, 0, index === 1 ? 13.7 : 13.5, 28, 18);
  function room(name: string, paint: number, x0: number, y0: number, x1: number, y1: number, z = 0) {
    patch(boat ? 'deck' : 'floor', paint, x0, y0, x1, y1, z);
    h.rooms.push({ name, at: { x0, y0, x1, y1 } });
  }
  function wall(kind: Panel['kind'], z: number, x: number, y: number, east: boolean, end: number, cuts: Cut[]) {
    const box = (a: number, b: number) => east ? { x0: a, x1: b, y0: y - .05, y1: y + .05 } : { x0: x - .05, x1: x + .05, y0: a, y1: b };
    let start = east ? x : y;
    if (z && kind !== 'plaster') h.panels.push({ ...box(start, end), kind: 'riser', z0: 0, z1: z });
    function fill(to: number) {
      const n = kind === 'plaster' || kind === 'rail' ? Math.max(1, Math.round((to - start) / 1.2)) : 1;
      const d = (to - start) / n;
      if (d > 0) for (let i = 0; i < n; i++) h.panels.push({ ...box(start + i * d, start + (i + 1) * d), kind, z0: z, z1: z + (kind === 'rail' ? .9 : 2.4) });
    }
    for (const [c, w, pane] of cuts) {
      fill(c - w / 2);
      if (pane) h.panels.push({ ...box(c - w / 2, c + w / 2), kind: pane, z0: z, z1: z + 2.4 });
      start = c + w / 2;
    }
    fill(end);
  }
  const across = (k: Panel['kind'], z: number, y: number, a: number, b: number, ...cuts: Cut[]) => wall(k, z, a, y, true, b, cuts);
  const down = (k: Panel['kind'], z: number, x: number, a: number, b: number, ...cuts: Cut[]) => wall(k, z, x, a, false, b, cuts);
  function stairs(x: number, y: number, end: number, west: number, east: number, halfWidth = 1) {
    h.ground.push({ kind: 'stairs', x0: x - halfWidth, x1: x + halfWidth, y0: y, y1: end, z: 2.4, z2: 0, along: 'y', paint: 0xffb270 });
    across('rail', 2.4, y, west, x - halfWidth);
    across('rail', 2.4, y, x + halfWidth, east);
    for (const side of [x - halfWidth, x + halfWidth]) down('brick', 0, side, y, end);
  }
  function line(...points: Pair[]) {
    let prev = -1;
    for (const [x, y] of points) {
      let i = h.nav.findIndex(n => n.x === x && n.y === y);
      if (i < 0) i = h.nav.push({ x, y, links: [] }) - 1;
      if (prev >= 0 && !h.nav[i].links.includes(prev)) {
        h.nav[i].links.push(prev); h.nav[prev].links.push(i);
      }
      prev = i;
    }
  }
  function spots(kinds: ItemKind[], ...points: Pair[]) {
    for (const [x, y] of points) h.spots.push({ x, y, a: 0, for: kinds });
  }
  const { door } = truck(h);
  line([16.5, 15], [18, 15], [20, 15], [23, 15]);
  line([16.5, 15], [18, 17], [door.x, door.y + .6]);
  return { h, room, patch, across, down, stairs, line, spots };
}
