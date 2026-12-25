// Getting away from the great wave: uphill if there is time to get there, and otherwise up in a balloon.
import type { Spot } from '../parts.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import { HOVER, IDLE, RUN, WATCH, lasts, newAt, there, where, type Act } from './act.ts';
import { lieOf, open, same } from './ground.ts';
import { way } from './way.ts';
import { WAVE } from './lines.ts';
import { REACT, THINK, apart, type Folk, type Village } from './village.ts';

/** How high up they are safe from it, and how far they will run to be, in metres. */
export const HIGH = 9;
const FAR = 62;
/**
 * How many of the places up from it that are nearest are tried, the most metres looked at for a way to each, and how
 * many ticks before they run for it that is begun on.
 */
const TRIED = 3;
const LOOKED = 1500;
const AHEAD = 60;

/** The nearest places it won't get to, from there. */
const highs = ({ host }: Village, at: { x: number; z: number }): Spot[] =>
  [...LOOT, ...CLEARINGS]
    .map(([x, y, z]) => ({ x, y, z }))
    .filter(p => p.y >= HIGH && apart(p, at) < FAR && host.inside(p.x, p.z, 60))
    .sort((a, b) => apart(a, at) - apart(b, at))
    .slice(0, TRIED);
/** Running up there that way, or null if it is too long a way round. `far` is how far off it is as the crow flies. */
function climb(f: Folk, tick: number, from: Spot, corners: Spot[], far: number): Act | null {
  const { pace } = f.person;
  const act = there(WATCH, tick, RUN, 0, from, corners);
  return lasts(pace, act) > (far / pace[RUN]) * 2.2 + 4 ? null : act;
}

/**
 * Finds one of the ways that somebody who knows of the wave will ask for when they run for it, so that they needn't
 * all be found in that one tick.
 */
export function scouts(village: Village) {
  for (const f of village.all) {
    if (isToRun(f, village.host.ticks) && looksAhead(village, f)) return;
  }
}
const isToRun = (f: Folk, now: number) => !!f.heed && !f.fled && !f.going && now >= f.heed - AHEAD && now < f.heed;
/** Whether there was a way to look for. */
function looksAhead(village: Village, f: Folk): boolean {
  const { world } = village;
  const { pace } = f.person;
  if (f.ways?.act !== f.act) f.ways = { act: f.act, done: false, all: [] };
  const { ways } = f;
  if (ways.done) return false;
  // They set off when they next think after that, and from where they will be a moment later still.
  const thinks = f.heed + (((-(f.heed + f.i * 3) % THINK) + THINK) % THINK);
  const goes = thinks + REACT;
  const at = where(world, pace, village.told(f, thinks), thinks, newAt());
  const { x, y, z } = where(world, pace, village.told(f, goes), goes, newAt());
  const to = highs(village, at)[ways.all.length];
  if (!to) {
    ways.done = true;
    return false;
  }
  const from = { x, y, z };
  const corners = way(world, from, to, LOOKED);
  ways.all.push({ from, to, corners, lie: lieOf(world) });
  ways.done = !!corners && !!climb(f, goes, from, corners, apart(to, at));
  return true;
}

export function flees(village: Village, f: Folk) {
  const { world } = village;
  f.fled = true;
  f.heed = 0;
  village.say(f, WAVE, -1, true);
  const uphill = wayUp(village, f);
  if (uphill) {
    village.begin(f, uphill, 200);
    return;
  }
  const isOpen = (p: Spot) => open(world, p, 30, 1.6);
  const under = isOpen(f.at) ? f.at : (f.home.yard.find(isOpen) ?? f.at);
  if (apart(under, f.at) > 0.5 && village.go(f, IDLE, RUN, under, 0, 0)) {
    f.heed = f.until;
    return;
  }
  village.stopForNow(f, HOVER);
}
/** Running uphill from where they are, by a way found already if nothing has changed since. */
function wayUp(village: Village, f: Folk): Act | null {
  const { world, spot } = village;
  const { ways } = f;
  const isAt = (p: Spot, q: Spot) => p.x === q.x && p.y === q.y && p.z === q.z;
  let looked = false;
  f.ways = undefined;
  for (const to of highs(village, f.at)) {
    const tick = village.soon(f);
    const had = ways?.all.find(o => isAt(o.from, spot) && isAt(o.to, to) && same(o.lie, world));
    const corners = had ? had.corners : way(world, spot, to, LOOKED, looked);
    looked ||= !had;
    const act = corners && climb(f, tick, spot, corners, apart(to, f.at));
    if (act) return act;
  }
  return null;
}
