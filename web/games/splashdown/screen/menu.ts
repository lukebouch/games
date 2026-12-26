// The menu over the game: how the match is going, settings, and the controls.
import {
  CONTROLS,
  companyNote,
  controlList,
  heavyWarning,
  playButton,
  type ControlList,
  type Heavy,
} from '../../../engine/screen/menu.ts';
import { mmss } from '../../../kit/format.ts';
import { Button, h } from '../../../kit/ui/parts.ts';
import type { Device } from '../../../kit/input/device.ts';
import type { Own, View } from '../fight/messages.ts';

/** What there is to do here besides. */
const ALSO: ControlList = {
  keys: [
    ['Take in hand', '1 to 6, or the wheel'],
    ['Put in order', 'Hold Tab and drag'],
    ['Swap, ride, open or use', 'G'],
  ],
  pad: [
    ['Put in order', 'Hold Y, then Left or Right'],
    ['Swap, ride, open or use', 'Left'],
  ],
  touch: [
    ['Put in order', 'Hold one, then drag'],
    ['Swap, ride, open or use', 'Take'],
  ],
};

/** The server keeps playing behind both the first menu and a pause. */
export function matchStatus(view: View | null, own: Own) {
  if (!view || view.phase === 'over') return '';
  if (view.phase === 'ready') return `Starts in ${Math.max(1, Math.ceil(view.left))}`;
  if (own.out === 'late') return 'Watching · You’ll play in the next match';
  if (own.out) return 'Out · Watching the match';
  if (own.outside !== undefined) return 'Get inside the ring!';
  return `Live · ${mmss(view.left)}`;
}

/**
 * What the menu does. `options` opens the settings dialog, and `ease` lowers the lighting to what is offered where
 * `keep` keeps it as it is.
 */
type Actions = { ease(): void; keep(): void; quick?: boolean; play(): void; options(): void };
export type Menu = {
  /** Before they first play, if it runs slowly. After that a dialog says so. */
  slow: Heavy | null;
  status: string;
  watching: boolean;
  device: Device;
  waiting: boolean;
  people: number;
  robots: number;
};

export const pauseMenu = (act: Actions) => (m: Menu) => {
  const note = companyNote(act.quick, m.people, m.robots);
  const controls = [...CONTROLS[m.device], ...ALSO[m.device]];
  return [
    h(
      'header',
      null,
      h('h2', null, 'Splashdown'),
      m.status && h('b', { class: 'sd-match-state' }, m.status),
      (act.quick || !m.watching) && note && h('p', { class: 'sd-practice' }, note),
      m.slow && heavyWarning('sd-heavy', m.slow, act),
    ),
    h(
      'div',
      { class: 'sd-cols' },
      h('section', null, h('div', { class: 'sd-keys' }, h('h3', null, 'Controls'), controlList(controls))),
    ),
    h(
      'footer',
      null,
      h('span', null),
      h(Button, { cls: 'sd-options', act: act.options, children: 'Settings' }),
      playButton(m.device, m, act.play),
    ),
  ];
};
