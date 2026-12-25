// Getting out of the way of a twister or an avalanche (tempest/), and home again once whatever it was has gone over.
import { cast } from '../../../engine/world.ts';
import { dreadOf } from '../tempest/great.ts';
import { DOWN, DOWNS, DUCK, HOVER, RUN, UNDER, UPS, WATCH } from './act.ts';
import { SLIDE, TWISTER } from './lines.ts';
import { ticks } from '../../../engine/numbers.ts';
import { REACT, apart, type Folk, type Village } from './village.ts';

/**
 * How near a twister comes before they are out of its way, as a share of how far animals keep, how low a roof is that
 * will do for it, and how far off to one side of an avalanche they will run, in metres.
 */
const NIGH = 0.8;
const ROOF = 7;
const ASIDE = 16;

/** Whether one is as good as upon them. Whoever is out of its way already waits until it is well past. */
export function isThreatened({ world }: Village, f: Folk): boolean {
  const dread = dreadOf(world);
  if (!dread) return false;
  if (dread.until) return f.fled || dread.until(f.at.x, f.at.z) < Infinity;
  return apart(dread, f.at) < dread.r * (f.fled ? 1 : NIGH);
}
/**
 * Under a roof from a twister, or off to one side of an avalanche, and wherever there is no time or room for that,
 * down a hatch.
 */
export function hides(village: Village, f: Folk) {
  const { until } = dreadOf(village.world)!;
  f.fled = true;
  f.heed = 0;
  village.say(f, until ? SLIDE : TWISTER, -1, true);
  if (until ? stepsAside(village, f, until) : staysUnderRoof(village, f)) return;
  village.stopForNow(f, DOWN);
}
function staysUnderRoof(village: Village, f: Folk): boolean {
  if (!cast(village.world, f.at.x, f.at.y + 1.2, f.at.z, 0, 1, 0, ROOF)) return false;
  village.stop(f, DUCK, f.at.yaw, 1e5);
  return true;
}
function stepsAside(village: Village, f: Folk, until: (x: number, z: number) => number): boolean {
  const left = until(f.at.x, f.at.z) - 1.5;
  const near = Math.min(ASIDE, left * f.person.pace[RUN]);
  return f.home.yard
    .filter(p => apart(p, f.at) < near && until(p.x, p.z) === Infinity)
    .sort((a, b) => apart(a, f.at) - apart(b, f.at))
    .slice(0, 3)
    .some(p => village.go(f, WATCH, RUN, p, 0, 1e5));
}

/**
 * Down again, or home again, once the sea has gone back where it belongs, or up again once whatever it was has gone
 * over.
 */
export function settlesDown(village: Village, f: Folk) {
  const now = village.host.ticks;
  f.fled = false;
  f.heed = 0;
  if (f.act[0] === DOWN) {
    const up = Math.max(now + REACT, f.act[1] + ticks(UNDER)) + ticks(UNDER + 1);
    endsAt(f, up);
  } else if (f.act[0] === HOVER) {
    endsAt(f, Math.max(now, f.act[1] + UPS) + DOWNS);
  } else {
    f.until = village.after(village.span(3, 14));
  }
}
/** What they do until a tick now has one (act.ts). */
function endsAt(f: Folk, tick: number) {
  f.was = f.act;
  f.act = [...f.act.slice(0, 7), tick];
  f.until = tick + 20;
}
