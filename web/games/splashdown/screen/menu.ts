// The menu over the game: how the match is going, settings, and the controls.
import type { Own, View } from '../fight/messages.ts';
import type { Lighting } from '../../../engine/lighting.ts';
import { mmss } from '../../../kit/format.ts';
import { Button, h } from '../../../kit/ui/parts.ts';
import { forDevice, type Device } from '../../../kit/input/device.ts';

/** What does what, on each device. */
const CONTROLS: Record<Device, string[][]> = {
  keys: [
    ['Move', 'W A S D'],
    ['Fire', 'Click'],
    ['Jump', 'Space'],
    ['Crouch', 'C or Shift'],
    ['Reload', 'R'],
    ['Zoom, throw, place', 'Right click or F'],
    ['See yourself', 'V'],
    ['Map', 'Y'],
    ['Scores', 'Tab'],
    ['Menu', 'Esc'],
    ['Take in hand', '1 to 6, or the wheel'],
    ['Put in order', 'Hold Tab and drag'],
    ['Swap, ride, open or use', 'G'],
  ],
  pad: [
    ['Fire', 'RT'],
    ['Jump', 'A'],
    ['Crouch', 'B'],
    ['Reload', 'X'],
    ['Zoom, throw, place', 'LT'],
    ['Next item', 'LB'],
    ['See yourself', 'Down'],
    ['Map', 'View button'],
    ['Scores', 'Y'],
    ['Menu', 'Menu button'],
    ['Put in order', 'Hold Y, then Left or Right'],
    ['Swap, ride, open or use', 'Left'],
  ],
  touch: [
    ['Move', 'Drag on the left'],
    ['Look', 'Drag on the right, or Fire on the right'],
    ['Fire, zoom', 'Either side'],
    ['Change item', 'Tap it at the bottom'],
    ['See yourself', 'View'],
    ['Map', 'Map'],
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
/**
 * `slow` is there before they first play, when it runs slowly with the lighting they chose, and says what there is
 * instead. After that a dialog does (slow.ts).
 */
export type Menu = {
  slow: { now: Lighting; to: Lighting } | null;
  status: string;
  watching: boolean;
  device: Device;
  waiting: boolean;
  people: number;
  robots: number;
};

export const pauseMenu =
  ({ quick, play, options, ease, keep }: Actions) =>
  ({ slow, status, watching, device: d, waiting, people, robots }: Menu) => {
    const note = quick
      ? `Quick Play · ${people} ${people === 1 ? 'person' : 'people'} · ${robots} ${robots === 1 ? 'robot' : 'robots'}`
      : people === 1
        ? robots
          ? `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.`
          : 'Practice alone. Look around and shoot anything.'
        : '';
    const action = watching ? 'watch' : 'play';
    return [
      h(
        'header',
        null,
        h('h2', null, 'Splashdown'),
        status && h('b', { class: 'sd-match-state' }, status),
        (quick || !watching) && note && h('p', { class: 'sd-practice' }, note),
        slow &&
          h(
            'div',
            { class: 'sd-heavy', role: 'status' },
            h(
              'p',
              null,
              h('b', null, 'The game is running slowly.'),
              ` Your lighting is set to ${slow.now}, which is too much for this device. ${slow.to} should run more smoothly.`,
            ),
            h(Button, { act: ease, children: `Switch to ${slow.to}` }),
            h(Button, { act: keep, children: `Keep ${slow.now}` }),
          ),
      ),
      h(
        'div',
        { class: 'sd-cols' },
        h(
          'section',
          null,
          h(
            'div',
            { class: 'sd-keys' },
            h('h3', null, 'Controls'),
            h(
              'dl',
              null,
              forDevice(CONTROLS, d).map(([a, b]) => h('div', { key: a }, h('dt', null, a), h('dd', null, b))),
            ),
          ),
        ),
      ),
      h(
        'footer',
        null,
        h('span', null),
        h(Button, { cls: 'sd-options', act: options, children: 'Settings' }),
        h(Button, {
          cls: 'go',
          act: play,
          children: waiting
            ? 'One moment…'
            : forDevice({ keys: `Click to ${action}`, pad: `Press A to ${action}`, touch: `Tap to ${action}` }, d),
        }),
      ),
    ];
  };
