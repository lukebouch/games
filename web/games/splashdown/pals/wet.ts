// How wet a small animal is, and how it gets dry again: by shaking itself.
import { GROUND, SHAKES, type Moment, type Pal } from './pal.ts';
import { halts } from './walk.ts';

/**
 * Seconds from getting out of the water, or being soaked, until it shakes itself, how long that takes, and how long it
 * is damp after.
 */
const DRIPS = 1.1;
const SHAKING = 1.15;
const DAMP = 16;
/** Ticks for which being soaked is news: one who has only just joined isn't to see it all over again. */
const NEWS = 240;

/** It dries a little, or has just been soaked. */
export function dries(p: Pal, { dt, tick, soaked }: Moment) {
  p.damp = Math.max(0, p.damp - dt / DAMP);
  if (soaked === p.soaked) return;
  p.soaked = soaked;
  if (soaked && tick - soaked < NEWS) {
    p.damp = 1;
    p.shaking = DRIPS + SHAKING;
  }
}
/**
 * Wet through, it goes on for a moment, and then it has to stop and shake itself from its nose to its tail, whatever is
 * going on. True while it does.
 */
export function shakes(p: Pal, now: Moment): boolean {
  const { dt } = now;
  if (p.swims) {
    p.damp = 1;
    p.shaking = DRIPS + SHAKING;
    return false;
  }
  const wading = p.place === GROUND && p.wet > p.kind.hip * 0.5;
  if (p.shaking <= 0 || p.leap || wading) return false;
  const was = p.shaking;
  p.shaking -= dt;
  if (p.shaking > SHAKING) return false;
  if (was > SHAKING || p.doing !== SHAKES) {
    p.doing = SHAKES;
    p.since = 0;
    p.epoch = -1;
  }
  p.since += dt;
  p.damp = Math.max(0.4, p.damp - dt * 0.55);
  if (p.place === GROUND) halts(p, now);
  return p.shaking > 0;
}
