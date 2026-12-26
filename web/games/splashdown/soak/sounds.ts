import type { Sound } from '../../../engine/sounds.ts';

/** A faceful of cold water, and more of it running off the wetter they are, from 0 to 1. */
export const drenched =
  (wet: number): Sound =>
  ({ t, out, tone, hiss, noise, crunch }) => {
    hiss(crunch, t, 0.09, 0.3, out, ['lowpass', 2400, 500]);
    hiss(noise, t + 0.02, 0.16 + wet * 0.2, 0.1 + wet * 0.08, out, ['bandpass', 1500, 520]);
    for (let i = 0; i < 1 + Math.round(wet * 3); i++)
      tone({
        wave: 'sine',
        from: 700 + Math.random() * 500,
        to: 300,
        t: t + 0.1 + i * 0.06 + Math.random() * 0.03,
        len: 0.06,
        vol: 0.05,
        out,
      });
  };
/** Shaken off and dry again. */
export const dried: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 4; i++) hiss(noise, t + i * 0.05, 0.045, 0.05, out, ['bandpass', 2600, 1400]);
  tone({ wave: 'sine', from: 520, to: 780, t: t + 0.18, len: 0.14, vol: 0.06, out });
};
