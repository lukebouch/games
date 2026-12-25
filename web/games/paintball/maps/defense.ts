// Attack & Defend uses the same buildings every round. Spawn sides here mean roles,
// regardless of which colour is attacking. All coordinates are in world metres.
import { outline, yawOf, yawTo, type Side } from '../../../engine/kit.ts';
import { groundAt, type Spawn, type World, type Zone } from '../../../engine/world.ts';

export const RAID = 0, GUARD = 1;
type Post = [x: number, z: number, face: Side, y?: number];
type Approach = [x: number, z: number];
type Defense = {
  site: string;
  /** Only where the ordinary hill is outside the building. */
  point?: Zone;
  guards: Post[];
  approaches: Approach[];
};

const sites: Record<string, Defense> = {
  'Old Town': {
    site: 'market tower',
    guards: [[-3, 2, 'w'], [3, -2, 'e'], [-2, -3, 'e'], [2, 3, 'w'], [-2, 0, 's'], [2, 0, 'n'], [0, -2, 'e'], [0, 2, 'w']],
    approaches: [[51.5, -5.5], [33.5, 28.5], [5.5, 43.5], [-25.5, 28.5], [-51.5, 5.5], [-33.5, -28.5], [-5.5, -43.5], [25.5, -28.5]],
  },
  'Fort Paintball': {
    site: 'citadel',
    guards: [[-5, 0, 'w'], [5, 0, 'e'], [0, -4, 'n'], [0, 4, 's'], [-3, -3, 'e'], [3, 3, 'w'], [-2, 2, 'w'], [2, -2, 'e']],
    approaches: [[54.5, -0.5], [39.5, 38.5], [0.5, 54.5], [-38.5, 38.5], [-54.5, 0.5], [-39.5, -38.5], [-0.5, -53.5], [38.5, -38.5]],
  },
  'Mill Creek': {
    site: 'mill roof',
    guards: [[32, -35, 'n'], [32, -30, 'w'], [34, -34, 'w'], [35, -30, 'w'], [38, -35, 'w'], [38, -30, 'w'], [33, -32, 'n'], [37, -32, 's']],
    approaches: [[30.5, 18.5], [18.5, 19.5], [10.5, 17.5], [6.5, -8.5], [-8.5, -23.5], [-15.5, -27.5], [-10.5, -35.5], [-5.5, -48.5]],
  },
  'Castle Creek': {
    site: 'great hall',
    guards: [[-6, 0, 'w'], [6, 0, 'e'], [-4, 1, 'w'], [4, -1, 'e'], [-3, -3, 's'], [3, 3, 'n'], [-1, 3, 'n'], [1, -3, 's'], [-2, -1, 'w'], [2, 1, 'e'], [-2, 1, 'w'], [2, -1, 'e']],
    approaches: [[64.5, -2.5], [56.5, 32.5], [32.5, 56.5], [0.5, 64.5], [-32.5, 56.5], [-57.5, 32.5], [-64.5, 2.5], [-56.5, -32.5], [-32.5, -56.5], [-0.5, -64.5], [32.5, -56.5], [57.5, -32.5]],
  },
  'Lakeside Camp': {
    site: 'regatta lodge',
    point: { x: 0, y: 1.5, z: -11.5, w: 6, d: 5, h: 2.5 },
    guards: [[-4, -12, 'w'], [4, -12, 'e'], [-4, -14, 's'], [4, -14, 's'], [-2, -14, 's'], [2, -14, 's'], [-2, -12, 'w'], [2, -12, 'e'], [-3, -10, 'e'], [3, -10, 'w'], [-1, -10, 's'], [1, -10, 's']],
    approaches: [[55.5, -17.5], [58.5, 22.5], [30.5, 53.5], [49.5, 35.5], [-49.5, 35.5], [-58.5, 22.5], [-55.5, -17.5], [-52.5, -40.5], [-39.5, -63.5], [-22.5, -78.5], [39.5, -63.5], [52.5, -40.5]],
  },
  'Alpine Pass': {
    site: 'hospice yard',
    // The two wings face one another across the pass.
    guards: [[-6, -14, 's'], [6, 14, 'n'], [2, -14, 's'], [-2, 14, 'n'], [-8, -14, 's'], [8, 14, 'n'], [-3.4, -14, 's'], [3.4, 14, 'n'], [-0.8, -14, 's'], [0.8, 14, 'n'], [4, -14, 's'], [-4, 14, 'n']],
    approaches: [[60.5, -0.5], [52.5, 30.5], [31.5, 51.5], [-26.5, 63.5], [-30.5, 52.5], [-52.5, 30.5], [-60.5, 0.5], [-52.5, -30.5], [-31.5, -51.5], [26.5, -63.5], [30.5, -52.5], [52.5, -30.5]],
  },
  'Harbour Town': {
    site: 'lighthouse',
    point: { x: 1, y: 0.5, z: 0, w: 4, d: 5, h: 2.5 },
    guards: [[0, -2, 'n'], [0, 2, 's'], [-2, -2, 'e'], [-2, 2, 'e'], [2, -2, 'w'], [2, 2, 'w'], [0, 0, 'n'], [2, 0, 's'], [0, 2, 's', 3.5], [0, -2, 'n', 3.5], [-2, -2, 'e', 3.5], [2, 2, 'w', 3.5]],
    approaches: [[60.5, 31.5], [54.5, 37.5], [34.5, 58.5], [9.5, 65.5], [-31.5, 56.5], [-56.5, 33.5], [-63.5, 25.5], [-56.5, -33.5], [-31.5, -56.5], [9.5, -65.5], [34.5, -58.5], [59.5, -32.5]],
  },
  'Pirate Cove': {
    site: 'wreck',
    guards: [[-4, 0, 'w'], [4, 0, 'e'], [-5, -6, 'n'], [5, 6, 's'], [-4, 6, 's'], [4, -6, 'n'], [-2, -3, 's'], [2, 3, 'n']],
    approaches: [[51.5, -4.5], [32.5, 36.5], [4.5, 50.5], [-36.5, 38.5], [-51.5, -4.5], [-37.5, -33.5], [-0.5, -49.5], [37.5, -33.5]],
  },
  'Adventure Island': {
    site: 'haunted mansion',
    point: { x: -48, y: 0, z: 53, w: 8, d: 6, h: 2.5 },
    guards: [[-54, 49, 'n'], [-42, 57, 's'], [-51, 49, 'n'], [-45, 57, 's'], [-48, 49, 'n'], [-48, 57, 's'], [-45, 49, 'n'], [-51, 57, 's'], [-42, 49, 'n'], [-54, 57, 's'], [-52, 53, 'e'], [-44, 53, 'w']],
    approaches: [[-100.5, 61.5], [-100.5, 41.5], [-94.5, 22.5], [-79.5, 9.5], [-65.5, -0.5], [-34.5, -0.5], [-20.5, 6.5], [-8.5, 20.5], [2.5, 33.5], [5.5, 55.5], [1.5, 73.5], [-13.5, 89.5]],
  },
  'Lantern Express': {
    site: 'clock pavilion',
    guards: [[-8, -3, 'w'], [8, 3, 'e'], [-8, 3, 'w'], [8, -3, 'e'], [-4, -2, 'w'], [4, 2, 'e'], [4, -2, 'e'], [-4, 2, 'w'], [-2, -5, 'n'], [2, 5, 's'], [2, -5, 'n'], [-2, 5, 's']],
    approaches: [[62.5, -0.5], [57.5, 30.5], [31.5, 54.5], [3.5, 60.5], [-31.5, 54.5], [-57.5, 30.5], [-62.5, 0.5], [-54.5, -30.5], [-31.5, -54.5], [10.5, -61.5], [31.5, -54.5], [54.5, -30.5]],
  },
  'Gold Rush Gulch': {
    site: 'saloon',
    point: { x: -20.5, y: 0, z: -13, w: 7, d: 4, h: 2.5 },
    guards: [[-24, -15, 'e'], [-17, -15, 'n'], [-24, -10, 'e'], [-17, -10, 'n'], [-21, -9, 's'], [-20, -14, 's'], [-23, -13, 'e'], [-17, -12, 'e']],
    approaches: [[29.5, -13.5], [16.5, 25.5], [-20.5, 37.5], [-57.5, 23.5], [-72.5, -12.5], [-57.5, -49.5], [-20.5, -67.5], [22.5, -37.5]],
  },
};

export const defenseAt = (name: string): Defense | undefined => sites[name];

const fields = new WeakMap<World, World>();
export function defenseField(w: World): World {
  const site = defenseAt(w.name);
  if (!site) return w;
  const cached = fields.get(w);
  if (cached) return cached;
  const zone = site.point ?? w.zone;
  const spawns: Spawn[] = [
    ...site.guards.map<Spawn>(([x, z, face, y = zone.y]) => ({ x, y, z, side: GUARD, yaw: yawOf(face) })),
    ...site.approaches.map<Spawn>(([x, z]) => ({ x, y: groundAt(w, x, z), z, side: RAID, yaw: yawTo(x, z, zone.x, zone.z) })),
  ];
  const field = { ...w, zone, spawns, bases: [], scattered: [] };
  if (site.point) {
    // Only decorations move, preserving box ids and the collision grid.
    const lines = outline(zone);
    let i = 0;
    field.boxes = w.boxes.map(b => b.outline ? lines[i++] : b);
    field.flags = w.flags.map(f => f.hill ? { ...f, x: zone.x, y: zone.y, z: zone.z } : f);
  }
  fields.set(w, field);
  return field;
}
