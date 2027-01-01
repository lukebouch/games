import type { Look } from './look.ts';
import type { Control } from './physics.ts';
import type { Input, Settings } from './rules.ts';
import type { Context } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { forDevice } from '../../kit/input/device.ts';

const pad = (words: string) => ({ label: words, text: words, in: 'ld-pads', cls: 'ld-pad' });

export type Controls = ReturnType<typeof controls>;
/** The keys, buttons and touch controls that play the game. The mouse and fingers on `surface` look round. */
export const controls = (ctx: Context<Settings, Input>, surface: HTMLElement) =>
  actions(
    ctx,
    {
      way: stick({ keys: 'wasd', touch: { label: 'Move' } }),
      turn: stick({ keys: 'arrows', pad: 'right' }),
      hit: button({ mouse: 0, keys: ['KeyF'], pad: ['RT', 'X'], touch: pad('Use') }),
      alt: button({ mouse: 2, keys: ['KeyR'], pad: ['LT'], touch: pad('Wear') }),
      jump: button({ keys: ['Space'], pad: ['A'], touch: pad('Jump') }),
      bag: button({ pad: ['Y'], touch: pad('Bag') }),
      prev: button({ pad: ['LB'] }),
      next: button({ pad: ['RB'] }),
      menuWay: stick({ keys: 'none' }),
      choose: button({ pad: ['A'] }),
      close: button({ pad: ['B'] }),
    },
    { surface },
  );

/**
 * Which way to walk across the map, from a stick pushed `right` and `down` while looking along `yaw`. Rounded as the
 * server will read it, so both walk the very same way.
 */
export function heading(right: number, down: number, { yaw }: Look): Pick<Control, 'dx' | 'dy'> {
  const forward = -down;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const n = Math.max(1, Math.hypot(forward, right));
  const axis = (v: number) => Math.round((v / n) * 16) / 16;
  return { dx: axis(forward * s - right * c), dy: axis(forward * c + right * s) };
}

const PLAYING = {
  keys:
    'WASD moves, the mouse looks. Click uses what you hold, right click puts on armor, 1–9 picks, E is your ' +
    'inventory, Space jumps, V changes the view.',
  pad: 'Left stick moves, right stick looks. RT uses, LT wears or eats, LB and RB pick, Y is your inventory, A jumps.',
  touch: 'Drag on the left to move and on the right to look. Tap a slot to hold it, and Use to use it.',
};
const IN_MENU = {
  keys: 'Press E or Esc to close.',
  pad: 'The stick moves, A chooses, B closes.',
  touch: 'Tap Close when you are done.',
};
const SHORT = {
  keys: 'WASD moves · Click uses · E opens bag · Space jumps',
  pad: 'RT uses · LT wears · Y opens bag · A jumps',
  touch: PLAYING.touch,
};
export const hint = (inMenu: boolean, short = false) => forDevice(inMenu ? IN_MENU : short ? SHORT : PLAYING);
