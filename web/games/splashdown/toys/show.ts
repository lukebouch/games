// What browsers draw, play and stop balls on for the toys. How each looks and sounds is in its entry in table.ts.
import { TICK } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Show, Spot } from '../parts.ts';
import { KINDS } from './table.ts';
import {
  DONE,
  Field,
  STANDS,
  furnish,
  newToy,
  out,
  settle,
  type Effects,
  type Kind,
  type Look,
  type Toy,
} from './toy.ts';

/**
 * How far off most can be seen, in metres, and how far off their shadows and everything that runs on are bothered with.
 */
const SEEN = 62;
const NEAR = 26;
const RUNS = 60;
/** The most shadows at once: everyone else's come out of the same few. */
const SHADOWS = 9;
/**
 * Seconds ago at the most that something can have happened for it to be heard now by someone who has only just been
 * told.
 */
const LATE = 2;
/**
 * From here on, in metres, a sound is made in your own ears, as those with a place of their own have faded away by 46
 * m.
 */
const EARS = 30;
/** Seconds after which whatever has happened to one is long over. */
const AGES = 1e5;
const GLOW: Light = [0.5, 0.5, 0.5, 1];
const NOBODY: readonly number[] = [];

/**
 * One of them as it is here: when it was last splatted by this browser's own clock, all told and hold by hold, and the
 * light where it stands.
 */
type Shown = { t: Toy; at: number; ats: number[]; c: string; d: number; light: Float32Array };

export const showToys: Show = s => {
  const { field } = s;
  const yard = new Field();
  const all: Shown[] = [];
  const near: Shown[] = [];
  let told: number[] | null = null;
  let done: number[] | null = null;
  let time = 0;
  let clock = 0;
  let where: ((id: number) => Spot | undefined) | null = null;
  let sweep = 0;
  let spied: readonly number[] = [];
  let cross: readonly [x: number, z: number] | null = null;
  let tick = 0;
  /**
   * Whichever toy is being drawn or heard now. There is one of each of these, so that nothing is made anew each frame.
   */
  let q!: Shown;
  const quiet = () => still();
  /** Never without end, as there is no sine of that. */
  const since = (at = -Infinity) => (quiet() ? AGES : Math.min(AGES, time - at));
  const look: Look = {
    get n() {
      return q.t.n;
    },
    get on() {
      return q.t.on;
    },
    get is() {
      return q.t.is;
    },
    get i() {
      return q.t.i;
    },
    get c() {
      return q.c;
    },
    get age() {
      return since(q.at);
    },
    since: on => since(q.ats[on]),
    get now() {
      return quiet() ? 0 : time;
    },
    get clock() {
      return clock;
    },
    get far() {
      return q.d;
    },
    who(id) {
      const p = where?.(id);
      const { t } = q;
      if (!p) return null;
      const x = p.x - t.x;
      const z = p.z - t.z;
      return { x: x * t.c - z * t.s, y: p.y - t.y, z: x * t.s + z * t.c };
    },
    kin(name) {
      const o = all.find(a => a.t.k.name === name)?.t;
      const { t } = q;
      if (!o) return null;
      const x = o.x - t.x;
      const z = o.z - t.z;
      return { x: x * t.c - z * t.s, y: o.y - t.y, z: x * t.s + z * t.c };
    },
    lit(on) {
      field.things.light = on ? GLOW : (q.light as unknown as Light);
      return field.things.rig;
    },
    mist() {
      field.streaks.light = GLOW;
      return field.streaks.rig.reset().move(q.t.x, q.t.y, q.t.z).ry(q.t.yaw);
    },
  };
  /** From somewhere further off than places are heard from: in the ear nearer to it, and fainter the further it is. */
  function afar(sound: Sound, x: number, y: number, z: number, loud: number, carry: number) {
    const c = field.cam.position;
    const dx = x - c.x;
    const dz = z - c.z;
    const d = Math.max(EARS, Math.hypot(dx, y - c.y, dz));
    const e = field.cam.matrixWorld.elements;
    if (d < carry) s.tell(sound, ((dx * e[0] + dz * e[2]) / d) * 0.7, (0.19 * loud * (carry - d)) / (carry - EARS));
  }
  const fx: Effects = {
    play(sound, loud = 1, carry = 46, by) {
      const { t } = q;
      const c = field.cam.position;
      const x = t.x;
      const y = t.y + 1;
      const z = t.z;
      const d = Math.hypot(x - c.x, y - c.y, z - c.z);
      const at = { x, y, z };
      if (d < EARS) {
        s.sound(sound, x, y, z, loud, {
          follow: () => {
            const p = by === undefined ? undefined : where?.(by);
            return p ? { x: p.x, y: p.y + 1.4, z: p.z } : at;
          },
        });
        return;
      }
      afar(sound, x, y, z, loud, carry);
    },
    from(x, y, z, sound, loud = 1, carry = 46) {
      const p = out(q.t, x, y, z);
      afar(sound, p.x, p.y, p.z, loud, carry);
    },
    burst(x, y, z, c, n, wide = 1, stain = false) {
      if (q.d < 90) {
        const p = out(q.t, x, y, z);
        s.burst([p.x, p.y, p.z], [0, 1, 0], c, n, wide, stain);
      }
    },
    wet(x, y, z, strength) {
      if (q.d < 70) {
        const p = out(q.t, x, y, z);
        s.splash(p.x, p.y, p.z, strength);
      }
    },
  };
  /** Sets them all out, or moves whichever has got up and gone. */
  function place(l: number[]) {
    for (let i = 0; i * STANDS < l.length; i++) {
      const o = i * STANDS;
      const k: Kind | undefined = KINDS[l[o]];
      const had = all[i];
      if (!k) continue;
      if (
        had &&
        had.t.k === k &&
        had.t.x === l[o + 1] &&
        had.t.y === l[o + 2] &&
        had.t.z === l[o + 3] &&
        had.t.yaw === l[o + 4]
      )
        continue;
      const t = newToy(i, k, { x: l[o + 1], y: l[o + 2], z: l[o + 3] }, l[o + 4], l[o + 5]);
      const light = new Float32Array(4);
      if (had) {
        t.n = had.t.n;
        t.t = had.t.t;
        t.by = had.t.by;
        t.on = had.t.on;
      }
      field.light(t.x, t.y + 0.9, t.z, light);
      all[i] = { t: settle(t), at: had?.at ?? -Infinity, ats: had?.ats ?? [], c: had?.c ?? '#f4ecd6', d: 0, light };
    }
    all.length = l.length / STANDS;
    yard.set(all.map(a => a.t));
    const w = s.world();
    if (w) furnish(w, yard);
  }
  function change(l: number[], now: number) {
    for (const a of all) {
      const o = a.t.i * DONE;
      const { t } = a;
      const was = t.t;
      if (t.n === l[o] && was === l[o + 1] && t.by === l[o + 2] && t.on === l[o + 3]) continue;
      t.n = l[o];
      t.t = l[o + 1];
      t.by = l[o + 2];
      t.on = l[o + 3];
      settle(t);
      if (t.by) a.c = s.colour(t.by);
      if (t.t === was) continue;
      const ago = Math.max(0, (now - t.t) * TICK);
      a.at = time - ago;
      if (t.on < 32) a.ats[t.on] = a.at;
      if (ago < LATE && t.k.hear) {
        q = a;
        a.d = apart(a);
        t.k.hear(look, fx);
      }
    }
  }
  const apart = (a: Shown) => {
    const c = field.cam.position;
    return Math.hypot(a.t.x - c.x, a.t.y + 1 - c.y, a.t.z - c.z);
  };
  return {
    view(v, o) {
      tick = v.tick;
      sweep = o.sweep ?? 0;
      spied = o.spied ?? NOBODY;
      cross = o.cross ?? null;
      if (v.toys !== told) {
        place((told = v.toys));
        done = null;
      }
      if (v.toyed !== done) change((done = v.toyed), v.tick);
    },
    frame(dt, at, part) {
      time += dt;
      clock = (at + part) * TICK;
      for (const a of all) {
        const { runs, sky, always } = a.t.k;
        if (!runs || (!always && (time - a.at > (sky?.long ?? 12) || quiet()))) continue;
        a.d = apart(a);
        if (sky || a.d < RUNS) {
          q = a;
          runs(look, fx, dt);
        }
      }
    },
    draw(_, __, at) {
      where = at;
      near.length = 0;
      for (const a of all) {
        const { k } = a.t;
        a.d = apart(a);
        const up = (k.tall ?? 2.4) / 2;
        if (a.d < (k.seen ?? SEEN) && field.inView(a.t.x, a.t.y + up, a.t.z, (k.size ?? 1.5) + up + 0.4)) near.push(a);
      }
      // The nearest first, in case there is ever no room for all of them.
      near.sort((a, b) => a.d - b.d);
      const r = field.things.rig;
      let shadows = 0;
      for (const a of near) {
        q = a;
        const { t } = a;
        const wide = t.k.shade ?? 1;
        look.lit(false);
        t.k.look(
          r
            .reset()
            .move(t.x, t.y + (t.k.where.some(w => w.by === 'sea') ? s.heave(t.x, t.z) : 0), t.z)
            .ry(t.yaw),
          look,
        );
        if (wide && a.d < NEAR && shadows < SHADOWS) {
          shadows++;
          field.shades.rig
            .reset()
            .move(t.x, t.y + 0.012, t.z)
            .ry(t.yaw)
            .box(wide, 0.004, wide * 0.9, '#000');
        }
      }
      for (const a of all) {
        const { t } = a;
        const { sky } = t.k;
        // Without motion there is none of it, as `age` is by then long past.
        if (!sky || time - a.at > sky.long || quiet()) continue;
        q = a;
        sky.look(look.lit(true).reset().move(t.x, t.y, t.z).ry(t.yaw), look);
      }
    },
    pins: () => (cross ? [{ x: cross[0], z: cross[1], c: '#e0301e', kind: 'cross' }] : []),
    finds(x, z) {
      if (sweep > tick) return true;
      for (const id of spied) {
        const p = where?.(id);
        if (p && Math.abs(p.x - x) < 1 && Math.abs(p.z - z) < 1) return true;
      }
      return false;
    },
    blocks: (...way) => yard.cast(...way, clock)?.f ?? null,
    soft: ([x, y, z]) =>
      (yard.near(x, z) ?? []).some(
        t => Math.hypot(t.x - x, t.z - z) < (t.k.size ?? 1.5) + 0.6 && y > t.y - 1 && y < t.y + 9,
      ),
  };
};
