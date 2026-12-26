import type { Wire } from '../../shared/protocol.ts';
import type { Plane, View } from './rules.ts';

/** Every plane's `p`: always there, out or not, and always this long. */
const N = 7;
/** Which of them are whole centimetres. */
const CM = [true, true, true, false, false, true, true];

/**
 * A View as it travels: each plane without `p`, and every `p` in one list at the end, seven numbers a plane, in order.
 * While
 * the same planes are in it the list stays as long, so one patch says how far each number moved, rather than one per
 * plane.
 * The centimetres in it are tenths of what they are, so that a move of a centimetre is a step of 1 rather than 10. A
 * view in
 * which a plane has no `p`, a `p` isn't its plane's last key or isn't seven long, or one of those isn't whole
 * centimetres,
 * travels as it is.
 */
export type WireView = Omit<View, 'players'> & { players: Omit<Plane, 'p'>[]; p: number[] };

export const wire: Wire<View> = {
  pack(v): View | WireView {
    const players = v.players;
    const n = players.length;
    const list: Omit<Plane, 'p'>[] = new Array(n);
    const p: number[] = new Array(n * N);
    for (let i = 0; i < n; i++) {
      const pl = players[i];
      const o = {} as Record<string, unknown>;
      let last = '';
      for (const k in pl) {
        if (k !== 'p') o[k] = pl[k as keyof Plane];
        last = k;
      }
      const at = pl.p;
      if (last !== 'p' || !Array.isArray(at) || at.length !== N) return v;
      for (let j = 0; j < N; j++) {
        const x = at[j];
        if (!CM[j]) {
          p[i * N + j] = x;
          continue;
        }
        // Exactly what unpack gives back: k / 1000 parses to the double nearest it, which times 1000 rounds to k again.
        const k = Math.round(x * 100);
        if (k / 100 !== x) return v;
        p[i * N + j] = k / 1000;
      }
      list[i] = o as Omit<Plane, 'p'>;
    }
    return { ...v, players: list, p };
  },
  unpack(w: View | WireView): View {
    if (!('p' in w)) return w;
    const p = w.p;
    const view = {} as Record<string, unknown>;
    for (const k in w) {
      if (k === 'p') continue;
      view[k] =
        k !== 'players'
          ? w[k as keyof WireView]
          : w.players.map((pl, i) => {
              const at = new Array(N) as Plane['p'];
              for (let j = 0; j < N; j++) {
                const x = p[i * N + j];
                at[j] = CM[j] ? Math.round(x * 1000) / 100 : x;
              }
              return { ...pl, p: at };
            });
    }
    return view as View;
  },
};
