// How the pieces of a noise that goes on are laid over each other.
import type { Sound } from '../../engine/sounds.ts';

const STEPS = 8;
/**
 * What to play one piece, `len` seconds long, through. It swells to `vol` and fades, so that pieces that each start
 * halfway through the last are as loud all through.
 */
export function swell({ t, out }: Pick<Parameters<Sound>[0], 't' | 'out'>, vol: number, len: number) {
  const g = out.context.createGain();
  g.gain.setValueAtTime(0, t);
  // Up and down a sine, not in straight lines: two pieces of noise add up by their squares, so straight ones dip by
  // half where they cross, which is heard as a throb.
  for (let i = 1; i <= STEPS; i++)
    g.gain.linearRampToValueAtTime(vol * Math.sin((Math.PI * i) / STEPS), t + (len * i) / STEPS);
  g.connect(out);
  return g;
}
