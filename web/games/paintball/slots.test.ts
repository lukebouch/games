// How the controls take what is carried, by a page that is only as much of one as they ask for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRENADE, MACHINE, PISTOL } from './rules.ts';
import { BRUSH, itemOf } from './protocol.ts';

/** A page and a mouse it has caught, with a controller that is held by `pad`. */
const canvas = Object.assign(new EventTarget(), { setPointerCapture() {} });
const classes = new Set<string>();
const page = Object.assign(new EventTarget(), {
  pointerLockElement: canvas,
  hidden: false,
  hasFocus: () => true,
  exitPointerLock() {},
  querySelector: () => null,
  body: {
    classList: {
      toggle: (c: string, on: boolean) => {
        if (on) classes.add(c);
        else classes.delete(c);
      },
      contains: (c: string) => classes.has(c),
      add() {},
      remove() {},
    },
    dataset: {},
  },
  createElement: () =>
    Object.assign(new EventTarget(), { style: {}, append() {}, classList: { toggle() {}, add() {}, remove() {} } }),
});
const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
const pads: unknown[] = [];
Object.assign(globalThis, {
  document: page,
  Element: class {},
  addEventListener: canvas.addEventListener.bind(canvas),
  removeEventListener() {},
  matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
});
Object.defineProperty(globalThis, 'navigator', {
  value: { platform: 'Win32', getGamepads: () => pads },
  configurable: true,
});
const { Input } = await import('./input.ts');

const event = (type: string, more: object, at = 0) =>
  Object.defineProperty(Object.assign(new Event(type, { cancelable: true }), more), 'timeStamp', { value: at });
function controls() {
  const zone = () =>
    Object.assign(new EventTarget(), {
      append() {},
      classList: { toggle() {}, add() {}, remove() {} },
    }) as unknown as HTMLElement;
  const brush = zone();
  const off = new AbortController();
  const input = new Input(
    canvas as unknown as HTMLElement,
    {
      move: zone(),
      look: zone(),
      fire: zone(),
      shoot: zone(),
      jump: zone(),
      duck: zone(),
      reload: zone(),
      zoom: zone(),
      brush,
    },
    () => true,
    () => {},
    off.signal,
  );
  input.pick(PISTOL);
  return {
    input,
    done: () => off.abort(),
    key: (code: string) => {
      canvas.dispatchEvent(event('keydown', { code, repeat: false }));
      canvas.dispatchEvent(event('keyup', { code }));
      return itemOf(input.tick(1 / 60));
    },
  };
}
test('a controller opens and closes the map with its View button, once a press', () => {
  const { input, done } = controls();
  const was = input.prefs.map;
  pads.push({ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons });
  const press = (on: boolean) => {
    buttons[8].pressed = on;
    buttons[8].value = +on;
    input.tick(1 / 60);
    return input.prefs.map;
  };
  press(false);
  assert.equal(press(true), !was);
  assert.equal(press(true), !was, 'held');
  press(false);
  assert.equal(press(true), was);
  // While someone asks to join the call it answers them instead, and is not the game's until it is let go.
  const ask = page.querySelector;
  page.querySelector = ((q: string) => (q === '#asks' ? {} : null)) as unknown as typeof ask;
  press(false);
  assert.equal(press(true), was);
  page.querySelector = ask;
  assert.equal(press(true), was);
  press(false);
  assert.equal(press(true), !was);
  press(false);
  pads.length = 0;
  input.tick(1 / 60);
  done();
});
test('1 to 5 take what they are for, and Q goes between what was in hand and what is', () => {
  const { input, key, done } = controls();
  input.choosing = false;
  input.own(MACHINE);
  input.carry(2, 0);
  assert.deepEqual(['Digit2', 'Digit3', 'Digit1', 'KeyQ', 'KeyQ'].map(key), [
    GRENADE,
    GRENADE,
    MACHINE,
    GRENADE,
    MACHINE,
  ]);
  key('Digit2');
  input.carry(0, 0);
  assert.equal(input.item, MACHINE);
  done();
});
test('X, or the right stick pressed in, swipes the paintbrush once a press, whatever is in hand', () => {
  const { input, done } = controls();
  const swipes = () => !!(input.tick(1 / 60).b & BRUSH);
  canvas.dispatchEvent(event('keydown', { code: 'KeyX', repeat: false }));
  assert.deepEqual([swipes(), swipes()], [true, false]);
  canvas.dispatchEvent(event('keyup', { code: 'KeyX' }));
  input.carry(1, 0);
  input.pick(GRENADE);
  pads.push({ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons });
  input.tick(1 / 60);
  buttons[11].pressed = true;
  buttons[11].value = 1;
  assert.deepEqual([swipes(), swipes()], [true, false]);
  buttons[11].pressed = false;
  buttons[11].value = 0;
  pads.length = 0;
  input.tick(1 / 60);
  done();
});
