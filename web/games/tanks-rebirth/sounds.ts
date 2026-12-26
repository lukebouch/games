import type { Kit } from '../../shared/client/audio.ts';
import type { ShellKind } from './rules.ts';

export const shoot = (kind: ShellKind) => ({ t, out, tone, hiss, noise }: Kit) => {
  if (kind === 'rocket' || kind === 'trailed') {
    tone({ wave: 'sawtooth', from: 520, to: 160, t, len: 0.16, vol: 0.18, out });
    hiss(noise, t, 0.14, 0.16, out, ['bandpass', 1800, 1.5]);
  } else {
    tone({ wave: 'triangle', from: 320, to: 95, t, len: 0.09, vol: 0.24, out });
    hiss(noise, t, 0.05, 0.14, out, ['lowpass', 1500]);
  }
};

export const bounce = ({ t, out, tone }: Kit) => {
  tone({ wave: 'sine', from: 1180, to: 680, t, len: 0.08, vol: 0.14, out });
};

export const clink = ({ t, out, tone }: Kit) => {
  tone({ wave: 'triangle', from: 1600, to: 950, t, len: 0.06, vol: 0.12, out });
};

export const minePlace = ({ t, out, tone }: Kit) => {
  tone({ wave: 'triangle', from: 220, to: 140, t, len: 0.08, vol: 0.18, out });
  tone({ wave: 'sine', from: 760, to: 760, t: t + 0.05, len: 0.05, vol: 0.1, out });
};

export const explode = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'sine', from: 130, to: 34, t, len: 0.42, vol: 0.45, out });
  hiss(noise, t, 0.38, 0.34, out, ['lowpass', 680]);
};

export const corkBreak = ({ t, out, hiss, noise }: Kit) => {
  hiss(noise, t, 0.14, 0.16, out, ['bandpass', 900, 1.4]);
};

export const tankDestroy = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'sawtooth', from: 260, to: 48, t, len: 0.32, vol: 0.3, out });
  hiss(noise, t, 0.26, 0.24, out, ['lowpass', 950]);
};

export const warp = ({ t, out, tone }: Kit) => {
  tone({ wave: 'sine', from: 420, to: 1120, t, len: 0.18, vol: 0.16, out });
};

export const missionStart = ({ t, out, n, tone }: Kit) => {
  const notes = [0, 4, 7, 12];
  for (let i = 0; i < notes.length; i++) {
    tone({ wave: 'triangle', from: n(notes[i]), t: t + i * 0.09, len: 0.14, vol: 0.16, out });
  }
};

export const missionClear = ({ t, out, n, tone }: Kit) => {
  const notes = [0, 4, 7, 12, 16];
  for (let i = 0; i < notes.length; i++) {
    tone({ wave: 'p25', from: n(notes[i]), t: t + i * 0.08, len: 0.18, vol: 0.16, out });
  }
};

export const missionFail = ({ t, out, n, tone }: Kit) => {
  const notes = [7, 5, 3, 0];
  for (let i = 0; i < notes.length; i++) {
    tone({ wave: 'triangle', from: n(notes[i]), t: t + i * 0.12, len: 0.2, vol: 0.16, out });
  }
};

export const extraLife = ({ t, out, n, tone }: Kit) => {
  const notes = [4, 7, 12, 16, 19];
  for (let i = 0; i < notes.length; i++) {
    tone({ wave: 'sine', from: n(notes[i]), t: t + i * 0.07, len: 0.12, vol: 0.15, out });
  }
};
