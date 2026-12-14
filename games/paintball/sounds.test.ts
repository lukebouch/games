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
  const out = { context: { createGain: () => ({ gain: { value: 1 }, connect() {} }) } };
  sound({ t: 0, out, tone: (note: typeof notes[number]) => notes.push(note), hiss() {} } as unknown as AudioKit);
  return notes;
}

test('rifle and sentry share rotating takes, with a lighter pistol and a long sniper echo', () => {
  const out = { context: {
    createBuffer(_channels: number, length: number, rate: number) {
      const data = new Float32Array(length);
      return { duration: length / rate, copyToChannel: (samples: Float32Array) => data.set(samples), getChannelData: () => data };
    },
  } };
  const takes = (sound: S.Sound, repeat = sound) => {
    const played: AudioBuffer[] = [];
    const sample: AudioKit['sample'] = (buffer, at, dest) => {
      assert.equal(at, 1.5);
      assert.equal(dest, out);
      played.push(buffer);
    };
    const kit = { t: 1.5, out, sample } as unknown as AudioKit;
    for (let i = 0; i < 4; i++) sound(kit);
    repeat(kit);
    assert.equal(played.length, 5);
    assert.equal(played[0], played[4]);
    const energy = played.map(buffer => {
      const data = buffer.getChannelData(0);
      const peak = data.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      assert.ok(peak > 0.1 && peak < 1);
      assert.ok(Math.abs(data[data.length - 1]) < 0.001);
      return data.reduce((sum, x) => sum + x * x, 0);
    });
    assert.equal(new Set(energy).size, 4);
    return { energy, lengths: played.map(buffer => buffer.duration) };
  };
  const rifle = takes(S.shot, S.sentry), pistol = takes(S.pop), sniper = takes(S.snipe);
  assert.ok(Math.max(...pistol.energy) < Math.min(...rifle.energy));
  assert.ok(Math.max(...rifle.lengths) < Math.min(...sniper.lengths));
});

test('machine gun varies in pitch and length while keeping its low end', t => {
  let roll = 0;
  t.mock.method(Math, 'random', () => roll);
  const low = tones(S.rattle);
  roll = 0.999;
  const high = tones(S.rattle);
  assert.ok(low[0].from < high[0].from && low[0].len < high[0].len);
  assert.ok(high.some(note => note.to && note.to < 80));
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

test('the bell fox chimes A4 D5 E5 on the station clock, without the bronze bell hum', () => {
  const notes = tones(S.foxChime), starts = [...new Set(notes.map(n => n.t))];
  assert.deepEqual(starts, [0, 0.268, 0.804]);
  assert.deepEqual(starts.map(t => Math.round(Math.min(...notes.filter(n => n.t === t).map(n => n.from)))), [440, 587, 659]);
  assert.ok(notes.every(n => n.wave === 'sine'));
});
