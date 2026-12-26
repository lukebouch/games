// Smoke and fire.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { carAt } from '../coaster.ts';
import type { Box, Car } from '../world.ts';

/** An engine's puffs. They come from where its chimney was at each chuff, so they hang in the air through a bend. */
export function engineSmoke(smoke: Rig, engine: Car, eye: Vector3, t: number) {
  if ((engine.x - eye.x) ** 2 + (engine.z - eye.z) ** 2 > 65 ** 2) return;
  const [forward, height] = engine.chimney!;
  for (let i = 0; i < 3; i++) {
    const age = (i + ((t * 3) % 1)) / 3;
    if (age > t) break;
    if (age === 0) continue;
    const p = carAt(engine, t - age);
    const a = engine.yaw + p.turn;
    const x = p.x + forward * Math.cos(a);
    const z = p.z - forward * Math.sin(a);
    if ((x - eye.x) ** 2 + (z - eye.z) ** 2 > 40 ** 2) continue;
    const size = (0.18 + 0.3 * age) * Math.min(1, age * 14, (1 - age) * 4);
    smoke.reset().move(x + age * age * 0.4, p.y + height + age * 1.26, z);
    smoke.ry(age * 1.5).ball(size, size * 0.9, size, '#fff4df');
  }
}

/** From the top of a chimney, which is the box. */
export function chimneySmoke(smoke: Rig, b: Box, t: number, wind: number) {
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  for (let i = 0; i < 7; i++) {
    const u = (t * 0.18 + i / 7 + Math.abs(x)) % 1;
    const a = t - u * 4 + z;
    const size = (0.42 + 1.25 * u) * Math.min(1, (1 - u) * 3, u * 15);
    smoke
      .reset()
      .move(x + 3.6 * wind * u * u + u * 0.4 * Math.sin(a), b.y1 + 5.6 * u, z + u * (1.4 * wind + 0.4 * Math.cos(a)));
    smoke.ry(a * 0.3).box(size, size * 0.84, size, '#e3e1d8');
  }
}

/** Three tongues of flame at the top of the box, and the sparks off them. */
export function flames(r: Rig, b: Box, t: number) {
  const x = (b.x0 + b.x1) / 2;
  const y = b.y1;
  const z = (b.z0 + b.z1) / 2;
  for (const side of [-1, 0, 1]) {
    const h = 0.4 + 0.13 * Math.sin(t * 8 + side * 2) + 0.07 * Math.cos(t * 13 + side);
    r.reset()
      .move(x + side * 0.23, y - 0.32 - Math.abs(side) * 0.16, z - 0.14)
      .rz(0.18 * Math.sin(t * 6 + side))
      .up(0.16, h, 0.18, '#ff7925');
  }
  for (let i = 0; i < 10; i++) {
    const u = (t * (0.5 + i * 0.02) + i * 0.37) % 1;
    const a = i * 17 + t * 3;
    const size = 0.08 * (1 - u);
    r.reset()
      .move(x + u * 0.45 + 0.21 * Math.sin(a), y - 0.24 + 1.9 * u, z + 0.22 * Math.cos(a))
      .rz(a)
      .box(size, size * 1.5, size, '#ffac35');
  }
}
