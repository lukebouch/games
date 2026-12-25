// One clockwork souvenir per map. The head and the duck it belongs to already
// exist in the level. A spring, a hat and a key share the wildlife draw call.
import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import { lightAt } from './bake.ts';
import { cast, type Box, type World } from './world.ts';
import type { SceneryCue } from './scenery.ts';

const gold = '#f9b437', glint = '#ffe887', brass = '#ac5829', ink = '#17233d', cream = '#fff1ce';
/** Draws what pops off its head, which goes round as `turn` does, in radians. */
export type Hat = (r: Rig, turn: number) => void;
const sides = [-1, 1] as const;
const TAU = Math.PI * 2;

function key(r: Rig, angle: number) {
  r.rx(angle).box(.15, .045, .045, brass, .07).box(.051, .083, .083, glint, .03);
  r.move(.18, 0, 0).box(.109, .033, .046, gold);
  for (const s of sides) {
    for (const p of sides) {
      r.push().move(p * .058, s * .032, 0).rz(-s * p * .49).box(.034, .08, .044, gold).pop();
      r.push().move(p * .061, s * .093, 0).rz(s * p * .43).box(.034, .075, .044, gold).pop();
    }
    r.box(.111, .032, .046, glint, 0, .13 * s);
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
    const x = (top.x0 + top.x1) / 2, z = (top.z0 + top.z1) / 2;
    const hit = cast(w, x, top.y0, z, 0, -1, 0, .2);
    if (!hit || hit.box < 0) return;
    const body = w.boxes[hit.box];
    if (top.emit === 'bell' ? !body.hide : body.voice !== 'quack') return;
    return new Windup(w, top, body, x, z);
  }
  private constructor(w: World, top: Box, body: Box, x: number, z: number) {
    this.hat = w.decor?.hat;
    this.x = x; this.y = top.y1; this.z = z;
    this.body = body; this.bell = top.emit === 'bell';
    this.yaw = this.bell ? 0 : Math.atan2(x - (body.x0 + body.x1) / 2, z - (body.z0 + body.z1) / 2);
    lightAt(w, x, this.y + .1, z, this.light);
    for (let i = 0; i < 3; i++) this.light[i] *= .5;
  }
  wind(t: number) {
    if (t - this.wound <= 2.8) return;
    this.wound = t;
    this.pending = true;
  }
  draw(r: Rig, eye: Vector3, t: number, hear?: SceneryCue) {
    const d = Math.hypot(this.x - eye.x, this.y - eye.y, this.z - eye.z);
    if (d > 32 || d < .4) return;
    const age = t - this.wound, u = age >= 2.6 || age <= 0 ? 0 : age / 2.6;
    // The key unwinds quickly. The spring pops high, bounces and settles back on the head.
    const turn = TAU * (1 - (1 - u) ** 3), lift = .205 * Math.abs(Math.sin(12 * u)) * (1 - u) ** 2;
    if (this.pending && age >= .16) {
      this.pending = false;
      if (d < 16 && age < .3) hear?.('ratchet', this.x, this.y + lift / 2, this.z, .32);
    }
    r.reset().move(this.x, this.y, this.z).ry(this.yaw);
    if (!this.bell) {
      // Painted catchlights. A quick wink as the hat snaps upwards.
      for (const s of sides) {
        if (s === 1 && age > .125 && age < .315) {
          r.box(.082, .094, .044, '#ffca29', .12, -.1275, .222).box(.083, .017, .016, ink, .12, -.13, .247);
        } else r.box(.025, .026, .015, cream, s * .12 - .012, -.111, .241);
      }
    }
    r.push();
    if (this.bell) r.ry(Math.PI).move(.22, -.36, 0).scale(.81);
    else r.move(.335, -.568, -.16);
    key(r, turn * 3 - .13);
    r.pop();
    if (lift > .001) {
      r.up(.055, lift, .055, brass);
      for (let j = 1; j < 4; j++) r.box(.09, .016, .09, glint, 0, lift * j / 4);
    }
    this.hat?.(r.move(0, lift, 0).ry(turn).rz(lift * .94), turn);
  }
}
