// The cannons as the browser draws them: the barrel as it is wound up, the bang, and whoever is in one or shot from it.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Spot } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import type { Point } from './cable.ts';
import { AIMED, BANG, LOADED, PULL, SNOUT, barrelAt, type Cannon } from './lines.ts';
import { CREAM, FLAGS, FUSE, GLOW, SUN, barrel } from './models.ts';
import { spread, type Puffs } from './puffs.ts';
import { jumpKey, type Scene } from './scene.ts';
import * as S from './sounds.ts';
import type { Rider, Riders } from './riders.ts';

type Gun = {
  cannon: Cannon;
  /** Ticks into its firing that its barrel is drawn at, which winds down again after, and the way that points. */ wound: number;
  aim: Point;
  /** When it last went off. */ fired: number;
  light: Float32Array;
  /** Ticks since whoever is in it got in, or -1. */ waited: number;
};
/** How far off a cannon is heard, in metres. */
const REPORT = 300;
const SMOKE = '#d8d2c6';
/** Ticks before the bang that the barrel starts to swell. */
const TENSE = 26;
/** Seconds after the bang that it is still springing back. */
const RECOILS = 1.4;
/** What there is to hear while they wait: from how many ticks after they got in, what, and how loud. */
const WAITING: readonly (readonly [number, Sound, number])[] = [
  [LOADED * 0.6, S.winding, 0.8],
  [AIMED, S.fizz((BANG - AIMED) * TICK), 0.8],
  [AIMED + 4, S.roll((BANG - AIMED - 8) * TICK), 1],
];

export class CannonShow {
  private readonly scene: Scene;
  private readonly puffs: Puffs;
  private readonly guns: Gun[];
  constructor(scene: Scene, puffs: Puffs, cannons: readonly Cannon[]) {
    this.scene = scene;
    this.puffs = puffs;
    this.guns = cannons.map(c => ({
      cannon: c,
      wound: 0,
      aim: barrelAt(c, 0, { x: 0, y: 0, z: 0 }),
      fired: -9,
      light: scene.lightAt(c.pivot.x, c.pivot.y + 1.2, c.pivot.z),
      waited: -1,
    }));
  }
  private find(n: number) {
    return this.guns.find(gun => gun.cannon.n === n);
  }

  // ---- Whoever is in one
  climbedIn(r: Rider) {
    const gun = this.find(r.n);
    if (gun) this.scene.hear(S.climbIn, gun.cannon.pivot, { loud: 0.9 });
  }
  /** Bang: smoke straight out and in a ring, and paper in every colour of its flags. */
  fire(n: number, own: boolean) {
    const gun = this.find(n);
    if (!gun) return;
    gun.fired = this.scene.time;
    gun.wound = BANG;
    const { from, d } = gun.cannon;
    const x = from.x;
    const y = from.y + 1.65;
    const z = from.z;
    const { stage } = this.scene;
    if (own) {
      stage.tell(S.boom, 0, 1);
      stage.tell(S.wheee, 0, 0.7);
    } else {
      this.scene.hear(S.boom, { x, y, z }, { reach: REPORT });
      this.scene.hear(S.wheee, { x, y, z }, { loud: 0.8, reach: 90 });
    }
    for (let i = 0; i < 34; i++) {
      const a = i * 0.65;
      const out = 1.5 + Math.random() * 4;
      const speed = i < 16 ? 11 + Math.random() * 9 : 2 + Math.random() * 3;
      this.puffs.add({
        at: [x - d.x * 0.4, y - d.y * 0.4, z - d.z * 0.4],
        go: [d.x * speed + Math.cos(a) * out, d.y * speed + spread(1.5), d.z * speed + Math.sin(a) * out],
        life: 0.9 + Math.random() * 1.3,
        size: 0.6 + Math.random() * 0.5,
        grow: 2.8,
        lift: 0.7,
        c: i % 5 ? CREAM : SMOKE,
      });
    }
    for (const c of FLAGS) stage.burst([x, y, z], [d.x * 1.4, d.y * 1.4, d.z * 1.4], c, 9, 0.9);
  }
  /** A trail of smoke behind whoever was shot, for a while. */
  trail(r: Rider, at: Spot, dt: number) {
    const age = this.scene.time - r.since;
    if (age >= 2.2 || (r.due -= dt) > 0) return;
    r.due = 0.035;
    this.puffs.add({
      at: [at.x + spread(0.2), at.y + 0.9 + spread(0.2), at.z + spread(0.2)],
      go: [spread(0.4), spread(0.4), spread(0.4)],
      life: 1.5,
      size: 0.5 * (1.2 - age / 2.4),
      grow: 1.9,
      lift: 0.3,
      c: Math.random() < 0.3 ? SMOKE : CREAM,
    });
  }
  /** Down in a puff. */
  landed(at: Spot, own: boolean) {
    if (own) this.scene.stage.tell(S.poof, 0, 1);
    else this.scene.hear(S.poof, at);
    for (let i = 0; i < 20; i++) {
      const a = i * 0.63;
      const out = 2 + Math.random() * 2.6;
      this.puffs.add({
        at: [at.x, at.y + 0.3, at.z],
        go: [Math.cos(a) * out, 0.6 + Math.random() * 1.8, Math.sin(a) * out],
        life: 0.8 + Math.random() * 0.8,
        size: 0.5,
        grow: 2.4,
        lift: 0.5,
        c: i % 4 ? CREAM : '#e4d5a8',
      });
    }
  }
  /** In the barrel, along it, once they have climbed in. */
  hangInside(r: Rider): Hang | null {
    const gun = this.find(r.n);
    if (!gun || r.along < 14) return null;
    const { aim } = gun;
    return {
      yaw: Math.atan2(-aim.x, -aim.z),
      pitch: Math.asin(clamp(aim.y, -1, 1)) - Math.PI / 2,
      roll: 0,
      hands: [
        [-0.3, 0.1, -0.2],
        [0.3, 0.1, -0.2],
      ],
    };
  }
  /** Head first through the air, one fist out in front. */
  hangShot(r: Rider): Hang | null {
    const gun = this.find(r.n);
    if (!gun) return null;
    const { v } = gun.cannon;
    const t = r.along * TICK;
    const climb = Math.atan2(v.y - PULL * t, Math.hypot(v.x, v.z));
    const roll = still() ? 0 : Math.max(0, 1 - t / 1.4) ** 2 * 12.57;
    return { yaw: Math.atan2(-v.x, -v.z), pitch: climb - 1.35, roll, grip: [-0.3, 1.32, -0.1] };
  }
  /** What there is to do for whoever has been in one for that many ticks. */
  ask(ticks: number) {
    if (ticks < AIMED) return `${jumpKey()} to climb out`;
    return `${Math.max(1, Math.ceil(((BANG - ticks) * TICK) / 0.45))}…`;
  }

  // ---- What goes by the clock
  step(dt: number, riders: Riders) {
    for (const gun of this.guns) {
      let waited = -1;
      for (const r of riders.each()) {
        if (r.on === 'barrel' && r.n === gun.cannon.n) waited = r.along;
      }
      if (waited < 0) {
        const rests = this.scene.time - gun.fired < 1.1;
        gun.wound = Math.max(0, Math.min(gun.wound, AIMED + 40) - dt * 60 * (rests ? 0 : 0.7));
      } else {
        const { x, y, z } = gun.cannon.pivot;
        for (const [when, sound, loud] of WAITING) {
          if (waited >= when && gun.waited < when) this.scene.hear(sound, { x, y: y + 1, z }, { loud, reach: 70 });
        }
        gun.wound = waited;
      }
      gun.waited = waited;
      barrelAt(gun.cannon, gun.wound, gun.aim);
    }
  }

  // ---- Drawing
  draw(boxes: Boxes) {
    for (const gun of this.guns) {
      const { x, y, z } = gun.cannon.pivot;
      if (this.scene.stage.field.inView(x, y, z, 5)) this.drawGun(boxes, gun);
    }
  }
  private drawGun(boxes: Boxes, gun: Gun) {
    const { pivot } = gun.cannon;
    const { aim, waited } = gun;
    const { time } = this.scene;
    const rig = boxes.rig;
    const calm = still();
    const age = time - gun.fired;
    const lit = waited >= AIMED;
    const burnt = (waited - AIMED) / (BANG - AIMED);
    let fuse = age < 2.6 ? 0 : 1;
    if (lit) fuse = 1 - burnt;
    const { fat, kick } = strain(age, waited, time, calm);
    const shake = calm || !lit ? 0 : (0.012 * (waited - AIMED)) / (BANG - AIMED);
    boxes.light = gun.light;
    rig
      .reset()
      .move(pivot.x + Math.sin(time * 91) * shake, pivot.y + Math.sin(time * 77) * shake, pivot.z)
      .ry(Math.atan2(-aim.x, -aim.z))
      .rx(Math.asin(clamp(aim.y, -1, 1)));
    barrel(rig, fat, kick, fuse);
    if (lit && fuse > 0) {
      boxes.light = GLOW;
      const s = 0.16 + (calm ? 0 : 0.07 * Math.sin(time * 40));
      rig
        .push()
        .move(0, FUSE.up + fuse * 0.62, FUSE.back + fuse * 0.2 + kick)
        .ry(time * 9)
        .rz(time * 7)
        .box(s, s, s, '#fff3b0')
        .rx(0.8)
        .box(s * 1.6, 0.05, 0.05, SUN)
        .box(0.05, s * 1.7, 0.05, '#ff9a2e')
        .box(0.05, 0.05, s * 1.5, SUN)
        .pop();
    }
    if (age < 0.09) {
      boxes.light = GLOW;
      rig.box(1.7, 1.7, 0.7, '#fff3b0', 0, 0, -SNOUT - 0.4).box(1, 1, 1.6, SUN, 0, 0, -SNOUT - 0.9);
    }
  }
}
/** How far a barrel swells and has jumped back, `age` seconds after it went off or as it is about to. */
function strain(age: number, waited: number, time: number, calm: boolean) {
  if (age < RECOILS) return { fat: -0.55 * Math.exp(-age * 4) * Math.cos(age * 19), kick: 0.85 * Math.exp(-age * 5) };
  const tense = waited > BANG - TENSE ? (waited - BANG + TENSE) / TENSE : 0;
  return { fat: tense * tense * (1 + (calm ? 0 : 0.18 * Math.sin(time * 70))), kick: tense * 0.18 };
}
