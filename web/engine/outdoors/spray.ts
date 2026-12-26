// Water thrown up by mill wheels and fountains.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import type { Axle, Box } from '../world.ts';

/** Small arcs of spray where a wheel's turning paddles leave the water. */
export function millRace(r: Rig, { x, y, z, yaw, r: radius }: Axle, t: number) {
  r.reset().move(x, y, z).ry(yaw);
  for (let i = 0; i < 12; i++) {
    const u = (t * 1.65 + i * 0.37) % 1;
    const size = (1 - u) * 0.105;
    r.box(
      size,
      size,
      size,
      i % 2 ? '#e4fcff' : '#94ddea',
      Math.sin(i * 17) * 0.46,
      (0.8 + i * 0.06) * u * (1 - u),
      0.45 * radius + u * (0.8 + i * 0.08),
    );
  }
}

const DROPS = 48;
/** A fountain's drops, out from the top of its box every way round. */
export function fountain(r: Rig, b: Box, eye: Vector3, t: number) {
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  if (Math.hypot(x - eye.x, z - eye.z) > 65) return;
  for (let i = 0; i < DROPS; i++) {
    const a = (i * Math.PI) / 4;
    const u = (t * 0.78 + i / DROPS) % 1;
    const radius = 0.2 + 4.5 * u;
    const px = x + radius * Math.cos(a);
    const py = b.y1 + u * (9 - 14 * u);
    const pz = z + radius * Math.sin(a);
    // Walking through the spray shouldn't let a single drop fill the view.
    const size = Math.min(1, (Math.hypot(px - eye.x, py - eye.y, pz - eye.z) - 0.5) / 2.5);
    if (size > 0) r.reset().box(0.17 * size, 0.26 * size, 0.17 * size, i % 2 ? '#aafaff' : '#55dfff', px, py, pz);
  }
}
