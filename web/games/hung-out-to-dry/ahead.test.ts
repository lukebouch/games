import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import type { getReady as GetReady } from './ahead.ts';
import { seen } from './shaders.ts';
import { save } from '../../kit/canvas/battery.ts';

/** As much of a page as it looks at. */
const page = { hidden: false, body: { dataset: {} as Record<string, string> } };
let changed = () => {};
let parallel = true;
/** What the half with three.js was asked for: how many slices it was given, and how often it was told to forget. */
let slices = 0;
let begun = 0;
let dropped = 0;
/** How many slices it takes. */
let work = Infinity;
/** Whether it throws. */
let broken = false;
const half = {
  async prepare(turn: () => Promise<boolean>) {
    begun++;
    if (broken) throw new Error('no');
    while ((await turn()) && ++slices < work);
  },
  drop: () => void dropped++,
};
const flight = Object.assign(async () => half, { now: half, coming: false, ready: () => () => {}, prefetch() {} });

let getReady: typeof GetReady;
beforeEach(async () => {
  Object.assign(globalThis, {
    document: Object.assign(page, {
      createElement: () => ({
        getContext: () => ({
          getExtension: (name: string) =>
            name === 'KHR_parallel_shader_compile' ? (parallel ? {} : null) : { loseContext() {} },
        }),
      }),
    }),
    MutationObserver: class {
      constructor(run: () => void) {
        changed = run;
      }
      observe() {}
      disconnect() {
        changed = () => {};
      }
    },
    requestAnimationFrame: (run: () => void) => setTimeout(run, 16),
  });
  mock.timers.enable({ apis: ['setTimeout'] });
  parallel = true;
  broken = false;
  page.hidden = false;
  slices = begun = dropped = 0;
  work = Infinity;
  room('lobby', 'setup');
  // It remembers what this browser can do, so each test has one of its own.
  ({ getReady } = await import(`./ahead.ts?${Math.random()}`));
});
afterEach(() => {
  mock.timers.reset();
  save(false);
  // Node has none of these of its own.
  for (const k of ['document', 'MutationObserver', 'requestAnimationFrame']) Reflect.deleteProperty(globalThis, k);
});
function room(screen: string, phase: string, game = '') {
  page.body.dataset = { screen, phase, game };
  changed();
}
async function pass(ms: number) {
  for (let t = 0; t < ms; t += 16) {
    mock.timers.tick(16);
    await new Promise(setImmediate);
  }
}

test('it begins once the room has settled on the game, and only once', async () => {
  void getReady(flight);
  void getReady(flight); // as whenever a setting changes
  await pass(900);
  assert.equal(begun, 0);
  await pass(1000);
  assert.equal(begun, 1);
  assert.ok(slices > 20);
});
test('nothing is begun for a game that was only looked at', async () => {
  void getReady(flight);
  await pass(500);
  room('lobby', 'pick');
  await pass(3000);
  assert.equal(begun, 0);
});
test('it stops, and is forgotten, once the host picks another game or they leave', async () => {
  for (const [screen, phase, game] of [
    ['lobby', 'pick', ''],
    ['join', 'setup', ''],
    ['game', 'match', 'boom-party'],
  ]) {
    room('lobby', 'setup');
    dropped = 0;
    void getReady(flight);
    await pass(2000);
    room(screen, phase, game);
    assert.equal(dropped, 1, `${screen} ${phase}`);
    const n = slices;
    await pass(500);
    assert.equal(slices, n);
  }
  // Back to it, it begins again.
  room('lobby', 'setup');
  void getReady(flight);
  await pass(2000);
  assert.equal(begun, 4);
});
test('a finished one is forgotten too, if there is no match', async () => {
  work = 5;
  void getReady(flight);
  await pass(3000);
  assert.deepEqual([slices, dropped], [5, 0]);
  room('lobby', 'pick');
  assert.equal(dropped, 1);
});
test('a match takes over what there is', async () => {
  void getReady(flight);
  await pass(1500);
  room('game', 'match', 'hung-out-to-dry');
  const n = slices;
  await pass(500);
  assert.deepEqual([slices, dropped], [n, 0]);
});
test('it waits while nobody sees the page, or power is to be saved', async () => {
  for (const wait of [(on: boolean) => void (page.hidden = on), save]) {
    room('lobby', 'setup');
    slices = 0;
    wait(true);
    void getReady(flight);
    await pass(4000);
    assert.equal(slices, 0);
    wait(false);
    await pass(1500);
    const n = slices;
    assert.ok(n > 5);
    wait(true);
    await pass(1000);
    assert.ok(slices <= n + 1);
    wait(false);
    room('lobby', 'pick');
  }
});
test('a browser that can’t compile beside the page is left alone', async () => {
  parallel = false;
  void getReady(flight);
  await pass(3000);
  assert.equal(begun, 0);
});
test('a finished one isn’t held for ever, nor made again', async () => {
  work = 5;
  void getReady(flight);
  await pass(110_000);
  assert.equal(dropped, 0);
  await pass(15_000);
  void getReady(flight);
  await pass(5000);
  assert.deepEqual([begun, dropped], [1, 1]);
});
test('one that goes wrong is forgotten, and nobody hears of it', async () => {
  broken = true;
  await Promise.all([getReady(flight), pass(3000)]);
  assert.deepEqual([begun, dropped], [1, 1]);
});
// Last, as it is remembered.
test('nothing is got ready in a browser that has seen it', async () => {
  seen();
  void getReady(flight);
  await pass(3000);
  assert.equal(begun, 0);
});
