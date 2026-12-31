import type { Kit } from '../../shared/client/audio.ts';

/** A coin sliding across the counter. */
export function coin({ t, out, tone, hiss, noise }: Kit) {
  hiss(noise, t, 0.06, 0.06, out, ['bandpass', 1200, 3400]);
  tone({ wave: 'sine', from: 1490, to: 2020, t, len: 0.11, vol: 0.058, out });
}

/** A stamp on the sealed offer. */
export function stamp({ t, out, tone, hiss, noise }: Kit) {
  hiss(noise, t, 0.075, 0.12, out, ['lowpass', 1420]);
  tone({ wave: 'triangle', from: 265, to: 95, t, len: 0.11, vol: 0.21, out });
}

export function bell({ t, out, tone }: Kit) {
  for (const [from, vol] of [
    [970, 0.12],
    [2454, 0.044],
    [5040, 0.022],
  ]) {
    tone({ wave: 'sine', from, t, len: 0.69, vol, out });
  }
}
