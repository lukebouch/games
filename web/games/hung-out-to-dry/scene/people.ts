// People, who turn to any plane that comes by and wave.
import { BufferAttribute, Object3D, SphereGeometry, type Scene, type Vector3 } from 'three';
import * as land from '../land.ts';
import { Parts, V } from '../plane/parts.ts';
import { Crowd, DYED } from './crowd.ts';
import { angle } from '../../../kit/math.ts';

const SKIN = '#d9a07c';
const round = (r: number) => new SphereGeometry(r, 6, 4);
/** `arm` marks the one that waves. */
function person() {
  const p = new Parts();
  const arm = (side: number) => {
    p.pole(V(side * 0.2, 1.38, 0), V(side * 0.36, 0.85, -0.05), 0.065, DYED, 4);
    p.ball(0.08, SKIN, { x: side * 0.38, y: 0.78, z: -0.05 }, 0);
  };
  arm(1);
  const waves = p.count;
  for (const side of [-1, 1]) p.cyl(0.09, 0.08, 0.7, '#3c3846', { x: side * 0.11, y: 0.35 }, 4);
  arm(-1);
  p.cyl(0.17, 0.3, 0.85, DYED, { y: 1.02 }, 7);
  p.add(round(0.17), SKIN, { y: 1.62 });
  p.add(round(0.185), '#5b3a26', { y: 1.68, z: 0.04, sy: 0.9 });
  const marks = Float32Array.from({ length: p.count }, (_, i) => +(i < waves));
  return p.build().setAttribute('arm', new BufferAttribute(marks, 1));
}
const COATS = ['#c8402f', '#3f7fae', '#e0a02c', '#4f8f6c', '#7d5a8f', '#fff0d2', '#a8506a'];
/** They wave at a plane this near, and bounce for one this near. */
const SEEN = 75;
const CLOSE = 40;
/** `rest` is the way they face when there is no plane, and `up` how far their arm is. */
type Person = { x: number; y: number; z: number; yaw: number; rest: number; up: number; size: number };
export type Stand = readonly [x: number, y: number, z: number, yaw: number];
/** Used for one after another. */
const at = new Object3D();
export class People {
  private all: Person[];
  private crowd: Crowd;
  constructor(scene: Scene, places: readonly Stand[]) {
    const random = land.rng(57);
    this.all = places.map(([x, y, z, yaw], i) => {
      const child = i % 5 === 4;
      return { x, y, z, yaw, rest: yaw, up: 0, size: child ? 0.85 : 1.2 + random() * 0.12 };
    });
    this.crowd = new Crowd(
      scene,
      person(),
      this.all.length,
      2,
      {
        craft: true,
        head: 'attribute float arm;',
        vertex:
          'if (arm > .5) { float a = own.y * (2.35 + sin(own.x) * .42), c = cos(a), s = sin(a); vec2 q = position.xy - vec2(.2, 1.38); transformed.xy = vec2(.2, 1.38) + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }',
      },
      COATS,
    );
  }
  update(time: number, dt: number, planes: readonly Vector3[]) {
    const quick = Math.min(1, dt * 4);
    this.all.forEach((p, i) => {
      let near = SEEN;
      let to = p.rest;
      for (const plane of planes) {
        const far = Math.hypot(plane.x - p.x, plane.y - p.y, plane.z - p.z);
        if (far < near) {
          near = far;
          to = Math.atan2(p.x - plane.x, p.z - plane.z);
        }
      }
      p.up += (+(near < SEEN) - p.up) * quick;
      p.yaw += angle(to - p.yaw) * quick;
      const bounce = near < CLOSE ? Math.abs(Math.sin(time * 6 + i)) * 0.22 * p.up : 0;
      at.position.set(p.x, p.y + bounce, p.z);
      at.rotation.set(0, p.yaw, 0, 'YXZ');
      at.scale.setScalar(p.size);
      at.updateMatrix();
      this.crowd.mesh.setMatrixAt(i, at.matrix);
      this.crowd.own.setXY(i, time * 9 + i * 1.7, p.up);
    });
    this.crowd.changed();
  }
  dispose() {
    this.crowd.dispose();
  }
}
