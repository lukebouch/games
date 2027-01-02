import type { Kit } from '../../shared/client/audio.ts';

export const rope = ({ t, out, noise, hiss }: Kit) => {
  hiss(noise, t, 0.24, 0.085, out, ['bandpass', 560, 3200]);
};
export const rescued = ({ t, out, tone }: Kit) => {
  tone({ wave: 'sine', from: 450, to: 890, t, len: 0.127, vol: 0.2, out });
  tone({ wave: 'triangle', from: 660, to: 1200, t: t + 0.082, len: 0.18, vol: 0.15, out });
};
export const splash = ({ t, out, hiss, noise }: Kit) => {
  hiss(noise, t, 0.37, 0.15, out, ['lowpass', 1850]);
};
export const bump = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'triangle', from: 168, to: 39, t, len: 0.19, vol: 0.35, out });
  hiss(noise, t, 0.23, 0.11, out, ['lowpass', 830]);
};
