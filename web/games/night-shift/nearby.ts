// What a raccoon could do from where it stands. The match has the last word.
import type { Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { POSE_REACH, RESCUE_REACH, STEAL_REACH, type Settings } from './rules.ts';
import type { Snap } from './snap.ts';
import { ranked } from '../../kit/match/standings.ts';

const away = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y);

/** Freeing whoever is in the cell, or stealing from a case. */
export function jobAt(at: Vec, { v, own }: Snap, settings: Settings): 'rescue' | { case: number } | null {
  const m = maps[v.map];
  const jailed = v.thieves.some(t => t.status === 'jailed');
  if (settings.rescue && jailed && away(at, m.door) <= RESCUE_REACH) return 'rescue';
  if (own.me!.carry >= 0) return null;
  const full = own.cases.filter(([i, full]) => full && away(at, m.cases[i]) <= STEAL_REACH && m.clear(at, m.cases[i]));
  const nearest = ranked(full, ([i]) => -away(at, m.cases[i]))[0];
  return nearest ? { case: nearest[0] } : null;
}

/** The empty plinth to pose on, or -1. */
export function plinthAt(at: Vec, { v, own }: Snap): number {
  const m = maps[v.map];
  const taken = new Set(own.statues.map(s => s[0]));
  const empty = [...m.plinths.keys()].filter(
    i => !taken.has(i) && away(at, m.plinths[i]) <= POSE_REACH && m.clear(at, m.plinths[i]),
  );
  return ranked(empty, i => -away(at, m.plinths[i]))[0] ?? -1;
}
