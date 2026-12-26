// A favourite hat and canopy, kept on this device and asked for on coming in. Both can be changed at any time in the
// settings.
import type { Option } from '../../../kit/game.ts';
import { oneOf, preference } from '../../../kit/input/store.ts';
import { CLOTHS } from './canopies.ts';
import { COMMON, HATS, hatOf } from './hats.ts';

const ANY = 'Surprise me';
const NAMES = [ANY, ...COMMON.map(n => hatOf(n).name)];
const PATTERNS = [ANY, ...CLOTHS.map(c => c.name)];
const hat = preference('splashdown:hat', ANY, oneOf(...NAMES));
const canopy = preference('splashdown:canopy', ANY, oneOf(...PATTERNS));

/** Asks for them, and gives what lets them be changed. */
export function favourites(send: (wish: { a: 'wear'; hat?: number; canopy?: number }) => void): Option[] {
  const ask = () => {
    const h = HATS.findIndex(o => o.name === hat.get());
    const c = CLOTHS.findIndex(o => o.name === canopy.get());
    send({ a: 'wear', ...(h < 0 ? {} : { hat: h }), ...(c < 0 ? {} : { canopy: c }) });
  };
  // Nobody has to be told of what they would have had anyway.
  if (hat.get() !== ANY || canopy.get() !== ANY) ask();
  return [
    {
      kind: 'choice',
      label: 'Hat',
      title: 'What you wear when you jump. There are rarer ones to find on the island.',
      choices: NAMES,
      get: () => hat.get(),
      set: n => {
        hat.set(n);
        ask();
      },
    },
    {
      kind: 'choice',
      label: 'Parachute',
      choices: PATTERNS,
      get: () => canopy.get(),
      set: n => {
        canopy.set(n);
        ask();
      },
    },
  ];
}
