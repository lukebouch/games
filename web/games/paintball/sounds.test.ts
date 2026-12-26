import test from 'node:test';
import assert from 'node:assert/strict';
import type { Kit as AudioKit } from '../../shared/client/audio.ts';
import { C, Kit } from '../../engine/kit.ts';
import * as S from '../../engine/screen/gun-sounds.ts';
import { acoustics, arenaAudio, nearPass } from '../../engine/spatial.ts';

const ear = { x: 0, y: 1.5, z: 0, yaw: 0, pitch: 0 };

test('distance and walls dull a sound, but paint on the near face and leaves stay clear', () => {
  const k = new Kit({ name: 't', w: 24, d: 24 });
  k.zone(0, 0, 0, 2, 2);
  k.box(2, 3, 4, C.stone, 5, 0, 0);
  k.box(2, 3, 4, C.leaf, -5, 0, 0);
  const w = k.done();
  const at = (x: number, z = 0) => acoustics(w, ear, { x, y: ear.y, z }, 1);
  const near = at(4);
  const far = at(0, 9);
  const behind = at(9);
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
  sound({ t: 0, out, tone: (note: (typeof notes)[number]) => notes.push(note), hiss() {} } as unknown as AudioKit);
  return notes;
}

test('rifle and sentry share rotating takes, with a lighter pistol and a long sniper echo', () => {
  const out = {
    context: {
      createBuffer(_channels: number, length: number, rate: number) {
        const data = new Float32Array(length);
        return {
          duration: length / rate,
          copyToChannel: (samples: Float32Array) => data.set(samples),
          getChannelData: () => data,
        };
      },
    },
  };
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
  const rifle = takes(S.shot, S.sentry);
  const pistol = takes(S.pop);
  const sniper = takes(S.snipe);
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

/** What a sound plays in A minor, the frontier's key, and the swells it is put under. */
function inKey(sound: S.Sound, chord = [0, 3, 7]) {
  const notes: Parameters<AudioKit['tone']>[0][] = [];
  const swells: number[][] = [];
  const param = (ramps: number[]) => ({
    value: 1,
    setValueAtTime: (v: number) => ramps.push(v),
    linearRampToValueAtTime: (v: number) => ramps.push(v),
  });
  const node = () => {
    const ramps: number[] = [];
    swells.push(ramps);
    return { context, gain: param(ramps), frequency: param([]), Q: param([]), connect: (to: unknown) => to };
  };
  const context = { createGain: node, createBiquadFilter: node };
  const out = { context };
  const n = (i: number) => 110 * 2 ** (chord[i % 3] / 12 + Math.floor(i / 3));
  sound({
    t: 0,
    out,
    n,
    tone: (note: (typeof notes)[number]) => notes.push(note),
    hiss() {},
    noise: {},
  } as unknown as AudioKit);
  return { notes, swells: swells.filter(s => s.length > 1) };
}
const cents = (hz: number, of: number) => 1200 * Math.log2(hz / of);
const C5 = 440 * 2 ** (3 / 12);
const E5 = 440 * 2 ** (7 / 12);

test('two wing strokes swell from silence, the spring clicks slow down and a fallen fruit only taps', () => {
  const { swells, notes } = inKey(S.flutter);
  assert.equal(notes.length, 0);
  assert.equal(swells.length, 2);
  assert.ok(swells.every(s => s[0] === 0 && s.at(-1) === 0));
  assert.ok(Math.max(...swells[1]) < Math.max(...swells[0]));
  const spring = tones(S.ratchet);
  const teeth = spring.filter(n => n.wave === 'triangle');
  assert.equal(teeth.length, 3);
  assert.ok(teeth[2].t - teeth[1].t > teeth[1].t - teeth[0].t);
  assert.ok(spring.every(n => n.t + n.len < 0.16 && n.vol < 0.12));
  const tap = tones(S.fruitTap);
  assert.ok(tap.length && tap.every(n => n.t === 0 && n.len < 0.1 && n.vol < 0.17 && n.to! < n.from));
});

test("the church bell is struck on the keynote, its third the key's own, and hums long after", () => {
  const minor = inKey(S.bell).notes;
  const major = inKey(S.bell, [0, 4, 7]).notes;
  const near = (notes: typeof minor, hz: number) => notes.some(n => Math.abs(cents(n.from, hz)) < 6);
  for (const hz of [220, 440, C5, E5, 880]) assert.ok(near(minor, hz), `${hz}`);
  assert.ok(near(major, 440 * 2 ** (4 / 12)) && !near(minor, 440 * 2 ** (4 / 12)));
  // Bell metal, not a chord: the upper partials fall between the notes.
  assert.ok(minor.some(n => n.from > 900 && Math.abs(cents(n.from, 440) % 100) > 20));
  const hum = minor.find(n => n.from === 220)!;
  assert.ok(hum.len > 3 && minor.every(n => n.len <= hum.len && n.t === 0 && !n.to));
});

test('the saloon piano plays a few notes of the key on two strings a little apart', t => {
  const scale = [0, 2, 3, 5, 7, 8, 10];
  for (const roll of [0, 0.3, 0.6, 0.9]) {
    t.mock.method(Math, 'random', () => roll);
    const strings = inKey(S.piano).notes.filter(n => n.wave === 'triangle');
    assert.ok(strings.length >= 16 && strings.length % 2 === 0);
    for (let i = 0; i < strings.length; i += 2) {
      const [a, b] = strings.slice(i, i + 2);
      const step = cents(a.from, 110) / 100;
      assert.ok(
        Math.abs(step - Math.round(step)) < 0.01 && scale.includes(((Math.round(step) % 12) + 12) % 12),
        `${a.from} Hz`,
      );
      assert.ok(a.from >= 110 && a.from < 900 && a.t === b.t && Math.abs(cents(b.from, a.from) - 19) < 1);
      assert.ok(a.t + a.len < 3.2);
    }
  }
});

test('the far voices come up out of silence and go back to it, in the key', () => {
  for (const sound of [S.creak, S.wind, S.coyote, S.whistle, S.quack, S.baa]) {
    const { swells } = inKey(sound);
    assert.ok(swells.length >= 1 && swells.every(s => s[0] === 0), sound.name);
  }
  for (const sound of [S.wind, S.whistle, S.quack, S.baa])
    assert.ok(
      inKey(sound).swells.every(s => s.at(-1) === 0),
      sound.name,
    );
  const pipes = inKey(S.whistle).notes;
  for (const hz of [440, C5, E5]) assert.ok(pipes.some(n => Math.abs(cents(n.to!, hz)) < 10));
  assert.ok(pipes.every(n => [440, C5, E5].some(hz => Math.abs(cents(n.to!, hz)) < 10)));
  // The howl climbs to the fifth and dies on the keynote.
  const howl = inKey(S.coyote).notes;
  const last = howl.reduce((a, b) => (b.t > a.t ? b : a));
  assert.ok(Math.abs(cents(last.from, E5)) < 40 && last.to === 440);
});

test('a duck quacks short and falling, from a note of the chord, which a burst of paint wanders between', t => {
  const chord = [220, C5 / 2, E5 / 2];
  const heard = new Set<number>();
  for (const roll of [0, 0.4, 0.8]) {
    t.mock.method(Math, 'random', () => roll);
    const notes = inKey(S.quack).notes;
    const voice = notes.filter(n => n.wave !== 'p25' || n.from < 300);
    const f = Math.min(...voice.map(n => n.from));
    assert.ok(
      chord.some(hz => Math.abs(cents(f, hz)) < 10),
      `${f} Hz`,
    );
    heard.add(Math.round(f));
    for (const n of notes) assert.ok(n.t === 0 && n.len < 0.3 && n.to! < n.from);
  }
  assert.equal(heard.size, 3);
});

test('a sheep bleats on the chord for about a second, and now and then again', t => {
  for (const [roll, bleats] of [
    [0, 2],
    [0.9, 1],
  ] as const) {
    t.mock.method(Math, 'random', () => roll);
    const { notes, swells } = inKey(S.baa);
    const body = notes.filter(n => n.wave === 'sawtooth' && n.vol === 0.3);
    assert.equal(body.length, bleats);
    for (const n of body)
      assert.ok([220, C5 / 2].some(hz => Math.abs(cents(n.from, hz)) < 10) && n.len > 0.35 && n.len < 1.2 && n.vibrato);
    // It trembles: the swell under each bleat goes up and down many times.
    assert.ok(swells.every(s => s.length > 6));
  }
});

test('the lute plays a short tune in the key on paired strings, and comes home to the keynote over the open fifth', t => {
  const scale = [0, 2, 3, 5, 7, 8, 10];
  for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
    t.mock.method(Math, 'random', () => roll);
    const strings = inKey(S.lute).notes.filter(n => n.wave === 'triangle');
    assert.ok(strings.length >= 18 && strings.length % 2 === 0);
    for (let i = 0; i < strings.length; i += 2) {
      const [a, b] = strings.slice(i, i + 2);
      const step = cents(a.from, 220) / 100;
      assert.ok(
        Math.abs(step - Math.round(step)) < 0.01 && scale.includes(((Math.round(step) % 12) + 12) % 12),
        `${a.from} Hz`,
      );
      assert.ok(a.from >= 100 && a.from < 700 && a.t === b.t && Math.abs(cents(b.from, a.from) - 7) < 1);
    }
    const end = Math.max(...strings.map(n => n.t + n.len));
    const last = strings.filter(n => n.t + n.len > end - 0.3).map(n => Math.round(cents(n.from, 220) / 100));
    assert.ok(end < 4.5 && [0, -5, -12].every(s => last.includes(s)), `${last}`);
  }
});

test('the bell fox chimes A4 D5 E5 on the station clock, without the bronze bell hum', () => {
  const notes = tones(S.foxChime);
  const starts = [...new Set(notes.map(n => n.t))];
  assert.deepEqual(starts, [0, 0.268, 0.804]);
  assert.deepEqual(
    starts.map(t => Math.round(Math.min(...notes.filter(n => n.t === t).map(n => n.from)))),
    [440, 587, 659],
  );
  assert.ok(notes.every(n => n.wave === 'sine'));
});

/** What a sound plays in D Lydian, Alpine Pass's key, whose chord is D F# A from D3. */
function inD(sound: S.Sound) {
  const notes: Parameters<AudioKit['tone']>[0][] = [];
  const node = () => ({
    context,
    gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} },
    frequency: { value: 1 },
    Q: { value: 1 },
    connect: (to: unknown) => to,
  });
  const context = { createGain: node, createBiquadFilter: node };
  const n = (i: number) => 146.832 * 2 ** ([0, 4, 7][i % 3] / 12 + Math.floor(i / 3));
  sound({
    t: 0,
    out: { context },
    n,
    tone: (note: (typeof notes)[number]) => notes.push(note),
    hiss() {},
    noise: {},
    crunch: {},
  } as unknown as AudioKit);
  return notes;
}
const D3 = 146.832;
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

test("three alphorns on the first, third and fifth of the scale sound the key's chord, low and long", () => {
  const tops = [0, 2, 4].map(note => {
    const horn = inD(S.horn(note, LYDIAN));
    const main = horn.filter(n => n.to && n.wave !== 'sine');
    assert.ok(main.every(n => n.len >= 1.4 && n.len <= 1.65 && n.hold && n.from < n.to!));
    return main[0].to!;
  });
  assert.deepEqual(
    tops.map(hz => Math.round(cents(hz, D3))),
    [0, 400, 700],
  );
  // Up the scale: its fourth is Lydian's sharp one, and the eighth note is the octave.
  assert.equal(Math.round(cents(inD(S.horn(3, LYDIAN))[0].to!, D3)), 600);
  assert.equal(Math.round(cents(inD(S.horn(7, LYDIAN))[0].to!, D3)), 1200);
});

test("every cowbell clanks a little sharp or flat of the last, on the key's fifth, and is gone in half a second", t => {
  const heard = [0, 0.5, 0.999].map(roll => {
    t.mock.method(Math, 'random', () => roll);
    return inD(S.cowbell);
  });
  const A4 = D3 * 3;
  const low = heard.map(notes => notes[0].from);
  assert.ok(low[0] < low[1] && low[1] < low[2] && Math.abs(cents(low[1], A4)) < 5 && cents(low[2], low[0]) < 150);
  for (const notes of heard) assert.ok(notes.every(n => n.t === 0 && n.len <= 0.4));
});

test("the alp's far voices come up out of silence, in the key", () => {
  for (const sound of [S.herd, S.eagle, S.owl, S.falls]) {
    const { swells } = inKey(sound);
    assert.ok(swells.length >= 1 && swells.every(s => s[0] === 0 && s.at(-1)! <= 1), sound.name);
  }
  const owl = inD(S.owl);
  const eagle = inD(S.eagle);
  const marmot = inD(S.marmot);
  // The owl hoots round F#4, the eagle falls from D7 to A6 and the marmot whistles round D7.
  assert.ok(owl.every(n => Math.abs(cents(n.from, D3 * 2 ** (16 / 12))) < 60));
  assert.ok(eagle.some(n => Math.abs(cents(n.from, D3 * 16)) < 60 && Math.abs(cents(n.to!, D3 * 12)) < 60));
  assert.ok(
    marmot.filter(n => n.hold).every(n => Math.abs(cents(n.from, D3 * 16)) < 150) &&
      new Set(marmot.map(n => n.t)).size === 4,
  );
});
