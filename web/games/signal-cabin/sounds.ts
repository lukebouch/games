import type { Kit } from '../../shared/client/audio.ts';

/** Brass lever dropping into a notch. */
export function points({ t, out, hiss, noise, tone }: Kit) {
  hiss(noise, t, 0.04, 0.105, out, ['bandpass', 930, 3700]);
  tone({ wave: 'triangle', from: 475, to: 105, t: t + 0.018, len: 0.077, vol: 0.15, out });
}
export function whistle({ t, out, tone, hiss, noise }: Kit) {
  hiss(noise, t, 0.28, 0.055, out, ['bandpass', 1060, 2400]);
  for (const from of [625, 918])
    tone({ wave: 'sine', from: from * 0.93, to: from, t: t + 0.02, len: 0.32, vol: 0.043, out });
}
/** A station bell on arrival, a loose spring if the train missed. */
export const arrival =
  (ok: boolean) =>
  ({ t, out, tone }: Kit) => {
    if (ok) {
      for (const from of [945, 2360, 3980])
        tone({ wave: 'sine', from, t, len: 0.65, vol: from < 1000 ? 0.115 : 0.024, out });
    } else tone({ wave: 'triangle', from: 230, to: 86, t, len: 0.37, vol: 0.096, out });
  };
