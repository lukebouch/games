// Puffs of smoke that curl away, until only a curl is left of each.
import {
  DoubleSide,
  IcosahedronGeometry,
  Vector3,
  type InstancedBufferAttribute,
  type InstancedMesh,
  type Object3D,
  type Scene,
} from 'three';
import { rng } from '../land.ts';
import { liveEach, many } from '../scene/many.ts';
import { painted } from '../scene/paint.ts';
import { Pool, clearOf } from './specks.ts';
import { clamp } from '../../../kit/math.ts';

const MOST = 110;

/** A heap of balls as one lumpy skin. */
function lump() {
  const luck = rng(12);
  const balls = Array.from({ length: 9 }, (_, i) => {
    const round = i * 2.4;
    const y = 1 - (i + 0.5) / 4.5;
    const wide = Math.sqrt(1 - y * y);
    const out = 0.46 + luck() * 0.12;
    const middle = new Vector3(Math.cos(round) * wide * out, y * out, Math.sin(round) * wide * out);
    return { middle, r: 0.42 + luck() * 0.16 };
  });
  const shape = new IcosahedronGeometry(1, 4);
  const { position, normal } = shape.attributes;
  const way = new Vector3();
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    // As far out this way as any of the balls reaches.
    way.fromBufferAttribute(position, i).normalize();
    let far = 0;
    let of = balls[0];
    for (const ball of balls) {
      const along = way.dot(ball.middle);
      const q = ball.r * ball.r - ball.middle.lengthSq() + along * along;
      if (q > 0 && along + Math.sqrt(q) > far) {
        far = along + Math.sqrt(q);
        of = ball;
      }
    }
    at.copy(way).multiplyScalar(far);
    position.setXYZ(i, at.x, at.y, at.z);
    at.sub(of.middle).normalize();
    normal.setXYZ(i, at.x, at.y, at.z);
  }
  shape.deleteAttribute('uv');
  return shape;
}
/** It is eaten away from one side. */
const paint = () =>
  painted({
    craft: true,
    side: DoubleSide,
    head: 'attribute vec2 gone; varying vec3 vP; varying vec2 vGone;',
    vertex: 'vP = position; vGone = gone;',
    pixel: 'varying vec3 vP; varying vec2 vGone;',
    tint: `if (vGone.x > 0. && distance(vP, vec3(.5, .62, .6) * (2.05 - vGone.x * 1.3)) < .82 + vGone.x * 1.16 + .09 \
* sin(vP.x * 9. + vGone.y) * sin(vP.y * 8. - vGone.y) * sin(vP.z * 9.)) discard; \
if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.72, .62, .78);`,
  });

export class Smoke {
  readonly pool = new Pool(MOST);
  readonly mesh: InstancedMesh;
  private gone: InstancedBufferAttribute;
  private put: Object3D;
  /** `put` is for working out where each goes. */
  constructor(scene: Scene, put: Object3D) {
    this.put = put;
    this.mesh = many(scene, lump(), paint(), MOST);
    this.gone = liveEach(MOST, 2);
    this.mesh.geometry.setAttribute('gone', this.gone);
  }
  update(dt: number, cam: Vector3) {
    const { pool, mesh, gone, put } = this;
    const hold = Math.exp(-3.2 * dt);
    let n = 0;
    for (let i = pool.n - 1; i >= 0; i--) {
      const puff = pool.all[i];
      if ((puff.age += dt) >= puff.life) {
        pool.drop(i);
        continue;
      }
      puff.vx *= hold;
      puff.vy = puff.vy * hold + 2.2 * dt;
      puff.vz *= hold;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.z += puff.vz * dt;
      const { size, age, seed } = puff;
      const done = age / puff.life;
      const clear = clearOf(cam, puff, size * 0.5);
      if (clear <= 0) continue;
      // Out fast, then slower, then only what is left of it.
      const grown = 0.3 + 0.7 * (1 - (1 - Math.min(1, done * 2.2)) ** 3);
      const scale = size * grown * (1 - (0.35 * Math.max(0, done - 0.6)) / 0.4) * clear;
      put.position.set(puff.x, puff.y, puff.z);
      put.rotation.set(seed, seed * 2.3 + age * 1.1, age * 0.7 * Math.sign(seed - 3.1));
      put.scale.setScalar(scale);
      put.updateMatrix();
      mesh.setMatrixAt(n, put.matrix);
      mesh.setColorAt(n, puff.color);
      gone.setXY(n++, clamp((done - 0.32) / 0.68, 0, 1), seed);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = gone.needsUpdate = true;
  }
}
