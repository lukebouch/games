import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keys } from './keys.ts';
import { nextSpot, stepping } from './focus.ts';
import { busy } from './guard.ts';
import { firstOf } from './push.ts';
import { numberIn, oneOf, preference } from './store.ts';

test('a tap shorter than a tick counts once, and a stale one not at all', () => {
  const k = new Keys();
  k.press('a', 1);
  k.release('a');
  k.read(1.01);
  assert.ok(k.on(['a']) && k.hit(['a']) && !k.down(['a']));
  k.read(1.02);
  assert.ok(!k.on(['a']));
  k.press('a', 2);
  k.release('a');
  k.read(3);
  assert.ok(!k.on(['a']), 'pressed long before anyone asked');
});

test('a held key is on every time but pressed only once, and two keys can do one thing', () => {
  const k = new Keys();
  assert.ok(k.press('a', 1));
  assert.ok(!k.press('a', 1), 'already down');
  k.read(1);
  assert.ok(k.hit(['a', 'b']));
  k.read(1.1);
  assert.ok(k.on(['a', 'b']) && !k.hit(['a', 'b']));
  k.press('b', 1.1);
  k.release('a');
  k.read(1.2);
  assert.ok(k.down(['a', 'b']) && k.hit(['a', 'b']));
});

test('opposite keys cancel, what is held beats what was tapped, and leaving lets go of everything', () => {
  const k = new Keys();
  k.press('l', 1);
  k.press('r', 1);
  k.read(1);
  assert.equal(k.axis(['l'], ['r']), 0);
  k.release('l');
  k.read(1);
  assert.equal(k.axis(['l'], ['r']), 1);
  k.press('l', 1);
  k.release('l');
  k.read(1);
  assert.equal(k.axis(['l'], ['r']), 1);
  k.clear();
  k.read(1);
  assert.equal(k.axis(['l'], ['r']), 0);
  k.press('l', 1);
  k.release('l');
  k.read(1);
  assert.equal(k.axis(['l'], ['r']), -1);
});

test('a key that only repeats is held, but was not pressed', () => {
  const k = new Keys();
  k.hold('a');
  k.read(1);
  assert.ok(k.on(['a']) && k.down(['a']) && !k.hit(['a']));
  assert.equal(k.axis([], ['a']), 1);
  assert.ok(!k.press('a', 1), 'already down');
  k.release('a');
  k.read(1);
  assert.ok(!k.on(['a']));
});

test('each way is taken from the first thing that pushes it', () => {
  const keys = (x: number, y: number) => ({ x, y, dx: x, dy: y, from: 'keys' }) as const;
  const stick = { x: 0.6, y: 0.2, dx: 1, dy: 0, from: 'pad' } as const;
  assert.deepEqual(firstOf(keys(0, -1), stick), { x: 0.6, dx: 1, y: -1, dy: -1, from: 'pad' });
  assert.deepEqual(firstOf(keys(-1, 0), stick), { x: -1, dx: -1, y: 0.2, dy: 0, from: 'keys' });
  assert.deepEqual(firstOf(keys(0, 0), stick), stick);
  assert.deepEqual(firstOf(keys(0, 0)), { x: 0, dx: 0, y: 0, dy: 0, from: null });
});

test('keys belong to fields, dialogs and, unless asked, buttons', () => {
  const on = (...tags: string[]) =>
    ({ closest: (s: string) => s.split(',').some(t => tags.includes(t)) || null }) as unknown as EventTarget;
  for (const t of ['input', 'select', 'textarea', 'dialog']) assert.ok(busy(on(t)) && busy(on(t), true), t);
  assert.ok(busy(on('button')) && !busy(on('button'), true));
  assert.ok(!busy(on('div')) && !busy(null) && !busy({} as EventTarget));
});

test('preferences survive bad data, old formats and nowhere to keep them', () => {
  const kept = new Map<string, string>();
  const g = globalThis as Record<string, unknown>;
  const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const give = (value: unknown) => Object.defineProperty(g, 'localStorage', { configurable: true, value });
  try {
    give({
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => {
        kept.set(k, v);
      },
    });
    const n = preference('n', 5, numberIn(0, 10));
    const w = preference('w', 'turn', oneOf('turn', 'point'));
    assert.equal(n.get(), 5);
    n.set(7.5);
    assert.equal(n.get(), 7.5);
    for (const [bad, is] of [
      ['99', 10],
      ['{', 5],
      ['null', 5],
      ['"x"', 5],
      ['1e999', 5],
    ] as const) {
      kept.set('n', bad);
      assert.equal(n.get(), is, bad);
    }
    kept.set('w', 'point');
    assert.equal(w.get(), 'point', 'stored before it was JSON');
    w.set('turn');
    assert.equal(kept.get('w'), '"turn"');
    assert.equal(w.get(), 'turn');
    const no = () => {
      throw new Error('private');
    };
    give({ getItem: no, setItem: no });
    assert.equal(n.get(), 5);
    n.set(3);
    assert.equal(n.get(), 3);
  } finally {
    if (real) Object.defineProperty(g, 'localStorage', real);
    else delete g.localStorage;
  }
});

test('a held direction steps at once, then after a while, then steadily, and a new one at once', () => {
  const step = stepping(0.1);
  const got: number[] = [];
  for (let i = 0; i <= 70; i++) {
    if (step(1, 0, i / 100)) got.push(i);
  }
  assert.deepEqual(
    got.map(i => Math.round(i / 10)),
    [0, 4, 5, 6, 7],
  );
  assert.ok(step(0, 1, 0.71));
  assert.ok(!step(0, 0, 0.72));
  assert.ok(step(0, 1, 0.73));
});
test('the nearest spot that way is found, dead ahead before off to the side', () => {
  const at = (x: number, y: number) =>
    ({ getBoundingClientRect: () => ({ x, y, width: 10, height: 10 }) }) as unknown as Element;
  const a = at(0, 0);
  const right = at(100, 0);
  const askew = at(60, 60);
  const below = at(0, 80);
  const all = [a, askew, right, below];
  assert.equal(nextSpot(all, a, 1, 0), right);
  assert.equal(nextSpot(all, a, 0, 1), below);
  assert.equal(nextSpot(all, a, -1, 0), null);
  assert.equal(nextSpot(all, right, 0, 1), askew);
});
test('in a dialog a slider and the box to tick under it are one under the other, by their rows', () => {
  const at = (x: number, y: number, width: number) =>
    ({ getBoundingClientRect: () => ({ x, y, width, height: 20 }) }) as unknown as Element;
  // Two columns, and a box in the second that is nearer to the slider than the one in its own.
  const slider = at(130, 0, 180);
  const box = at(0, 90, 20);
  const other = at(400, 30, 20);
  const rows = new Map([
    [slider, at(0, 0, 370)],
    [box, at(0, 90, 370)],
    [other, at(400, 30, 370)],
  ]);
  const row = (e: Element) => rows.get(e)!;
  assert.equal(nextSpot([slider, box, other], slider, 0, 1), other);
  assert.equal(nextSpot([slider, box, other], slider, 0, 1, row), box);
});
test('the press that closes a dialog is never the game’s, however it is let go', async () => {
  const g = globalThis as Record<string, unknown>;
  const was = ['document', 'addEventListener', 'navigator'].map(
    k => [k, Object.getOwnPropertyDescriptor(g, k)] as const,
  );
  let up = true;
  let held: number[] = [];
  const set = (k: string, value: unknown) => Object.defineProperty(g, k, { value, configurable: true });
  set('addEventListener', () => {});
  set('document', {
    hasFocus: () => true,
    querySelector: () => (up ? {} : null),
    body: { classList: { toggle() {} } },
  });
  set('navigator', {
    getGamepads: () => [
      {
        index: 0,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), value: 0 })),
      },
    ],
  });
  try {
    const { padReader, B } = await import('../../shared/client/pad.ts');
    const read = padReader();
    assert.equal(read(), null);
    // Pressed and closed since the last look.
    held = [B.B];
    up = false;
    assert.ok(!read()!.held('B'));
    assert.ok(!read()!.held('B'));
    held = [B.B, B.A];
    const both = read()!;
    assert.ok(both.hit('A') && !both.held('B'));
    held = [];
    read();
    held = [B.B];
    assert.ok(read()!.hit('B'));
  } finally {
    for (const [k, d] of was) {
      if (d) Object.defineProperty(g, k, d);
      else delete g[k];
    }
  }
});
