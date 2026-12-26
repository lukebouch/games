// Voices, people's and animals', and whatever is blown up or let down.
import type { Sound } from '../../../../engine/sounds.ts';
import { between, type Kit, late, note, shake, shaped } from './shape.ts';

/** From one frequency to another, in hertz. */
type Slide = readonly [from: number, to: number];
/** One syllable: a buzz through a mouth that goes from one vowel to another. */
function say(k: Kit, [f, to]: Slide, long: number, vol: number, [from, open]: Slide) {
  const s = shaped(
    k,
    [
      [0.025, 1.5],
      [long * 0.7, 1.2],
      [long, 0],
    ],
    ['bandpass', from, 2.4, open],
  );
  k.tone({ wave: 'sawtooth', from: f, to, t: k.t, len: long, vol, hold: true, out: s.out });
  k.tone({ wave: 'p25', from: f * 1.005, to: to * 1.005, t: k.t, len: long, vol: vol * 0.7, hold: true, out: s.out });
}

export const giggle: Sound = k => {
  const f = between(430, 560);
  for (let i = 0; i < 6; i++)
    say(late(k, i * 0.105), [f * (1 + (i % 2) * 0.12 - i * 0.03), f * 0.9], 0.075, 0.4 * (1 - i / 9), [900, 1900]);
};

/** Somebody is in there. */
export const oi: Sound = k => {
  say(k, [150, 210], 0.16, 0.7, [420, 700]);
  say(late(k, 0.17), [205, 120], 0.3, 0.7, [700, 1700]);
};

export const grumble: Sound = k => {
  for (let i = 0; i < 6; i++)
    say(late(k, i * 0.15 + between(0, 0.04)), [between(105, 150), between(90, 125)], between(0.09, 0.15), 0.5, [
      between(300, 480),
      between(420, 900),
    ]);
};

/** Whoever is at the other end of the line. */
export const gibber: Sound = k => {
  const s = shaped(
    k,
    [
      [0.01, 1],
      [1.7, 1],
      [1.8, 0],
    ],
    ['bandpass', 1500, 1.2],
  );
  for (let i = 0; i < 11; i++)
    say({ ...late(k, i * 0.15), out: s.out }, [between(230, 420), between(210, 400)], between(0.07, 0.13), 0.7, [
      between(500, 900),
      between(900, 2200),
    ]);
};

export const squawk: Sound = k => {
  say(k, [720, 1150], 0.12, 0.5, [1400, 2600]);
  say(late(k, 0.16), [980, 560], 0.24, 0.5, [2400, 1200]);
};

export const yelp: Sound = k => {
  say(k, [520, 900], 0.1, 0.5, [900, 1800]);
  say(late(k, 0.1), [900, 420], 0.22, 0.5, [1800, 900]);
};

export const croak: Sound = k => {
  for (const at of [0, 0.34]) {
    const s = shaped(late(k, at), shake(10, 0.012, 0.022, 0.3, 1.6, 0.26), ['bandpass', 520, 2]);
    k.tone({ wave: 'sawtooth', from: 98, to: 118, t: k.t + at, len: 0.25, vol: 0.6, hold: true, out: s.out });
  }
};

export const cuckoo: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const [at, i, l] of [
    [0, 7, 0.2],
    [0.27, 5, 0.34],
  ]) {
    const f = note(i) * 1.5;
    tone({ wave: 'sine', from: f * 0.98, to: f, t: t + at, len: l, vol: 0.4, hold: true, out });
    tone({ wave: 'triangle', from: f, t: t + at, len: l, vol: 0.08, hold: true, out });
    hiss(noise, t + at, l, 0.03, out, ['bandpass', f * 2, f]);
  }
};

/** A small bird on one note. */
export const chirp =
  (i: number): Sound =>
  ({ t, out, tone }) => {
    const f = note(i) * 4;
    tone({ wave: 'sine', from: f * 0.9, to: f, t, len: 0.06, vol: 0.2, out });
    tone({ wave: 'sine', from: f, t: t + 0.05, len: 0.26, vol: 0.24, vibrato: true, hold: true, out });
  };

/** A swarm, up and down in pitch as it goes about somebody's head. */
export const bees =
  (long: number): Sound =>
  k => {
    const s = shaped(
      k,
      [
        [0.3, 1],
        [long * 0.8, 0.9],
        [long, 0],
      ],
      ['bandpass', 900, 0.7],
    );
    for (const [f, g] of [
      [196, 0.16],
      [208, 0.13],
      [231, 0.1],
    ]) {
      for (let at = 0, up = true; at < long; at += 0.31, up = !up)
        k.tone({
          wave: 'sawtooth',
          from: f * (up ? 0.94 : 1.1),
          to: f * (up ? 1.1 : 0.94),
          t: k.t + at,
          len: 0.33,
          vol: g,
          hold: true,
          out: s.out,
        });
    }
  };

export const ringing: Sound = k => {
  for (const at of [0, 0.42]) {
    const s = shaped(late(k, at), shake(14, 0.01, 0.024, 0.25, 1, 0.36));
    for (const f of [1180, 1480])
      k.tone({ wave: 'sine', from: f, t: k.t + at, len: 0.36, vol: 0.18, hold: true, out: s.out });
  }
};

export const honk: Sound = ({ t, out, tone }) => {
  for (const [at, l] of [
    [0, 0.12],
    [0.2, 0.34],
  ]) {
    for (const f of [349, 440]) tone({ wave: 'sawtooth', from: f, t: t + at, len: l, vol: 0.11, hold: true, out });
  }
};

/** Air going out of something, rudely, and being blown back in. */
export const deflate: Sound = k => {
  const s = shaped(
    k,
    [
      [0.03, 1],
      [0.9, 0.7],
      [1.15, 0],
    ],
    ['bandpass', 760, 1.2, 320],
  );
  k.tone({ wave: 'sawtooth', from: 170, to: 62, t: k.t, len: 1.15, vol: 0.5, hold: true, vibrato: true, out: s.out });
  k.hiss(k.noise, k.t, 1.2, 0.2, k.out, ['bandpass', 1300, 500]);
};

export const inflate: Sound = k => {
  const s = shaped(
    k,
    [
      [0.8, 0.5],
      [1, 0],
    ],
    ['lowpass', 900, 1, 1800],
  );
  k.hiss(k.noise, k.t, 2, 0.5, s.out, ['bandpass', 400, 1500]);
};
