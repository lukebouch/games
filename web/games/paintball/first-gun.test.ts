import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { keepStage, opensItself, splatted, stageNow } from './first-gun.ts';

let box = new Map<string, string>();
let broken = false;
const no = () => {
  if (broken) throw new Error('no storage');
};
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => {
      no();
      return box.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      no();
      box.set(k, v);
    },
  },
});
beforeEach(() => {
  broken = false;
  box = new Map();
});

const out = { could: false, alive: false, ready: false };
const countdown = { could: false, alive: true, ready: true };
const base = { could: false, alive: true, ready: false };

test('someone new is never shown the cards unasked', () => {
  for (const now of [out, countdown, base]) assert.ok(!opensItself('new', now));
});
test('a regular is shown them once each time they are out, and not in a countdown or their base', () => {
  assert.ok(opensItself('known', out));
  for (const now of [{ ...out, could: true }, countdown, base]) assert.ok(!opensItself('known', now));
});
test('someone due the cards after their only life gets them in the next countdown, but not on walking into their base', () => {
  assert.ok(opensItself('due', countdown));
  assert.ok(opensItself('due', { ...countdown, could: true }));
  assert.ok(!opensItself('due', base));
});
test('only paint counts as being splatted out', () => {
  assert.ok(splatted({ ack: 0, back: 90, by: 2 }));
  assert.ok(splatted({ ack: 0, out: 'splat', by: 2 }));
  for (const own of [
    { ack: 0 },
    { ack: 0, back: 90, by: 0 },
    { ack: 0, out: 'ring', by: 0 },
    { ack: 0, out: 'late', by: 0 },
  ] as const)
    assert.ok(!splatted(own));
});
test('settings saved before this was remembered make a regular, and those saved since do not', () => {
  assert.equal(stageNow(), 'new');
  box.set('paintball:prefs', '{}');
  assert.equal(stageNow(), 'new');
  box = new Map([['paintball:prefs', '{}']]);
  assert.equal(stageNow(), 'known');
  box = new Map([['paintball:lighting', '"High"']]);
  assert.equal(stageNow(), 'known');
});
test('it is remembered in the browser, or until the page closes where nothing can be stored', () => {
  stageNow();
  keepStage('due');
  assert.equal(stageNow(), 'due');
  assert.equal(box.get('paintball:guns'), '"due"');
  broken = true;
  box = new Map();
  keepStage('known');
  assert.equal(stageNow(), 'known');
});
