// One clockwork souvenir per map. The head and the duck it belongs to already
// exist in the level. A spring, a hat and a key share the wildlife draw call.
import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import { lightAt } from './bake.ts';
import { cast, type Box, type World } from './world.ts';
import type { SceneryCue } from './scenery.ts';

const gold = '#f9b437';
const glint = '#ffe887';
const brass = '#ac5829';
const ink = '#17233d';
const cream = '#fff1ce';
/** Draws what pops off its head, which goes round as `turn` does, in radians. */
export type Hat = (r: Rig, turn: number) => void;
const sides = [-1, 1] as const;
const TAU = Math.PI * 2;

function key(r: Rig, angle: number) {
  r.rx(angle).box(0.15, 0.045, 0.045, brass, 0.07).box(0.051, 0.083, 0.083, glint, 0.03);
  r.move(0.18, 0, 0).box(0.109, 0.033, 0.046, gold);
  for (const s of sides) {
    for (const p of sides) {
      r.push()
        .move(p * 0.058, s * 0.032, 0)
        .rz(-s * p * 0.49)
        .box(0.034, 0.08, 0.044, gold)
        .pop();
      r.push()
        .move(p * 0.061, s * 0.093, 0)
        .rz(s * p * 0.43)
        .box(0.034, 0.075, 0.044, gold)
        .pop();
    }
    r.box(0.111, 0.032, 0.046, glint, 0, 0.13 * s);
  }
}

export class Windup {
  private x: number;
  private y: number;
  private z: number;
  private yaw: number;
  private bell: boolean;
  private hat?: Hat;
  private wound = -Infinity;
  private pending = false;
  readonly light = new Float32Array(4);
  readonly body: Box;
  /** Use the original solid under a decorative head or loop for the hit test.
   * Its offset from the head gives the facing after turning a piece. */
  static at(w: World, top: Box) {
    const x = (top.x0 + top.x1) / 2;
    const z = (top.z0 + top.z1) / 2;
    const hit = cast(w, x, top.y0, z, 0, -1, 0, 0.2);
    if (!hit || hit.box < 0) return;
    const body = w.boxes[hit.box];
    if (top.emit === 'bell' ? !body.hide : body.voice !== 'quack') return;
    return new Windup(w, top, body, x, z);
  }
  private constructor(w: World, top: Box, body: Box, x: number, z: number) {
    this.hat = w.decor?.hat;
    this.x = x;
    this.y = top.y1;
    this.z = z;
    this.body = body;
    this.bell = top.emit === 'bell';
    this.yaw = this.bell ? 0 : Math.atan2(x - (body.x0 + body.x1) / 2, z - (body.z0 + body.z1) / 2);
    lightAt(w, x, this.y + 0.1, z, this.light);
    for (let i = 0; i < 3; i++) this.light[i] *= 0.5;
  }
  wind(t: number) {
    if (t - this.wound <= 2.8) return;
    this.wound = t;
    this.pending = true;
  }
  draw(r: Rig, eye: Vector3, t: number, hear?: SceneryCue) {
    const d = Math.hypot(this.x - eye.x, this.y - eye.y, this.z - eye.z);
    if (d > 32 || d < 0.4) return;
    const age = t - this.wound;
    const u = age >= 2.6 || age <= 0 ? 0 : age / 2.6;
    // The key unwinds quickly. The spring pops high, bounces and settles back on the head.
    const turn = TAU * (1 - (1 - u) ** 3);
    const lift = 0.205 * Math.abs(Math.sin(12 * u)) * (1 - u) ** 2;
    if (this.pending && age >= 0.16) {
      this.pending = false;
      if (d < 16 && age < 0.3) hear?.('ratchet', this.x, this.y + lift / 2, this.z, 0.32);
    }
    r.reset().move(this.x, this.y, this.z).ry(this.yaw);
    if (!this.bell) {
      // Painted catchlights. A quick wink as the hat snaps upwards.
      for (const s of sides) {
        if (s === 1 && age > 0.125 && age < 0.315) {
          r.box(0.082, 0.094, 0.044, '#ffca29', 0.12, -0.1275, 0.222).box(0.083, 0.017, 0.016, ink, 0.12, -0.13, 0.247);
        } else {
          r.box(0.025, 0.026, 0.015, cream, s * 0.12 - 0.012, -0.111, 0.241);
        }
      }
    }
    r.push();
    if (this.bell) r.ry(Math.PI).move(0.22, -0.36, 0).scale(0.81);
    else r.move(0.335, -0.568, -0.16);
    key(r, turn * 3 - 0.13);
    r.pop();
    if (lift > 0.001) {
      r.up(0.055, lift, 0.055, brass);
      for (let j = 1; j < 4; j++) r.box(0.09, 0.016, 0.09, glint, 0, (lift * j) / 4);
    }
    this.hat?.(
      r
        .move(0, lift, 0)
        .ry(turn)
        .rz(lift * 0.94),
      turn,
    );
  }
}
