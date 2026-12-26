// What the browser draws, plays and says of the snow on the mountains, and of an avalanche.
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Show } from '../parts.ts';
import { nearest } from '../finale/trip.ts';
import { ploughed } from '../railway/weather.ts';
import { want } from '../sound/moments.ts';
import { Lumps } from '../wave/spray.ts';
import { Ahead } from './ahead.ts';
import { Drift } from './drift.ts';
import { pathOf } from './path.ts';
import { Powder } from './powder.ts';
import { Puffs } from './puffs.ts';
import { CRACK, EVERY, LASTS, STEPS, lay, sample, slideOf, stepAt, type Slide } from './slide.ts';
import { buried, sliding } from './snowed.ts';
import * as S from './sounds.ts';
import { stuff } from './stuff.ts';

/** Milliseconds a frame may spend catching up, for whoever gets here while it runs, and on looking ahead. */
const SPARE = 7;
const AHEAD = 2.5;
/** Seconds of play before the radio mentions the snow, and the most into it that it still does. */
const WARNS = 38;
const LATE = 90;
/** Seconds after the crack that anyone is still told of it. */
const NEWS = 14;
/**
 * How far off the crack is heard as well as can be, and the running snow, and how far off it is felt by the music, in
 * metres.
 */
const HEARD = 110;
const NEAR = 48;
const FEARED = 95;
/** How far eyes are above feet. */
const EYES = 1.6;

type On = {
  id: number;
  face: number;
  s: Slide;
  drift: Drift;
  ahead: Ahead;
  map: HTMLCanvasElement | null;
  high: Float64Array;
  /** The last step whose snow has been laid. */ n: number;
  /** Whether it has been told of, and heard to crack and to set. */ told: boolean;
  cracked: boolean;
  set: boolean;
};

export const showAvalanche: Show = stage => {
  const { field, tell, news, sound } = stage;
  let on: On | null = null;
  let world: World | null = null;
  let powder: Powder | null = null;
  let puffs: Puffs | null = null;
  let lumps: Lumps | null = null;
  let time = 0;
  let next = 0;
  let spin = 0;
  let fear = 0;
  let warned = false;
  let dug = 0;
  let was = false;
  function begin(w: World, id: number, face: number, start: number) {
    end();
    const s = slideOf(w, { id, face });
    const high = Float64Array.from(w.terrain.h);
    const first = s.after(0);
    // For whoever comes in after it, that is all in its last step.
    if (first) lay(w, s, first, high);
    w.high = high;
    on = {
      id,
      face,
      s,
      drift: new Drift(w, s),
      ahead: new Ahead(w, face),
      map: null,
      high,
      n: 0,
      told: false,
      cracked: start > 0,
      set: start > 0,
    };
    field.stage.add(on.drift.mesh);
    powder?.start(s);
  }
  function end() {
    on?.drift.dispose();
    on = null;
    fear = 0;
    if (powder) powder.on = powder.alive = false;
    lumps?.dispose();
    lumps = null;
    puffs?.dispose();
    puffs = null;
    if (world) world.high = undefined;
  }
  /**
   * Lays what has set as the match does, a row in eight with every step, so that the ground is the same here as there.
   */
  function follow(w: World, o: On, step: number) {
    if (step - o.n > 10 || (step >= STEPS && o.n < STEPS)) {
      const a = o.s.after(step);
      if (a) {
        lay(w, o.s, a, o.high);
        o.n = step;
      }
      return;
    }
    for (; o.n < step; o.n++) {
      const a = o.s.after(o.n + 1);
      if (a) lay(w, o.s, a, o.high, (o.n + 1) % 8, 8);
    }
  }
  const pan = (x: number, z: number) => {
    const {
      matrixWorld: { elements: m },
    } = field.cam;
    return (x * m[0] + z * m[2]) / (Math.hypot(x, z) || 1);
  };
  /** What it is heard as from here, once a piece, and how much of a threat it is to whoever is at the camera. */
  function noises(o: On, s: number) {
    const e = field.cam.position;
    const h = o.drift.heart;
    if (h.much > 0 && !field.under) {
      const x = h.x - e.x;
      const z = h.z - e.z;
      const d = Math.max(0, Math.hypot(x, z, h.y - e.y) - 12);
      const near = 1 / (1 + (d / NEAR) ** 2);
      const much = Math.min(1, h.much / 900) * Math.min(1, h.v / 6);
      const low = much * Math.max(0, 1 - d / 420) ** 1.5;
      if (low > 0.03)
        tell(S.runs(near), pan(x, z) * Math.min(1, d / 16) * 0.8, 0.25 * low + 0.85 * Math.sqrt(near) * much);
    }
    const me = stage.me();
    if (me && sliding(me)) tell(S.under, 0, 0.95);
    // Felt by whoever is anywhere near its way, from when it cracks until it has gone by.
    const there = o.ahead.reaches(e.x, e.z, 3);
    const by = Math.min(there, o.ahead.reaches(e.x, e.z, 14));
    const far = h.much > 0 ? Math.hypot(h.x - e.x, h.z - e.z) : 0;
    const up = Math.max(0, 1 - Math.max(0, e.y - EYES - (o.s.face.y + 4)) / 30);
    const now =
      by === Infinity || s > 27
        ? 0
        : (there < Infinity ? 1 : 0.55) *
          up *
          Math.max(0.25, 1 - Math.max(0, by - s) / 14) *
          Math.max(0.2, 1 - Math.max(0, far - 30) / FEARED);
    fear = Math.max(now, fear - S.PIECE / 2 / 5);
  }
  const mine = () => {
    const m = stage.me();
    return m?.snow ? m : null;
  };
  return {
    frame(dt, tick, part) {
      const v = stage.view();
      const w = stage.world();
      time += dt;
      spin += dt;
      if (!v || !w) return;
      if (w !== world) {
        end();
        if (powder) {
          field.veiled(null);
          powder.dispose();
          powder = null;
        }
        world = w;
        warned = false;
      }
      if (!v.slide.length) {
        if (on) end();
        return;
      }
      const [id, face, start] = v.slide;
      if (!on || on.id !== id || on.face !== face) begin(w, id, face, start);
      const o = on!;
      const noise = stuff();
      if (!powder && noise) {
        powder = new Powder(noise);
        powder.start(o.s);
        field.veiled(powder);
      }
      const me = stage.me();
      const t = start ? Math.max(0, me?.slip ? me.slip.t - 1 + part : tick + part - start) : -1;
      const step = stepAt(t);
      const s = t * TICK;
      const calm = still();
      const ready = o.s.reach(Math.min(STEPS, step + 1), SPARE);
      const a = o.s.after(step);
      const b = o.s.after(step + 1);
      if (start && t < LASTS) {
        o.ahead.look(STEPS, AHEAD);
        if (o.ahead.done && !o.map) o.map = pathOf(w, o.ahead);
      }
      if (!ready || !a) return;
      follow(w, o, step);
      if (start && t >= LASTS && ploughed(w, o.high, start + LASTS, Math.floor(start + t))) o.drift.stir();
      o.drift.draw(dt, t, a, b, Math.min(1, Math.max(0, (t - CRACK) / EVERY - step)), o.high, calm);
      const sees = (x: number, y: number, z: number, r: number) => field.inView(x, y, z, r);
      const eye = field.cam.position;
      const fog = field.stage.fog as unknown as { near: number; far: number };
      if (powder) {
        if (t >= CRACK || powder.alive) powder.go(Math.min(dt, 0.1), step < STEPS && t >= CRACK ? a : null);
        if (field.veils) {
          powder.show(fog.near, fog.far, field.veils === 'WebGPU');
          if (puffs) puffs.mesh.visible = false;
        } else {
          if (!puffs) field.stage.add((puffs = new Puffs()).mesh);
          puffs.mesh.visible = powder.alive;
          if (powder.alive) powder.puff(puffs, sees);
        }
      }
      if (t >= CRACK && t < LASTS) {
        if (!lumps) {
          field.stage.add((lumps = new Lumps()).mesh);
        }
        lumps.by(0.75);
        lumps.move(
          dt,
          o.drift.breaks,
          eye,
          sees,
          (x, z) => sample(o.s, a, x, z)?.y ?? null,
          calm ? 0.15 : saving() ? 0.4 : 0.8,
        );
      } else if (lumps) {
        lumps.dispose();
        lumps = null;
      }
      if (v.phase !== 'play') return;
      const f = o.s.face;
      const dx = f.x - eye.x;
      const dz = f.z - eye.z;
      const d = Math.hypot(dx, dz);
      if (!start) {
        if (!warned && stage.left() > 0) {
          const played = tick * TICK;
          if (played > WARNS) {
            warned = true;
            if (played < WARNS + LATE)
              news(
                `There is a great deal of snow lying above ${nearest(f.x + f.dx * 60, f.z + f.dz * 60)}. No loud noises up there, if you please.`,
              );
          }
        }
        return;
      }
      if (!o.cracked || (!o.told && s < NEWS)) {
        if (!o.told && s < NEWS) {
          news(
            `Avalanche above ${nearest(f.x + f.dx * 60, f.z + f.dz * 60)}! Get off to one side of it, or get higher.`,
            true,
          );
          const near = 1 / (1 + (d / HEARD) ** 2);
          tell(S.cracks(near), pan(dx, dz) * 0.7, 0.5 + 0.5 * near);
        }
        o.told = o.cracked = true;
        o.set = false;
      }
      if (!o.set && step > 200 && o.drift.heart.v < 1.6) {
        o.set = true;
        const h = o.drift.heart;
        if (h.much > 0) sound(S.sets, h.x, h.y + 1, h.z, 1.6);
      }
      if (time > next) {
        next = time + S.PIECE / 2;
        if (t < LASTS) noises(o, s);
        else fear = Math.max(0, fear - 0.2);
      }
      if (fear > 0.06) want('avalanche', fear);
      // An armful at a time.
      const m = mine();
      const deep = !!m && buried(m);
      if (deep && m!.snow!.since === 0 && was && time > dug) {
        dug = time + 0.12;
        tell(S.digs, Math.random() * 0.6 - 0.3, 0.8);
      }
      was = deep;
    },
    air() {
      const m = mine();
      const w = stage.world();
      if (!m || !w || !sliding(m) || !on) return null;
      const a = on.s.after(stepAt(m.slip?.t ?? 0));
      const q = a && sample(on.s, a, m.x, m.z);
      const eye = m.y + EYES;
      return {
        yaw: 0,
        roll: still() ? 0 : Math.sin(spin * 3.3) * 0.14,
        up: Math.max(0.7, (q?.y ?? eye) + 1.3 - eye),
        back: 4.6,
      };
    },
    hang(who) {
      const l = stage.view()?.snowed;
      let how = -1;
      if (who === stage.myId) {
        const m = mine();
        how = !m ? -1 : sliding(m) ? 0 : 1;
      } else if (l) {
        for (let i = 0; i < l.length; i += 2) {
          if (l[i] === who) how = l[i + 1];
        }
      }
      if (how !== 0) return null;
      if (still()) return { yaw: who, pitch: -0.9, roll: 0 };
      return {
        yaw: spin * 1.8 + who,
        pitch: -0.8 + Math.sin(spin * 3.7 + who) * 0.7,
        roll: Math.sin(spin * 4.3 + who * 2) * 0.8,
        hands: [
          [-0.6, 1 + 0.35 * Math.sin(spin * 10), -0.3],
          [0.6, 1 + 0.35 * Math.cos(spin * 9), -0.3],
        ],
      };
    },
    warn() {
      const m = stage.me();
      const v = stage.view();
      if (!on || !m || m.aboard || !v?.slide[2]) return null;
      const jump = forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' });
      if (m.snow)
        return buried(m)
          ? `${jump} to dig yourself out`
          : `${forDevice({ keys: 'Hold Space', pad: 'Hold A', touch: 'Hold Jump' })} to stay on top of it`;
      if (!m.slip || m.air || m.slip.t * TICK > 14) return null;
      // Whoever is in its way.
      const s = on.ahead.reaches(m.x, m.z) - m.slip.t * TICK;
      return s > -0.5 && s < Infinity
        ? s > 0.5
          ? `Avalanche, here in ${Math.ceil(s)}: run to one side`
          : 'Avalanche: run to one side'
        : null;
    },
    flood: () => (on?.map && stage.view()?.slide[2] && !on.set ? on.map : null),
  };
};
