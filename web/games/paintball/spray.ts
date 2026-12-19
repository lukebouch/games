// Paint and water thrown up where something lands: drops that fly out, fall, and leave flecks of paint where they hit.
import * as S from './sounds.ts';
import { segment, waterAt, type World } from './world.ts';
import type { Field } from './scene.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { replaying } from '../../shared/client/replay.ts';
import { still } from '../../kit/canvas/motion.ts';
import { saving } from '../../kit/canvas/battery.ts';

export type Drop = { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; at: number; life: number; c: string; stain: boolean };

type Sound = (s: S.Sound, x: number, y: number, z: number, loud?: number) => void;

export class Spray {
  list: Drop[] = [];
  visible = true;
  private field: Field;
  private cam: { x: number; z: number };
  private world: () => World;
  private sound: Sound;
  /** `cam` is where it is heard and seen from. */
  constructor(field: Field, cam: { x: number; z: number }, world: () => World, sound: Sound) { this.field = field; this.cam = cam; this.world = world; this.sound = sound; }
  clear() { this.list = []; }
  /** `wide` is how many times further than a ball's the drops fly out to the sides. */
  burst(at: readonly number[], n: readonly number[], c: string, count: number, wide = 1, stain = true) {
    if (!this.visible || replaying()) return;
    const surface = waterAt(this.world(), at[0], at[1], at[2]);
    if (surface !== undefined) { this.splash(at[0], surface, at[2], Math.min(1, count / 30)); return; }
    const calm = still();
    if (calm) count = Math.min(count, 4);
    else if (saving()) count = Math.ceil(count / 2);
    // A fan in the plane of the hit, with a little speed away from the surface.
    const yaw = Math.atan2(n[0], n[2]), x = Math.cos(yaw), z = -Math.sin(yaw);
    const horizontal = Math.hypot(n[0], n[2]), phase = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.4, speed = (1.2 + Math.random() * 2.7) * wide;
      const across = Math.cos(a) * speed, up = Math.sin(a) * speed, out = 0.6 + Math.random() * 2.2;
      const s = 0.035 + Math.random() ** 2 * 0.082;
      this.list.push({
        x: at[0] + n[0] * 0.06, y: at[1] + n[1] * 0.06, z: at[2] + n[2] * 0.06,
        vx: n[0] * out + x * across + z * n[1] * up, vy: n[1] * out + horizontal * up + 0.85,
        vz: n[2] * out + z * across - x * n[1] * up,
        s, at: 0, life: 0.36 + 4.5 * s, c, stain: stain && !calm && s > 0.075,
      });
    }
    if (this.list.length > 260) this.list.splice(0, this.list.length - 260);
  }
  /** A crown of short jets and a few faster beads. Reuse the paint spray batch, without staining. */
  splash(x: number, y: number, z: number, strength: number) {
    if (!this.visible || replaying()) return;
    this.sound(S.splash, x, y, z, strength);
    if (still() || (this.cam.x - x) ** 2 + (this.cam.z - z) ** 2 > 80 ** 2) return;
    this.field.ripples.add(x, z, strength);
    const phase = Math.random() * Math.PI * 2, count = Math.ceil(strength * (saving() ? 14 : 28));
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.4, speed = strength * (1.3 + Math.random() * 2.1);
      const vy = (2.8 + Math.random() * 2.7) * strength, s = (0.055 + Math.random() * 0.085) * strength;
      this.list.push({ x, y: y + 0.05, z, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy,
        s, at: 0, life: vy / 6, c: i % 3 ? '#d6faff' : '#74d8f8', stain: false });
    }
    if (this.list.length > 260) this.list.splice(0, this.list.length - 260);
  }
  /** Moves them on, and draws those still in the air with `r`. */
  draw(w: World, dt: number, r: Rig) {
  let n = 0;
  for (const d of this.list) {
    d.at += dt;
    if (d.at > d.life) continue;
    const x = d.x, y = d.y, z = d.z;
    d.x += d.vx * dt; d.y += (d.vy - 6 * dt) * dt; d.z += d.vz * dt;
    d.vy -= 12 * dt;
    const hit = segment(w, x, y, z, d.x, d.y, d.z);
    if (hit) {
      if (d.stain) this.field.splat(0, [hit.x, hit.y, hit.z], [hit.nx, hit.ny, hit.nz], d.c, true, d.s);
      continue;
    }
    if (this.field.inView(d.x, d.y, d.z, 0.25)) {
      const s = d.s * Math.min(1, (d.life - d.at) / 0.14);
      // The spray stretches into streaks at first, then beads up as it falls.
      const length = s * (1 + 1.8 * Math.max(0, 1 - d.at / 0.22));
      r.reset().move(d.x, d.y, d.z).ry(Math.atan2(-d.vx, -d.vz)).rx(Math.atan2(d.vy, Math.hypot(d.vx, d.vz))).box(s, s, length, d.c);
    }
    this.list[n++] = d;
  }
  this.list.length = n;
  }
}
