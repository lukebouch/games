// What crosses the night sky: a show of searchlights and fireworks, and shooting stars.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  Vector3,
} from 'three';
import { hash } from './kit.ts';
import type { Box } from './world.ts';

/** Beams fade into the sky. One buffer holds each shell and its trailing sparks, with no extra scene lights. */
export function nightShow(b: Box) {
  const x = (b.x0 + b.x1) / 2;
  const y = b.y1;
  const z = (b.z0 + b.z1) / 2;
  const haze = new CylinderGeometry(4, 0.28, 68, 10, 1, true).translate(0, 34, 0);
  const v = haze.getAttribute('position');
  const tint = new Float32Array(v.count * 3);
  for (let i = 0; i < v.count; i++) {
    if (v.getY(i) < 1) tint.fill(1, 3 * i, 3 * i + 3);
  }
  haze.setAttribute('color', new BufferAttribute(tint, 3));
  const add = { vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false };
  const cone = new Mesh(
    haze,
    new MeshBasicMaterial({ ...add, color: x > 0 ? '#76ddff' : '#ffa6e2', opacity: 0.14, side: DoubleSide }),
  );
  cone.position.set(x, y, z);
  const g = new BufferGeometry();
  const pos = new BufferAttribute(new Float32Array(72 * 3 * 3), 3);
  const col = new BufferAttribute(new Float32Array(pos.array.length), 3);
  g.setAttribute('position', pos);
  g.setAttribute('color', col);
  const sparks = new Points(g, new PointsMaterial({ ...add, size: 0.88 }));
  const c = new Color();
  sparks.position.set(x, y + 42, z);
  sparks.frustumCulled = false;
  const phase = Math.abs(x * 0.73 + z * 0.38);
  return {
    cone,
    sparks,
    pose(t: number, visible: boolean) {
      cone.visible = sparks.visible = visible;
      if (!visible) return;
      cone.rotation.set(0.34 * Math.cos(t * 0.39 + phase), 0, 0.53 * Math.sin(t * 0.65 + phase));
      cone.updateMatrix();
      const time = (t + phase) / 6;
      const burst = Math.floor(time);
      const age = (time - burst) * 6;
      if (age > 2.45) {
        sparks.visible = false;
        return;
      }
      c.set(['#ff437b', '#64fff5', '#ffc542', '#a582ff', '#83ff58'][burst % 5]);
      for (let i = 0; i < 72; i++) {
        const a = i * 2.4 + burst;
        const h = (i + 0.5) / 36 - 1;
        const r = Math.sqrt(1 - h * h);
        for (let j = 0; j < 3; j++) {
          const u = Math.max(0, age - 0.07 * j);
          const d = 18 * (1 - Math.exp(-1.6 * u));
          const at = i * 3 + j;
          const light = (1 - u / 2.5) * (j ? 0.55 / j : 2.2) * (0.85 + 0.15 * Math.cos(i * 8 + t * 13));
          pos.setXYZ(at, d * r * Math.cos(a), d * h - 3.2 * u * u, d * r * Math.sin(a));
          col.setXYZ(at, light * c.r, light * c.g, light * c.b);
        }
      }
      pos.needsUpdate = col.needsUpdate = true;
    },
  };
}

/**
 * Shooting stars across one side of the night sky, which is the side of the map the box is on. A few tapered streaks in
 * one buffer, drawn round the camera as the stars are.
 */
export function meteors(b: Box) {
  const N = 3;
  const R = 1300;
  const mid = Math.atan2(b.x0 + b.x1, -(b.z0 + b.z1));
  const g = new BufferGeometry();
  const pos = new BufferAttribute(new Float32Array(N * 9), 3);
  const col = new BufferAttribute(new Float32Array(N * 9), 3);
  g.setAttribute('position', pos);
  g.setAttribute('color', col);
  const mesh = new Mesh(
    g,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  const head = new Vector3();
  const tail = new Vector3();
  const side = new Vector3();
  let was = -1;
  return {
    mesh,
    pose(t: number) {
      // None hangs in the sky while the clock is stopped.
      const live = t !== was;
      was = t;
      for (let i = 0; i < N; i++) {
        const every = 5.3 + i * 4.1;
        const turn = t / every + i * 0.37;
        const n = Math.floor(turn);
        const age = (turn - n) * every;
        const long = 0.55 + 0.5 * hash(n, i, 21);
        const u = age / long;
        const light = live && u < 1 ? 2.2 * Math.sin(Math.PI * u) ** 0.6 : 0;
        const at = i * 3;
        const az = mid + (hash(n, i, 22) - 0.5) * 1.9;
        const el = 0.38 + 0.5 * hash(n, i, 23);
        const far = 0.2 + 0.16 * hash(n, i, 24);
        const lean = 0.9 + 0.5 * hash(n, i, 25);
        const put = (v: Vector3, f: number) => {
          const a = az + lean * far * f;
          const e = el - far * f;
          return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(R);
        };
        put(head, u);
        put(tail, Math.max(0, u - 0.4));
        side
          .subVectors(head, tail)
          .cross(head)
          .setLength(R * 0.002);
        pos.setXYZ(at, head.x + side.x, head.y + side.y, head.z + side.z);
        pos.setXYZ(at + 1, head.x - side.x, head.y - side.y, head.z - side.z);
        pos.setXYZ(at + 2, tail.x, tail.y, tail.z);
        for (const j of [0, 1]) col.setXYZ(at + j, light * 0.8, light * 0.92, light);
      }
      pos.needsUpdate = col.needsUpdate = true;
    },
  };
}
