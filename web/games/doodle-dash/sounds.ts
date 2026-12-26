// What it sounds like: guesses, hints, turns and the clock running out.
import type { Kit } from '../../shared/client/audio.ts';

/** Bright ascending chime when you guess the word. */
export const correctMe = ({ t, out, tone }: Kit) => {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => tone({ wave: 'triangle', from: f, t: t + i * 0.065, len: 0.14, vol: 0.22, out }));
};

/** Gentle pop when someone else guesses the word. */
export const correctOther = ({ t, out, tone }: Kit) => {
  tone({ wave: 'triangle', from: 587.33, to: 880, t, len: 0.11, vol: 0.16, out });
};

/** Subtle nudge when your guess is close. */
export const close = ({ t, out, tone }: Kit) => {
  tone({ wave: 'sine', from: 440, to: 520, t, len: 0.09, vol: 0.18, out });
};

/** Cheerful pop when drawing starts. */
export const turnStart = ({ t, out, tone }: Kit) => {
  tone({ wave: 'triangle', from: 392, to: 587.33, t, len: 0.12, vol: 0.18, out });
};

/** Soft sparkle when a hint letter appears. */
export const hint = ({ t, out, tone }: Kit) => {
  tone({ wave: 'sine', from: 740, to: 987.77, t, len: 0.08, vol: 0.12, out });
};

/** Warm chord when the word is revealed. */
export const reveal = ({ t, out, tone }: Kit) => {
  [440, 554.37, 659.25].forEach((f, i) =>
    tone({ wave: 'triangle', from: f, t: t + i * 0.05, len: 0.22, vol: 0.14, out }),
  );
};

/** Final countdown tick. */
export const tick = ({ t, out, tone }: Kit) => {
  tone({ wave: 'p50', from: 880, t, len: 0.04, vol: 0.07, out });
};

/** Crisp UI button click. */
export const click = ({ t, out, tone }: Kit) => {
  tone({ wave: 'triangle', from: 600, to: 420, t, len: 0.035, vol: 0.1, out });
};
