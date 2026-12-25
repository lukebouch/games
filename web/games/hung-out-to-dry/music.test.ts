import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chordTone } from '../../shared/music.ts';
import { loudness } from '../../shared/client/stems.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { hungOutToDry } from './match.ts';
import { BEAT, SONGS } from './music.ts';
import { HURRY, OVER, READY } from './rules.ts';
import { CALM, LAYERS, OPENING, Tension, intensity, tailing, type Flyer } from './sound/tension.ts';

test('every song has all its files, and a chord for every bar of its loop', () => {
  for (const s of SONGS) {
    for (const p of [1, 2, 3, 4, 'ready', 'lap', 'home', 'sigh'])
      assert.ok(existsSync(new URL(`songs/${s.name}-${p}.mp3`, import.meta.url)), `${s.name}-${p}`);
    assert.equal(s.chords.length * BEAT, s.loop, s.name);
    assert.ok(
      s.chords.every(c => c >= 0 && c < 7),
      s.name,
    );
  }
});
for (const minutes of [2, 3, 5])
  test(`in ${minutes} minutes the song lines up, plays, and has its last lap end with the match`, () => {
    const t = testMatch(hungOutToDry, 1, { minutes, robots: 1 });
    const heard = new Map<string, number>();
    while (!t.over && t.time < 400) {
      t.tick();
      for (const c of t.music.cues) heard.set(c.mode, c.start);
    }
    const at = (m: string) => heard.get(m)!;
    const end = heard.has('homeward') ? at('homeward') : at('becalmed');
    assert.ok(Math.abs(at('breeze') - at('taxi') - READY) < 1e-6);
    assert.ok(Math.abs(at('gale') - at('breeze') - (minutes * 60 - HURRY)) < 1e-6, 'on a phrase of the loop');
    assert.ok(Math.abs(end - at('gale') - HURRY) < 0.01, `${end - at('gale')}`);
    assert.ok(Math.abs(at('lobby') - end - OVER) < 1e-6);
  });
test('sounds are in tune with the bar that is playing', () => {
  const c = { mode: 'breeze' as const, seed: 0, start: 100, from: 0 };
  assert.deepEqual(
    [0, 1, 2].map(i => chordTone(c, 100.1, i)),
    [43, 47, 50],
    'G',
  );
  assert.deepEqual(
    [0, 1, 2].map(i => chordTone(c, 100.1 + 16 * BEAT, i)),
    [48, 52, 55],
    'C, on the wide water',
  );
  assert.equal(chordTone({ ...c, mode: 'homeward' }, 101, 0), 45, 'it ends a step up');
});

const me = (n = 0): Flyer => ({ x: 0, y: 50, z: 0, yaw: 0, n });
const far = { x: 0, z: -900 };
const mix = (n: number) => LAYERS.map(([from, to]) => loudness({ from, to }, n));
test('the music is the evening alone when flying empty, has its tune with a line, and is all there in trouble', () => {
  const calm = mix(intensity(me(), [], far, 100));
  const some = mix(intensity(me(9), [], far, 100));
  const chased = mix(intensity(me(20), [{ x: 0, y: 50, z: 30, yaw: 0, n: 0 }], far, 100));
  assert.equal(intensity(me(), [], far, 100), CALM);
  assert.ok(calm[0] === 1 && calm[1] < 0.1 && calm[2] === 0);
  assert.ok(some[1] === 1 && some[2] > 0.5 && some[3] === 0, `${some}`);
  assert.ok(chased[2] === 1 && chased[3] > 0.9, `${chased}`);
  // The top of the song is for the big moments, and bringing a long line home is one.
  const home = mix(intensity(me(14), [], { x: 0, z: -40 }, 100));
  assert.ok(home[3] > 0.5, `${home}`);
});
test('a match opens with the whole band, and an empty line lets it go within a few bars', () => {
  assert.ok(mix(OPENING).every(v => v === 1));
  const t = new Tension();
  t.level = OPENING;
  for (let i = 0; i < 60 * 12; i++) t.toward(CALM, 1 / 60);
  assert.ok(mix(t.level)[2] === 0, `${t.level}`);
});
test('somebody is on your tail only from behind, near, and coming your way', () => {
  const at = (z: number, yaw = 0) => tailing(me(9), { x: 0, y: 50, z, yaw });
  assert.ok(at(25) > 0.9 && at(25) > at(90) && at(90) > 0);
  assert.equal(at(-25), 0);
  assert.equal(at(25, Math.PI), 0);
  assert.equal(at(200), 0);
});
test('it never jumps', () => {
  const t = new Tension();
  let was = t.level;
  let most = 0;
  for (let i = 0; i < 1200; i++) {
    const n = t.toward(i % 400 < 200 ? 1 : 0, 1 / 60);
    most = Math.max(most, Math.abs(n - was));
    was = n;
  }
  assert.ok(most < 0.01, `${most}`);
});
