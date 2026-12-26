// Whichever toy a browser is drawing or hearing now, as its kind asks about it, and what it can do besides being drawn.
// There is one of each of these, so that nothing is made anew each frame.
import { still } from '../../../kit/canvas/motion.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Spot, Stage } from '../parts.ts';
import { out, type Effects, type Look, type Toy } from './toy.ts';

/**
 * From here on, in metres, a sound is made in your own ears, as those with a place of their own have faded away by 46
 * m.
 */
const EARS = 30;
/** How far off bits and splashes are still thrown up, in metres. */
const BITS = 90;
const SPLASHES = 70;
/** Seconds after which whatever has happened to one is long over. */
const AGES = 1e5;
const GLOW: Light = [0.5, 0.5, 0.5, 1];

/**
 * One of them as it is here: when it was last splatted by this browser's own clock, all told and hold by hold, and the
 * light where it stands.
 */
export type Shown = { t: Toy; at: number; ats: number[]; c: string; d: number; light: Float32Array };

/** From the world's metres to the toy's own. */
function within(t: Toy, at: Spot): Spot {
  const x = at.x - t.x;
  const z = at.z - t.z;
  return { x: x * t.c - z * t.s, y: at.y - t.y, z: x * t.s + z * t.c };
}

export class Subject implements Look {
  shown!: Shown;
  /** Seconds by this browser's own clock, and by the match's. */
  time = 0;
  clock = 0;
  where: ((id: number) => Spot | undefined) | null = null;
  private readonly field: Stage['field'];
  private readonly all: readonly Shown[];
  constructor(field: Stage['field'], all: readonly Shown[]) {
    this.field = field;
    this.all = all;
  }
  /** Seconds since then. Never without end, as there is no sine of that. */
  private past(at = -Infinity) {
    return still() ? AGES : Math.min(AGES, this.time - at);
  }
  get n() {
    return this.shown.t.n;
  }
  get on() {
    return this.shown.t.on;
  }
  get is() {
    return this.shown.t.is;
  }
  get i() {
    return this.shown.t.i;
  }
  get c() {
    return this.shown.c;
  }
  get age() {
    return this.past(this.shown.at);
  }
  since(on: number) {
    return this.past(this.shown.ats[on]);
  }
  get now() {
    return still() ? 0 : this.time;
  }
  get far() {
    return this.shown.d;
  }
  who(id: number) {
    const p = this.where?.(id);
    return p ? within(this.shown.t, p) : null;
  }
  kin(name: string) {
    const other = this.all.find(a => a.t.k.name === name)?.t;
    return other ? within(this.shown.t, other) : null;
  }
  /** Some kinds hand this on by itself. */
  readonly lit = (on: boolean) => {
    this.field.things.light = on ? GLOW : (this.shown.light as unknown as Light);
    return this.field.things.rig;
  };
  mist() {
    const { x, y, z, yaw } = this.shown.t;
    this.field.streaks.light = GLOW;
    return this.field.streaks.rig.reset().move(x, y, z).ry(yaw);
  }
}

export class Doing implements Effects {
  private readonly stage: Stage;
  private readonly subject: Subject;
  constructor(stage: Stage, subject: Subject) {
    this.stage = stage;
    this.subject = subject;
  }
  /** From somewhere further off than places are heard from: in the ear nearer to it, and fainter the further it is. */
  private afar(sound: Sound, x: number, y: number, z: number, loud: number, carry: number) {
    const { cam } = this.stage.field;
    const dx = x - cam.position.x;
    const dz = z - cam.position.z;
    const d = Math.max(EARS, Math.hypot(dx, y - cam.position.y, dz));
    if (d >= carry) return;
    const e = cam.matrixWorld.elements;
    this.stage.tell(sound, ((dx * e[0] + dz * e[2]) / d) * 0.7, (0.19 * loud * (carry - d)) / (carry - EARS));
  }
  play(sound: Sound, loud = 1, carry = 46, by?: number) {
    const { t } = this.subject.shown;
    const c = this.stage.field.cam.position;
    const at = { x: t.x, y: t.y + 1, z: t.z };
    if (Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) >= EARS) {
      this.afar(sound, at.x, at.y, at.z, loud, carry);
      return;
    }
    this.stage.sound(sound, at.x, at.y, at.z, loud, {
      follow: () => {
        const p = by === undefined ? undefined : this.subject.where?.(by);
        return p ? { x: p.x, y: p.y + 1.4, z: p.z } : at;
      },
    });
  }
  from(x: number, y: number, z: number, sound: Sound, loud = 1, carry = 46) {
    const p = out(this.subject.shown.t, x, y, z);
    this.afar(sound, p.x, p.y, p.z, loud, carry);
  }
  burst(x: number, y: number, z: number, c: string, n: number, wide = 1, stain = false) {
    if (this.subject.shown.d >= BITS) return;
    const p = out(this.subject.shown.t, x, y, z);
    this.stage.burst([p.x, p.y, p.z], [0, 1, 0], c, n, wide, stain);
  }
  wet(x: number, y: number, z: number, strength: number) {
    if (this.subject.shown.d >= SPLASHES) return;
    const p = out(this.subject.shown.t, x, y, z);
    this.stage.splash(p.x, p.y, p.z, strength);
  }
}
