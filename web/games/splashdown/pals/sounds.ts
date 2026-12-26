// What the small animals that go along with people have to say. Most of what a parrot says somebody else said first.
import type { Sound } from '../../../engine/sounds.ts';
import * as arms from '../arms/sounds.ts';
import type { Gun } from '../fight/numbers.ts';
import { creak } from '../chests/sounds.ts';
import * as animals from '../wildlife/sounds.ts';
import { BOOM, CREAK, SHOT, VOICE, VOICES } from './told.ts';

const { between, call, mouth } = animals;
/** One bark, or `n` of them, that of something the size of a dog that would like to be taken seriously. */
export const woof =
  (n: number, high = 1): Sound =>
  k => {
    const f = between(330, 390) * high;
    for (let i = 0; i < n; i++) {
      call(k, i * 0.24 + between(0, 0.03), 0.13, f * 0.8, f * 0.62, 0.5, 0.7, ['bandpass', 950, 1.1, 620]);
      k.tone({ wave: 'triangle', from: f * 1.5, to: f * 0.7, t: k.t + i * 0.24, len: 0.07, vol: 0.2, out: k.out });
    }
  };
/** Low, and only just: it has noticed something. */
export const growl: Sound = k => {
  const f = between(82, 95);
  call(k, 0, 0.9, f, f * 1.08, 0.24, 1.2, ['bandpass', 420, 1, 520]);
};
/** It would like something, or misses somebody. */
export const whine: Sound = k => {
  const f = between(900, 1050);
  call(k, 0, 0.42, f, f * 1.25, 0.1, 0, ['bandpass', 1500, 1.4, 1900], 'triangle');
  call(k, 0.44, 0.34, f * 1.25, f * 0.82, 0.08, 0, ['bandpass', 1700, 1.4, 1200], 'triangle');
};
/** It knows this one. It doesn't, but it knows there is one. */
export const howl: Sound = k => {
  const f = between(380, 440);
  call(k, 0, 1.5, f, f * 1.5, 0.26, 0.3, ['bandpass', 760, 1.2, 1150]);
  call(k, 0.35, 1.3, f * 1.5, f * 1.34, 0.14, 0.2, ['bandpass', 1150, 1.4, 700], 'triangle');
};
/** A wet coat, from one end to the other: ears against a head, and drops everywhere. */
export const shake: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.1, 0.7],
      [0.5, 1],
      [0.95, 0],
    ],
    'bandpass',
    900,
    0.5,
    1500,
  );
  for (let i = 0; i < 17; i++) {
    const at = i * 0.054;
    m.hiss(m.crunch, m.t + at, 0.045, 0.55 - Math.abs(i - 8) * 0.03, m.out, ['bandpass', i & 1 ? 620 : 820, 380]);
    m.hiss(m.noise, m.t + at, 0.05, 0.3, m.out, ['bandpass', between(2400, 4200), 1800]);
  }
};
/** A nose, hard at work. */
export const snuffle: Sound = k => {
  for (let i = 0; i < 6; i++)
    k.hiss(k.noise, k.t + i * 0.13 + between(0, 0.02), 0.075, i % 3 === 2 ? 0.34 : 0.2, k.out, [
      'bandpass',
      i & 1 ? 1500 : 1900,
      900,
    ]);
};
/** Paws in earth. */
export const digs: Sound = k => {
  for (let i = 0; i < 7; i++)
    k.hiss(k.crunch, k.t + i * 0.085, 0.06, 0.34, k.out, ['bandpass', between(700, 1100), 350]);
};
export const oink =
  (n: number): Sound =>
  k => {
    const f = between(190, 240);
    for (let i = 0; i < n; i++)
      call(k, i * 0.2 + between(0, 0.04), 0.12, f, f * (i === n - 1 ? 1.5 : 0.85), 0.34, 1.5, [
        'bandpass',
        900,
        1.3,
        620,
      ]);
  };
/** With its nose through a gate. */
export const wheee: Sound = k => {
  const f = between(880, 1020);
  call(k, 0, 0.5, f, f * 1.4, 0.2, 0.4, ['bandpass', 2100, 1.1, 2600]);
  call(k, 0.52, 0.3, f * 1.3, f * 0.7, 0.16, 0.4, ['bandpass', 2000, 1.1, 1300]);
};
/** A small goat, which has a great deal to say about where it is. */
export const maa: Sound = k => {
  const f = between(560, 640);
  const m = mouth(
    k,
    0,
    [
      [0.05, 1],
      [0.5, 0.85],
      [0.72, 0],
    ],
    'bandpass',
    1300,
    1.2,
    1600,
  );
  for (let i = 0; i < 9; i++)
    m.tone({
      wave: 'sawtooth',
      from: f * (i & 1 ? 1.03 : 0.97),
      to: f * (i & 1 ? 0.95 : 1),
      t: m.t + i * 0.076,
      len: 0.09,
      vol: 0.32,
      out: m.out,
    });
  m.hiss(m.crunch, m.t, 0.6, 0.12, m.out, ['bandpass', 1500, 1200]);
};
/** Its bell. */
export const tinkle: Sound = k => {
  const f = between(2050, 2250);
  k.tone({ wave: 'sine', from: f, to: f, t: k.t, len: 0.22, vol: 0.07, out: k.out });
  k.tone({ wave: 'sine', from: f * 2.42, to: f * 2.42, t: k.t, len: 0.1, vol: 0.03, out: k.out });
};
/** Its head, and whoever that was. */
export const bonk: Sound = k => {
  k.tone({ wave: 'sine', from: 260, to: 70, t: k.t, len: 0.16, vol: 0.75, out: k.out });
  k.hiss(k.crunch, k.t, 0.07, 0.5, k.out, ['lowpass', 1600, 300]);
  arms.boing({ ...k, t: k.t + 0.05 });
};
/** `n` ducklings with one thing on their minds. */
export const peeps =
  (n: number): Sound =>
  k => {
    for (let i = 0; i < n; i++) {
      const f = between(2500, 3200);
      k.tone({
        wave: 'sine',
        from: f,
        to: f * 1.22,
        t: k.t + i * 0.09 + between(0, 0.06),
        len: 0.055,
        vol: 0.075,
        out: k.out,
      });
    }
  };
/** Under its breath. */
export const mutter: Sound = k => {
  for (let i = 0; i < 2; i++) call(k, i * 0.2, 0.1, 260, 230, 0.12, 0.3, ['bandpass', 760, 1.6]);
};
export const clack: Sound = k => {
  for (let i = 0; i < 3; i++) {
    k.hiss(k.noise, k.t + i * 0.11, 0.02, 0.5, k.out, ['bandpass', between(1700, 2300), 1500]);
    k.tone({ wave: 'triangle', from: 1500, to: 900, t: k.t + i * 0.11, len: 0.03, vol: 0.12, out: k.out });
  }
};
/** China against china. */
export const chink: Sound = k => {
  for (const [i, f] of [2700, 3350].entries())
    k.tone({ wave: 'sine', from: f, to: f * 0.995, t: k.t + i * 0.07, len: 0.16, vol: 0.08, out: k.out });
  k.hiss(k.noise, k.t, 0.012, 0.2, k.out, ['bandpass', 5200, 4000]);
};
/** Something in a bin, going round. */
export const rattle: Sound = k => {
  for (let i = 0; i < 5; i++) {
    const at = k.t + i * 0.1 + between(0, 0.05);
    const f = between(420, 640);
    k.tone({ wave: 'square', from: f, to: f * 0.96, t: at, len: 0.07, vol: 0.05, out: k.out });
    k.tone({ wave: 'triangle', from: f * 2.7, to: f * 2.6, t: at, len: 0.12, vol: 0.08, out: k.out });
    k.hiss(k.crunch, at, 0.05, 0.3, k.out, ['bandpass', 1600, 900]);
  }
};
/** The lid coming off. */
export const clang: Sound = k => {
  for (const [i, f] of [392, 1010, 1730].entries())
    k.tone({
      wave: i ? 'triangle' : 'square',
      from: f,
      to: f * 0.985,
      t: k.t,
      len: 0.7 - i * 0.18,
      vol: 0.12 - i * 0.025,
      out: k.out,
    });
  for (let i = 0; i < 5; i++)
    k.hiss(k.crunch, k.t + 0.25 + i * (0.12 - i * 0.012), 0.03, 0.3 - i * 0.04, k.out, ['bandpass', 1500, 900]);
};
export const gate: Sound = k => {
  for (const [late, f] of [
    [0, 300],
    [0.14, 380],
    [0.3, 340],
  ] as const)
    call(k, late, 0.13, f, f * 1.3, 0.13, 0.4, ['bandpass', 1300, 2.4]);
};

// ---- A parrot
/** Three things of its own, which nobody taught it, or says they did. */
const HELLO: Sound = k => {
  call(k, 0, 0.13, 700, 900, 0.3, 0.5, ['bandpass', 1500, 2, 2300]);
  call(k, 0.17, 0.34, 940, 600, 0.32, 0.5, ['bandpass', 2300, 2, 900]);
};
const WHO: Sound = k => {
  for (const [at, len, f, to, a, b] of [
    [0, 0.1, 800, 860, 1900, 1400],
    [0.13, 0.12, 900, 820, 1500, 2000],
    [0.28, 0.26, 720, 980, 900, 1900],
  ])
    call(k, at, len, f, to, 0.3, 0.45, ['bandpass', a, 2.2, b]);
};
const WOLF: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.05, 1],
      [1, 0.9],
      [1.15, 0],
    ],
    'highpass',
    500,
    0.5,
  );
  m.tone({ wave: 'sine', from: 900, to: 2300, t: m.t, len: 0.28, vol: 0.24, hold: true, out: m.out });
  m.tone({ wave: 'sine', from: 1100, to: 1900, t: m.t + 0.4, len: 0.24, vol: 0.24, hold: true, out: m.out });
  m.tone({ wave: 'sine', from: 1900, to: 700, t: m.t + 0.64, len: 0.42, vol: 0.24, hold: true, out: m.out });
};
const OF: Record<(typeof VOICES)[number], Sound> = {
  bison: animals.snort,
  moose: animals.moo,
  elk: animals.bugle,
  cow: animals.moo,
  hen: animals.cluck,
  duck: animals.quack,
  goose: animals.honk,
  crow: animals.caw,
  seal: animals.bark,
  goat: maa,
  raccoon: animals.chitter,
  fox: animals.yelp,
  roadrunner: animals.beep,
  pelican: animals.croak,
  macaw: animals.squawk,
  eagle: animals.scream,
};
/** Whatever that is, as a parrot does it: down its nose, a bit too fast, and very pleased with itself. */
const mimics =
  (s: Sound): Sound =>
  k => {
    call(k, 0, 0.09, 1050, 800, 0.16, 0.7, ['bandpass', 2300, 1.6]);
    const m = mouth(
      k,
      0.14,
      [
        [0.01, 1],
        [1.1, 1],
        [1.5, 0],
      ],
      'bandpass',
      1750,
      1.3,
    );
    const c = m.out.context;
    const g = c.createGain();
    g.gain.value = 1.5;
    g.connect(m.out);
    s({ ...m, out: g });
  };
export function says(what: number): Sound {
  if (what >= SHOT) return mimics(arms.SHOTS[(what - SHOT) as Gun] ?? arms.squirt);
  if (what === BOOM) return mimics(arms.blast);
  if (what === CREAK) return mimics(creak);
  if (what >= VOICE) return mimics(OF[VOICES[what - VOICE]] ?? animals.squawk);
  return [HELLO, WHO, WOLF][Math.max(0, what - 1)] ?? HELLO;
}
export const { quack, squawk, yelp, chitter, flutter, snort } = animals;
