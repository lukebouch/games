// What everything in the prison is built out of: blocks, all one shape, in shared colors.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, type Object3D } from 'three';

type Triple = readonly [x: number, y: number, z: number];

const CUBE = new BoxGeometry(1, 1, 1);
const paints = new Map<string, MeshLambertMaterial>();
export function paint(color: string) {
  let m = paints.get(color);
  if (!m) paints.set(color, (m = new MeshLambertMaterial({ color })));
  return m;
}
/** What someone who was just hit is shown in. */
export const HURT = new MeshBasicMaterial({ color: '#ff3b2f' });
const RING = new RingGeometry(0.5, 0.64, 24);
const rings = new Map<string, MeshBasicMaterial>();
/** Whose color it is, on the floor round them. Figures are made anew for whatever they hold, so they share these. */
export function ring(color: string) {
  let m = rings.get(color);
  if (!m) rings.set(color, (m = new MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false })));
  const r = new Mesh(RING, m);
  r.rotation.x = -Math.PI / 2;
  r.position.y = 0.03;
  return r;
}
/** Lets go of what every match shares, which the next one makes again. */
export function release() {
  for (const x of [CUBE, RING, HURT, ...paints.values(), ...rings.values()]) x.dispose();
}

/** A block so wide, tall and deep, with its middle at a place in `parent`. */
export function block(parent: Object3D, size: Triple, color: string, [x, y, z]: Triple, shadow = true) {
  const m = new Mesh(CUBE, paint(color));
  m.scale.set(...size);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function group(parent: Object3D, [x, y, z]: Triple = [0, 0, 0]) {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
