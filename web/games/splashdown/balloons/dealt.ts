// Which balloons a match has, where they are tied down, and whether one of them is up already.
import { groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { chartOf } from '../chart.ts';
import { DESIGNS, GUESTS } from './designs.ts';
import { resting, type Balloon } from './fly.ts';
import { courseTo } from './helm.ts';
import { newOne, type One } from './one.ts';
import { berths } from './place.ts';
import { blowAt, type Winds } from './wind.ts';

/**
 * How likely one, two and three of them are, that one of those is up already, and that somebody odd is along in one
 * that is, and in one that isn't.
 */
const MANY = [0.3, 0.45, 0.25];
const ADRIFT = 0.45;
const GUEST = 0.6;
const LURKS = 0.12;
/**
 * How high one that drifts goes, for how many seconds, and how much gas is left in it, at the least and the most. It
 * uses none till somebody is in it.
 */
const HEIGHT = [32, 62] as const;
const STAYS = [80, 190] as const;
const LEFT = [0.4, 0.6] as const;
/** How far from the edge of the field that one begins at the least, in metres. */
const EDGE = 60;

type Place = { x: number; z: number };
/** What a match has of its own on the island, and where the balloon meet is, if it is there. */
export type Island = { world: World; clear(x: number, z: number, room: number): boolean; meet?: Place };

const within = (v: number, half: number) => Math.max(EDGE - half, Math.min(half - EDGE, v));

export function dealBalloons({ world: w, clear, meet }: Island, winds: Winds, rnd: () => number): One[] {
  const all: One[] = [];
  const looks = new Set<number>();
  const between = ([low, high]: readonly [number, number]) => low + (high - low) * rnd();
  const guest = (likely: number) => (rnd() < likely ? 1 + Math.floor(rnd() * (GUESTS.length - 1)) : 0);
  /** One that none of the others has. */
  const design = () => {
    let d;
    do d = Math.floor(rnd() * DESIGNS.length);
    while (looks.has(d));
    looks.add(d);
    return d;
  };
  /** Up already, a good way upwind of somewhere, so that it comes over the island. */
  const adrift = () => {
    const { ashore } = chartOf(w);
    const to = ashore[Math.floor(rnd() * ashore.length)];
    const y = between(HEIGHT);
    const wind = blowAt(winds, y, { x: 0, z: 0 });
    const far = 60 + rnd() * 90;
    const hard = Math.hypot(wind.x, wind.z);
    const x = within(to.x - (wind.x / hard) * far, w.w / 2);
    const z = within(to.z - (wind.z / hard) * far, w.d / 2);
    const up = Math.max(y, groundAt(w, x, z) + 30);
    const at: Balloon = {
      ...resting(all.length, x, up, z, winds),
      tied: false,
      down: false,
      heat: 0.5 + (up / 170) ** 2,
      gas: between(LEFT),
      vx: wind.x,
      vz: wind.z,
    };
    const who = guest(GUEST);
    const one = newOne(at, design(), who, { ...courseTo(to.x, to.z, up), up });
    one.till = Math.round(between(STAYS) / TICK);
    return one;
  };

  const chance = rnd();
  let many = 3;
  if (chance < MANY[0]) many = 1;
  else if (chance < MANY[0] + MANY[1]) many = 2;
  const drifts = rnd() < ADRIFT;
  for (const { x, y, z } of berths(w, drifts ? Math.max(1, many - 1) : many, rnd, clear, meet)) {
    const round = rnd() * Math.PI * 2;
    const at = { ...resting(all.length, x, y, z, winds), c: Math.cos(round), s: Math.sin(round) };
    const who = guest(LURKS);
    all.push(newOne(at, design(), who, null));
  }
  if (drifts || !all.length) all.push(adrift());
  return all;
}
