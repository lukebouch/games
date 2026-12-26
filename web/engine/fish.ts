import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import { hash } from './kit.ts';
import type { Ripples } from './water.ts';
import type { World } from './world.ts';

type Paint = { body: string; stripe: string; fins: string };
/** The fish that jump on a map, and where. */
export type School = Paint & { places: [x: number, z: number, alongZ?: boolean][] };
/** Painted wooden fish with a hinged, forked tail. Local +X is the nose. */
function fish(r: Rig, { body, stripe, fins }: Paint, beat: number) {
  r.box(0.43, 0.21, 0.18, body)
    .box(0.36, 0.064, 0.16, '#fff3ce', 0.015, -0.117)
    .box(0.095, 0.14, 0.135, body, 0.25)
    .box(0.074, 0.22, 0.19, stripe, -0.046)
    .box(0.058, 0.058, 0.198, '#19283b', 0.15, 0.034)
    .box(0.13, 0.064, 0.072, fins, -0.066, 0.13);
  for (const side of [-1, 1]) {
    r.push()
      .move(0.034, -0.04, 0.078 * side)
      .ry(-0.58 * side)
      .rx(-side * (0.2 + 0.26 * beat))
      .box(0.105, 0.042, 0.18, fins, 0, 0, 0.074 * side)
      .pop();
  }
  r.move(-0.2, 0, 0)
    .ry(0.53 * beat)
    .box(0.14, 0.126, 0.1, body, -0.058)
    .move(-0.112, 0, 0)
    .ry(0.31 * beat);
  for (const side of [-1, 1])
    r.push()
      .rz(0.56 * side)
      .box(0.19, 0.075, 0.066, fins, -0.08)
      .pop();
}

type Pass = { x: number; y: number; z: number; yaw: number };

/** One school at a time, on the scenery clock. No match events or player
 * positions drive the jumps, and the droplets share the wildlife draw call. */
export class FlyingFish {
  static readonly interval = 3.4;
  readonly passes: Pass[] = [];
  private school?: School;
  private ripples?: Ripples;
  constructor(w: World, ripples?: Ripples) {
    this.ripples = ripples;
    this.school = w.decor?.fish;
    if (!this.school) return;
    for (const [x, z, alongZ] of this.school.places) {
      const pool = w.water.find(q => q.x0 <= x && q.x1 > x && q.z0 <= z && q.z1 > z);
      if (pool) this.passes.push({ x, y: pool.y, z, yaw: alongZ ? Math.PI / 2 : 0 });
    }
  }
  private splash(r: Rig, x: number, y: number, z: number, age: number, size: number) {
    if (age < 0) return;
    this.ripples?.wake(x, z, age, 0.44 * size);
    for (let j = 0; j < 3; j++) {
      const left = 0.38 + 0.075 * j - age;
      if (left <= 0) continue;
      const a = j * 2.4 + x;
      const out = age * (1.48 - 0.18 * j);
      const s = 0.093 * size * Math.min(1, 10 * left);
      r.reset()
        .move(x + out * Math.cos(a), y + 4.9 * age * left, z + out * Math.sin(a))
        .rz(a + age * 4);
      r.box(s, 1.4 * s, s, j ? '#e8ffff' : '#86dee8');
    }
  }
  draw(r: Rig, eye: Vector3, t: number) {
    if (!this.school || !this.passes.length) return;
    const tick = Math.floor(t / FlyingFish.interval);
    const pass = this.passes[tick % this.passes.length];
    const { x, y, z } = pass;
    const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    if (eye.y <= y || distance <= 4.5 || distance >= 40) return;
    const fade = Math.min(1, (distance - 4.5) / 2, (40 - distance) / 8);
    const yaw = pass.yaw + (hash(tick, 5) < 0.5 ? 0 : Math.PI);
    const dx = Math.cos(yaw);
    const dz = -Math.sin(yaw);
    const start = (t % FlyingFish.interval) - 0.22 - 0.24 * hash(tick, 21);
    const count = tick % 3 === 1 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const age = start - i * 0.23;
      if (age < -0.1) continue;
      const size = fade * (1 - i * 0.14);
      const aside = i === 0 ? 0 : i === 1 ? -0.67 : 0.67;
      const cx = x - dz * aside;
      const cz = z + dx * aside;
      const flight = 0.85 - 0.06 * i + 0.06 * hash(tick, i, 17);
      const speed = 4.1;
      const half = (speed * flight) / 2;
      this.splash(r, cx - dx * half, y, cz - dz * half, age, size * 0.76);
      this.splash(r, cx + dx * half, y, cz + dz * half, age - flight, size);
      if (age > flight + 0.1) continue;
      // Pitch along the arc. Under the surface ease the vertical speed to zero
      // over a tenth of a second so the fish level out above the shallow bed.
      const air = Math.max(0, Math.min(flight, age));
      const under = age - air;
      const u = under / 0.1;
      const along = speed * age - half;
      const vy = 4.9 * (flight - 2 * air);
      const height = 4.9 * air * (flight - air) + vy * under * (1 - (u * u) / 3);
      const pitch = Math.atan2(vy * (1 - u * u), speed);
      const beat = Math.sin(age * 21 + i);
      const px = cx + along * dx;
      const pz = cz + along * dz;
      if (height > 0) this.ripples?.shadow(px, pz, height, size, !!pass.yaw);
      r.reset()
        .move(px, y + height, pz)
        .ry(yaw)
        .rz(pitch)
        .rx(0.15 * beat)
        .scale(size);
      fish(r, this.school, beat);
    }
  }
}
