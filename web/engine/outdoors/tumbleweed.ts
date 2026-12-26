import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { hash } from '../kit.ts';
import type { Box } from '../world.ts';

/** How wide it is, to half. */
const RADIUS = 0.42;
const TWIGS = ['#b08c58', '#8f6f42', '#c9a66b'];

/** It bowls down its run, which is as long as the box, before the wind, hopping, and comes round again after a while. */
export function tumbleweed(r: Rig, b: Box, eye: Vector3, t: number) {
  const east = b.x1 - b.x0 > b.z1 - b.z0;
  const long = east ? b.x1 - b.x0 : b.z1 - b.z0;
  const wide = east ? b.z1 - b.z0 : b.x1 - b.x0;
  const seed = hash(Math.round(b.x0), Math.round(b.z0), 9);
  const lap = long + 20 + 30 * seed;
  const gone = (t * 2.2 + 0.7 * Math.sin(t * 0.8 + seed * 9) + seed * lap + 1) % lap;
  if (gone > long) return;
  const far = (east ? b.x0 : b.z0) + gone;
  const middle = (east ? b.z0 + b.z1 : b.x0 + b.x1) / 2;
  const aside = middle + Math.max(0, wide / 2 - 0.6) * Math.sin(gone * 0.19 + seed * 40);
  const x = east ? far : aside;
  const z = east ? aside : far;
  if ((x - eye.x) ** 2 + (z - eye.z) ** 2 > 70 ** 2) return;
  const hops = gone / 2.4;
  const n = Math.floor(hops);
  const high = Math.max(0, hash(n, Math.round(b.z0), 10) - 0.3);
  const size = Math.min(1, gone, long - gone) * (0.85 + 0.4 * seed);
  r.reset()
    .move(x, b.y0 + RADIUS * size + 3.2 * high * (hops - n) * (n + 1 - hops), z)
    .ry(east ? 0 : -Math.PI / 2)
    .scale(size)
    .rz(-gone / RADIUS);
  // A ball of twigs: each one a chord of it, every way round.
  for (let i = 0; i < 16; i++) {
    const off = 0.12 + 0.24 * ((i * 0.618) % 1);
    r.push()
      .ry(i * 2.4)
      .rz(Math.acos(1 - (i + 0.5) / 8))
      .ry(i * 1.1)
      .box(0.045, 2 * Math.sqrt(0.176 - off * off), 0.045, TWIGS[i % 3], off)
      .pop();
  }
}
