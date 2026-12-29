// What going down, a towel and getting up again sound like.
import type { Sound } from '../../../engine/sounds.ts';

/** Knees and hands into a puddle. */
export const slumped: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(crunch, t, 0.12, 0.35, out, ['lowpass', 1500, 260]);
  hiss(noise, t + 0.04, 0.3, 0.16, out, ['bandpass', 1100, 380]);
  tone({ wave: 'sine', from: 240, to: 92, t, len: 0.26, vol: 0.2, out });
};
/** One rub of a towel, one way or, `back`, the other. */
export const rub =
  (back: boolean): Sound =>
  ({ t, out, hiss, noise }) => {
    hiss(noise, t, 0.17, 0.11, out, ['bandpass', back ? 1500 : 2300, back ? 2500 : 1300]);
  };
/** Up again. */
export const raised: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.12, 0.08, out, ['bandpass', 2600, 1400]);
  [392, 523, 659].forEach((hz, i) =>
    tone({ wave: 'triangle', from: hz, t: t + 0.05 + i * 0.09, len: 0.2, vol: 0.12, out }),
  );
};
