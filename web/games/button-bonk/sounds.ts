import type { Kit } from '../../shared/client/audio.ts';

export function snap({ t, out, tone, hiss, noise }: Kit) {
  tone({ wave: 'sine', from: 790, to: 420, t, len: 0.052, vol: 0.17, out });
  hiss(noise, t, 0.025, 0.09, out, ['bandpass', 1800, 2650]);
}

export function slide({ t, out, hiss, noise }: Kit) {
  hiss(noise, t, 0.35, 0.2, out, ['bandpass', 1700, 420]);
}

export const knock =
  (button: boolean, speed: number) =>
  ({ t, out, tone, hiss, noise }: Kit) => {
    const strength = Math.min(1, speed / 80);
    tone({
      wave: 'triangle',
      from: button ? 680 : 370,
      to: button ? 350 : 130,
      t,
      len: 0.069,
      vol: 0.28 * strength,
      out,
    });
    hiss(noise, t, 0.038, 0.19 * strength, out, ['lowpass', button ? 2200 : 1150]);
  };

export const win =
  (gain: number) =>
  ({ t, out, tone }: Kit) => {
    tone({ wave: 'sine', from: 380 + gain * 125, to: 490 + gain * 140, t, len: 0.22, vol: 0.19, out });
  };
