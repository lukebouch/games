import type { Kit } from '../../shared/client/audio.ts';

export const boom = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'triangle', from: 132, to: 27, t, len: 0.65, vol: 0.44, out });
  hiss(noise, t, 0.16, 0.37, out, ['lowpass', 3600]);
  hiss(noise, t, 0.92, 0.4, out, ['lowpass', 520]);
};
export const splash = ({ t, out, hiss, noise }: Kit) => {
  hiss(noise, t, 0.52, 0.14, out, ['bandpass', 850, 2900]);
};
