// What a game can be told to do, with the keys, controller buttons and fingers that tell it, in one place.
import './style.css';
import type { GameContext } from '../../shared/client/game.ts';
import { padReader } from '../../shared/client/pad.ts';
import { usingTouch } from '../../shared/client/touch.ts';
import { device, type Device } from './device.ts';
import { onLeave, playable } from './guard.ts';
import { Keys } from './keys.ts';
import { mouseCode, readerOf, type Wiring } from './readers.ts';
import type { Spec, Value } from './spec.ts';
import { Zones } from './zones.ts';

export { aim, aimAngle, axis, button, stick, type Aim } from './spec.ts';

type Options = {
  /** Where mouse buttons count. */
  surface?: HTMLElement;
  /** Where touch controls go. The stage, unless told otherwise. */
  into?: HTMLElement;
};

const seconds = () => performance.now() / 1000;
/** Longer than this between reads, and what is held by then isn't a new press. */
const PAUSE = 0.5;

/**
 * Starts listening, and adds the touch controls to the stage at this point unless spectating. Call `read` once a tick.
 */
export function actions<M extends Record<string, Spec>>(
  ctx: Pick<GameContext, 'stage' | 'signal' | 'spectating'>,
  map: M,
  { surface, into = ctx.stage }: Options = {},
) {
  const { signal, spectating } = ctx;
  const keys = new Keys();
  const zones = new Zones(into);
  const wiring: Wiring = { keys, zones, signal, spectating, wanted: new Set(), runs: new Map() };
  const readPad = padReader();
  const readers = Object.entries(map).map(([name, spec]) => [name, readerOf(name, spec, wiring)] as const);
  let lastRead = -9;

  listenToKeys(wiring);
  if (surface) listenToMouse(wiring, surface, mouseButtons(Object.values(map)));

  return {
    /**
     * Everything as it is now. Presses are counted once, so call it once a tick, even when nothing can be done with
     * them.
     */
    read() {
      const now = seconds();
      const pad = readPad();
      const fresh = now - lastRead > PAUSE;
      lastRead = now;
      keys.read(now);
      return Object.fromEntries(readers.map(([name, read]) => [name, read(pad, fresh)])) as {
        [K in keyof M]: Value<M[K]>;
      };
    },
    /**
     * The touch control for an action (an axis has two, ending in - and +), to hide it or write on it. Nothing when
     * spectating.
     */
    zone: (name: string) => zones.get(name),
    /** What to call an action's button in a hint, on whatever is being played with. */
    name: (action: keyof M, on: Device = device()) => buttonName(map[action], on),
    /** Hides the touch controls while there is nothing for them to do, such as under a card. */
    show: (on: boolean) => zones.show(on),
    /** Lets go of everything. */
    clear: () => keys.clear(),
  };
}

function listenToKeys({ keys, wanted, runs, signal }: Wiring) {
  addEventListener(
    'keydown',
    e => {
      if (!wanted.has(e.code) || !playable(e)) return;
      e.preventDefault();
      // One held since before the match, or while a field had the keys, is only known by its repeats.
      if (e.repeat) keys.hold(e.code);
      else if (keys.press(e.code, seconds())) runs.get(e.code)?.forEach(run => run());
    },
    { signal },
  );
  addEventListener('keyup', e => keys.release(e.code), { signal });
  onLeave(() => keys.clear(), signal);
}

function mouseButtons(specs: readonly Spec[]) {
  const buttons = new Set<number | undefined>();
  for (const spec of specs) {
    if (spec.kind === 'button') buttons.add(spec.mouse);
    if (spec.kind === 'axis') buttons.add(spec.less.mouse).add(spec.more.mouse);
  }
  return buttons;
}
function listenToMouse({ keys, runs, signal }: Wiring, surface: HTMLElement, buttons: ReadonlySet<number | undefined>) {
  surface.addEventListener(
    'mousedown',
    e => {
      const code = mouseCode(e.button);
      // Browsers make up mouse presses for fingers, which have their own controls.
      if (buttons.has(e.button) && !usingTouch() && keys.press(code, seconds())) runs.get(code)?.forEach(run => run());
    },
    { signal },
  );
  addEventListener('mouseup', e => keys.release(mouseCode(e.button)), { signal });
  if (buttons.has(2)) surface.addEventListener('contextmenu', e => e.preventDefault(), { signal });
}

const NAMES: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  up: 'D-pad up',
  down: 'D-pad down',
  left: 'D-pad left',
  right: 'D-pad right',
};
const MOUSE_NAMES = ['Click', 'Middle click', 'Right click'];
/** A key or controller button as a player would say it. */
const keyName = (code: string) => NAMES[code] ?? code.replace(/^Key|^Digit|(?<=^Shift|^Control|^Alt)(Left|Right)$/, '');
function buttonName(spec: Spec, on: Device) {
  if (spec.kind !== 'button') return '';
  const { keys, mouse, pad, touch } = spec;
  if (on === 'touch' && typeof touch === 'object') return touch.text ?? touch.label;
  if (on === 'pad' && typeof pad === 'object') return keyName(pad[0]);
  return keyName(keys?.[0] ?? (mouse === undefined ? '' : MOUSE_NAMES[mouse]));
}
