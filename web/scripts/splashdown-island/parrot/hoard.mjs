// What has to be looked for on Parrot Keys: chests, and places to have found. Heights are of the floor, or null for the
// ground there.
import { ofShell } from './plan.mjs';

const [jawX, jawZ] = ofShell(54, 1).map(Math.round);
const [shellX, shellZ] = ofShell(-5, 3).map(Math.round);
const CHESTS = [
  ['gilded', -166, 51, -127, 1],
  ['wood', -166, 22, -129, 1],
  ['wood', -190.2, 8.3, -101.2],
  ['gilded', -31, 27, -154],
  ['wood', -7, 13, -177],
  ['wood', 42, 15, -147, 1],
  ['gilded', 113, 12, -155],
  ['wood', 187, 14.06, -167],
  ['wood', 186, 36, -7, 1],
  ['wood', 129, 7, 116, 1],
  ['gilded', shellX, 2.5, shellZ],
  ['wood', jawX, 2, jawZ, 1],
  ['wood', -210.5, 8.5, 118, 1],
  ['wood', -165, null, 2, 1],
  ['wood', -154, 2.5, 12, 2],
  ['gilded', -151, null, 201],
  ['wood', 97, null, -19],
  ['wood', 33, null, 191, 2],
  ['wood', 201, null, 139, 3],
  ['wood', 101, null, 22],
  ['wood', 100, null, -169, 2],
  ['wood', 227, null, 9, 3],
  // On the bed of the sea.
  ['wood', 60, null, 4, 0],
  ['wood', -205, null, -70, 1],
  ['wood', -84, null, -83, 0],
];
export const SECRETS = [
  { n: 1, name: 'Polly’s Crown', x: -162, y: 51, z: -126 },
  { n: 2, name: 'Behind the Falls', x: 108, y: 12, z: -153 },
  { n: 3, name: 'Over the Moon', x: 189, y: 36, z: -6 },
  { n: 4, name: 'Heart of the Turtle', x: -81, y: 2.5, z: 129 },
  { n: 5, name: 'The Hidden Beach', x: -177, y: null, z: 12 },
  { n: 6, name: 'Milk Bath', x: -179, y: 13.5, z: 122 },
  { n: 7, name: 'Bird’s-Eye View', x: -33, y: 27, z: -151 },
  { n: 8, name: 'Bones in the Deep', x: -214, y: null, z: -54 },
];
export function hide({ P, floorAt }) {
  for (const [look, x, y, z, turn = 0] of CHESTS)
    P('pirate-chest', x, z, { y: y ?? floorAt(x, z), turn, set: { look } });
  P('treasure-heap', -148, 206, { set: { r: 2.5, seed: 5 } });
  P('treasure-heap', 109, -157, { y: 12, set: { r: 1.5, seed: 8 } });
  return SECRETS.map(s => {
    const y = s.y ?? floorAt(s.x, s.z);
    P('mark', s.x, s.z, { y, set: { kind: 'secret', n: s.n } });
    return { ...s, y };
  });
}
