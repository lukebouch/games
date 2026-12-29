// Attack & Defend uses the same buildings every round. Spawn sides here mean roles,
// regardless of which colour is attacking. All coordinates are in world metres.
import { yawOf, yawTo, type Side } from '../../../engine/kit.ts';
import { groundAt, type Spawn, type World } from '../../../engine/world.ts';

export const RAID = 0;
export const GUARD = 1;
export const REINFORCEMENT = -1;
type Post = [x: number, z: number, face: Side, y?: number];
type Approach = [x: number, z: number];
type Defense = {
  site: string;
  guards: Post[];
  approaches: Approach[];
  returns: Approach[];
  /** A waypoint for a robot already planning to flank the point. */
  flank?: (from: { x: number; z: number }) => { x: number; y: number; z: number } | undefined;
};

const sites: Record<string, Defense> = {
  'Dragon’s Keep': {
    site: 'dragon egg',
    guards: [
      [-4.75, -4, 's', 8],
      [4.75, -4, 's', 8],
      [-2.5, -4, 's'],
      [2.5, -4, 's'],
      [-8, -13, 's'],
      [8, -13, 's'],
      [-7.5, -24, 's'],
      [7.5, -24, 's'],
    ],
    approaches: [
      [-18, 29],
      [-15, 29],
      [-14, 46],
      [-2, 48],
      [2, 48],
      [14, 46],
      [31, 42],
      [34, 42],
    ],
    returns: [
      [-17, -45],
      [-13, -45],
      [-10, -45],
      [-4, -49],
      [-1.5, -49],
      [1.5, -49],
      [4, -49],
      [10, -45],
      [13, -45],
      [17, -45],
    ],
  },
  'Operation Sandcastle': {
    site: 'sand throne',
    // Once across the beach, stick to the usual local pathfinding.
    flank: ({ x, z }) => (z < 35 ? undefined : x < 0 ? { x: -31, y: 0.08, z: 12 } : { x: 32, y: -4, z: 4 }),
    guards: [
      [-4.5, -1, 's', 7.5],
      [4.5, -1, 's', 7.5],
      [-12.5, -1.25, 's', 11],
      [12.5, -1.25, 's', 11],
      [-9, -12, 'w'],
      [8, -11, 'e'],
      [-5, -20, 's'],
      [5, -20, 's'],
    ],
    approaches: [
      [-37, 55.5],
      [-24, 55.5],
      [-16, 55.5],
      [-4, 55.5],
      [4, 55.5],
      [16, 55.5],
      [24, 55.5],
      [37, 55.5],
    ],
    returns: [
      [-25, -24],
      [-25, -21],
      [-26, -27],
      [25, -24],
      [25, -21],
      [26, -27],
      [-7, -38],
      [-3, -39],
      [3, -39],
      [7, -38],
    ],
  },
};

export const defenseAt = (name: string): Defense | undefined => sites[name];

/** A siege level has one fixed objective. Lay out its posts once, when building the field. */
export function placeSides(w: World, site: Defense) {
  const { zone } = w;
  const facingPoint = ([x, z]: Approach) => ({ x, y: groundAt(w, x, z), z, yaw: yawTo(x, z, zone.x, zone.z) });
  w.spawns = [
    ...site.guards.map<Spawn>(([x, z, face, y = zone.y]) => ({ x, y, z, side: GUARD, yaw: yawOf(face) })),
    ...site.approaches.map<Spawn>(a => ({ ...facingPoint(a), side: RAID })),
  ];
  w.scattered = site.returns.map(facingPoint);
}
