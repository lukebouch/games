import type { Kit } from '../../shared/client/audio.ts';
import { RATE, renderGunshot, type Voice } from './gun-audio.ts';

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
function gunshot(voice: Voice): Sound {
  const takes: AudioBuffer[] = [];
  let next = 0;
  return ({ t, out, sample }) => {
    let buffer = takes[next];
    if (!buffer) {
      const data = renderGunshot(voice, next);
      buffer = out.context.createBuffer(1, data.length, RATE);
      buffer.copyToChannel(data, 0);
      takes[next] = buffer;
    }
    next = (next + 1) % 4;
    sample(buffer, t, out);
  };
}
export const shot = gunshot('rifle');
export const sentry = shot;
export const snipe = gunshot('sniper');
export const pop = gunshot('pistol');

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
/** The RPG: a hollow thump out of the tube and the rocket hissing away. */
export const launch: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  const size = between(0.92, 1.08);
  tone({ wave: 'sine', from: 120 * size, to: 48, t, len: 0.22, vol: 0.5, out });
  hiss(crunch, t, 0.12, 0.38, out, ['lowpass', 900 * size, 200]);
  hiss(noise, t + 0.03, 0.7, 0.24, out, ['bandpass', between(1400, 1900), 900]);
  hiss(noise, t + 0.1, 0.9, 0.12, out, ['highpass', 3200, 600]);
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
/** Something picked up and put away. */
export const pocket: Sound = k => {
  knock(k, k.t, 420, 0.2);
  k.hiss(k.noise, k.t + 0.02, 0.12, 0.14, k.out, ['bandpass', 700, between(1500, 2200)]);
  knock(k, k.t + 0.11, 640, 0.16);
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

// The bell fox, found: the station's wooden clock chime from Last Bell, A4 D5 E5.
// Pure partials that die away quickly. The bronze bell's hum is kept for the end of the match.
export const foxChime: Sound = kit => {
  const { t, out, tone } = level(kit, 0.9);
  ([[69, 0], [74, 0.268], [76, 0.804]] as const).forEach(([note, delay], i) => {
    const at = t + delay, f = 440 * 2 ** ((note - 69) / 12), len = i === 2 ? 2.2 : 1.5;
    tone({ wave: 'sine', from: f, t: at, len, vol: 0.15 * between(0.92, 1), out });
    tone({ wave: 'sine', from: f * 3.01, t: at, len: len * 0.4, vol: 0.032, out });
    tone({ wave: 'sine', from: f * 4.17, t: at, len: len * 0.2, vol: 0.02, out });
  });
};

export const point: Sound = k => chime(k, [8], 0, 'sine', 0.14, 0.06);
export const back: Sound = k => {
  k.hiss(k.noise, k.t, 0.25, 0.13, k.out, ['bandpass', 600, between(2100, 3200)]);
  chime(k, [2, 4, 6], 0.06, 'triangle', 0.28, 0.14);
};
export const tick: Sound = k => chime(k, [3], 0, 'p50', 0.2, 0.1);
export const overtime: Sound = k => { chime(k, [8, 5, 8, 10], 0.13, 'sawtooth', 0.2, 0.1, true, 0.5); k.duck(); };

// ---- What a map sounds like of itself (ambience.ts). Named as the voices are. Like the cues, each keeps to the key of the map's music.

/** Somewhere for a voice that swells: `tone` and `hiss` only fall away. From silence to each gain at its second from the start, in straight lines, and through a filter if one is given, which may glide to `to` hertz by the last of them, as a mouth opens. */
function shaped(k: Kit, gains: [at: number, gain: number][], filter?: [type: BiquadFilterType, hz: number, q?: number, to?: number]): Kit {
  const c = k.out.context, out = c.createGain();
  out.gain.setValueAtTime(0, k.t);
  for (const [at, gain] of gains) out.gain.linearRampToValueAtTime(gain, k.t + at);
  if (filter) {
    const f = c.createBiquadFilter();
    f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = filter[2] ?? 0.7;
    if (filter[3]) { f.frequency.setValueAtTime(filter[1], k.t); f.frequency.linearRampToValueAtTime(filter[3], k.t + gains[gains.length - 1][0]); }
    out.connect(f).connect(k.out);
  } else out.connect(k.out);
  return { ...k, out };
}
const major = (k: Kit) => k.n(1) > k.n(0) * 1.22;

/** Two soft downstrokes. Bring each up from silence so there's no sharp attack. */
export const flutter: Sound = kit => {
  for (const [delay, gain] of [[0, 1], [0.125, 0.72]]) {
    const { t, out, hiss, noise, crunch } = shaped({ ...kit, t: kit.t + delay }, [[0.033, gain], [0.066, gain * 0.82], [0.15, 0]]);
    hiss(crunch, t, 0.23, 0.44, out, ['bandpass', 1050, 280]);
    hiss(noise, t, 0.2, 0.23, out, ['bandpass', 2800, 800]);
  }
};

/** A spring opening, then three teeth on the escapement, slowing as it unwinds. */
export const ratchet: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'sine', from: 330, to: 780, t, len: 0.125, vol: 0.08, out });
  for (const [late, vol] of [[0, 0.11], [0.045, 0.085], [0.115, 0.057]]) {
    tone({ wave: 'triangle', from: 1240, to: 640, t: t + late, len: 0.027, vol, out });
    hiss(noise, t + late, 0.022, vol, out, ['bandpass', 2650, 1400]);
  }
};

/** A small hollow clop as a block of citrus lands. */
export const fruitTap: Sound = ({ t, out, tone, hiss, crunch }) => {
  const f = between(330, 370);
  tone({ wave: 'sine', from: f, to: f * 0.66, t, len: 0.083, vol: 0.16, out });
  tone({ wave: 'sine', from: f * 2.27, to: f * 1.75, t, len: 0.045, vol: 0.062, out });
  hiss(crunch, t, 0.04, 0.11, out, ['lowpass', 1550, 480]);
};

/** A cast bell: hum, strike note, tierce, quint and nominal, and above them the sharp partials that make it a bell and no chime. The strike note is the keynote and the tierce the key's own third. The long ones are pairs a hair apart, which beat. */
export const bell: Sound = kit => {
  const { t, out, n, tone, hiss, noise } = level(kit, 0.2), f = n(6), third = major(kit) ? 1.26 : 1.189, hard = between(0.7, 1.1);
  for (const [of, vol, len, beat] of [[0.5, 0.2, 3.8, 1.004], [1, 0.3, 3, 1.0015], [third, 0.16, 2.2, 0], [1.5, 0.08, 1.5, 0], [2.003, 0.2, 1.8, 1.0012], [2.01 * third, 0.06 * hard, 0.9, 0], [2.68, 0.05 * hard, 0.8, 0], [3.02, 0.07 * hard, 0.65, 0], [4.16, 0.05 * hard, 0.4, 0]]) {
    tone({ wave: 'sine', from: f * of, t, len, vol, out });
    if (beat) tone({ wave: 'sine', from: f * of * beat, t, len: len * 0.9, vol: vol * 0.6, out });
  }
  hiss(noise, t, 0.045, 0.16 * hard, out, ['bandpass', 3400, 1800]);
};

// A quaver, and how many steps of the scale above the keynote: up and down the chord, a stride in the relative major, a run down, and a trill that falls home.
const RIFFS = [
  [0, 0, 1, 2, 2, 4, 3, 7, 4, 9, 5, 7, 6, 4, 7, 2, 8, 0, 8, -7],
  [0, -5, 1, 4, 1, 6, 2, -1, 3, 4, 3, 6, 4, -5, 5, 6, 5, 9, 6, 8, 7, 6, 8, 2, 8, 4],
  [0, 9, 0.5, 7, 1, 6, 2, 4, 2.5, 3, 3, 2, 4, 0, 4, 4, 5.5, -3, 6, 0],
  [0, 7, 0.5, 9, 1, 7, 1.5, 9, 2, 7, 3, 4, 4, 2, 5, 3, 6, 0, 6, -3, 6, 4],
];
/** A saloon piano out of tune with itself: every note two strings a little apart, with a hard hammer. A few notes at a time. */
export const piano: Sound = kit => {
  const { t, out, n, tone, hiss, noise } = level(kit, 0.35), scale = major(kit) ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  // The keynote below middle C. Without music every note is the same, and that one is an octave up.
  const root = n(3) / (n(3) > n(0) ? 1 : 2), riff = RIFFS[Math.floor(Math.random() * RIFFS.length)], quaver = between(0.21, 0.25);
  for (let i = 0; i < riff.length; i += 2) {
    const step = riff[i + 1], f = root * 2 ** (scale[(step % 7 + 7) % 7] / 12 + Math.floor(step / 7)), at = t + riff[i] * quaver + between(0, 0.014), vol = between(0.16, 0.24), len = 0.9 - Math.min(0.5, f / 2200);
    for (const off of [1, 1.011]) tone({ wave: 'triangle', from: f * off, t: at, len, vol, out });
    tone({ wave: 'p25', from: f * 2.004, t: at, len: len * 0.3, vol: vol * 0.3, out });
    hiss(noise, at, 0.018, vol * 0.5, out, ['bandpass', 2400, 1200]);
  }
};

/** A sign on its chains: out, and back. */
export const creak: Sound = kit => {
  const hz = between(52, 78), { t, out, tone } = shaped(kit, [[0.04, 4]], ['bandpass', between(900, 1500), 5]);
  tone({ wave: 'sawtooth', from: hz, to: hz * between(1.5, 1.9), t, len: between(0.28, 0.45), vol: 0.5, hold: true, out });
  tone({ wave: 'sawtooth', from: hz * 1.5, to: hz * 0.85, t: t + between(0.7, 1), len: between(0.35, 0.55), vol: 0.38, hold: true, out });
};

/** A gust: it comes up, leans on the place and is gone. Hissed nearly level, so that the shape is all there is of its coming and going. */
export const wind: Sound = kit => {
  const long = between(3.5, 6), { t, out, hiss, noise } = shaped(kit, [[long * between(0.3, 0.5), 30], [long * 0.65, 20], [long, 0]], ['lowpass', 1000]);
  hiss(noise, t, long, 0.002, out, ['bandpass', between(240, 340), between(520, 760)]);
  hiss(noise, t, long, 0.003, out, ['lowpass', 150, 260]);
  hiss(noise, t + long * 0.2, long * 0.8, 0.0012, out, ['bandpass', between(700, 900), between(1100, 1500)]);
};

/** A coyote a long way off: two yips, and a howl up to the key's fifth that sinks to the keynote. The rocks give it back. */
export const coyote: Sound = kit => {
  const low = kit.n(6), top = kit.n(8) * between(0.99, 1.02);
  for (const [late, gain] of [[0, 0.16], [0.47, 0.045]]) {
    const { t, out, tone } = shaped({ ...kit, t: kit.t + late }, [[0.06, gain]], ['lowpass', 1500]), held = between(0.45, 0.8);
    for (const at of [0, 0.21]) tone({ wave: 'triangle', from: low * 1.1, to: top * 1.06, t: t + at, len: 0.12, vol: 0.14, hold: true, out });
    tone({ wave: 'triangle', from: low * 1.06, to: top, t: t + 0.5, len: 0.36, vol: 0.2, hold: true, out });
    tone({ wave: 'triangle', from: top, t: t + 0.83, len: held + 0.03, vol: 0.2, hold: true, vibrato: true, out });
    tone({ wave: 'triangle', from: top, to: low, t: t + 0.83 + held, len: between(1.2, 1.7), vol: 0.2, out });
  }
};

/** A steam whistle a long way off, its three pipes the key's own chord: a long call and a short one, and the canyon giving them back. */
export const whistle: Sound = kit => {
  for (const [late, gain] of [[0, 0.18], [0.55, 0.05]]) {
    const { t, out, n, tone, hiss, noise } = shaped({ ...kit, t: kit.t + late }, [[0.09, gain], [1.2, gain * 0.9], [1.42, 0], [1.6, 0], [1.68, gain * 0.9], [2.05, gain * 0.8], [2.5, 0]], ['lowpass', 1500]);
    for (const pipe of [6, 7, 8]) for (const off of [0.995, 1.004]) tone({ wave: 'triangle', from: n(pipe) * off * 0.993, to: n(pipe) * off, t, len: 2.5, vol: 0.07, hold: true, out });
    hiss(noise, t, 2.5, 0.012, out, ['bandpass', 1300]);
  }
};

/** A note of the key's own chord, `i` up from the keynote below middle C. Without music every note is the same, and that one is an octave up. */
const low = (k: Kit, i: number) => k.n(3 + i) / (k.n(3) > k.n(0) ? 1 : 2);

/** A duck, cross: a nasal buzz with a rasp in it, through a mouth that opens on the "qu" and stays open for the "ack" as the voice drops. On one of the chord's notes, so a burst of paint gets a flustered run of them that is still in tune. */
export const quack: Sound = kit => {
  const f = low(kit, Math.floor(Math.random() * 3)), long = between(0.17, 0.24), bend = between(0.7, 0.8), rasp: [number, number][] = [[0.012, 1.6]];
  // The rasp: the voice catches about forty times a second.
  for (let at = 0.03, i = 0; at < long - 0.03; at += 0.012, i++) rasp.push([at, i % 2 ? 2 : 1.1]);
  rasp.push([long, 0]);
  const { t, out, tone, hiss, noise } = shaped(kit, rasp, ['bandpass', 700, 3, between(1250, 1550)]);
  for (const [wave, of, vol] of [['sawtooth', 1, 0.34], ['p25', 1.004, 0.22], ['sawtooth', 2.006, 0.1]] as const) tone({ wave, from: f * of, to: f * of * bend, t, len: long, vol, hold: true, out });
  hiss(noise, t, 0.05, 0.05, out, ['bandpass', 2600, 900]);
};

/** A sheep across the field: "b" opening into a long trembling "aa" that sags at the end. Now and then she says it again, shorter. */
export const baa: Sound = kit => {
  const f = low(kit, Math.floor(Math.random() * 2)), again = Math.random() < 0.35;
  for (const [late, long, gain] of again ? [[0, between(0.75, 0.95), 1], [between(1.05, 1.25), between(0.4, 0.55), 0.75]] : [[0, between(0.8, 1.1), 1]]) {
    // The tremble is the bleat: the voice shakes about nine times a second, harder as it goes.
    const shake: [number, number][] = [[0.05, gain]];
    for (let at = 0.1, i = 0; at < long - 0.08; at += 0.055, i++) shake.push([at, gain * (i % 2 ? 1 : 0.62 - 0.25 * at / long)]);
    shake.push([long, 0]);
    const { t, out, tone, hiss, noise } = shaped({ ...kit, t: kit.t + late }, shake, ['bandpass', 480, 2.2, 1200]);
    for (const [wave, of, vol] of [['sawtooth', 1, 0.3], ['sawtooth', 1.012, 0.2], ['p25', 2, 0.08]] as const) tone({ wave, from: f * of, to: f * of * between(0.9, 0.95), t, len: long, vol, hold: true, vibrato: true, out });
    hiss(noise, t, long * 0.8, 0.012, out, ['bandpass', 1800, 1200]);
  }
};

// A minstrel's tunes: a quaver, and how many steps of the scale above the keynote. Each comes home to it over the open fifth below.
const TUNES = [
  [0, 4, 1, 7, 1.5, 6, 2, 5, 3, 4, 4, 2, 4.5, 3, 5, 1, 6, 0],
  [0, 0, 0.5, 1, 1, 2, 2, 4, 3, 3, 3.5, 2, 4, 1, 5, -1, 6, 0],
  [0, 7, 1, 6, 2, 4, 2.5, 5, 3, 6, 4, 4, 5, 2, 5.5, 1, 6, 0],
  [0, 2, 0.5, 4, 1, 7, 2, 6, 2.5, 4, 3, 5, 3.5, 4, 4, 2, 5, 1, 5.5, 2, 6, 0],
  [0, 0, 1, 2, 1.5, 4, 2, 4, 3, 5, 4, 4, 4.5, 2, 5, 3, 6, 1, 7, 2, 7.5, 1, 8, 0],
];
/** A gut string plucked: two strings of a course a hair apart, a bright snap that dies at once and a soft body that rings on. */
function pluck({ tone, hiss, noise, out }: Kit, f: number, at: number, vol: number, len: number) {
  for (const off of [1, 1.004]) tone({ wave: 'triangle', from: f * off, t: at, len, vol, out });
  tone({ wave: 'sine', from: f * 2, t: at, len: len * 0.4, vol: vol * 0.45, out });
  tone({ wave: 'p25', from: f, t: at, len: 0.07, vol: vol * 0.3, out });
  hiss(noise, at, 0.012, vol * 0.3, out, ['bandpass', 3000, 2000]);
}
/** A lute on the minstrels' stage: one of a few short tunes in the key, played gently, so that it sits under the game's own music. */
export const lute: Sound = kit => {
  const k = level(kit, 0.25), scale = major(k) ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  const root = low(k, 0), tune = TUNES[Math.floor(Math.random() * TUNES.length)], quaver = between(0.2, 0.24);
  const at = (step: number) => root * 2 ** (scale[(step % 7 + 7) % 7] / 12 + Math.floor(step / 7));
  for (let i = 0; i < tune.length; i += 2) {
    const last = i === tune.length - 2, t = k.t + tune[i] * quaver + between(0, 0.012), f = at(tune[i + 1]);
    pluck(k, f, t, between(0.17, 0.22), last ? 2 : 0.9);
    // The last note is strummed: the fifth below and the octave below, a moment before it.
    if (last) [-3, -7].forEach((step, j) => pluck(k, at(step), t - 0.03 * (j + 1), 0.12, 2.2));
  }
};

/** The low root of the map's key, around D3. Without music every note is the same, so the horn has A3 for its root. */
const lowRoot = (k: Kit) => k.n(3) > k.n(0) ? k.n(0) : k.n(0) / 2;
/** A note of a scale counted up from its root, in semitones. */
const step = (scale: readonly number[], note: number) => scale[(note % 7 + 7) % 7] + 12 * Math.floor(note / 7);

/** One clank of a cowbell: a hammered box of sheet iron, so two loud partials a little less than a fifth apart and a dull thud under them, gone in half a second. Each bell is a little sharp or flat of the next. */
function clank(kit: Kit, t: number, hz: number, vol: number) {
  const { out, tone, hiss, noise, crunch } = shaped({ ...kit, t }, [[0.003, 1]], ['bandpass', hz * 1.6, 1.1]);
  tone({ wave: 'p50', from: hz, t, len: between(0.28, 0.4), vol, out });
  tone({ wave: 'p50', from: hz * 1.48, t, len: between(0.2, 0.3), vol: vol * 0.7, out });
  tone({ wave: 'triangle', from: hz * 2.63, t, len: 0.09, vol: vol * 0.4, out });
  tone({ wave: 'sine', from: hz * 0.5, to: hz * 0.42, t, len: 0.07, vol: vol * 0.8, out });
  hiss(crunch, t, 0.03, vol * 0.9, out, ['bandpass', between(1800, 2600), 900]);
  hiss(noise, t, 0.05, vol * 0.35, out, ['highpass', 3200]);
}
/** Paint on a cowbell. Its note is the key's fifth, a little out either way, as no two bells are tuned alike. */
export const cowbell: Sound = kit => clank(level(kit, 0.6), kit.t, lowRoot(kit) * 3 * between(0.96, 1.04), 0.22);

/** An alphorn: a long wooden horn, warm and breathy, that scoops up to its note, swells and dies away after a second and a half. `note` is a step of the scale up from the low root, so three horns on 0, 2 and 4 make the key's chord. */
export const horn = (note: number, scale: readonly number[] = [0, 2, 4, 5, 7, 9, 11]): Sound => kit => {
  const f = lowRoot(kit) * 2 ** (step(scale, note) / 12), long = between(1.45, 1.6);
  const { t, out, tone, hiss, noise } = shaped(level(kit, 0.45), [[0.12, 1], [0.5, 0.9], [long - 0.35, 0.75], [long, 0]], ['lowpass', Math.min(2400, f * 5.5), 0.9]);
  for (const [off, vol] of [[1, 0.2], [1.004, 0.14]]) tone({ wave: 'sawtooth', from: f * off * 0.97, to: f * off, t, len: long, vol, hold: true, vibrato: true, out });
  tone({ wave: 'triangle', from: f * 0.97, to: f, t, len: long, vol: 0.22, hold: true, out });
  tone({ wave: 'sine', from: f * 2 * 0.97, to: f * 2, t, len: long * 0.8, vol: 0.06, hold: true, out });
  hiss(noise, t, 0.35, 0.03, out, ['bandpass', f * 4, 1.5]);
};
/** The horn on the root, for anything that has no note. */
export const alphorn = horn(0);

/** A marmot on watch: two sharp whistles, high in the key, the second a shade lower. */
export const marmot: Sound = kit => {
  const { t, out, n, tone } = level(kit, 0.7), top = (n(3) > n(0) ? n(12) : n(0) * 4) * between(0.98, 1.02);
  for (const [at, f] of [[0, top], [between(0.2, 0.26), top * 0.94]]) {
    tone({ wave: 'sine', from: f * 0.86, to: f, t: t + at, len: 0.03, vol: 0.18, out });
    tone({ wave: 'sine', from: f, to: f * 0.9, t: t + at + 0.03, len: 0.11, vol: 0.2, hold: true, out });
    tone({ wave: 'sine', from: f * 2, to: f * 1.8, t: t + at + 0.03, len: 0.08, vol: 0.03, out });
  }
};

/** Cows on the alp, a long way off: a few bells clanking as they graze, each its own note and its own time, dulled by the distance. */
export const herd: Sound = kit => {
  const long = between(3.5, 5), k = shaped(kit, [[0.4, 1], [long - 1, 1], [long, 0]], ['lowpass', 1400]), root = lowRoot(kit);
  for (const [i, f] of [3, 4, 2.5, 2].entries()) for (let at = between(0, 0.8) + i * 0.3; at < long - 0.4; at += between(0.45, 1.3)) {
    clank(k, k.t + at, root * f * between(0.99, 1.01), between(0.008, 0.016));
  }
};

/** An eagle high over the pass: a thin scream that falls from the key's root to its fifth, and its echo off the rock. */
export const eagle: Sound = kit => {
  const top = kit.n(3) > kit.n(0) ? kit.n(12) : kit.n(0) * 4;
  for (const [late, gain] of [[0, 0.11], [0.62, 0.03]]) {
    const { t, out, tone, hiss, noise } = shaped({ ...kit, t: kit.t + late }, [[0.05, gain], [0.5, gain * 0.8], [0.95, 0]], ['bandpass', top * 0.9, 1.2]);
    tone({ wave: 'sawtooth', from: top * 1.03, to: top * 0.75, t, len: 0.95, vol: 0.5, hold: true, vibrato: true, out });
    tone({ wave: 'triangle', from: top * 1.5, to: top * 1.12, t, len: 0.9, vol: 0.25, hold: true, out });
    hiss(noise, t, 0.9, 0.08, out, ['bandpass', top * 1.1, top * 0.8]);
  }
};

/** A tawny owl in the woods at night: a long hoot, a pause, then a quavering one, soft and low in the key. */
export const owl: Sound = kit => {
  const f = (kit.n(3) > kit.n(0) ? kit.n(4) : kit.n(0)) * between(0.99, 1.01), pause = between(1, 1.5);
  for (const [at, len, wobble] of [[0, 0.55, false], [0.55 + pause, 0.2, false], [0.85 + pause, 0.9, true]] as const) {
    const { t, out, tone } = shaped({ ...kit, t: kit.t + at }, [[len * 0.3, 0.07], [len * 0.7, 0.055], [len, 0]], ['lowpass', f * 3]);
    tone({ wave: 'sine', from: f * 1.03, to: f * 0.97, t, len, vol: 0.6, hold: true, vibrato: wobble, out });
    tone({ wave: 'triangle', from: f * 1.03, to: f * 0.97, t, len, vol: 0.15, hold: true, out });
  }
};

/** Water falling onto rock: a wide hush with a deep rumble under it. Each one swells in and out over the next, so they run on without a seam. Hissed nearly level, as the wind is. */
export const falls: Sound = kit => {
  const { t, out, hiss, noise, crunch } = shaped(kit, [[0.8, 70], [2.6, 70], [3.4, 0]]);
  hiss(noise, t, 3.4, 0.002, out, ['bandpass', between(1600, 2000), between(1500, 1900)]);
  hiss(noise, t, 3.4, 0.0028, out, ['lowpass', 700, 650]);
  hiss(crunch, t, 3.4, 0.0024, out, ['lowpass', 220, 200]);
  hiss(noise, t, 3.4, 0.001, out, ['highpass', 5000]);
};
