import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK, DRUMS } from './bank.ts';
import { MOMENTS, PIECES } from './moments.ts';
import { BEATS, MAJOR, tuningOf } from './music.ts';
import { DISTRICTS } from './regions.ts';
import {
  CALM,
  LINES,
  PART,
  barOf,
  chordAt,
  isLine,
  leadOf,
  partAt,
  partFor,
  sung,
  type Note,
  type Scene,
} from './score.ts';
import { THEMES } from './themes.ts';

const SEEDS = [1, 7, 42, 1999, 123456, 2 ** 30 + 5];
const BARS = 40;
const pitch = (deg: number) => MAJOR[((deg % 7) + 7) % 7];
/** Every bar of every district, and of every moment near and far off, for a few matches. */
function* everything(): Generator<{ what: string; seed: number; scene: Scene; notes: Note[] }> {
  for (const seed of SEEDS) {
    for (const at of DISTRICTS) {
      for (const near of [1, 0.5, 0]) {
        for (let n = 0; n < BARS; n++) {
          const scene = { ...CALM, at, near };
          yield { what: `${at} ${near}`, seed, scene, notes: barOf(seed, n, scene) };
        }
      }
    }
    for (const moment of MOMENTS) {
      for (const level of [0.2, 0.6, 1]) {
        for (let n = 0; n < 16; n++) {
          const scene = { ...CALM, moment, level };
          yield { what: `${moment} ${level}`, seed, scene, notes: barOf(seed, n, scene) };
        }
      }
    }
  }
}

test('every note keeps to the match’s one key and to what its instrument can play', () => {
  for (const { what, seed, notes } of everything()) {
    for (const x of notes) {
      assert.ok(
        x.at >= 0 && x.at < BEATS && x.d > 0 && x.g > 0 && x.g < 0.7 && Math.abs(x.pan) <= 1,
        `${what}: ${JSON.stringify(x)}`,
      );
      if (x.i === 'drums') {
        assert.ok(DRUMS[x.n], what);
        continue;
      }
      const { root } = tuningOf(seed);
      const zones = BANK[x.i].notes;
      assert.ok(
        (MAJOR as readonly number[]).includes((((x.n - root) % 12) + 12) % 12),
        `${what}: ${x.i} plays ${x.n}, out of the key of ${root}`,
      );
      assert.ok(x.n >= zones[0] - 5 && x.n <= zones[zones.length - 4] + 6, `${what}: ${x.i} can’t reach ${x.n}`);
    }
  }
});

test('a tune fills its bars, and never leans on a note a semitone over its chord', () => {
  for (const at of DISTRICTS) {
    for (const line of LINES)
      THEMES[at].tune[line].forEach((bar, k) => {
        const long = bar.split(' ').reduce((sum, word) => {
          const [a, b] = word.split(':')[1].split('/');
          return sum + Number(a) / Number(b ?? 1);
        }, 0);
        assert.ok(Math.abs(long - BEATS) < 0.01, `${at} ${line} ${k} lasts ${long} beats`);
        for (const { deg, at: beat, d } of sung(bar)) {
          for (const third of [0, 2, 4]) {
            const chord = chordAt(THEMES[at].chords[line][k], beat);
            assert.ok(
              d < 0.75 || (pitch(deg) - pitch(chord + third) + 12) % 12 !== 1,
              `${at} ${line} ${k}: ${deg} over the chord on ${chord}`,
            );
          }
        }
      });
  }
});

test('no two long notes rub against each other, whichever layers are on', () => {
  for (const ring of [0, 1]) {
    for (const seed of SEEDS) {
      for (const at of DISTRICTS) {
        for (let n = 0; n < BARS; n++) {
          // Only what is held: a string that was plucked has died away by the time it would matter.
          const long = barOf(seed, n, { ...CALM, at, ring }).filter(
            x => x.i !== 'drums' && BANK[x.i].notes[3] && x.d >= 0.75 && x.g > 0.05,
          );
          for (const a of long) {
            for (const b of long) {
              const together = Math.min(a.at + a.d, b.at + b.d) - Math.max(a.at, b.at);
              assert.ok(
                b.n - a.n !== 1 || together < 1.05,
                `${at}, bar ${n}, seed ${seed}: ${a.i} ${a.n} with ${b.i} ${b.n}`,
              );
            }
          }
        }
      }
    }
  }
});

test('it leaves room: the tune is there less than half the time, never long at once, and there are bars with nothing', () => {
  for (const seed of SEEDS) {
    const parts = Array.from({ length: 90 }, (_, k) => partAt(seed, k * PART).part);
    const sings = parts.filter(isLine).length / parts.length;
    assert.ok(sings < 0.5 && parts.includes('rest'), `${sings} of it is tune`);
    assert.ok(!parts.some((_, k) => [0, 1, 2].every(j => isLine(parts[(k + j) % 90]))), 'three lines of it in a row');
  }
  const { part } = partAt(1, 0);
  assert.ok(part);
  for (let n = 0; n < 200; n++) {
    if (partAt(1, n).part === 'rest') assert.equal(barOf(1, n, CALM).length, 0);
  }
});

test('whoever comes to a district is met with its tune, whenever they come', () => {
  for (const seed of SEEDS) {
    for (let since = 0; since < 40; since++) {
      let bars = 0;
      for (let n = since; n < since + 8; n++) {
        if (isLine(partFor(seed, n, since).part)) bars++;
      }
      assert.ok(bars >= 5, `${bars} bars of the first 8, from bar ${since}`);
      // Then it is with everyone else again.
      assert.deepEqual(partFor(seed, since + 16, since), partAt(seed, since + 16));
    }
  }
});

test('out between places there is little left of it, and shots clear a space', () => {
  const loud = (s: Scene) => {
    let sum = 0;
    for (const seed of SEEDS) {
      for (let n = 0; n < BARS; n++) {
        for (const x of barOf(seed, n, s)) sum += x.g;
      }
    }
    return sum;
  };
  for (const at of DISTRICTS) {
    const here = loud({ ...CALM, at });
    const edge = loud({ ...CALM, at, near: 0.5 });
    const away = loud({ ...CALM, at, near: 0 });
    const fight = loud({ ...CALM, at, fight: 1 });
    assert.ok(
      edge < here * 0.9 && away < here * 0.35 && fight < here * 0.8,
      `${at}: ${here}, ${edge}, ${away}, ${fight}`,
    );
  }
});

test('matches differ in key, pace, form and who leads, and the same match is the same for everyone', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 7919);
  assert.ok(new Set(seeds.map(s => tuningOf(s).root)).size >= 6 && new Set(seeds.map(s => tuningOf(s).bpm)).size >= 5);
  assert.ok(new Set(seeds.map(s => Array.from({ length: 10 }, (_, k) => partAt(s, k * PART).part).join())).size >= 3);
  for (const at of DISTRICTS)
    assert.equal(
      new Set(seeds.map(s => leadOf(s, at, 0, 'a').i)).size,
      new Set(THEMES[at].leads.map(l => l.i)).size,
      at,
    );
  assert.deepEqual(barOf(42, 9, { ...CALM, at: 'farm' }), barOf(42, 9, { ...CALM, at: 'farm' }));
});

test('the ring adds a layer over any district without changing what else is played much', () => {
  for (const at of DISTRICTS) {
    const calm = barOf(7, 0, { ...CALM, at });
    const closing = barOf(7, 0, { ...CALM, at, ring: 0.9 });
    assert.ok(closing.some(x => x.i === 'spicc') && closing.length > calm.length);
    for (const x of calm) {
      if (x.g > 0.05)
        assert.ok(
          closing.some(y => y.i === x.i && y.n === x.n && Math.abs(y.at - x.at) < 1e-9),
          `${at} lost ${x.i}`,
        );
    }
  }
});

test('by night the drums are softer, and there are sleigh bells in the snow', () => {
  const drums = (s: Partial<Scene>) => {
    let sum = 0;
    for (let n = 0; n < BARS; n++) {
      for (const x of barOf(7, n, { ...CALM, at: 'farm', ...s })) {
        if (x.i === 'drums') sum += x.g;
      }
    }
    return sum;
  };
  assert.ok(drums({ dark: 1 }) < drums({}) * 0.6 && drums({ dark: 1 }) > 0);
  const bells = (snow: number) =>
    barOf(7, 0, { ...CALM, at: 'farm', snow }).filter(x => x.i === 'drums' && DRUMS[x.n] === 'jingle').length;
  assert.ok(bells(1) >= 4 && bells(0) === 0);
});

test('a moment grows with what was asked for', () => {
  const loud = (moment: 'wave' | 'beast', level: number) => {
    let sum = 0;
    for (let n = 0; n < 8; n++) {
      for (const x of barOf(7, n, { ...CALM, moment, level })) sum += x.g;
    }
    return sum;
  };
  for (const m of ['wave', 'beast'] as const) assert.ok(loud(m, 0.2) < loud(m, 0.6) && loud(m, 0.6) < loud(m, 1), m);
  for (const m of MOMENTS) assert.ok(PIECES[m].name);
});
