import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { allowed, cleanSettings } from '../../shared/protocol.ts';
import { spec } from './items.ts';
import { movingDay } from './match.ts';
import { NOTES, SETTINGS, defaults, type Note } from './rules.ts';

const job = (notes: number, crew = 1, seed = 1) =>
  testMatch(movingDay, crew, { house: 0, notes, robots: 0 }, { seed }).m.world;

test('each note on the list applies to the whole job, including paired houses', () => {
  const choices = SETTINGS.notes.options.filter(([id]) => id > 1);
  const notes = Object.keys(NOTES) as Note[];
  assert.equal(choices.length, notes.length);
  assert.equal(new Set(choices.map(([id]) => id)).size, notes.length);
  for (const key of notes) {
    const [id] = choices.find(([, name]) => name === NOTES[key].name)!;
    assert.ok(allowed(SETTINGS, 'notes', id));
    for (const crew of [1, 16]) {
      const { items, mods } = job(id, crew, crew);
      assert.equal(mods.note, key);
      if (key === 'vase') assert.equal(spec(items.find(i => i.id === mods.vase)!).name, 'vase');
      else assert.equal(mods.vase, 0);
      if (key === 'collector') assert.equal(items.filter(i => spec(i).name === 'gnome').length, crew === 1 ? 2 : 4);
    }
  }
});

test('the original saved options still mean None and Surprise, and unknown values stay out', () => {
  assert.equal(defaults().notes, 1);
  assert.equal(job(0).mods.note, null);
  const rolled = new Set(Array.from({ length: 25 }, (_, seed) => job(1, 1, seed).mods.note));
  assert.ok(rolled.size > 1 && !rolled.has(null));
  assert.deepEqual(cleanSettings(SETTINGS, { notes: 1000 }), {});
});
