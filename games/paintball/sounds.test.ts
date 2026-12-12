import test from 'node:test';
import assert from 'node:assert/strict';
import type { Kit as AudioKit } from '../../shared/client/audio.ts';
import { C, Kit } from './kit.ts';
import * as S from './sounds.ts';
import { acoustics, arenaAudio, nearPass } from './spatial.ts';

const ear = { x: 0, y: 1.5, z: 0, yaw: 0, pitch: 0 };

test('distance and walls dull a sound, but paint on the near face and leaves stay clear', () => {
  const k = new Kit({ name: 't', w: 24, d: 24 });
  k.zone(0, 0, 0, 2, 2);
  k.box(2, 3, 4, C.stone, 5, 0, 0);
  k.box(2, 3, 4, C.leaf, -5, 0, 0);
  const w = k.done(), at = (x: number, z = 0) => acoustics(w, ear, { x, y: ear.y, z }, 1);
  const near = at(4), far = at(0, 9), behind = at(9);
  assert.deepEqual(near, at(-4));
  assert.deepEqual(at(-9), far);
  assert.ok(near.level > far.level && far.level > behind.level);
  assert.ok(near.cutoff > far.cutoff && far.cutoff > behind.cutoff);
  assert.equal(arenaAudio(ear).source(w, { ...ear, x: 50 }, 1), undefined);
});

test('a near miss belongs to one segment, even when a fast ball crosses between ticks', () => {
  const pass = (a: number, b: number, z: number) => nearPass(ear, a, ear.y, z, { x: b, y: ear.y, z });
  assert.deepEqual(pass(-1.5, 1.25, -1)?.at, { x: 0, y: ear.y, z: -1 });
  assert.ok(pass(-1, 0, 0.6)!.loud > pass(-1, 0, 2)!.loud);
  assert.equal(pass(0, 1, 1), undefined);
  assert.equal(pass(-1, -0.1, 1), undefined);
  assert.equal(pass(-1, 1, 0), undefined);
  assert.equal(pass(-1, 1, 3), undefined);
});

function tones(sound: S.Sound) {
  const notes: Parameters<AudioKit['tone']>[0][] = [];
  sound({ t: 0, tone: (note: typeof notes[number]) => notes.push(note), hiss() {} } as unknown as AudioKit);
  return notes;
}

test('each marker varies in pitch and length while keeping its own attack and low end', t => {
  let roll = 0;
  t.mock.method(Math, 'random', () => roll);
  const attacks = new Set<number>();
  for (const sound of [S.shot, S.snipe, S.rattle, S.pop, S.sentry]) {
    roll = 0;
    const low = tones(sound);
    roll = 0.999;
    const high = tones(sound);
    attacks.add(low[0].from);
    assert.ok(low[0].from < high[0].from && low[0].len < high[0].len);
    assert.ok(high.some(note => note.to && note.to < 80));
  }
  assert.equal(attacks.size, 5);
});

test('the reload latch stays on time even with the fastest or slowest rattle', t => {
  let roll = 0;
  t.mock.method(Math, 'random', () => roll);
  for (const seconds of [1.2, 2, 3, 4]) {
    roll = 0;
    const fast = tones(S.reload(seconds));
    roll = 0.999;
    const slow = tones(S.reload(seconds));
    assert.ok(fast.length > slow.length);
    assert.equal(fast.at(-1)!.t, slow.at(-1)!.t);
    for (const note of [...fast, ...slow]) assert.ok(note.t >= 0 && note.t + note.len <= seconds);
  }
});
