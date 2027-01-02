import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSetting, defaultsOf, type Setting } from '../protocol.ts';
import { proposedName, readPresets, steps, summarize } from '../client/presets.ts';

const all: Record<string, Setting> = {
  map: {
    label: 'Field',
    value: 0,
    options: [
      [0, 'Random'],
      [1, 'Hill'],
      [2, 'City'],
    ],
    optionWhen: { 1: { mode: [1] }, 2: { mode: [0] } },
  },
  mode: {
    label: 'Mode',
    value: 0,
    options: [
      [0, 'Battle'],
      [1, 'Race'],
    ],
  },
  laps: {
    label: 'Laps',
    value: 3,
    options: [
      [3, 'Three'],
      [6, 'Six'],
    ],
    when: { mode: [1] },
  },
};

test('a saved setting is checked against the current game, including choices that depend on others', () => {
  const list = readPresets(all, [
    null,
    { name: 0 },
    { name: '   ', settings: { mode: 1 } },
    { name: 'Broken', settings: 3 },
    { name: ' Sunday ', settings: { map: 1, mode: 1, laps: 6, old: 3 } },
    { name: 'Sunday', settings: { map: 2 } },
    { name: 'Yearly', settings: { mode: 0, map: 1 } },
    { name: 'Old', settings: { mode: 1, map: 3 } },
  ]);
  assert.deepEqual(list, [{ name: 'Sunday', settings: { map: 1, mode: 1, laps: 6 } }]);
  assert.deepEqual(readPresets(all, {}), []);
  assert.deepEqual(readPresets(all, [{ name: 'Spring', settings: { mode: 1 } }])[0]?.settings, {
    map: 0,
    mode: 1,
    laps: 3,
  });
});

test('restoring picks the mode before a restricted map even when the shelf lists that map first', () => {
  const battle = { map: 2, mode: 0, laps: 6 },
    race = { map: 1, mode: 1, laps: 3 };
  for (const [from, to] of [
    [battle, race],
    [race, battle],
    [battle, defaultsOf(all)],
  ]) {
    const applied = { ...from };
    for (const [k, v] of steps(all, to)) changeSetting(all, applied, k, v);
    assert.deepEqual(applied, to);
  }
  assert.equal(summarize(all, battle, ['map', 'mode']), 'City · Battle');
  assert.equal(summarize(all, defaultsOf(all)), 'Default settings');
  assert.equal(summarize(all, { ...race, laps: 6 }, ['map', 'mode']), 'Hill · Race · Laps Six');
  assert.equal(summarize(all, race, ['map', 'mode']), 'Hill · Race');
});

test('a controller can save a new preset even after one is removed', () => {
  const list = ['Paintball 1', 'Paintball 3'].map(name => ({ name, settings: {} }));
  assert.equal(proposedName('Paintball', list), 'Paintball 2');
});
