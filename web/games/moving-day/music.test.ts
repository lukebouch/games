import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAR, SECTION, notes, chordTone, stepLen, type Cue } from '../../shared/music.ts';
import { SONGS } from './music.ts';

test('both rags have complete eight-bar parts and distinct tunes', () => {
  assert.notDeepEqual(SONGS[0].parts[0].lead, SONGS[1].parts[0].lead);
  for (const song of SONGS) for (const part of song.parts) {
    assert.equal(part.chords.length, 8);
    assert.equal(part.lead.length, 8);
    for (const bar of [...part.lead, part.comp, part.bass, part.snare, part.kick, part.hat]) assert.equal(bar.length, BAR, bar);
  }
});

test('scramble carries on at the next bar, faster and a tone higher, including effects', () => {
  SONGS.forEach((song, seed) => {
    const slow: Cue = { mode: 'haul', seed, start: 0, from: 0 };
    const fast: Cue = { ...slow, mode: 'scramble', from: BAR };
    assert.equal(stepLen(slow), 15 / song.bpm);
    assert.ok(stepLen(fast) < stepLen(slow));
    for (let k = 0; k < SECTION * song.order.length; k++) {
      const a = notes(slow, k + BAR), b = notes(fast, k);
      assert.equal(b.length, a.length);
      a.forEach(({ n, v }, i) => {
        assert.equal(b[i].v, v);
        assert.equal(b[i].n, n + (['kick', 'hat', 'snare', 'crash', 'tom'].includes(v) ? 0 : 2));
      });
      if (!(k % BAR)) assert.equal(chordTone(fast, (k + .5) * stepLen(fast), 0), chordTone(slow, (k + BAR + .5) * stepLen(slow), 0) + 2);
    }
  });
});
