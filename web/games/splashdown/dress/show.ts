// The browser's side of the places that are different today. They are in the island from the start (client.ts), so all there is to do here is draw what moves, make what can be heard, and have the radio let one or two of them slip.
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Show } from '../parts.ts';
import { answerOf } from './server.ts';
import { statesOf } from './deal.ts';
import type { State } from './state.ts';

/** How far off what moves is drawn, in metres. */
const SEEN = 240;
/** Seconds into the match at which the radio mentions one of them, and then another, and how much later is too late to. */
const TELL = [17, 58], LATE = 12;
/** Lit by nothing but itself. */
const GLOW: Light = [0.5, 0.5, 0.5, 1];

export const showDress: Show = ({ field, view, news, sound, now }) => {
  let all: State[] = [], of = -1, tick = 0, told = 0, first = true;
  /** When each thing that answers last did, by `answerOf`, and how many seconds until each thing heard is next heard. */
  const stirred = new Map<number, number>();
  let waits: number[][] = [];
  const eye: [number, number, number] = [0, 0, 0];
  let day: Light = GLOW;
  const shine = (on: boolean) => { field.things.light = on ? GLOW : day; };
  /** What the radio may mention: a different two of them in a different match. */
  const mentioned = () => { const l = all.filter(s => s.says), n = l.length ? of % l.length : 0; return [...l.slice(n), ...l.slice(0, n)].slice(0, TELL.length); };
  return {
    view(v) {
      if (v.dress !== of) { of = v.dress ?? 0; all = statesOf(of); waits = all.map(s => (s.hums ?? []).map(h => h.every[0] * Math.random())); }
      const l = v.stirred ?? [];
      for (let i = 0; i < l.length; i += 2) {
        if (stirred.get(l[i]) === l[i + 1]) continue;
        stirred.set(l[i], l[i + 1]);
        const a = all[Math.floor(l[i] / 10)]?.answers?.[l[i] % 10];
        if (a && !first) sound(a.sound, ...a.at, 1);
      }
      first = false;
      if (v.phase !== 'play' || told >= TELL.length) return;
      const s = (v.tick - v.since) * TICK;
      if (s < TELL[told]) return;
      const says = mentioned()[told]?.says;
      if (says && s < TELL[told] + LATE) news(says);
      told++;
    },
    frame(dt, at, part) {
      tick = at + part;
      const c = field.cam.position;
      for (let i = 0; i < all.length; i++) {
        const { hums, at: [x, , z], r } = all[i];
        if (!hums || Math.abs(c.x - x) > r + 60 || Math.abs(c.z - z) > r + 60) continue;
        for (let n = 0; n < hums.length; n++) {
          if ((waits[i][n] -= dt) > 0) continue;
          const h = hums[n];
          waits[i][n] = h.every[0] + (h.every[1] - h.every[0]) * Math.random();
          if (Math.hypot(c.x - h.at[0], c.y - h.at[1], c.z - h.at[2]) < h.far) sound(h.sound, h.at[0], h.at[1], h.at[2], h.loud ?? 1);
        }
      }
    },
    draw(_t, light) {
      const c = field.cam.position, { things } = field, t = now();
      eye[0] = c.x; eye[1] = c.y; eye[2] = c.z;
      for (let i = 0; i < all.length; i++) {
        const s = all[i], [x, y, z] = s.at;
        if (!s.draw || Math.hypot(x - c.x, z - c.z) > SEEN + s.r || !field.inView(x, y + 5, z, s.r + 4)) continue;
        things.light = day = light;
        s.draw(things.rig.reset(), t, n => still() ? Infinity : (tick - (stirred.get(answerOf(i, n)) ?? -Infinity)) * TICK, eye, shine);
      }
    },
  };
};
