// Sheep, that graze in the fields and run from planes.
import { Object3D, SphereGeometry, type Scene, type Vector3 } from 'three';
import * as land from '../land.ts';
import { Parts } from '../plane/parts.ts';
import { Crowd } from './crowd.ts';
import { FIELDS } from './grounds.ts';
import { angle } from '../../../kit/math.ts';

const round = (r: number) => new SphereGeometry(r, 6, 4);
function sheep() {
  const p = new Parts();
  const wool = '#fff0dc';
  const dark = '#4a3f48';
  p.add(new SphereGeometry(0.5, 9, 6), wool, { y: 0.82, sx: 0.85, sy: 0.85, sz: 1.3 });
  p.add(round(0.3), wool, { y: 1.12, z: -0.46 });
  p.add(round(0.19), dark, { y: 1.06, z: -0.76, sy: 0.95, sz: 1.45, rx: 0.35 });
  for (const s of [-1, 1]) {
    p.box(0.2, 0.05, 0.1, dark, { x: s * 0.22, y: 1.16, z: -0.62 });
    for (const z of [-0.32, 0.36]) p.cyl(0.06, 0.05, 0.55, dark, { x: s * 0.22, y: 0.26, z }, 3);
  }
  return p.build();
}

const [PEN] = FIELDS.filter(f => f.crop === 'sheep');
/** Where they graze: the middle, how far they stray, and how many. */
export const PASTURES: readonly (readonly [x: number, z: number, wide: number, n: number])[] = [
  [PEN.x, PEN.z, 11, 14],
  [100, 181, 7, 6],
  [-112, 360, 5, 5],
  [-140, 118, 6, 5],
];
type Ewe = {
  x: number;
  z: number;
  yaw: number;
  /** Where it is going, and how long until it goes somewhere else. */
  toX: number;
  toZ: number;
  wait: number;
  /** Seconds it goes on running. */
  fear: number;
  step: number;
  size: number;
  /** Which pasture it is in. */
  at: number;
};
/** Used for one after another. */
const at = new Object3D();
export class Sheep {
  private all: Ewe[] = [];
  private crowd: Crowd;
  private random = land.rng(23);
  constructor(scene: Scene) {
    const { random } = this;
    PASTURES.forEach(([, , , many], pasture) => {
      for (let i = 0; i < many; i++) {
        const [x, z] = this.somewhere(pasture);
        this.all.push({
          x,
          z,
          yaw: random() * 6,
          toX: x,
          toZ: z,
          wait: random() * 8,
          fear: 0,
          step: random() * 6,
          size: i % 4 ? 1.25 : 0.85,
          at: pasture,
        });
      }
    });
    this.crowd = new Crowd(scene, sheep(), this.all.length, 1, { craft: true });
  }
  update(dt: number, planes: readonly Vector3[]) {
    this.all.forEach((ewe, i) => {
      this.choose(ewe, planes, dt);
      this.keepIn(ewe, i % 2 ? 0.7 : -0.7);
      const speed = this.walk(ewe, dt);
      const runs = !!speed && ewe.fear > 0;
      const hop = speed ? Math.abs(Math.sin(ewe.step)) * (ewe.fear ? 0.4 : 0.05) : 0;
      at.position.set(ewe.x, land.ground(ewe.x, ewe.z) + hop - 0.03, ewe.z);
      at.rotation.set(runs ? Math.cos(ewe.step * 2) * 0.16 : 0, ewe.yaw, 0, 'YXZ');
      at.scale.setScalar(ewe.size);
      at.updateMatrix();
      this.crowd.mesh.setMatrixAt(i, at.matrix);
    });
    this.crowd.changed();
  }
  private somewhere(pasture: number): [number, number] {
    const [x, z, wide] = PASTURES[pasture];
    const a = this.random() * 6.28;
    const out = Math.sqrt(this.random()) * wide;
    return [x + Math.cos(a) * out, z + Math.sin(a) * out];
  }
  /** Where it goes next: away from planes, or somewhere else to graze once it has waited. */
  private choose(ewe: Ewe, planes: readonly Vector3[], dt: number) {
    const y = land.ground(ewe.x, ewe.z);
    let awayX = 0;
    let awayZ = 0;
    for (const p of planes) {
      const x = ewe.x - p.x;
      const z = ewe.z - p.z;
      const far = Math.hypot(x, z) || 1;
      if (far < 38 && p.y - y < 30) {
        awayX += (x / far) * (1 - far / 45);
        awayZ += (z / far) * (1 - far / 45);
        ewe.fear = 1.6 + ewe.size;
      }
    }
    ewe.fear = Math.max(0, ewe.fear - dt);
    ewe.wait -= dt;
    if (awayX || awayZ) {
      const long = Math.hypot(awayX, awayZ);
      ewe.toX = ewe.x + (awayX / long) * 9;
      ewe.toZ = ewe.z + (awayZ / long) * 9;
      ewe.wait = 3 + this.random() * 4;
    } else if (ewe.wait < 0) {
      [ewe.toX, ewe.toZ] = this.somewhere(ewe.at);
      ewe.wait = 7 + this.random() * 9;
    }
  }
  /** Never out of its pasture, but round the edge of it. */
  private keepIn(ewe: Ewe, round: number) {
    const [x, z, wide] = PASTURES[ewe.at];
    if (Math.hypot(ewe.toX - x, ewe.toZ - z) <= wide) return;
    const a = Math.atan2(ewe.toZ - z, ewe.toX - x) + round;
    ewe.toX = x + Math.cos(a) * wide;
    ewe.toZ = z + Math.sin(a) * wide;
  }
  /** Returns how fast it goes, or 0 once it is there. */
  private walk(ewe: Ewe, dt: number) {
    const x = ewe.toX - ewe.x;
    const z = ewe.toZ - ewe.z;
    if (Math.hypot(x, z) < 0.4) return 0;
    const speed = ewe.fear ? 7.5 : 0.9;
    ewe.yaw += angle(Math.atan2(-x, -z) - ewe.yaw) * Math.min(1, dt * (ewe.fear ? 9 : 2));
    ewe.x -= Math.sin(ewe.yaw) * speed * dt;
    ewe.z -= Math.cos(ewe.yaw) * speed * dt;
    ewe.step += dt * (ewe.fear ? 15 : 5);
    return speed;
  }
  dispose() {
    this.crowd.dispose();
  }
}
