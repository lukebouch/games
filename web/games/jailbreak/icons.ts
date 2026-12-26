// Pictures of the items for the hotbar, the inventory and the shops, 16 pixels square and drawn once each.
import { ITEMS, type ItemId } from './items.ts';
import { ITEM_COLORS } from './props.ts';

type Px = (x: number, y: number, w: number, h: number, color: string) => void;
type Draw = (px: Px) => void;

const WOOD = '#8a5a35';
const STEEL = '#c4c9cf';
const DARK_STEEL = '#9aa1a8';
const GOLD = '#f2c230';
const RED = '#b23a3a';
/** The gap at a neck. */
const NECK = '#2a2d33';

const drawn = new Map<number, string>();
/** The picture of an item, by its place in ITEMS, as a URL. */
export function icon(k: number) {
  let url = drawn.get(k);
  if (url) return url;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  DRAW[ITEMS[k].id]((x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  });
  drawn.set(k, (url = c.toDataURL()));
  return url;
}

function handle(px: Px) {
  for (let i = 0; i < 10; i++) px(3 + i, 12 - i, 2, 2, WOOD);
}
const pickaxe =
  (head: string): Draw =>
  px => {
    handle(px);
    px(6, 1, 9, 2, head);
    px(5, 2, 2, 4, head);
    px(14, 2, 2, 5, head);
  };
const keycard =
  (id: 'kc1' | 'kc2' | 'kc3'): Draw =>
  px => {
    px(2, 4, 12, 8, ITEM_COLORS[id]!);
    px(4, 6, 3, 3, GOLD);
    px(9, 9, 4, 1, '#fff');
  };

const DRAW: Record<ItemId, Draw> = {
  hoe(px) {
    handle(px);
    px(9, 2, 6, 2, '#8a9099');
    px(13, 2, 2, 4, '#8a9099');
  },
  wood_pick: pickaxe('#a87a4a'),
  stone_pick: pickaxe('#7d8288'),
  sword(px) {
    for (let i = 0; i < 9; i++) px(5 + i, 10 - i, 2, 2, '#dfe3e8');
    px(3, 10, 5, 2, RED);
    px(2, 12, 3, 3, '#3a2a1a');
  },
  wheat(px) {
    for (const x of [4, 7, 10]) {
      px(x, 6, 2, 9, '#c9a43a');
      px(x - 1, 2, 4, 5, '#e8c45a');
    }
  },
  seeds(px) {
    for (const [x, y] of [
      [4, 5],
      [9, 4],
      [6, 9],
      [11, 9],
      [8, 12],
    ])
      px(x, y, 2, 2, '#6aa84f');
  },
  coal(px) {
    px(3, 4, 10, 9, '#2b2b2b');
    px(5, 5, 3, 2, '#555');
  },
  iron_ore(px) {
    px(2, 2, 12, 12, '#7d8288');
    for (const [x, y] of [
      [4, 4],
      [9, 6],
      [5, 10],
      [10, 11],
    ])
      px(x, y, 3, 2, '#d8a06a');
  },
  iron(px) {
    px(2, 6, 12, 5, '#c9ced4');
    px(3, 6, 10, 2, '#eef1f4');
  },
  kc1: keycard('kc1'),
  kc2: keycard('kc2'),
  kc3: keycard('kc3'),
  escape(px) {
    px(3, 3, 5, 5, GOLD);
    px(4, 4, 3, 3, '#a8801a');
    px(7, 5, 7, 2, GOLD);
    px(11, 7, 2, 3, GOLD);
  },
  chest(px) {
    px(3, 3, 10, 11, STEEL);
    px(6, 3, 4, 3, NECK);
    px(7, 8, 2, 2, RED);
  },
  legs(px) {
    px(4, 2, 8, 4, DARK_STEEL);
    px(4, 5, 3, 9, DARK_STEEL);
    px(9, 5, 3, 9, DARK_STEEL);
    px(4, 3, 8, 1, RED);
  },
  boots(px) {
    px(2, 6, 4, 8, STEEL);
    px(10, 6, 4, 8, STEEL);
    px(1, 12, 6, 2, DARK_STEEL);
    px(9, 12, 6, 2, DARK_STEEL);
  },
  disguise(px) {
    px(3, 3, 10, 11, RED);
    px(1, 4, 3, 6, '#8e2f2f');
    px(12, 4, 3, 6, '#8e2f2f');
    for (let y = 5; y < 14; y += 3) px(3, y, 10, 1, '#5a1a1a');
    px(6, 3, 4, 2, NECK);
  },
  burger(px) {
    px(2, 4, 12, 3, '#d9a050');
    px(2, 7, 12, 2, '#6aa84f');
    px(2, 9, 12, 2, '#5a3a2a');
    px(2, 11, 12, 3, '#d9a050');
  },
  car_keys(px) {
    px(2, 3, 5, 5, '#c8ccd2');
    px(3, 4, 3, 3, '#888');
    px(6, 5, 7, 2, '#c8ccd2');
    px(11, 7, 2, 3, '#c8ccd2');
    px(8, 7, 2, 2, '#c8ccd2');
  },
  gas(px) {
    px(3, 4, 10, 10, '#d8403a');
    px(9, 2, 3, 3, '#222');
    px(5, 7, 6, 4, GOLD);
  },
};
