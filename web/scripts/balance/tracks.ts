// Where everyone went in a match: how often each part of the map was stood on, the way they took, and who got stuck.
import type { Journal, Point } from './journal.ts';

/** Units across of a cell of the map, for each game. */
const CELLS: Record<string, number> = { splashdown: 20, 'hung-out-to-dry': 30, paintball: 5 };
/** Positions kept of the way each took. */
const KEPT = 120;
/** Someone who hasn't got this far in this many seconds may be stuck. */
const STILL = 2;
const STUCK_AFTER = 20;

type Stuck = { id: number; t: number; at: Point };
type Anchor = { t: number; at: Point; flagged: boolean };

export function tracksOf(game: string, journal: Journal) {
  const cell = CELLS[game] ?? 1;
  const heat: Record<string, number> = {};
  const trails: Record<number, Point[]> = {};
  const stuck: Stuck[] = [];
  /** Where each last came to rest. */
  const anchors = new Map<number, Anchor>();
  const rest = (id: number, t: number, at: Point) => {
    const a = anchors.get(id);
    if (!a || Math.hypot(at[0] - a.at[0], at[1] - a.at[1]) > STILL) anchors.set(id, { t, at, flagged: false });
    else if (!a.flagged && t - a.t >= STUCK_AFTER) {
      a.flagged = true;
      stuck.push({ id, t: a.t, at: a.at });
    }
  };
  for (const frame of journal.of('at')) {
    for (const { id, at } of frame.players ?? frame.inmates ?? frame.movers ?? frame.raccoons ?? []) {
      if (!at) {
        anchors.delete(id);
        continue;
      }
      const point: Point = [at[0], at.at(-1)!];
      const key = point.map(v => Math.floor(v / cell)).join(',');
      heat[key] = (heat[key] ?? 0) + 1;
      const trail = (trails[id] ??= []);
      if (trail.length < KEPT) trail.push(point);
      if (game === 'paintball') rest(id, frame.t, point);
    }
  }
  return { cell, heat, trails, stuck };
}
