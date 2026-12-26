// Things out of blocks: what people hold, which hangs from the hand, and what stands in the mine and the farm.
import { Group, Mesh, type Object3D } from 'three';
import { block, group, paint } from './blocks.ts';
import type { ItemId } from './items.ts';

export const IRON = '#c4c9cf';
export const IRON_DARK = '#9aa1a8';
const GOLD = '#f2c230';
const WOOD = '#a87a4a';
const STONE = '#7d8288';

export function baton(parent: Object3D) {
  const g = group(parent);
  g.rotation.x = Math.PI / 2;
  block(g, [0.08, 0.16, 0.08], '#3a2a1a', [0, 0, 0]);
  block(g, [0.09, 0.62, 0.09], '#222', [0, 0.36, 0]);
  return g;
}
/** A key: a ring and a blade with teeth, standing up. */
function key(parent: Object3D, color: string, size = 1) {
  const g = group(parent);
  g.scale.setScalar(size);
  for (const [x, y] of [
    [-0.1, 0.1],
    [0.1, 0.1],
    [0, 0.2],
    [0, 0],
  ])
    block(g, [0.1, 0.1, 0.05], color, [x, y + 0.1, 0]);
  block(g, [0.06, 0.4, 0.05], color, [0, -0.15, 0]);
  block(g, [0.1, 0.05, 0.05], color, [0.07, -0.3, 0]);
  block(g, [0.08, 0.05, 0.05], color, [0.06, -0.2, 0]);
  return g;
}
/** The Warden's ring of keys. */
export function keys(parent: Object3D) {
  const g = group(parent);
  block(g, [0.04, 0.5, 0.04], '#777', [0, -0.25, 0]);
  const ring = group(g, [0, -0.68, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    block(ring, [0.08, 0.08, 0.08], '#c9a227', [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0]);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4 + 0.1) * Math.PI * 2;
    block(ring, [0.06, 0.3, 0.03], '#d8dce0', [Math.sin(a) * 0.3, Math.cos(a) * 0.3 - 0.1, 0.03]).rotation.z = -a;
  }
  return g;
}

/** A bucket helm with a gold cross. */
export function bucketHelm(parent: Object3D, color: string) {
  block(parent, [0.52, 0.52, 0.52], color, [0, 0.26, 0]);
  block(parent, [0.46, 0.1, 0.02], GOLD, [0, 0.27, 0.265]);
  block(parent, [0.1, 0.42, 0.02], GOLD, [0, 0.23, 0.265]);
}
export const HELM_COLOR = '#8a9099';
/** The Warden's helmet, lying where it fell. */
export function helmet() {
  const g = new Group();
  bucketHelm(g, HELM_COLOR);
  return g;
}

export const ITEM_COLORS: Partial<Record<ItemId, string>> = {
  wheat: '#d9b44a',
  seeds: '#6aa84f',
  coal: '#2b2b2b',
  iron_ore: '#c49a6c',
  iron: '#dfe3e8',
  kc1: '#3fa7e0',
  kc2: '#8ed04b',
  kc3: '#e2402b',
  escape: '#f2c230',
  chest: IRON,
  legs: IRON_DARK,
  boots: IRON,
  disguise: '#b23a3a',
  burger: '#c8853d',
  car_keys: '#c8ccd2',
  gas: '#d8403a',
};
/** Whatever is in hand, as seen on someone or in your own. */
export function heldItem(parent: Object3D, id: ItemId) {
  const g = group(parent);
  const draw = HELD[id];
  if (draw) draw(g);
  else block(g, [0.2, 0.2, 0.2], ITEM_COLORS[id] ?? '#888', [0, -0.08, 0.06]);
}
/** Tools and the sword point ahead from the hand. Anything not here is a block in its own color. */
const HELD: Partial<Record<ItemId, (g: Group) => void>> = {
  hoe(g) {
    handle(g);
    block(g, [0.07, 0.06, 0.3], '#8a9099', [0, 0.58, 0.12]);
  },
  wood_pick: g => pickaxe(g, WOOD),
  stone_pick: g => pickaxe(g, STONE),
  sword(g) {
    g.rotation.x = Math.PI / 2;
    block(g, [0.07, 0.2, 0.07], '#3a2a1a', [0, 0, 0]);
    block(g, [0.3, 0.06, 0.08], '#b23a3a', [0, 0.12, 0]);
    block(g, [0.1, 0.85, 0.04], IRON, [0, 0.58, 0]);
    block(g, [0.04, 0.8, 0.045], '#eef1f4', [0.02, 0.55, 0]);
  },
  kc1: g => keycard(g, 'kc1'),
  kc2: g => keycard(g, 'kc2'),
  kc3: g => keycard(g, 'kc3'),
  escape: g => smallKey(g, 'escape'),
  car_keys: g => smallKey(g, 'car_keys'),
  burger(g) {
    block(g, [0.22, 0.06, 0.22], '#d9a050', [0, -0.03, 0.06]);
    block(g, [0.22, 0.05, 0.22], '#5a3a2a', [0, -0.08, 0.06]);
    block(g, [0.22, 0.06, 0.22], '#d9a050', [0, -0.13, 0.06]);
  },
  gas(g) {
    block(g, [0.2, 0.26, 0.12], ITEM_COLORS.gas!, [0, -0.1, 0.06]);
    block(g, [0.05, 0.08, 0.05], '#222', [0.06, 0.06, 0.06]);
  },
};
function handle(g: Group) {
  g.rotation.x = Math.PI / 2;
  block(g, [0.07, 0.7, 0.07], '#8a5a35', [0, 0.25, 0]);
}
function pickaxe(g: Group, head: string) {
  handle(g);
  block(g, [0.5, 0.08, 0.09], head, [0, 0.58, 0]);
  for (const x of [-0.28, 0.28]) block(g, [0.08, 0.12, 0.08], head, [x, 0.53, 0]);
}
function keycard(g: Group, id: 'kc1' | 'kc2' | 'kc3') {
  block(g, [0.22, 0.03, 0.3], ITEM_COLORS[id]!, [0, -0.05, 0.05]);
  block(g, [0.08, 0.035, 0.08], GOLD, [0.05, -0.05, 0.1]);
}
function smallKey(g: Group, id: 'escape' | 'car_keys') {
  key(g, ITEM_COLORS[id]!, 0.6).position.set(0, -0.1, 0.05);
}

/** An ore block: stone with flecks of coal or iron, which go when it is mined. */
export function oreBlock(iron: boolean) {
  const g = new Group();
  const flecks = new Group();
  block(g, [1.2, 1.2, 1.2], '#7d8288', [0, 0.6, 0]);
  const c = iron ? '#d8a06a' : '#1e1e1e';
  for (const [x, y, z] of [
    [-0.3, 0.9, 0.61],
    [0.25, 0.4, 0.61],
    [0.1, 0.95, 0.61],
    [-0.2, 0.3, 0.61],
    [0.61, 0.7, -0.2],
    [0.61, 0.3, 0.25],
    [-0.61, 0.8, 0.1],
    [-0.61, 0.35, -0.25],
    [0.2, 1.21, 0.1],
    [-0.25, 1.21, -0.3],
  ])
    block(
      flecks,
      [Math.abs(x) > 0.6 ? 0.02 : 0.2, y > 1.2 ? 0.02 : 0.18, Math.abs(z) > 0.6 ? 0.02 : 0.2],
      c,
      [x, y, z],
      false,
    );
  g.add(flecks);
  return { root: g, flecks };
}
/** A tile of farmland with wheat on it. `grow` takes 0 to 1: green shoots, then tall and gold. */
export function crop() {
  const g = new Group();
  const stalks = new Group();
  block(g, [1.5, 0.12, 1.5], '#5b3f26', [0, 0.06, 0]);
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.45;
    const z = (Math.floor(i / 3) - 1) * 0.45;
    block(stalks, [0.1, 1, 0.1], '#7fb24d', [x, 0.5, z], false);
  }
  stalks.position.y = 0.12;
  g.add(stalks);
  const grow = (t: number) => {
    stalks.scale.y = 0.1 + t * 0.6;
    const straw = paint(strawColor(t));
    for (const stalk of stalks.children) if (stalk instanceof Mesh) stalk.material = straw;
  };
  return { root: g, grow };
}
function strawColor(grown: number) {
  if (grown >= 1) return '#d9b44a';
  return grown > 0.6 ? '#a8b84a' : '#7fb24d';
}
