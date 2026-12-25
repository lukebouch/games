// Paint and water thrown up where something lands: drops that fly out, fall, and leave flecks of paint where they hit.
import * as S from './sounds.ts';
import { isSea, seaLevel } from './bake.ts';
import { segment, waterAt, waterOnFace, type World } from './world.ts';
import type { Field } from './scene.ts';
import type { Rig } from '../kit/three/rig.ts';
import { replaying } from '../shared/client/replay.ts';
import { still } from '../kit/canvas/motion.ts';
import { saving } from '../kit/canvas/battery.ts';

export type Drop = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  at: number;
  life: number;
  c: string;
  stain: boolean;
};

/** A puff of paint in the water. It spreads to `s` metres and thins out where it is. */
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
  turn: number;
  c: string;
};
/** Paint of one colour, or water, whose drops take these in turn. */
type Tint = string | readonly string[];
const pick = (c: Tint, i: number) => (typeof c === 'string' ? c : c[i % c.length]);
/** Drops in the air at the most, and puffs in the water. The oldest go first. */
const DROPS = 260;
const PUFFS = 180;
/** Nothing further down than this stirs the surface. */
const STIRS = 0.8;

type Sound = (s: S.Sound, x: number, y: number, z: number, loud?: number) => void;

export class Spray {
  list: Drop[] = [];
  puffs: Puff[] = [];
  visible = true;
  private field: Field;
  private cam: { x: number; z: number };
  private world: () => World;
  private sound: Sound;
  /** `cam` is where it is heard and seen from. */
  constructor(field: Field, cam: { x: number; z: number }, world: () => World, sound: Sound) {
    this.field = field;
    this.cam = cam;
    this.world = world;
    this.sound = sound;
  }
  clear() {
    this.list = [];
    this.puffs = [];
  }
  /** Whether a hit at height `y`, in water whose surface is at `surface`, is too deep in the sea for a splash. */
  deep(y: number, surface: number) {
    return surface - y > STIRS && isSea(seaLevel(this.world()), { y: surface });
  }
  /** `wide` is how many times further than a ball's the drops fly out to the sides. */
  burst(at: readonly number[], n: readonly number[], c: Tint, count: number, wide = 1, stain = true) {
    if (!this.visible || replaying()) return;
    // The side of a wreck may stand right on the edge of a dry column, or of a room of air.
    const w = this.world();
    const surface = waterAt(w, at[0], at[1], at[2]) ?? (seaLevel(w) === undefined ? undefined : waterOnFace(w, at, n));
    if (surface !== undefined) {
      if (this.deep(at[1], surface)) this.cloud(at, n, c, count, wide);
      else this.splash(at[0], surface, at[2], Math.min(1, count / 30));
      return;
    }
    // Water breaks up into more, smaller drops than paint. Far off, where a stream lands many times a second, only a
    // few of them, that leave nothing.
    if (typeof c !== 'string') {
      const far = (this.cam.x - at[0]) ** 2 + (this.cam.z - at[2]) ** 2 > 32 ** 2;
      count = Math.ceil(count * (far ? 0.5 : 1.7));
      if (far) stain = false;
    }
    const calm = still();
    if (calm) count = Math.min(count, 4);
    else if (saving()) count = Math.ceil(count / 2);
    // A fan in the plane of the hit, with a little speed away from the surface.
    const yaw = Math.atan2(n[0], n[2]);
    const x = Math.cos(yaw);
    const z = -Math.sin(yaw);
    const horizontal = Math.hypot(n[0], n[2]);
    const phase = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.4;
      const speed = (1.2 + Math.random() * 2.7) * wide;
      const across = Math.cos(a) * speed;
      const up = Math.sin(a) * speed;
      const out = 0.6 + Math.random() * 2.2;
      const s = 0.035 + Math.random() ** 2 * 0.082;
      this.list.push({
        x: at[0] + n[0] * 0.06,
        y: at[1] + n[1] * 0.06,
        z: at[2] + n[2] * 0.06,
        vx: n[0] * out + x * across + z * n[1] * up,
        vy: n[1] * out + horizontal * up + 0.85,
        vz: n[2] * out + z * across - x * n[1] * up,
        s,
        at: 0,
        life: 0.36 + 4.5 * s,
        c: pick(c, i),
        stain: stain && !calm && s > 0.075,
      });
    }
    if (this.list.length > DROPS) this.list.splice(0, this.list.length - DROPS);
  }
  /** Paint let go in the water: it puffs out from the hit, slows at once and hangs there, thinning. */
  private cloud(at: readonly number[], n: readonly number[], c: Tint, count: number, wide: number) {
    const calm = still();
    const size = Math.min(2.6, 0.75 + count / 60);
    const thrift = saving() ? 0.6 : 1;
    const many = Math.ceil(Math.min(34, 5 + count * 0.55) * (calm ? 0.4 : thrift));
    const phase = Math.random() * Math.PI * 2;
    for (let i = 0; i < many; i++) {
      // Evenly all round, so that it is a ball of paint and not a line.
      const up = 1 - (2 * (i + 0.5)) / many;
      const round = Math.sqrt(1 - up * up);
      const a = phase + i * 2.4;
      const speed = calm ? 0 : (0.5 + Math.random() * 1.3) * wide * size;
      this.puffs.push({
        x: at[0] + n[0] * 0.12 + Math.cos(a) * round * 0.06,
        y: at[1] + n[1] * 0.12 + up * 0.06,
        z: at[2] + n[2] * 0.12 + Math.sin(a) * round * 0.06,
        vx: Math.cos(a) * round * speed + n[0] * 1.1,
        vy: up * speed * 0.8 + n[1] * 1.1,
        vz: Math.sin(a) * round * speed + n[2] * 1.1,
        s: (0.13 + Math.random() * 0.2) * size,
        at: 0,
        life: (1.1 + Math.random() * 1.1) * Math.sqrt(size),
        turn: a,
        c: pick(c, i),
      });
    }
    if (this.puffs.length > PUFFS) this.puffs.splice(0, this.puffs.length - PUFFS);
  }
  private drift(dt: number) {
    const boxes = this.field.murk;
    if (!boxes) return;
    boxes.begin();
    // The water stops it within a hand or two.
    const slow = Math.exp(-3.4 * dt);
    const r = boxes.rig;
    let n = 0;
    for (const p of this.puffs) {
      p.at += dt;
      if (p.at > p.life) continue;
      p.x += p.vx * dt;
      p.y += (p.vy + 0.05) * dt;
      p.z += p.vz * dt;
      p.vx *= slow;
      p.vy *= slow;
      p.vz *= slow;
      const t = p.at / p.life;
      const s = p.s * (1 - (1 - Math.min(1, p.at / 0.45)) ** 3) * (1 - Math.max(0, (t - 0.45) / 0.55) ** 1.6);
      if (s > 0.004 && this.field.inView(p.x, p.y, p.z, 0.5))
        r.reset()
          .move(p.x, p.y, p.z)
          .ry(p.turn + p.at * 0.5)
          .rx(p.turn * 1.7)
          .box(s, s, s, p.c);
      this.puffs[n++] = p;
    }
    this.puffs.length = n;
  }
  /** A crown of short jets and a few faster beads. Reuse the paint spray batch, without staining. */
  splash(x: number, y: number, z: number, strength: number) {
    if (!this.visible || replaying()) return;
    this.sound(S.splash, x, y, z, strength);
    if (still() || (this.cam.x - x) ** 2 + (this.cam.z - z) ** 2 > 80 ** 2) return;
    this.field.ripples.add(x, z, strength);
    const phase = Math.random() * Math.PI * 2;
    const count = Math.ceil(strength * (saving() ? 14 : 28));
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.4;
      const speed = strength * (1.3 + Math.random() * 2.1);
      const vy = (2.8 + Math.random() * 2.7) * strength;
      const s = (0.055 + Math.random() * 0.085) * strength;
      this.list.push({
        x,
        y: y + 0.05,
        z,
        vx: Math.cos(a) * speed,
        vz: Math.sin(a) * speed,
        vy,
        s,
        at: 0,
        life: vy / 6,
        c: i % 3 ? '#d6faff' : '#74d8f8',
        stain: false,
      });
    }
    if (this.list.length > DROPS) this.list.splice(0, this.list.length - DROPS);
  }
  /** Moves them on, and draws those still in the air with `r`. */
  draw(w: World, dt: number, r: Rig) {
    this.drift(dt);
    let n = 0;
    for (const d of this.list) {
      d.at += dt;
      if (d.at > d.life) continue;
      const x = d.x;
      const y = d.y;
      const z = d.z;
      d.x += d.vx * dt;
      d.y += (d.vy - 6 * dt) * dt;
      d.z += d.vz * dt;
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
        r.reset()
          .move(d.x, d.y, d.z)
          .ry(Math.atan2(-d.vx, -d.vz))
          .rx(Math.atan2(d.vy, Math.hypot(d.vx, d.vz)))
          .box(s, s, length, d.c);
      }
      this.list[n++] = d;
    }
    this.list.length = n;
  }
}
