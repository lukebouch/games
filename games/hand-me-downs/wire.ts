import type { Wire } from '../../shared/protocol.ts';
import type { Ran } from './predict.ts';
import type { View } from './rules.ts';

/** Every member of a car, in the order the match makes them. */
const ORDER = ['id', 'ride', 'cond', 'life', 'ghost', 'x', 'y', 'h', 'vx', 'vy', 'z', 'vz', 'steer', 'drift', 'charge', 'boost', 'draft', 'stun', 'safe', 'slick', 'mend', 's', 'prog', 'best', 'stuck', 'k'] as const satisfies readonly (keyof Ran)[];
/** Whether a number has at most 3 decimals, so moves by steps. Anything that isn't a number doesn't. */
const steps = (x: number) => Math.round(x * 1000) / 1000 === x;
/** How many thousandths a number of at most 3 decimals has, if fewer than 1e12 either way; else NaN. */
function milli(x: number) {
  const m = Math.round(x * 1000);
  return m / 1000 === x && m < 1e12 && m > -1e12 ? m : NaN;
}

type Hot = Pick<Ran, 'x' | 'y' | 'h' | 'vx' | 'vy' | 'steer' | 'charge' | 's' | 'prog' | 'best' | 'stuck'>;
type Cold = Omit<Ran, keyof Hot>;
/**
 * A View as it travels: each car as only those of its numbers that move in most views, measured over whole races, and the
 * rest of it in `cold`, in the same order. A car's patch is then a step for each of its numbers, with no zero for every one
 * that seldom moves, and its other members are looked over apart, mostly to find nothing changed. `prog` goes as how many
 * thousandths it is ahead of `s`, which changes in a view or two in a hundred. A view in which a car's members aren't ORDER,
 * in order, or one of those that go as steps doesn't have at most 3 decimals, travels as it is.
 */
export type WireView = Omit<View, 'cars'> & { cars: Hot[]; cold: Cold[] };

export const wire: Wire<View> = {
  pack(v): View | WireView {
    const cars = v.cars, n = cars.length, hot: Hot[] = new Array(n), cold: Cold[] = new Array(n);
    for (let i = 0; i < n; i++) {
      const c = cars[i];
      let j = 0;
      for (const k in c) if (k !== ORDER[j++]) return v;
      if (j !== ORDER.length) return v;
      if (!(steps(c.x) && steps(c.y) && steps(c.h) && steps(c.vx) && steps(c.vy) && steps(c.steer) && steps(c.charge) && steps(c.best) && steps(c.stuck))) return v;
      // In whole thousandths, so that unpack gives back exactly what there was.
      const s = milli(c.s), d = milli(c.prog) - s;
      if (!(d < 1e12 && d > -1e12)) return v;
      hot[i] = { x: c.x, y: c.y, h: c.h, vx: c.vx, vy: c.vy, steer: c.steer, charge: c.charge, s: c.s, prog: d / 1000, best: c.best, stuck: c.stuck };
      cold[i] = { id: c.id, ride: c.ride, cond: c.cond, life: c.life, ghost: c.ghost, z: c.z, vz: c.vz, drift: c.drift, boost: c.boost, draft: c.draft, stun: c.stun, safe: c.safe, slick: c.slick, mend: c.mend, k: c.k };
    }
    return { ...v, cars: hot, cold };
  },
  unpack(w: View | WireView): View {
    if (!('cold' in w)) return w;
    const view = {} as Record<string, unknown>;
    for (const m in w) {
      if (m === 'cold') continue;
      view[m] = m !== 'cars' ? w[m as keyof WireView] : w.cars.map((h, i): Ran => {
        const c = w.cold[i];
        return {
          id: c.id, ride: c.ride, cond: c.cond, life: c.life, ghost: c.ghost, x: h.x, y: h.y, h: h.h, vx: h.vx, vy: h.vy, z: c.z, vz: c.vz, steer: h.steer,
          drift: c.drift, charge: h.charge, boost: c.boost, draft: c.draft, stun: c.stun, safe: c.safe, slick: c.slick, mend: c.mend,
          s: h.s, prog: (milli(h.prog) + milli(h.s)) / 1000, best: h.best, stuck: h.stuck, k: c.k,
        };
      });
    }
    return view as View;
  },
};
