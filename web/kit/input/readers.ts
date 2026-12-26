// How each kind of action is read, from whichever of the keys, controller, mouse and fingers can tell it.
import { slant, usingPad, type Pad } from '../../shared/client/pad.ts';
import { touchButton, touchStick, usingTouch } from '../../shared/client/touch.ts';
import { onLeave } from './guard.ts';
import type { Keys } from './keys.ts';
import { cursor, type Point } from './pointer.ts';
import { firstOf, type Push } from './push.ts';
import {
  arrowKeys,
  type Aim,
  type AimSpec,
  type AxisSpec,
  type Button,
  type ButtonSpec,
  type Press,
  type Spec,
  type Stick,
  type StickSpec,
  type Value,
} from './spec.ts';
import type { Zones } from './zones.ts';

/** What the readers of one game share. */
export type Wiring = {
  keys: Keys;
  zones: Zones;
  signal: AbortSignal;
  spectating: boolean;
  /** Keys the game answers to. */
  wanted: Set<string>;
  /** What happens the moment a key or mouse button goes down. */
  runs: Map<string, (() => void)[]>;
};
/** `fresh` is the first read in a while, so nothing held can be taken for a new press. */
type Reader<T> = (pad: Pad | null, fresh: boolean) => T;

const STILL: Point = { x: 0, y: 0 };
const never = () => false;
const still = () => STILL;

export const mouseCode = (button: number) => `mouse${button}`;
/** The keys and mouse button of a press, by the names Keys has for them. */
const codesOf = ({ keys = [], mouse }: Press) => (mouse === undefined ? [...keys] : [...keys, mouseCode(mouse)]);

export function readerOf<S extends Spec>(name: string, spec: S, on: Wiring): Reader<Value<S>>;
export function readerOf(name: string, spec: Spec, on: Wiring): Reader<Value<Spec>> {
  switch (spec.kind) {
    case 'button':
      return buttonReader(name, spec, on);
    case 'axis':
      return axisReader(name, spec, on);
    case 'stick':
      return stickReader(name, spec, on);
    case 'aim':
      return aimReader(name, spec, on);
  }
}

/** One thing to press, wherever it is pressed from. */
function pressReader(name: string, press: Press, on: Wiring, run?: () => void) {
  const { keys, signal } = on;
  const codes = codesOf(press);
  for (const key of press.keys ?? []) on.wanted.add(key);
  if (run) {
    for (const code of codes) on.runs.set(code, [...(on.runs.get(code) ?? []), run]);
  }
  const { pad: from, touch } = press;
  const readPad = (pad: Pad) => (typeof from === 'function' ? from(pad) : !!from && pad.held(...from));
  let readTouch = never;
  if (touch && !on.spectating)
    readTouch = typeof touch === 'function' ? touch : touchButton(on.zones.add(name, touch, 'press'), signal);
  let padWas = false;
  let touchWas = false;
  return (pad: Pad | null, fresh: boolean) => {
    const onPad = !!pad && readPad(pad);
    const onTouch = readTouch();
    // Held since before we looked isn't a press, such as the A that started the match.
    const hit = (!fresh && onPad && !padWas) || (onTouch && !touchWas);
    padWas = onPad;
    touchWas = onTouch;
    if (hit) run?.();
    return { pad: onPad, touch: onTouch, on: keys.on(codes) || onPad || onTouch, hit: hit || keys.hit(codes) };
  };
}

function buttonReader(name: string, spec: ButtonSpec, on: Wiring): Reader<Button> {
  const read = pressReader(name, spec, on, !on.spectating || spec.watching ? spec.run : undefined);
  return (pad, fresh) => {
    const { on, hit } = read(pad, fresh);
    return { on, hit };
  };
}

function axisReader(name: string, spec: AxisSpec, on: Wiring): Reader<number> {
  const readLess = pressReader(`${name}-`, spec.less, on);
  const readMore = pressReader(`${name}+`, spec.more, on);
  const [lessCodes, moreCodes] = [codesOf(spec.less), codesOf(spec.more)];
  const either = (less: boolean, more: boolean) => (less ? -1 : +more);
  return (pad, fresh) => {
    const less = readLess(pad, fresh);
    const more = readMore(pad, fresh);
    return (
      on.keys.axis(lessCodes, moreCodes) ||
      (pad && spec.pad?.(pad)) ||
      either(less.pad, more.pad) ||
      either(less.touch, more.touch)
    );
  };
}

function stickReader(name: string, spec: StickSpec, on: Wiring): Reader<Stick> {
  const { keys } = on;
  const codes = spec.across ? { ...arrowKeys(spec.keys), up: [], down: [] } : arrowKeys(spec.keys);
  for (const list of [codes.up, codes.down, codes.left, codes.right]) {
    for (const code of list) on.wanted.add(code);
  }
  const { pad: from = 'left', touch } = spec;
  const dpad = spec.dpad ?? from === 'left';
  let readTouch = still;
  if (touch && !on.spectating)
    readTouch =
      typeof touch === 'function' ? touch : touchStick(on.zones.add(name, touch, 'stick'), on.signal, spec.release);

  const stickOf = (pad: Pad) => {
    if (typeof from === 'function') return from(pad);
    return from === 'none' ? STILL : pad[from];
  };
  const pushOf = (pad: Pad | null) => {
    const x = keys.axis(codes.left, codes.right);
    const y = keys.axis(codes.up, codes.down);
    const finger = readTouch();
    const all: Push[] = [{ x, y, dx: x, dy: y, from: 'keys' }];
    if (pad) {
      const px = dpad ? +pad.held('right') - +pad.held('left') : 0;
      const py = dpad && !spec.across ? +pad.held('down') - +pad.held('up') : 0;
      const stick = stickOf(pad);
      all.push({ x: px, y: py, dx: px, dy: py, from: 'pad' }, { ...stick, ...slant(stick), from: 'pad' });
    }
    return firstOf(...all, { ...finger, ...slant(finger), from: 'touch' });
  };
  /** Which of the nine ways it was pushed last, 0 for none. */
  let was = 0;
  return pad => {
    const push = pushOf(pad);
    const way = push.dx + push.dy * 3;
    const hit = !!way && way !== was;
    was = way;
    return { ...push, hit };
  };
}

function aimReader(name: string, spec: AimSpec, on: Wiring): Reader<Aim> {
  const { signal } = on;
  let way: Point | null = null;
  let released = false;
  const mouse = cursor(signal, () => {
    way = null;
  });
  const { pad: from = 'right', touch } = spec;
  const readTouch =
    touch && !on.spectating
      ? touchStick(on.zones.add(name, touch, 'stick'), signal, () => {
          released = true;
        })
      : still;
  onLeave(() => {
    released = false;
  }, signal);
  const point = (to: Point) => {
    if (!to.x && !to.y) return;
    way = { ...to };
    mouse.clear();
  };
  return (pad, fresh) => {
    const stick = pad && from !== 'none' ? pad[from] : STILL;
    const finger = readTouch();
    const lifted = released && !fresh;
    released = false;
    if (usingPad() || usingTouch()) mouse.clear();
    point(stick);
    point(finger);
    return { cursor: mouse.page(), way, released: lifted };
  };
}
