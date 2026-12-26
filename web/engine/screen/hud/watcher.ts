// Who is being watched by someone out for good, and buttons to watch someone else.
import { forDevice } from '../../../kit/input/device.ts';
import { Button, h, type ComponentChild } from '../../../kit/ui/parts.ts';
import { whoParts, type Who } from './who.ts';

/** `who` is null for where they fell themselves, and `more` is that there is anyone else to change to. */
export type Watched = { who: Who | null; more: boolean };

/** `turn` is told which way to go, and `also` goes after the buttons. */
export function watchParts(cls: string, turn: (by: 1 | -1) => void) {
  const { Name } = whoParts(cls);
  return ({ who, more }: Watched, also?: ComponentChild) => [
    more && h(Button, { key: 'l', label: 'Watch the one before', act: () => turn(-1), children: '‹' }),
    h('p', { key: 'who' }, who ? ['Watching ', h(Name, who)] : 'You’re out', more && h('small', null, howToChange())),
    more && h(Button, { key: 'r', label: 'Watch the next one', act: () => turn(1), children: '›' }),
    also,
  ];
}
const howToChange = () =>
  forDevice({
    keys: 'A and D, or click, to change',
    pad: 'Left and right to change',
    touch: 'Tap the arrows to change',
  });
