// What the menu over the game is made of, whatever the game: how to play on each device, that the lighting is too much,
// and the buttons at the foot.
import type { Lighting } from '../lighting.ts';
import { Button, h } from '../../kit/ui/parts.ts';
import { forDevice, type Device } from '../../kit/input/device.ts';

/** What does what, by the names that are on the keys and buttons. */
export type ControlList = Record<Device, string[][]>;
export const CONTROLS: ControlList = {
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
  ],
  touch: [
    ['Move', 'Drag on the left'],
    ['Look', 'Drag on the right, or Fire on the right'],
    ['Fire, zoom', 'Either side'],
    ['Change item', 'Tap it at the bottom'],
    ['See yourself', 'View'],
    ['Map', 'Map'],
  ],
};
export const controlList = (rows: string[][]) =>
  h(
    'dl',
    null,
    rows.map(([does, by]) => h('div', { key: does }, h('dt', null, does), h('dd', null, by))),
  );

const count = (n: number, one: string, several: string) => `${n} ${n === 1 ? one : several}`;
/** Who else is there, when that is worth saying. */
export function companyNote(quick: boolean | undefined, people: number, robots: number) {
  if (quick) return `Quick Play · ${count(people, 'person', 'people')} · ${count(robots, 'robot', 'robots')}`;
  if (people !== 1) return '';
  if (!robots) return 'Practice alone. Look around and shoot anything.';
  return `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.`;
}

/** The lighting they chose, `now`, and what there is instead. */
export type Heavy = { now: Lighting; to: Lighting };
/** Before they first play: that it runs slowly with the lighting they chose. After that a dialog says so. */
export const heavyWarning = (cls: string, { now, to }: Heavy, act: { ease(): void; keep(): void }) =>
  h(
    'div',
    { class: cls, role: 'status' },
    h(
      'p',
      null,
      h('b', null, 'The game is running slowly.'),
      ` Your lighting is set to ${now}, which is too much for this device. ${to} should run more smoothly.`,
    ),
    h(Button, { act: act.ease, children: `Switch to ${to}` }),
    h(Button, { act: act.keep, children: `Keep ${now}` }),
  );

/** `waiting` is that the browser has yet to catch the mouse. */
export function playButton(
  d: Device,
  { watching, waiting }: { watching: boolean; waiting: boolean },
  play: () => void,
) {
  const action = watching ? 'watch' : 'play';
  const how = { keys: `Click to ${action}`, pad: `Press A to ${action}`, touch: `Tap to ${action}` };
  return h(Button, { cls: 'go', act: play, children: waiting ? 'One moment…' : forDevice(how, d) });
}
