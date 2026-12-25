import type { Wire } from '../../shared/protocol.ts';
import type { Plane, View } from './rules.ts';

/** Every plane's `p`: always there, out or not, and always this long. */
const NUMBERS = 7;
/** Which of them are whole centimetres. */
const CENTIMETRES = [true, true, true, false, false, true, true];

/**
 * A View as it travels: each plane without `p`, and every `p` in one list at the end, seven numbers a plane, in order.
 * While the same planes are in it the list stays as long, so one patch says how far each number moved, rather than one
 * per plane.
 *
 * The centimetres in it are tenths of what they are, so that a move of a centimetre is a step of 1 rather than 10. A
 * view in which a plane has no `p`, a `p` isn't its plane's last key or isn't seven long, or one of those isn't whole
 * centimetres, travels as it is.
 */
export type WireView = Omit<View, 'players'> & { players: Omit<Plane, 'p'>[]; p: number[] };

export const wire: Wire<View> = {
  pack(view): View | WireView {
    const players = view.players;
    const count = players.length;
    const list: Omit<Plane, 'p'>[] = new Array(count);
    const all: number[] = new Array(count * NUMBERS);
    for (let i = 0; i < count; i++) {
      const player = players[i];
      const rest = {} as Record<string, unknown>;
      let last = '';
      for (const key in player) {
        if (key !== 'p') rest[key] = player[key as keyof Plane];
        last = key;
      }
      const numbers = player.p;
      if (last !== 'p' || !Array.isArray(numbers) || numbers.length !== NUMBERS) return view;
      for (let which = 0; which < NUMBERS; which++) {
        const number = numbers[which];
        if (!CENTIMETRES[which]) {
          all[i * NUMBERS + which] = number;
          continue;
        }
        // Exactly what unpack gives back: this over 1000 parses to the double nearest it, which times
        // 1000 rounds to it again.
        const thousandths = Math.round(number * 100);
        if (thousandths / 100 !== number) return view;
        all[i * NUMBERS + which] = thousandths / 1000;
      }
      list[i] = rest as Omit<Plane, 'p'>;
    }
    return { ...view, players: list, p: all };
  },
  unpack(wired: View | WireView): View {
    if (!('p' in wired)) return wired;
    const view = {} as Record<string, unknown>;
    for (const key in wired) {
      if (key === 'players') view.players = wired.players.map((player, i) => ({ ...player, p: numbersOf(wired.p, i) }));
      else if (key !== 'p') view[key] = wired[key as keyof WireView];
    }
    return view as View;
  },
};
/** Those of plane `i`, out of the list of everybody's. */
function numbersOf(all: number[], i: number) {
  const numbers = new Array(NUMBERS) as Plane['p'];
  for (let which = 0; which < NUMBERS; which++) {
    const number = all[i * NUMBERS + which];
    numbers[which] = CENTIMETRES[which] ? Math.round(number * 1000) / 100 : number;
  }
  return numbers;
}
