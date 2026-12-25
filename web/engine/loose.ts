// Leaves, blossom and market fruit shaken loose by a splash of paint. These
// share the wildlife batch and only ever touch the static map, never a player.
import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import { hash } from './kit.ts';
import { LEAVES } from './lamps.ts';
import { slide, groundAt, type Box, type World } from './world.ts';
import type { SceneryCue } from './scenery.ts';

type Fruit = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  roll: number;
  c: string;
};
type Hit = { box: Box; start: number };
/** `last` is when the fruit were last moved on. */
type Spill = Hit & { fruit: Fruit[]; last: number; tapped?: boolean };
type Shower = Hit & { at: readonly number[]; n: readonly number[]; petals: boolean };
/** Seconds until all of it is gone. */
const LIFE = 2.2;
/** Bursts at most at a time. */
const MOST = 4;

/** A cart has a tray at either end, a packing bench has a whole row along each side. */
function spill(b: Box, at: readonly number[]) {
  const fruit: Fruit[] = [];
  const cx = (b.x0 + b.x1) / 2;
  const cz = (b.z0 + b.z1) / 2;
  const across = b.z1 - b.z0 > b.x1 - b.x0;
  const cart = Math.max(b.x1 - b.x0, b.z1 - b.z0) < 4;
  const along = across ? at[2] - cz : at[0] - cx;
  const side = Math.sign(across ? at[0] - cx : at[2] - cz) || 1;
  const end = Math.sign(along) || 1;
  const near = Math.max(-5, Math.min(5, Math.round(along / 0.37)));
  for (let i = -1; i <= 1; i++) {
    const j = near + i;
    const rand = hash(Math.round(cx), Math.round(cz), j);
    const x = cart ? 1.43 * end : j * 0.37;
    const z = cart ? i * 0.3 : side * 0.39;
    const vx = cart ? end * (1.4 + rand) : i * 0.89;
    const vz = cart ? side * 0.62 + 1.1 * i : side * (1.8 + rand);
    const lemon = cart ? !i : Math.abs(j) === 4 || Math.abs(j) === 5;
    fruit.push({
      x: cx + (across ? z : x),
      z: cz + (across ? x : z),
      y: b.y1 + (cart ? 0.245 : 0.17),
      vx: across ? vz : vx,
      vz: across ? vx : vz,
      vy: 1.95 + 1.18 * rand,
      r: cart ? 0.125 : 0.15,
      roll: 0,
      c: lemon ? '#ffdc35' : '#ff8518',
    });
  }
  return fruit;
}

/** Bounce once or twice, then slow to a roll. Short steps keep the small fruit
 * on top of the crates and let it drop over a kerb even after a slow frame. */
function bounce(w: World, p: Fruit, dt: number) {
  const r = p.r;
  let landed = false;
  const move = (axis: 0 | 1 | 2, d: number) => slide(w, axis, d, p.x - r, p.y - r, p.z - r, p.x + r, p.y + r, p.z + r);
  for (let left = dt; left > 0; left -= 1 / 36) {
    const step = Math.min(left, 1 / 36);
    const dx = move(0, p.vx * step);
    p.x += dx;
    const dz = move(2, p.vz * step);
    p.z += dz;
    if (dx !== p.vx * step) p.vx *= -0.4;
    if (dz !== p.vz * step) p.vz *= -0.4;
    p.roll += Math.hypot(dx, dz) / r;
    p.vy -= step * 9.8;
    const dy = move(1, p.vy * step);
    p.y += dy;
    if (dy !== p.vy * step) {
      if (p.vy < -1.5) landed = true;
      p.vy = p.vy < -1 ? -0.41 * p.vy : 0;
      const drag = p.vy ? 0.72 : 1 - 5 * step;
      p.vx *= drag;
      p.vz *= drag;
    }
  }
  return landed;
}

export class Loose {
  private world: World;
  private bursts: (Spill | Shower)[] = [];
  private nextTap = -Infinity;
  constructor(w: World) {
    this.world = w;
  }
  hit(box: Box, at: readonly number[], n: readonly number[], t: number) {
    const petals = box.emit === 'petals' || box.emit === 'blossom';
    if (!petals && box.emit !== 'citrus' && !(box.breeze && LEAVES.has(box.c))) return;
    // Drawing, which normally reclaims these slots, pauses while scoped.
    if (this.bursts.length >= MOST) {
      this.bursts = this.bursts.filter(b => t >= b.start && t - b.start < LIFE);
      if (this.bursts.length >= MOST) return;
    }
    if (this.bursts.some(b => b.box === box && t - b.start < (box.emit === 'citrus' ? LIFE : 0.36))) return;
    if (box.emit === 'citrus') this.bursts.push({ box, start: t, fruit: spill(box, at), last: t });
    else this.bursts.push({ box, start: t, at, n, petals });
  }
  draw(r: Rig, eye: Vector3, t: number, hear?: SceneryCue) {
    let count = 0;
    for (const b of this.bursts) {
      const age = t - b.start;
      if (age < 0 || age >= LIFE) continue;
      this.bursts[count++] = b;
      const fade = Math.min(1, (LIFE - age) * 3);
      if ('fruit' in b) this.roll(r, b, eye, t, fade, hear);
      else this.flutter(r, b, eye, age, fade);
    }
    this.bursts.length = count;
  }

  private roll(r: Rig, b: Spill, eye: Vector3, t: number, fade: number, hear?: SceneryCue) {
    const dt = t - b.last;
    b.last = t;
    for (const p of b.fruit) {
      const landed = bounce(this.world, p, dt);
      const dist = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      const size = Math.min(fade, (dist - 0.6) / 2);
      if (size <= 0) continue;
      const d = 2 * p.r;
      const lift = p.r * (Math.abs(Math.cos(p.roll)) + Math.abs(Math.sin(p.roll)) - 1);
      // One audible bounce for the whole spill. Skip impacts caught up
      // after a long frame or after lowering the scope.
      const audible = landed && !b.tapped && t >= this.nextTap && dt < 0.15 && size > 0.5 && dist < 14;
      if (audible && hear?.('fruitTap', p.x, p.y + lift, p.z, 0.26)) {
        b.tapped = true;
        this.nextTap = t + 0.6;
      }
      r.reset()
        .move(p.x, p.y + lift, p.z)
        .ry(Math.atan2(-p.vz, p.vx))
        .rz(-p.roll)
        .scale(size);
      r.box(d, d, d, p.c).move(0.04, p.r, 0).rz(0.38).box(0.14, 0.04, 0.074, '#569535');
    }
  }

  /** A short kick off the face, followed by a flutter down in the breeze. */
  private flutter(r: Rig, { box, start, at, n, petals }: Shower, eye: Vector3, age: number, fade: number) {
    const pale = petals ? '#ffecf1' : '#a5ce51';
    const wide = petals ? 0.12 : 0.16;
    const air = 1 - Math.exp(-3 * age);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + start;
      const span = air * (0.52 + i * 0.13);
      const out = 0.05 + span * 0.86;
      const side = span * Math.cos(a) + 0.16 * air * Math.sin(a + age * 5);
      const x = at[0] + n[0] * out + (n[1] || n[2]) * side + age * 0.34;
      const z = at[2] + n[2] * out + (n[1] ? span * Math.sin(a) : -n[0] * side);
      const y = at[1] + n[1] * out + (n[1] ? 0 : span * Math.sin(a)) + age * (0.6 - age * 1.1);
      if (y < groundAt(this.world, x, z)) continue;
      const dist = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const d = wide * Math.min(fade, age * 12, (dist - 0.5) / 2);
      if (d <= 0) continue;
      r.reset()
        .move(x, y, z)
        .ry(a + age * 4)
        .rx(a + 0.9 * Math.sin(6 * age + i));
      r.box(d, d * 0.14, d * 0.68, i % 2 ? box.c : pale);
    }
  }
}
