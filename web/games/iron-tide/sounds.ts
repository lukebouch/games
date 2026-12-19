import type { Kit } from '../../shared/client/audio.ts';
import { clear, distance } from './physics.ts';
import { HURRY, type Ship, type View } from './rules.ts';

export const boom = ({ t, out, tone, hiss, noise }: Kit) => {
  tone({ wave: 'triangle', from: 132, to: 27, t, len: 0.65, vol: 0.44, out });
  hiss(noise, t, 0.16, 0.37, out, ['lowpass', 3600]);
  hiss(noise, t, 0.92, 0.4, out, ['lowpass', 520]);
};
export const splash = ({ t, out, hiss, noise }: Kit) => {
  hiss(noise, t, 0.52, 0.14, out, ['bandpass', 850, 2900]);
};

/** The drums and upper strings come forward as a visible rival closes. Save the full orchestra for the finish. */
export function intensity(v: View, me: Ship | undefined, land: number[][]) {
  if (v.phase !== 'play') return 0;
  if (v.left <= HURRY) return 1;
  if (!me || me.sunk) return 0;
  const range = 230;
  let nearest = range;
  for (const ship of v.players) {
    if (ship.id === me.id || ship.sunk) continue;
    const d = distance(me, ship);
    if (d < nearest && clear(me, ship, land)) nearest = d;
  }
  return Math.min(0.65, (range - nearest) / range);
}

export const impact = ({ t, out, tone, hiss, noise }: Kit) => {
  hiss(noise, t, 0.26, 0.32, out, ['bandpass', 1300, 4200]);
  tone({ wave: 'triangle', from: 460, to: 145, t, len: 0.28, vol: 0.18, out });
  tone({ wave: 'triangle', from: 95, to: 29, t, len: 0.48, vol: 0.38, out });
};
