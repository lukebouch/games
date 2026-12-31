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
  'Blast Off': {
    site: 'launch console',
    // Aim past the tankers or along the upper walk. The direct route goes through the trench.
    flank: ({ x, z }) => (z < 26 ? undefined : x < 0 ? { x: -21, y: 0, z: -3 } : { x: 19, y: 5, z: -11 }),
    guards: [
      [-6.5, -1, 's'],
      [6.5, -1, 's'],
      [-15.5, -8, 's'],
      [17.5, -11, 's', 5],
      [-8.5, -18.5, 's'],
      [8.5, -18.5, 'e'],
      [-3.5, -17.8, 's'],
      [3.5, -17.8, 's'],
    ],
    approaches: [
      [-27, 44],
      [-20, 44],
      [-8, 48],
      [-3, 48],
      [3, 48],
      [8, 48],
      [19, 43],
      [24, 43],
    ],
    returns: [
      [-17, -36],
      [-14, -36],
      [-11, -36],
      [-8, -38],
      [8, -38],
      [11, -36],
      [14, -36],
      [17, -36],
    ],
  },
  'Deep Freeze': {
    site: 'ship’s wheel',
    // Send the two wings to the head of each gangway. Below decks the crew can pick the nearer hatch.
    flank: ({ x, z }) => (z < 16 ? undefined : { x: x < 0 ? -22 : 25, y: 6, z: -8 }),
    guards: [
      [-13, -9, 's'],
      [12, -9, 's'],
      [-4, -9, 's'],
      [7.5, -9, 's'],
      [-8, -18, 'w'],
      [8, -18, 's'],
      [-4, -24.5, 's'],
      [4, -24.5, 's'],
    ],
    approaches: [
      [-39, 34],
      [-27, 36],
      [-17, 48],
      [-4, 48],
      [4, 48],
      [17, 48],
      [28, 36],
      [38, 36],
    ],
    returns: [
      [-14, -44],
      [-11, -45],
      [-8, -46],
      [-5, -46],
      [-2, -46],
      [2, -46],
      [5, -46],
      [8, -46],
      [11, -45],
      [14, -44],
    ],
  },
  'Gumball Grove': {
    site: 'gumball machine',
    flank: ({ x, z }) => (z < 16 ? undefined : x < 0 ? { x: -17, y: 4, z: 6 } : { x: 19, y: -3, z: 6 }),
    guards: [
      [-6, -8.3, 's'],
      [6, -8.3, 's'],
      [-2, -14, 's'],
      [2, -14, 's'],
      [-11, -16, 'w'],
      [11, -16, 'e'],
      [-6, -22, 's'],
      [6, -22, 's'],
    ],
    approaches: [
      [-31, 45],
      [-25, 40],
      [-13, 43],
      [-3, 44],
      [3, 44],
      [13, 43],
      [25, 40],
      [31, 45],
    ],
    returns: [
      [-14, -37],
      [-11, -37],
      [-8, -39],
      [-5, -40],
      [5, -40],
      [8, -39],
      [11, -37],
      [14, -37],
    ],
  },
  Soundcheck: {
    site: 'main stage',
    // Go round the outside of the mixing tower before cutting in through a wing.
    flank: ({ x, z }) => (z < 16 ? undefined : x < -5 ? { x: -22, y: 0, z: -5 } : { x: 16, y: 0, z: -7 }),
    guards: [
      [-10.5, -5, 's'],
      [0.5, -5, 's'],
      [-12, -9, 'w'],
      [2, -10, 'e'],
      [-11.6, -21, 'w'],
      [2, -20, 'e'],
      [-8, -24, 's'],
      [-2, -24, 's'],
    ],
    approaches: [
      [-30, 42],
      [-27, 39],
      [-21.5, 39],
      [-7, 42],
      [-3, 42],
      [10, 39],
      [19, 39],
      [26, 39],
    ],
    returns: [
      [-21.5, -39],
      [-19, -39],
      [-16.5, -39],
      [-14, -39],
      [4, -39],
      [6.5, -39],
      [9, -39],
      [11.5, -39],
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
