import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK, DRUMS } from '../sound/bank.ts';
import { BEATS, MAJOR, tuningOf } from '../sound/music.ts';
import { DISTRICTS } from '../sound/regions.ts';
import { CALM, chordAt, chordOf, type Note, type Scene } from '../sound/score.ts';
import { KINDS, carries, highOf, ABOUT } from './kinds.ts';
import { ALONE, PIECES_A_BAR, SHORTEST, crowd, flourish, lands, leads, piece, played, type Hand } from './play.ts';

const SEEDS = [1, 7, 42, 1999];
const BARS = 8;
/** Every way there is to play every instrument, in every tune the island has. */
function* everything(): Generator<{ what: string; seed: number; n: number; s: Scene; notes: Note[]; held: boolean }> {
  for (const seed of SEEDS) {
    for (const at of DISTRICTS) {
      for (const kind of KINDS) {
        for (let n = 0; n < BARS; n++) {
          const s = { ...CALM, at, near: 1 };
          const h: Hand = {
            ...ALONE,
            high: ((n * 3 + seed) % 5) - 2,
            busy: (n + seed) % 3,
            salt: seed + n,
            leads: 1 + (n & 1),
            turn: n & 1,
            many: 1 + (n % 4),
          };
          yield {
            what: `${kind} at ${at}, ${JSON.stringify(h)}`,
            seed,
            n,
            s,
            notes: played(kind, seed, n, s, h),
            held: true,
          };
          const on = 1 + (n % 3);
          yield {
            what: `${kind} showing off at ${at}`,
            seed,
            n,
            s,
            notes: flourish(kind, seed, n, s, h, on, 0.75).map(x => ({ ...x, at: x.at + on - 0.75 })),
            held: false,
          };
        }
      }
    }
  }
}

test('however they play, whoever picks up an instrument is in the key of the match, within what it can play, and in the bar', () => {
  for (const { what, seed, notes, held } of everything()) {
    const { root } = tuningOf(seed);
    for (const x of notes) {
      assert.ok(
        [x.at, x.d, x.g, x.pan].every(Number.isFinite) &&
          x.at >= -0.01 &&
          (!held || x.at < BEATS) &&
          x.d > 0 &&
          x.g > 0 &&
          x.g < 1.3 &&
          Math.abs(x.pan) <= 1,
        `${what}: ${JSON.stringify(x)}`,
      );
      if (x.i === 'drums') {
        assert.ok(DRUMS[x.n], what);
        continue;
      }
      const zones = BANK[x.i].notes;
      assert.ok(
        (MAJOR as readonly number[]).includes((((x.n - root) % 12) + 12) % 12),
        `${what}: ${x.i} plays ${x.n}, out of the key of ${root}`,
      );
      assert.ok(x.n >= zones[0] - 7 && x.n <= zones[zones.length - 4] + 9, `${what}: ${x.i} can’t reach ${x.n}`);
    }
  }
});
test('what is held on a beat is nearly always in the chord that the music is on', () => {
  let on = 0;
  let all = 0;
  for (const { seed, n, s, notes, held } of everything()) {
    if (held) {
      for (const x of notes) {
        const beat = Math.round(x.at);
        if (x.i === 'drums' || Math.abs(x.at - beat) > 0.02 || beat >= BEATS || x.d < 0.4) continue;
        const step = MAJOR.indexOf(((((x.n - tuningOf(seed).root) % 12) + 12) % 12) as (typeof MAJOR)[number]);
        const c = chordAt(chordOf(seed, n, s), beat);
        all++;
        if ([0, 2, 4].includes((((step - c) % 7) + 7) % 7)) on++;
      }
    }
  }
  assert.ok(all > 5000 && on / all > 0.85, `${on} of ${all}`);
});
test('they play differently by where they look, how busily, and who they are, and never the same bars over and over', () => {
  const s = { ...CALM, at: DISTRICTS[0], near: 1 };
  const text = (kind: (typeof KINDS)[number], h: Partial<Hand>, n = 4) =>
    JSON.stringify(played(kind, 7, n, s, { ...ALONE, ...h }));
  for (const kind of KINDS) {
    if (kind !== 'drums' && kind !== 'washboard')
      assert.notEqual(text(kind, { high: -2 }), text(kind, { high: 2 }), `${kind}, high and low`);
    const all = (busy: number) => {
      let g = 0;
      for (let k = 0; k < 8; k++) {
        for (const x of played(kind, 7, k, s, { ...ALONE, busy })) g += x.g;
      }
      return g;
    };
    assert.ok(all(2) > all(0) * 1.2, `${kind} has nothing more to give: ${all(0)} and ${all(2)}`);
    assert.ok(new Set(Array.from({ length: 8 }, (_, n) => text(kind, {}, n))).size > 3, `${kind} goes on and on`);
  }
});
test('a bar asked for a piece at a time is the whole of it, each note once', () => {
  const s = { ...CALM, at: DISTRICTS[1], near: 1 };
  for (const kind of KINDS) {
    for (let n = 0; n < 4; n++) {
      const whole = played(kind, 42, n, s, ALONE);
      const got = Array.from({ length: PIECES_A_BAR }, (_, k) =>
        piece(whole, k).map(x => x.at + (k * BEATS) / PIECES_A_BAR),
      ).flat();
      assert.equal(got.length, whole.length, kind);
      assert.ok(
        got.every(at => whole.some(x => Math.abs(x.at - at) < 1e-9)),
        kind,
      );
    }
  }
});
test('a flourish lands on a beat soon after it is asked for, and never before it could be made', () => {
  for (let beat = 0; beat < 40; beat += 0.07) {
    const { from, lead, bar, on } = lands(beat);
    assert.ok(from >= beat && lead >= SHORTEST - 1e-9 && from + lead - beat < 2.6, `${beat}: ${from} ${lead}`);
    assert.ok(Math.abs(bar * BEATS + on - from - lead) < 1e-9 && on >= 0 && on < BEATS && Number.isInteger(on));
  }
});
test('clapping along needs three who play, and gets no nearer to a tune than that', () => {
  const s = { ...CALM, at: DISTRICTS[0], near: 1 };
  assert.ok(crowd(7, 1, s, 3).length);
  assert.ok(crowd(7, 1, s, 3).every(x => x.i === 'drums'));
});
test('each is quieter the further off it is, and silent beyond its reach', () => {
  for (const kind of KINDS) {
    let was = 1;
    for (let d = 0; d <= ABOUT[kind].far + 5; d += 1) {
      const now = carries(kind, d);
      assert.ok(now <= was + 1e-9 && now >= 0, `${kind} at ${d}`);
      was = now;
    }
    assert.equal(was, 0);
  }
  assert.ok(carries('alphorn', 200) > 0.01 && carries('guitar', 200) === 0);
  assert.ok(KINDS.some(leads) && !KINDS.every(leads));
});
test('looking up takes them higher a step at a time, and a shaky hand doesn’t', () => {
  let at = 0;
  const seen = new Set<number>();
  for (let p = -1.2; p < 1.2; p += 0.01) seen.add((at = highOf(p, at)));
  assert.deepEqual(
    [...seen].filter(n => n !== 0).sort((a, b) => a - b),
    [-2, -1, 1, 2],
  );
  let changed = 0;
  let was = highOf(0.09);
  for (let i = 0; i < 100; i++) {
    const now = highOf(0.09 + (i & 1 ? 0.02 : -0.02), was);
    if (now !== was) changed++;
    was = now;
  }
  assert.ok(changed < 2);
});
