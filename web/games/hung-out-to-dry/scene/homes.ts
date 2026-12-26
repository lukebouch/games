// The five kinds of house in the village.
import { Matrix4 } from 'three';
import type { House as Home } from '../land.ts';
import { DARK, FRONT, BACK, House, SLATE, TIMBER, TRIM, endOf, sideOf, type Building } from './house.ts';
import { DYED } from './crowd.ts';

const TILE = '#7d4038';
const TURF = '#74893c';

/** Two floors under the roof, a porch at the side. */
function family() {
  const house = new House();
  house.shell({ wide: 6, long: 8, eave: 4.9, ridge: 8.6, roof: SLATE });
  for (const z of [-4, 4]) {
    for (const x of [-1.6, 1.6]) house.sash(x, 3.3, z, endOf(z));
    house.sash(0, 6.1, z, endOf(z), 0.8, 1.05);
  }
  for (const x of [-3, 3]) {
    for (const z of [-2.5, 2.3]) house.sash(x, 3.3, z, sideOf(x));
  }
  house.door(3, 0, Math.PI / 2);
  house.porch(3, 0, Math.PI / 2, SLATE);
  house.chimney(-0.5, 1.4, 9.3, 7);
  return house.finished();
}
/** A merchant's, tall and narrow, with a beam to hoist goods in by. */
function merchant() {
  const house = new House();
  house.shell({ wide: 5.4, long: 7.8, eave: 6.1, ridge: 9, roof: TILE, over: 0.45 });
  for (const y of [2.9, 5.2]) {
    for (const x of [-1.5, 1.5]) {
      for (const z of [-3.9, 3.9]) house.sash(x, y, z, endOf(z));
    }
    for (const x of [-2.7, 2.7]) {
      for (const z of [-2.3, 0, 2.3]) {
        if (y > 3 || z) house.sash(x, y, z, sideOf(x), 0.85);
      }
    }
  }
  house.door(0, -3.9, FRONT, '#b8862f');
  house.door(2.7, 0, Math.PI / 2, '#5b4a7a');
  house.box(1.1, 1.3, 0.12, TIMBER, { y: 7.3, z: -3.95 });
  house.box(0.2, 0.22, 1.7, TIMBER, { y: 8.25, z: -4.5 });
  house.box(0.05, 1.1, 0.05, DARK, { y: 7.6, z: -5.2 });
  house.chimney(1.1, 1.9, 9.5, 6.6);
  return house.finished();
}
/** Broad side on, with a gable in the middle of its front. */
function broadside() {
  const house = new House();
  const turned = new Matrix4().makeRotationY(Math.PI / 2);
  const wing = new Matrix4().makeTranslation(0, 0, -1.7);
  house.shell({ wide: 5, long: 8.2, eave: 4.5, ridge: 7.7, roof: SLATE, at: turned });
  house.shell({ wide: 3.4, long: 3, eave: 5, ridge: 7.45, roof: SLATE, at: wing, over: 0.4, wing: true });
  for (const x of [-2.9, 2.9]) house.sash(x, 3, -2.5, FRONT);
  for (const x of [-2.7, 0, 2.7]) house.sash(x, 3, 2.5, BACK);
  for (const x of [-4.1, 4.1]) {
    for (const z of [-1.2, 1.2]) house.sash(x, 3, z, sideOf(x));
    house.sash(x, 5.7, 0, sideOf(x), 0.8, 1);
  }
  house.sash(0, 5.3, -3.2, FRONT, 0.9, 1.1);
  house.door(0, -3.2, FRONT, '#4b7fa0');
  house.chimney(-2.2, 0.5, 8.7, 6.4);
  house.chimney(2.5, 0.5, 8.7, 6.4);
  return house.finished();
}
/** A barn with turf on its roof and a cross on its doors. */
function barn() {
  const house = new House();
  house.shell({ wide: 6.6, long: 8.6, eave: 3.9, ridge: 7.9, roof: TURF, over: 0.6 });
  for (const z of [-4.3, 4.3]) {
    const k = Math.sign(z);
    const turn = endOf(z);
    house.box(3.3, 2.7, 0.12, TRIM, { y: 2.65, z: z + k * 0.03 });
    house.box(3, 2.45, 0.12, TIMBER, { y: 2.6, z: z + k * 0.08 });
    for (const x of [-0.75, 0.75]) {
      for (const s of [-1, 1]) house.box(2.65, 0.16, 0.06, TRIM, { x, y: 2.6, z: z + k * 0.16, rz: s * 1.02 });
    }
    house.box(0.14, 2.45, 0.08, TRIM, { y: 2.6, z: z + k * 0.17 });
    house.sash(0, 5.4, z, turn, 0.9, 0.9);
  }
  for (const x of [-3.3, 3.3]) {
    for (const z of [-2.4, 0, 2.4]) house.sash(x, 2.9, z, sideOf(x), 0.8, 0.8);
  }
  return house.finished();
}
/** A cabin with a lean-to, a turf roof, and wood for the winter. */
function cabin() {
  const house = new House();
  house.shell({ wide: 5.4, long: 6.8, eave: 4, ridge: 7.4, roof: TURF });
  house.box(2, 3.4, 4.6, DYED, { x: 3.4, y: 1.9, z: 0.6 });
  house.box(2.7, 0.2, 5.2, TURF, { x: 3.6, y: 3.85, z: 0.6, rz: -0.28 });
  for (const x of [-1.4, 1.4]) house.sash(x, 3.1, -3.4, FRONT);
  house.sash(0, 5.4, -3.4, FRONT, 0.7, 0.8);
  house.sash(0, 3.1, 3.4, BACK);
  house.sash(-2.7, 3, -1.6, -Math.PI / 2);
  house.door(-2.7, 0.9, -Math.PI / 2, '#a04434');
  house.chimney(0.4, 1.5, 8.5, 6);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++)
      house.cyl(
        0.2,
        0.2,
        0.9,
        j % 2 ? '#c79a62' : TIMBER,
        { x: 4.75, y: 1.3 + i * 0.36, z: -0.8 + j * 0.42, rz: Math.PI / 2 },
        5,
      );
  }
  return house.finished();
}
/** `flue` is where its smoke comes out, if anyone lives in it. */
type Kind = { make: () => Building; flue: readonly [number, number, number] | null };
const KINDS: readonly Kind[] = [
  { make: family, flue: [-0.5, 10, 1.4] },
  { make: merchant, flue: [1.1, 10.2, 1.9] },
  { make: broadside, flue: [-2.2, 9.4, 0.5] },
  { make: barn, flue: null },
  { make: cabin, flue: [0.4, 9.2, 1.5] },
];
const [FAMILY, MERCHANT, BROADSIDE, BARN, CABIN] = KINDS.keys();
const LIVED_IN = [FAMILY, BROADSIDE, CABIN, FAMILY, BROADSIDE];
export const homes = () => KINDS.map(kind => kind.make());
/** Which of its kinds a house is. Barns are up the hill, and merchants by the water. */
export function kindOf(home: Home) {
  if (home.y > 16 && home.kind % 3 === 0) return BARN;
  if (home.y < 9 && home.kind % 3 === 1) return MERCHANT;
  return LIVED_IN[home.kind % 5];
}
/** Where chimneys end that have a fire going, which is about one in five. */
export const flues = (all: readonly Home[]) =>
  all.flatMap(home => {
    const { flue } = KINDS[kindOf(home)];
    if (!flue || home.kind % 5 !== 1) return [];
    const [x, y, z] = flue;
    const s = Math.sin(home.yaw);
    const c = Math.cos(home.yaw);
    return [[home.x + x * c + z * s, home.y + y, home.z - x * s + z * c] as const];
  });
