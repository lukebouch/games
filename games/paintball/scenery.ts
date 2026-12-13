// Decorations have a local clock. They never feed positions back into the world.
import { Vector3, type Mesh } from 'three';
import type { Axle, Box, World } from './world.ts';
import { hash } from './land.ts';
import type { Rig } from './rig.ts';
import type { Moving, Motion } from './bake.ts';

/** Geometry is baked in world coordinates. Centre it once so the whole model turns about its hub. */
export function animate(mesh: Mesh, m: Motion) {
  const { x, y, z, yaw } = m, phase = x * 0.13 + z * 0.21;
  const along = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const across = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  mesh.geometry.translate(-x, -y, -z);
  return (t: number) => {
    mesh.position.set(x, y, z);
    switch (m.kind) {
      case 'wheel': mesh.quaternion.setFromAxisAngle(along, -0.48 * t); break;
      case 'sails': mesh.quaternion.setFromAxisAngle(across, -0.26 * t); break;
      case 'boat':
        mesh.position.y += 0.17 * Math.sin(t * 1.4 + phase);
        mesh.quaternion.setFromAxisAngle(across, 0.045 * Math.sin(t * 1.15 + phase));
        break;
      case 'balloon':
        mesh.position.y += 3 * Math.sin(t * 0.23 + phase);
        mesh.position.x += 6 * Math.sin(t * 0.12 + phase);
        break;
      case 'car':
        // Opposite cables shuttle in opposite directions, slowing at each end.
        mesh.position.addScaledVector(along, m.lane * (12.5 + 55 * Math.sin(t * 0.09 - Math.asin(12.5 / 55))));
        break;
    }
    mesh.updateMatrix();
  };
}

/** Daytime flocks bank round the field, alternating a few beats with a long glide. */
function flock(r: Rig, w: World, time: number, group: number) {
  const rx = w.w * (group ? 0.33 : 0.41), rz = w.d * (group ? 0.42 : 0.3);
  const angle = time * 8 / (rx + rz) + group * 3.3 + (w.backdrop.land?.seed ?? 0);
  const sea = w.backdrop.land?.base === 'coast', feather = sea ? '#fff8e5' : '#41475a';
  for (let i = 0; i < (group ? 3 : 5); i++) {
    const side = i % 2 ? -1 : 1, rank = Math.ceil(i / 2), phase = time + i * 1.7;
    const a = angle - rank * 2.5 / rx, x = (rx + side * rank * 2) * Math.cos(a), z = (rz + side * rank * 2) * Math.sin(a);
    const y = w.ceiling + 5 + 6 * group + 1.6 * Math.sin(phase * 0.55);
    const beat = Math.max(0, Math.sin(phase * 1.3)) * Math.sin(phase * 10);
    r.reset().move(x, y, z).ry(Math.atan2(rx * Math.sin(a), -rz * Math.cos(a))).rz(0.18 + Math.sin(phase) * 0.12);
    r.box(0.19, 0.17, 0.68, feather).box(0.14, 0.09, 0.2, sea ? '#e2a63d' : '#303542', 0, 0, -0.39);
    for (const s of [-1, 1]) {
      r.push().rz(s * (0.27 + beat * 0.68)).box(0.56, 0.1, 0.28, feather, s * 0.28);
      r.move(s * 0.54, 0, 0).rz(s * (-0.46 + beat * 0.21)).box(0.44, 0.07, 0.19, '#31394c', s * 0.21, 0, 0.06).pop();
    }
  }
}

const glow = [0.78, 0.68, 0.38, 0] as const;
const sky = [0, 0, 0, 1] as const;

/** Only the nearby trees shed leaves. At night a few fireflies take their place. */
export class Outdoors {
  private trees: { x: number; y: number; z: number; floor: number; seed: number }[] = [];
  private plumes: Box[] = [];
  private races: Axle[] = [];
  constructor(w: World, wheels: Moving[]) {
    for (const wheel of wheels) {
      if (wheel.motion.kind !== 'wheel') continue;
      const { x, y, z, yaw, r } = wheel.motion;
      const water = w.water.find(q => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1);
      if (water && y - water.y < r * 1.13) this.races.push({ x, y: water.y, z, yaw, r });
    }
    for (const b of w.boxes) {
      if (!b.emit) continue;
      if (b.emit !== 'leaves') { this.plumes.push(b); continue; }
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
      this.trees.push({ x, y: b.y0, z, floor: b.y0 - 4.8 * (b.x1 - b.x0), seed: hash(Math.round(x * 10), Math.round(z * 10), 8) });
    }
  }
  draw(w: World, batch: { rig: Rig; light: readonly [number, number, number, number] | Float32Array }, smoke: Rig, eye: Vector3, t: number, night: boolean) {
    const r = batch.rig;
    batch.light = night ? glow : sky;
    if (!night) { flock(r, w, t, 0); flock(r, w, t, 1); }
    for (const { x, y, z, floor, seed } of this.trees) {
      const distance = (x - eye.x) ** 2 + (z - eye.z) ** 2;
      if (distance > 32 ** 2) continue;
      const fade = Math.min(1, (32 ** 2 - distance) / 420), a = seed * 53;
      if (night) {
        const size = fade * 0.052 * Math.max(0, Math.sin(t * 2.5 + a));
        if (size > 0.005) r.reset().box(size, size, size, '#fff584', x + 2 * Math.cos(t * 0.6 + a), floor + 1.25 + 0.55 * Math.sin(t + a), z + 2 * Math.sin(t * 0.7 + a));
      } else {
        const f = (t / (7 + seed * 5) + seed) % 1;
        if (f > 0.56) continue;
        const u = f / 0.56, size = fade * 0.15 * Math.min(1, u * 10, (1 - u) * 8);
        r.reset().move(x + 1.75 + 1.8 * u + 0.5 * Math.sin(t * 2 + a), y + (floor - y) * u, z + 1.4 * Math.cos(a) + 0.55 * Math.sin(t * 1.4 + a));
        r.ry(t * 2 + a).rx(Math.sin(t * 4 + a)).box(size, size * 0.16, size * 0.62, seed < 0.5 ? '#9dc74a' : '#d9b54c');
      }
    }
    // Small arcs of spray where the turning paddles leave the mill race.
    batch.light = sky;
    for (const { x, y, z, yaw, r: radius } of this.races) {
      r.reset().move(x, y, z).ry(yaw);
      for (let i = 0; i < 12; i++) {
        const u = (t * 1.65 + i * 0.37) % 1, size = (1 - u) * 0.105;
        r.box(size, size, size, i % 2 ? '#e4fcff' : '#94ddea', Math.sin(i * 17) * 0.46, (0.8 + i * 0.06) * u * (1 - u), 0.45 * radius + u * (0.8 + i * 0.08));
      }
    }
    batch.light = glow;
    for (const b of this.plumes) {
      const x = (b.x0 + b.x1) / 2, y = b.y1, z = (b.z0 + b.z1) / 2;
      if (b.emit === 'smoke') {
        for (let i = 0; i < 7; i++) {
          const u = (t * 0.18 + i / 7 + Math.abs(x)) % 1, a = t - u * 4 + z;
          const size = (0.42 + 1.25 * u) * Math.min(1, (1 - u) * 3, u * 15);
          smoke.reset().move(x + 3.6 * u * u + u * 0.4 * Math.sin(a), y + 5.6 * u, z + u * (1.4 + 0.4 * Math.cos(a)));
          smoke.ry(a * 0.3).box(size, size * 0.84, size, '#e3e1d8');
        }
      } else {
        for (const side of [-1, 0, 1]) {
          const h = 0.4 + 0.13 * Math.sin(t * 8 + side * 2) + 0.07 * Math.cos(t * 13 + side);
          r.reset().move(x + side * 0.23, y - 0.32 - Math.abs(side) * 0.16, z - 0.14).rz(0.18 * Math.sin(t * 6 + side)).up(0.16, h, 0.18, '#ff7925');
        }
        for (let i = 0; i < 10; i++) {
          const u = (t * (0.5 + i * 0.02) + i * 0.37) % 1, a = i * 17 + t * 3, size = 0.08 * (1 - u);
          r.reset().move(x + u * 0.45 + 0.21 * Math.sin(a), y - 0.24 + 1.9 * u, z + 0.22 * Math.cos(a)).rz(a).box(size, size * 1.5, size, '#ffac35');
        }
      }
    }
  }
}
