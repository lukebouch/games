// How the controls work a row of slots, by a page that is only as much of one as they ask for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROUCH } from '../../../engine/control.ts';
import { GRENADE, MACHINE, PISTOL, RIFLE, SNIPER, THING, type Item } from '../fight/numbers.ts';
import { DROP, TOSS, itemOf } from '../fight/messages.ts';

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
function controls(row: (Item | null)[]) {
  const zone = () =>
    Object.assign(new EventTarget(), {
      append() {},
      classList: { toggle() {}, add() {}, remove() {} },
    }) as unknown as HTMLElement;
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
      drop: zone(),
      gadget: zone(),
    },
    () => true,
    () => {},
    off.signal,
  );
  input.stow(row, PISTOL);
  input.pick(PISTOL);
  let at = 1000;
  return {
    input,
    done: () => off.abort(),
    /** One event of a wheel, which a busy page may make of several notches, `after` so many milliseconds. */
    wheel: (notches: number, after = 12) =>
      page.dispatchEvent(
        event('wheel', { deltaX: 0, deltaY: notches * 100, wheelDeltaY: notches * -120, deltaMode: 0 }, (at += after)),
      ),
    /** A trackpad's, in pixels, which come every 16 milliseconds. */
    slide: (px: number) =>
      page.dispatchEvent(event('wheel', { deltaX: 0, deltaY: px, wheelDeltaY: px * -3, deltaMode: 0 }, (at += 16))),
    key: (code: string) => {
      canvas.dispatchEvent(event('keydown', { code, repeat: false }));
      canvas.dispatchEvent(event('keyup', { code }));
      return itemOf(input.tick(1 / 60));
    },
  };
}
const ROW: (Item | null)[] = [PISTOL, null, GRENADE, RIFLE, null, (THING + 3) as Item];

test('every notch of a wheel is a slot, however fast they come, past the empty ones and round from the last to the first', () => {
  const { input, wheel, done } = controls(ROW);
  const seen: Item[] = [];
  for (let i = 0; i < 5; i++) {
    wheel(1);
    seen.push(input.item);
  }
  assert.deepEqual(seen, [GRENADE, RIFLE, THING + 3, PISTOL, GRENADE]);
  wheel(-1);
  assert.equal(input.item, PISTOL);
  wheel(-1);
  assert.equal(input.item, THING + 3);
  // Two of them at once, as when the page was busy.
  wheel(2);
  assert.equal(input.item, GRENADE);
  done();
});
test('reverse scroll changes both wheel and trackpad direction', t => {
  const { input, wheel, slide, done } = controls(ROW);
  t.after(() => input.set({ reverseScroll: false }));
  input.set({ reverseScroll: true });
  slide(65);
  assert.equal(input.item, THING + 3);
  wheel(-1, 300);
  assert.equal(input.item, PISTOL);
  wheel(2);
  assert.equal(input.item, RIFLE);
  done();
});
test('a push on a trackpad is one slot, however hard, and another for every quarter of a second that it goes on', () => {
  const { input, slide, done } = controls(ROW);
  for (let i = 0; i < 12; i++) slide(25);
  assert.equal(input.item, GRENADE);
  for (let i = 0; i < 9; i++) slide(25);
  assert.equal(input.item, RIFLE);
  done();
});
test('1 to 6 take what is in that slot, and nothing for an empty one', () => {
  const { key, done } = controls(ROW);
  assert.deepEqual(['Digit6', 'Digit4', 'Digit2', 'Digit3', 'Digit5', 'Digit1'].map(key), [
    THING + 3,
    RIFLE,
    RIFLE,
    GRENADE,
    GRENADE,
    PISTOL,
  ]);
  done();
});
test('what was chosen stays chosen wherever it goes, and once it is gone what it was swapped for is in hand, or else their gun', () => {
  const LAST = (THING + 3) as Item;
  const { input, done } = controls([RIFLE, PISTOL, GRENADE, LAST, null, null]);
  input.pick(GRENADE);
  input.stow([RIFLE, SNIPER, PISTOL, GRENADE, LAST, null], PISTOL);
  assert.equal(input.item, GRENADE);
  input.stow([RIFLE, SNIPER, PISTOL, THING, LAST, null], PISTOL);
  assert.equal(input.item, THING, 'swapped for it');
  input.stow([RIFLE, SNIPER, PISTOL, LAST, null, null], PISTOL);
  assert.equal(input.item, PISTOL, 'back to the gun once the last is used, and not to what moved up');
  input.pick(RIFLE);
  input.stow([MACHINE, SNIPER, PISTOL, LAST, null, null], MACHINE);
  assert.equal(input.item, MACHINE);
  assert.equal(input.gun, MACHINE);
  // An answer from before they chose has nothing to say about what they chose.
  input.pick(PISTOL);
  input.stow([MACHINE, SNIPER, PISTOL, null, null, null], MACHINE);
  assert.equal(input.item, PISTOL);
  done();
});
test('Q puts down what is in hand once a press, G is only for what is there to use, and one held in the bar goes itself', () => {
  const { input, done } = controls(ROW);
  const tick = () => input.tick(1 / 60);
  const press = (code: string) => {
    canvas.dispatchEvent(event('keydown', { code, repeat: false }));
    const { b } = tick();
    canvas.dispatchEvent(event('keyup', { code }));
    return b & (TOSS | DROP);
  };
  assert.equal(press('KeyQ'), TOSS);
  assert.equal(input.item, PISTOL);
  assert.equal(tick().b & TOSS, 0);
  assert.equal(press('KeyG'), DROP);
  input.drop(RIFLE);
  const k = tick();
  assert.ok(k.b & TOSS);
  assert.equal(itemOf(k), RIFLE);
  assert.equal(tick().b & TOSS, 0);
  input.drop(SNIPER);
  assert.equal(tick().b & TOSS, 0, 'nor anything in place of what they have not got');
  done();
});
test('a controller takes the next with LB, puts down with Right and uses what is there with Left', () => {
  const { input, done } = controls([...ROW]);
  const B = { LB: 4, left: 14, right: 15 };
  pads.push({ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons });
  const press = (...held: (keyof typeof B)[]) => {
    buttons.forEach((b, i) => {
      b.pressed = held.some(h => B[h] === i);
      b.value = +b.pressed;
    });
    return input.tick(1 / 60).b & (TOSS | DROP);
  };
  press();
  press('LB');
  press();
  assert.equal(input.item, GRENADE);
  press('LB');
  press();
  press('LB');
  press();
  press('LB');
  press();
  assert.equal(input.item, PISTOL);
  assert.equal(press('right'), TOSS);
  assert.equal(press('right'), 0, 'held');
  press();
  assert.equal(press('left'), DROP);
  pads.length = 0;
  press();
  done();
});
test('a controller opens and closes the map with its View button, once a press', () => {
  const { input, done } = controls([...ROW]);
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

test('a controller toggles crouch once per B press and resets on standing up', t => {
  const { input, done } = controls(ROW);
  pads.push({ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons });
  const tick = (on: boolean) => {
    buttons[1].pressed = on;
    buttons[1].value = +on;
    return !!(input.tick(1 / 60).b & CROUCH);
  };
  t.after(() => {
    tick(false);
    pads.length = 0;
    input.set({ toggleCrouch: false });
    done();
  });
  input.set({ toggleCrouch: true });
  assert.equal(tick(false), false);
  assert.ok(tick(true) && tick(true) && tick(false));
  assert.ok(!tick(true) && !tick(true) && !tick(false));
  assert.ok(tick(true));
  input.stand();
  assert.ok(!tick(true) && !tick(false));
  input.set({ toggleCrouch: false });
  assert.ok(tick(true) && !tick(false));
});
