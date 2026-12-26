// How each voice of a song sounds.
import type { Note, Voice } from '../../music.ts';
import { hz, type Synth } from './synth.ts';

/** One note as it is played: `f` is its frequency, `g` how loud, `d` its length in steps and `len` in seconds. */
type Played = { synth: Synth; out: AudioNode; t: number; f: number; g: number; d: number; len: number };
type Instrument = (p: Played) => void;

/** A power chord's notes, against the lowest: a fifth and an octave above. Each with how loud it is. */
const FIFTH = 1.4983;
const RINGING = [
  [1, 0.24],
  [FIFTH, 0.2],
  [2, 0.12],
];
const DAMPED = [
  [1, 0.3],
  [FIFTH, 0.14],
];
/** Both guitars, a hair out of tune with each other so that they sound like two. */
function riff({ synth, out, t, f, g }: Played, chord: number[][], len: number, hold: boolean) {
  const { left, right } = synth.ampsFor(out);
  for (const [side, off] of [
    [left, 0.997],
    [right, 1.003],
  ] as const) {
    for (const [m, v] of chord)
      synth.tone({ wave: 'sawtooth', from: f * m * off, t, len, vol: g * v, out: side, hold });
  }
}

const INSTRUMENTS: Record<Voice, Instrument> = {
  lead: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'p25', from: f, t, len, vol: g * 0.3, out, hold: true, vibrato: true }).connect(synth.room);
  },
  harm: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'p50', from: f, t, len, vol: g * 0.22, out, hold: true });
  },
  arp: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'p12', from: f, t, len, vol: g * 0.3, out }).connect(synth.room);
  },
  bass: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'triangle', from: f, t, len, vol: g * 0.7, out, hold: true });
    synth.tone({ wave: 'p50', from: f, t, len, vol: g * 0.1, out });
  },
  bell: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'sine', from: f, t, len: len + 0.25, vol: g * 0.4, out }).connect(synth.room);
    synth.tone({ wave: 'sine', from: f * 4, t, len: 0.09, vol: g * 0.12, out });
  },
  twang: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'sawtooth', from: f * 1.015, to: f, t, len: len + 0.12, vol: g * 0.3, out }).connect(synth.room);
  },
  horn: ({ synth, out, t, f, g, len }) => {
    for (const off of [0.996, 1.004])
      synth.tone({ wave: 'sawtooth', from: f * off, t, len, vol: g * 0.16, out, hold: true, vibrato: true });
  },
  stab: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'p25', from: f, t, len: Math.min(len, 0.12), vol: g * 0.3, out });
  },
  sub: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'sine', from: f, t, len, vol: g * 0.7, out, hold: true });
    synth.tone({ wave: 'sawtooth', from: f, t, len, vol: g * 0.14, out, hold: true });
  },
  kick: ({ synth, out, t, g }) => {
    synth.tone({ wave: 'triangle', from: 170, to: 38, t, len: 0.16, vol: g * 0.95, out });
  },
  snare: ({ synth, out, t, f, g }) => {
    synth.hiss(synth.noise, t, 0.13, g * 0.35, out, ['highpass', 1200]);
    synth.tone({ wave: 'triangle', from: f * 1.5, to: 80, t, len: 0.08, vol: g * 0.4, out });
  },
  hat: ({ synth, out, t, g, d }) => {
    synth.hiss(synth.noise, t, 0.02 + 0.04 * d, g * 0.22, out, ['highpass', 7000]);
  },
  tom: ({ synth, out, t, f, g }) => {
    synth.tone({ wave: 'triangle', from: f, to: f / 3, t, len: 0.16, vol: g * 0.8, out });
  },
  crash: ({ synth, out, t, g, len }) => {
    synth.hiss(synth.noise, t, len, g * 0.3, out, ['highpass', 4000]);
  },
  chug: p => {
    const { synth, out, t, f, g, len } = p;
    riff(p, DAMPED, Math.min(len, 0.085), false);
    synth.tone({ wave: 'triangle', from: f * 1.2, to: f, t, len: 0.07, vol: g * 0.16, out });
  },
  power: p => riff(p, RINGING, p.len, true),
  growl: ({ synth, out, t, f, g, len }) => {
    for (const off of [0.994, 1.006])
      synth.tone({ wave: 'sawtooth', from: f * off, t, len, vol: g * 0.13, out, hold: true });
    synth.tone({ wave: 'sine', from: f, t, len, vol: g * 0.34, out, hold: true });
  },
  shred: ({ synth, out, t, f, g, len }) => {
    const { lead } = synth.ampsFor(out);
    for (const off of [0.996, 1.004])
      synth.tone({ wave: 'sawtooth', from: f * off, t, len, vol: g * 0.2, out: lead, hold: true, vibrato: true });
  },
  boom: ({ synth, out, t, g }) => {
    synth.tone({ wave: 'sine', from: 190, to: 43, t, len: 0.2, vol: g * 0.85, out });
    synth.tone({ wave: 'triangle', from: 2600, to: 300, t, len: 0.02, vol: g * 0.3, out });
  },
  crack: ({ synth, out, t, g }) => {
    synth.hiss(synth.noise, t, 0.19, g * 0.3, out, ['bandpass', 2600, 1300]);
    synth.hiss(synth.noise, t, 0.07, g * 0.2, out, ['highpass', 5000]);
    synth.tone({ wave: 'triangle', from: 290, to: 165, t, len: 0.12, vol: g * 0.42, out });
  },
  riser: ({ synth, out, t, f, g, len }) => {
    synth.tone({ wave: 'p12', from: f, to: f * 8, t, len, vol: g * 0.1, out, hold: true });
  },
};

/** Plays a note of a song at audio time `t`. `step` is how long one step of the song lasts. */
export function play(synth: Synth, note: Note, t: number, step: number, out: AudioNode) {
  INSTRUMENTS[note.v]({ synth, out, t, f: hz(note.n), g: note.g, d: note.d, len: note.d * step });
}
