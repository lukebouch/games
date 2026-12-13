import type { Kit } from '../../shared/client/audio.ts';
import { RATE, renderMarker, type Voice } from './marker-audio.ts';

export type Sound = (k: Kit) => void;
const between = (low: number, high: number) => low + Math.random() * (high - low);

// The voices decay exponentially to a fixed floor. Level the whole sound
// after mixing so the balance of its layers stays the same as it fades.
function level(k: Kit, gain: number): Kit {
  const out = k.out.context.createGain();
  out.gain.value = gain;
  out.connect(k.out);
  return { ...k, out };
}

// Rotate through the same four takes as the audition. Each buffer is built
// on first use and shared by all players, including spatially panned shots.
function marker(voice: Voice): Sound {
  const takes: AudioBuffer[] = [];
  let next = 0;
  return ({ t, out, sample }) => {
    let buffer = takes[next];
    if (!buffer) {
      const data = renderMarker(voice, next);
      buffer = out.context.createBuffer(1, data.length, RATE);
      buffer.copyToChannel(data, 0);
      takes[next] = buffer;
    }
    next = (next + 1) % 4;
    sample(buffer, t, out);
  };
}
export const shot = marker('rifle');
export const sentry = shot;
export const snipe = marker('sniper');
export const pop = marker('pistol');

function tap({ out, tone, hiss, noise }: Kit, t: number, hz: number, vol: number, pitch: number, stretch: number) {
  tone({ wave: 'triangle', from: hz * pitch, to: hz * 0.53, t, len: 0.053 * stretch, vol, out });
  tone({ wave: 'sine', from: hz * 2.7, to: hz * 2.1, t: t + 0.002, len: 0.035, vol: vol * 0.38, out });
  hiss(noise, t, 0.037, vol * 0.78, out, ['bandpass', 3800 * pitch, 1300]);
}

// Clatter. A short pop with a second, harder tap before the next shot in a burst.
export const rattle: Sound = kit => {
  const k = level(kit, 0.88);
  const { t, out, tone, hiss, noise, crunch } = k;
  const pitch = between(0.94, 1.06), stretch = between(0.92, 1.08);
  const base = 212, f = base * pitch, len = 0.084 * stretch, vol = 0.72;
  tone({ wave: 'triangle', from: f * 2.15, to: f * 0.53, t, len: len * 0.29, vol: vol * 0.23, out });
  hiss(noise, t, len * 0.39, vol * 0.53, out, ['bandpass', f * 14, 720]);
  tone({ wave: 'sine', from: f * 0.72, to: 51, t: t + 0.002, len, vol: vol * 0.48, out });
  hiss(crunch, t + 0.005, len * 1.1, vol * 0.29, out, ['lowpass', 1250, 150]);
  tap(k, t + len * 0.29, base * 2.7, vol * 0.19, pitch, stretch);
};

/** A close pass, rising into a brief whistle and falling away. */
export const whiz: Sound = ({ t, out, tone, hiss, noise }) => {
  const pitch = between(1250, 1810);
  hiss(noise, t, 0.08, 0.26, out, ['bandpass', 900, 4200]);
  tone({ wave: 'sine', from: pitch, to: pitch * 0.48, t: t + 0.018, len: 0.058, vol: 0.085, out });
  hiss(noise, t + 0.021, 0.09, 0.34, out, ['bandpass', pitch * 2, 570]);
};

export const toss: Sound = ({ t, out, hiss, noise, crunch }) => {
  hiss(crunch, t, 0.09, 0.15, out, ['lowpass', between(700, 1100), 280]);
  hiss(noise, t + 0.015, between(0.16, 0.23), 0.27, out, ['bandpass', 530, between(1600, 2800)]);
};
export const boom: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  const size = between(0.85, 1.17);
  tone({ wave: 'sine', from: 155 / size, to: 36, t, len: 0.5 * size, vol: 0.58, out });
  hiss(crunch, t, 0.46 * size, 0.46, out, ['lowpass', 1700 / size, 160]);
  hiss(noise, t, 0.13, 0.37, out, ['bandpass', between(2100, 3600), 700]);
  hiss(crunch, t + between(0.04, 0.085), 0.63 * size, 0.28, out, ['lowpass', 560, 100]);
};

/** A short knock with a hard edge, for handling equipment. */
function knock({ out, tone, hiss, noise }: Kit, t: number, hz: number, vol: number) {
  const f = hz * between(0.87, 1.13);
  tone({ wave: 'triangle', from: f, to: f * 0.54, t, len: between(0.045, 0.08), vol, out });
  hiss(noise, t, 0.038, vol * 0.82, out, ['bandpass', between(1800, 3700), 800]);
}
export const placed: Sound = k => {
  knock(k, k.t, 138, 0.42);
  k.hiss(k.crunch, k.t, 0.16, 0.23, k.out, ['lowpass', 940, 250]);
  for (const i of [1, 2]) k.tone({ wave: 'p25', from: 440 * i, t: k.t + 0.1 + i * 0.1, len: 0.07, vol: 0.16, out: k.out });
};
export const swap: Sound = k => {
  knock(k, k.t, 185, 0.22);
  k.hiss(k.noise, k.t + 0.025, 0.22, 0.15, k.out, ['bandpass', between(450, 750), 1800]);
  knock(k, k.t + 0.2, 315, 0.24);
};
export const click: Sound = k => knock(k, k.t, 960, 0.13);
export const empty: Sound = k => {
  knock(k, k.t, 260, 0.21);
  knock(k, k.t + between(0.023, 0.042), 530, 0.09);
};

/** Loose paint rattles into the hopper. Keep the final latch tied to the actual reload time. */
export const reload = (long: number): Sound => k => {
  knock(k, k.t, 180, 0.32);
  k.hiss(k.crunch, k.t + 0.09, 0.26, 0.15, k.out, ['bandpass', 400, 1600]);
  for (let at = 0.4; at < long - 0.35; at += between(0.045, 0.085)) {
    const f = between(780, 1460);
    k.tone({ wave: 'triangle', from: f, to: f * 0.56, t: k.t + at, len: between(0.025, 0.06), vol: between(0.11, 0.21), out: k.out });
    k.hiss(k.noise, k.t + at, 0.024, 0.09, k.out, ['highpass', f * 2]);
  }
  knock(k, k.t + long - 0.18, 150, 0.22);
  knock(k, k.t + long - 0.09, 365, 0.33);
};

export const splat: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  const pitch = between(0.78, 1.22);
  tone({ wave: 'sine', from: 295 * pitch, to: 75, t, len: 0.11, vol: 0.34, out });
  tone({ wave: 'sine', from: 130 * pitch, to: 55, t: t + 0.012, len: 0.15, vol: 0.22, out });
  hiss(crunch, t, between(0.08, 0.15), 0.31, out, ['lowpass', 1900 * pitch, 300]);
  hiss(noise, t + between(0.008, 0.032), 0.095, 0.18, out, ['bandpass', 3300 * pitch, 800]);
};
export const ding: Sound = k => {
  splat(k);
  k.tone({ wave: 'sine', from: between(1150, 1350), t: k.t, len: 0.19, vol: 0.2, out: k.out });
};
export const splash: Sound = ({ t, out, hiss, noise, crunch, tone }) => {
  tone({ wave: 'sine', from: between(160, 220), to: 58, t, len: 0.15, vol: 0.21, out });
  hiss(crunch, t, 0.24, 0.34, out, ['bandpass', 640, 180]);
  hiss(noise, t + 0.02, 0.42, 0.32, out, ['bandpass', 3200, 620]);
  for (let i = 0; i < 4; i++) {
    const f = between(350, 720);
    tone({ wave: 'sine', from: f, to: f * 1.65, t: t + 0.08 * i + between(0.04, 0.1), len: 0.06, vol: 0.055, out });
  }
};
export const land: Sound = ({ t, out, tone, hiss, crunch }) => {
  tone({ wave: 'triangle', from: between(118, 158), to: 53, t, len: 0.16, vol: 0.3, out });
  hiss(crunch, t + 0.009, between(0.09, 0.15), 0.17, out, ['lowpass', 1350, 290]);
};
export const foot = (wet: boolean): Sound => ({ t, out, hiss, noise, crunch, tone }) => {
  const weight = between(0.82, 1.16);
  tone({ wave: 'sine', from: between(105, 151), to: 59, t, len: 0.085, vol: 0.17 * weight, out });
  if (wet) {
    hiss(noise, t, 0.17, 0.24 * weight, out, ['bandpass', between(950, 1650), 490]);
    hiss(noise, t + between(0.025, 0.06), 0.12, 0.14, out, ['bandpass', 2600, 790]);
  } else {
    hiss(crunch, t, 0.063, 0.11 * weight, out, ['lowpass', between(700, 1300), 300]);
    hiss(noise, t + between(0.015, 0.042), 0.062, 0.12, out, ['bandpass', between(1400, 2700), 650]);
  }
};

// Keep the game's cues in key. Vary the attack and the balance of the lower octave.
function chime(k: Kit, notes: number[], gap: number, wave: string, vol: number, len: number, held = false, last = len) {
  const body = between(0.25, 0.48);
  notes.forEach((note, i) => {
    const t = k.t + gap * i, from = k.n(note), duration = i === notes.length - 1 ? last : len;
    k.tone({ wave, from, t, len: duration, vol: vol * between(0.85, 1), out: k.out, hold: held });
    k.tone({ wave: 'sine', from: from / 2, t, len: duration + 0.08, vol: vol * body, out: k.out });
  });
}

// Time each strike from the start. Let its ring overlap the next one, with
// a longer decay on the last note. Pitches follow the current map's music.
function signal(notes: [degree: number, delay: number][], voice: 'bell' | 'brass' | 'both', gain: number, downbeat = false): Sound {
  return k => {
    const { t, out, n, tone, hiss, noise } = level(k, gain);
    const bell = voice !== 'brass', vol = 0.205;
    if (downbeat) tone({ wave: 'sine', from: 158, to: 54, t, len: 0.315, vol: 0.327, out });
    notes.forEach(([degree, delay], i) => {
      const at = t + delay, f = n(degree), next = notes[i + 1];
      const len = next ? Math.max(0.115, (next[1] - delay) * 1.9) : downbeat ? 0.57 : 0.356;
      tone({ wave: bell ? 'sine' : 'triangle', from: f, t: at, len: len * (bell ? 1.42 : 1), vol, out });
      tone({ wave: 'sine', from: f / 2, t: at, len: len * 1.18, vol: vol * 0.73, out });
      tone({ wave: 'sine', from: f * (bell ? 2.71 : 3.13), t: at, len: len * 0.46, vol: vol * 0.38, out });
      hiss(noise, at, 0.056, vol * 0.41, out, ['bandpass', 2390, 900]);
      if (voice !== 'bell') tone({ wave: 'sawtooth', from: f * 0.997, to: f, t: at, len: len * 0.67, vol: vol * 0.41, hold: true, out });
    });
  };
}

export const earn = signal([[3, 0], [5, 0.097], [6, 0.143], [8, 0.274]], 'bell', 1.02); // Medal
const fanfare = signal([[3, 0], [5, 0.105], [6, 0.16], [8, 0.258]], 'brass', 0.99);
const lowBrass = signal([[5, 0], [3, 0.121], [2, 0.246]], 'brass', 1.14);
export const hill = (mine: boolean) => mine ? fanfare : lowBrass;
export const go = signal([[3, 0], [5, 0.04], [6, 0.092]], 'brass', 0.96, true); // Kickoff
const finalBell = signal([[5, 0], [3, 0.16], [0, 0.357], [3, 0.357], [6, 0.357]], 'both', 0.61, true);
export const over: Sound = k => { finalBell(k); k.duck(); };

export const splatted: Sound = k => {
  chime(k, [3, 5, 8], 0.06, 'p25', 0.22, 0.12);
  k.hiss(k.noise, k.t, 0.12, 0.16, k.out, ['lowpass', between(1500, 2300), 400]);
  k.duck();
};
// Block. A hard tap followed by a short, muted ring.
export const safe: Sound = kit => {
  const k = level(kit, 1.85);
  tap(k, k.t, 286, 0.25, between(0.94, 1.06), between(0.92, 1.08));
  k.tone({ wave: 'sine', from: 452, to: 430, t: k.t + 0.009, len: 0.147, vol: 0.13, out: k.out });
};
export const out: Sound = k => {
  k.hiss(k.crunch, k.t, 0.32, 0.45, k.out, ['lowpass', between(950, 1500), 160]);
  chime({ ...k, t: k.t + 0.05 }, [6, 4, 2, 0], 0.09, 'p50', 0.2, 0.12);
  k.duck();
};

export const point: Sound = k => chime(k, [8], 0, 'sine', 0.14, 0.06);
export const back: Sound = k => {
  k.hiss(k.noise, k.t, 0.25, 0.13, k.out, ['bandpass', 600, between(2100, 3200)]);
  chime(k, [2, 4, 6], 0.06, 'triangle', 0.28, 0.14);
};
export const tick: Sound = k => chime(k, [3], 0, 'p50', 0.2, 0.1);
export const overtime: Sound = k => { chime(k, [8, 5, 8, 10], 0.13, 'sawtooth', 0.2, 0.1, true, 0.5); k.duck(); };
