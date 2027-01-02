import type { Kit } from '../../shared/client/audio.ts';

export const tap = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'triangle', from: 490, to: 146, t, len: 0.055, vol: 0.2, out });
  hiss(noise, t, 0.033, 0.13, out, ['bandpass', 1350, 600]);
};
export const bank = ({ t, out, tone }: Kit) => {
  tone({ wave: 'triangle', from: 183, to: 110, t, len: 0.065, vol: 0.16, out });
};
export const pipe = ({ t, out, tone }: Kit) => {
  tone({ wave: 'sine', from: 195, to: 795, t, len: 0.24, vol: 0.14, out });
};
export const drop = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'sine', from: 437, to: 162, t, len: 0.12, vol: 0.22, out });
  hiss(noise, t + 0.06, 0.14, 0.09, out, ['lowpass', 850]);
  tone({ wave: 'triangle', from: 1530, to: 1430, t: t + 0.11, len: 0.23, vol: 0.14, out });
};
