// The smoke of jetpacks: puffs that swell and slow, with a glow to them where they come out.
import type { Field } from '../../../engine/scene.ts';
import { clamp } from '../../../kit/math.ts';

type Puff = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  at: number;
  life: number;
};
const MOST = 170;
const hot = (u: number) => {
  if (u < 0.12) return '#ffb052';
  return u < 0.3 ? '#efe6da' : '#dcd8d2';
};

export class Puffs {
  private readonly field: Field;
  /** All there ever are, the oldest used again first. */
  private readonly all: Puff[] = Array.from({ length: MOST }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s: 0,
    at: 1,
    life: 0,
  }));
  private next = 0;
  constructor(field: Field) {
    this.field = field;
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    const f = this.all[this.next];
    this.next = (this.next + 1) % MOST;
    f.x = x;
    f.y = y;
    f.z = z;
    f.at = 0;
    f.vx = vx;
    f.vy = vy;
    f.vz = vz;
    f.s = 0.1 + Math.random() * 0.08;
    f.life = 0.7 + Math.random() * 0.6;
  }
  draw(dt: number) {
    const { field } = this;
    const c = field.cam.position;
    for (const f of this.all) {
      if (f.at >= f.life) continue;
      goes(f, dt);
      if (!field.inView(f.x, f.y, f.z, 0.5)) continue;
      const u = f.at / f.life;
      const d = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
      const s = f.s * (1 + u * 3.2) * Math.min(1, (1 - u) * 2.2) * clamp((d - 0.7) / 1.5, 0, 1);
      if (s < 0.004) continue;
      field.things.rig
        .reset()
        .move(f.x, f.y, f.z)
        .ry(f.s * 70 + u)
        .rx(f.s * 40)
        .box(s, s, s, hot(u));
    }
  }
}
function goes(f: Puff, dt: number) {
  f.at += dt;
  const e = Math.min(1, dt * 2.6);
  f.vx -= f.vx * e;
  f.vz -= f.vz * e;
  f.vy += (0.5 - f.vy) * e;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  f.z += f.vz * dt;
}
