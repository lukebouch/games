// Out past the gate: grass, a short road between fences, and the town: streets, shops, houses and the getaway car.
import { Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, type Object3D } from 'three';
import { block } from './blocks.ts';
import { placeOf } from './furniture.ts';
import { BUILDINGS, CAR, OUT, TOP, TOWN, W } from './level.ts';
import { sign } from './signs.ts';

const TARMAC = '#55595e';
const LAMPLIGHT = '#fff8c0';
const GLASS = '#bfe3f5';
const STREETS = [
  [4.4, -15, 57.6, -11],
  [22, TOP + 0.4, 26, -15],
  [33, TOP + 0.4, 37, -15],
  [4.4, -34, 57.6, -30],
  [4.4, TOP + 0.4, 57.6, -58],
];
const STREET_LAMPS = [
  [20, -12],
  [40, -12],
  [24, -32],
  [44, -32],
  [24, -56],
  [44, -56],
];

export function buildTown(root: Object3D) {
  ground(root);
  welcome(root);
  for (const q of BUILDINGS) building(root, q);
  car(root);
  const highway = sign('HIGHWAY ←', '#2f7a4a', 2.6);
  highway.position.set(7, 2.4, TOP + 6);
  highway.rotation.y = Math.PI / 2;
  root.add(highway);
  block(root, [0.15, 2.2, 0.15], '#666', [7, 1.1, TOP + 6]);
  for (const [x, z] of STREET_LAMPS) {
    block(root, [0.15, 3.4, 0.15], '#3a3e44', [x, 1.7, z]);
    block(root, [0.6, 0.15, 0.3], LAMPLIGHT, [x, 3.4, z]);
  }
}

function ground(root: Object3D) {
  const flat = (w: number, d: number, color: string, [x, y, z]: [number, number, number]) => {
    const m = new Mesh(new PlaneGeometry(w, d), new MeshLambertMaterial({ color }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    root.add(m);
  };
  flat(W + 120, -TOP + 60, '#6f9a4c', [W / 2, -0.03, TOP / 2 - 10]);
  flat(4.6, -TOWN, TARMAC, [OUT.x, -0.01, TOWN / 2]);
  flat(53.2, TOWN - TOP - 0.4, '#8a8d91', [31, -0.02, (TOWN + TOP) / 2]);
  for (const [x0, y0, x1, y1] of STREETS) {
    const { x, z, w, d } = placeOf({ x0, y0, x1, y1 });
    flat(w, d, TARMAC, [x, -0.01, z]);
  }
  for (let z = -2; z > TOWN; z -= 3) {
    const dash = new Mesh(new PlaneGeometry(0.25, 1.5), new MeshBasicMaterial({ color: '#f2c230' }));
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(OUT.x, 0, z);
    root.add(dash);
  }
}
/** A sign over the road, to be read from both sides. */
function welcome(root: Object3D) {
  const front = sign('WELCOME TO TOWN', '#2f7a4a', 3.4);
  front.position.set(OUT.x, 2.6, TOWN - 0.5);
  front.rotation.y = Math.PI;
  root.add(front);
  const back = front.clone();
  back.rotation.y = 0;
  back.position.z = TOWN + 0.1;
  root.add(back);
}
/** The roof, door, windows and sign of a building, whose walls are among the BOXES. */
function building(root: Object3D, q: (typeof BUILDINGS)[number]) {
  const { x, z, w, d } = placeOf(q);
  for (let i = 0; i < 3; i++) {
    const size = [w + 0.8 - i * (w / 3.2), 0.5, d + 0.8 - i * (d / 3.2)] as const;
    block(root, size, i % 2 ? '#5a3a2a' : '#7a4a32', [x, 3.45 + i * 0.5, z]);
  }
  block(root, [1.4, 2.2, 0.06], '#5b3f26', [x, 1.1, q.y1 + 0.03]);
  for (const wx of [q.x0 + w * 0.22, q.x1 - w * 0.22]) block(root, [1.2, 1, 0.05], GLASS, [wx, 1.7, q.y1 + 0.03]);
  if (!q.name) return;
  const name = sign(q.name, q.color, 3);
  name.position.set(x, 2.75, q.y1 + 0.05);
  root.add(name);
}
/** The getaway car: red, by the highway sign. */
function car(root: Object3D) {
  const { x, z, w, d } = placeOf(CAR);
  block(root, [w, 0.7, d], '#c8302a', [x, 0.6, z]);
  block(root, [w * 0.55, 0.6, d * 0.92], '#a82a24', [x + 0.2, 1.25, z]);
  block(root, [w * 0.5, 0.45, d * 0.94], GLASS, [x + 0.2, 1.25, z]);
  for (const wheel of [CAR.x0 + 0.9, CAR.x1 - 0.9]) {
    for (const side of [CAR.y0 + 0.05, CAR.y1 - 0.05]) block(root, [0.8, 0.8, 0.3], '#1e1e1e', [wheel, 0.4, side]);
  }
  for (const side of [CAR.y0 + 0.4, CAR.y1 - 0.4])
    block(root, [0.08, 0.2, 0.4], LAMPLIGHT, [CAR.x0 - 0.02, 0.75, side]);
}
