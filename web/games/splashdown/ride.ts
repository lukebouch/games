// What Splashdown draws into Paintball's field and says over it.
import type { Extra } from '../paintball/arena.ts';
import { TICK } from '../../shared/protocol.ts';
import { still } from '../../kit/canvas/motion.ts';
import { forDevice } from '../../kit/input/device.ts';
import { mmss } from '../../kit/format.ts';
import { ALIVE } from '../paintball/protocol.ts';
import type { Weapon } from '../paintball/physics.ts';
import { PISTOL } from '../paintball/rules.ts';
import { canJump, type Jumper } from './drop.ts';
import { balloonAt, headingOf, secondsOf, standAt } from './flight.ts';
import { GUN_OF, KINDS, NAMES, type Kind } from './gear.ts';
import { balloon, find, smock } from './models.ts';
import { LOOT, PLACES } from './places.ts';
import type { View } from './protocol.ts';
import { REACH } from './rules.ts';

/** How far off finds are drawn, in metres, and the most at once. */
const SEEN = 75, MOST = 28;
/** Seconds the balloon goes on past the far shore before it is gone. */
const GONE = 14;

export const ride: Extra['open'] = ({ field, me }) => {
  let v: View | null = null, t = 0, burn = 0;
  const near: { d: number; kind: Kind; x: number; y: number; z: number }[] = [];
  /** Everything lying about. */
  const each = (f: (kind: Kind, x: number, y: number, z: number) => void) => {
    v!.loot.forEach((n, i) => { if (n) f(KINDS[n - 1], ...LOOT[i] as [number, number, number]); });
    for (const d of v!.dropped) f(d.kind, ...d.p);
  };
  return {
    view(next) { v = next as View; },
    frame(dt, tick, part) {
      if (!v) return;
      const a = (me() as Jumper | null)?.aboard;
      // Aboard, it goes by your own controls. Otherwise by the moment everyone else is drawn at. Easing between the two, it never jumps.
      const to = a ? Math.max(0, a.t - 1 + part) * TICK : Math.max(0, v.aloft - (v.tick - tick)) * TICK;
      t = v.phase === 'ready' ? 0 : Math.abs(to - t) > 1 ? to : t + dt + (to - t - dt) * (a ? 1 : Math.min(1, dt * 3));
      // A puff on the burner now and then.
      burn += ((!still() && t % 7 < 1.6 ? 1 : 0.12) - burn) * Math.min(1, dt * 6);
    },
    seat(id) {
      const n = v?.aboard.indexOf(id) ?? -1;
      return n < 0 ? null : standAt(v!.flight, n, t);
    },
    wings: id => !!v?.gliding.includes(id),
    wear(id, r) { if (v?.smocks.includes(id)) smock(r); },
    draw(now, light) {
      if (!v) return;
      const things = field.things, r = things.rig, c = field.cam.position;
      if (t < secondsOf(v.flight) + GONE) {
        const b = balloonAt(v.flight, t);
        if (field.inView(b.x, b.y + 16, b.z, 26)) {
          things.light = light;
          balloon(r.reset().move(b.x, b.y, b.z).ry(headingOf(v.flight)), still() ? 0 : now, burn);
        }
      }
      near.length = 0;
      each((kind, x, y, z) => { const d = Math.hypot(x - c.x, y - c.y, z - c.z); if (d < SEEN && field.inView(x, y + 0.7, z, 1.2)) near.push({ d, kind, x, y, z }); });
      near.sort((p, q) => p.d - q.d);
      things.light = light;
      for (const f of near.slice(0, MOST)) find(r.reset().move(f.x, f.y, f.z), f.kind, still() ? 0 : now);
    },
    ask() {
      const m = me() as (Jumper & Weapon) | null;
      if (!v || !m || v.phase === 'over') return null;
      if (m.aboard) return canJump(m.aboard) && v.phase === 'play' ? `${forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' })} to jump out` : 'Jumping starts over the island';
      if (m.drop) return 'Look where you want to land: down to dive, up to glide';
      let here: string | null = null;
      each((kind, x, y, z) => {
        const gun = GUN_OF[kind];
        if (Math.abs(x - m.x) < REACH && Math.abs(z - m.z) < REACH && Math.abs(y - m.y) < 1.3 && gun !== undefined && gun !== m.gun && m.gun !== PISTOL) here = `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to swap for the ${NAMES[kind]}`;
      });
      return here;
    },
    status() {
      if (!v) return '';
      if (v.phase === 'ready') return 'Pick a place to land';
      const left = v.players.filter(p => p.f & ALIVE).length, ring = v.ring!;
      return `${left} left · ${v.left <= ring.s ? 'The ring is closing' : `The ring closes in ${mmss(v.left - ring.s)}`}`;
    },
    idle() { const m = me() as Jumper | null; return !!m && !!(m.aboard || m.drop); },
    names: PLACES,
  };
};
