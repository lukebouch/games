// How a crab with a clue in its claws keeps out of people's way.
import { TICK } from '../../../shared/protocol.ts';
import { ticks } from '../../../engine/numbers.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host } from '../parts.ts';
import { SAND, cellAt, depthAt, type Land } from '../wildlife/land.ts';
import type { Clue, Crab } from './clues.ts';

/**
 * How near is too near, how fast it goes, how far from home, and how long it runs and then gets its breath back, in
 * metres and seconds.
 */
const WARY = 6.5;
const SCUTTLES = 3.9;
const ROAMS = 13;
const RUN = 1.5;
const PUFFED = 1.1;
/** How far round from straight away it tries to run, in radians, either way in turn. */
const TURNS = [0.35, -0.35, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2];
/** Metres between the places on a way to run that are looked at. */
const PACE = 0.6;
/** Ticks between two of its moves. */
export const CRAB_TICKS = 2;

/** Whoever is too near it, the nearest of them. */
function scaredBy(c: Clue, players: readonly Player[]): Player | null {
  let near = WARY;
  let who: Player | null = null;
  for (const p of players) {
    const d = Math.hypot(p.body.x - c.x, p.body.z - c.z);
    if (d < near && p.alive && Math.abs(p.body.y - c.y) < 3 && !jumper(p).air) {
      near = d;
      who = p;
    }
  }
  return who;
}
/** Whether it can run there: open, dry sand, about as high as it is and not too far from home. */
function isOpenSand(land: Land, c: Clue, home: Crab['home'], x: number, z: number) {
  const n = cellAt(land, x, z);
  return (
    n >= 0 &&
    land.of[n] === SAND &&
    depthAt(land, n) <= 0.1 &&
    land.wide[n] >= 1 &&
    Math.abs(land.y[n] - c.y) <= 1.2 &&
    Math.hypot(x - home.x, z - home.z) <= ROAMS
  );
}
/** Away from them, or as near to that as there is sand for, or null if there is nowhere worth running to. */
function wayOut(c: Clue, crab: Crab, who: Player, land: Land, rnd: () => number) {
  const away = Math.atan2(c.x - who.body.x, c.z - who.body.z);
  let best: { x: number; z: number } | null = null;
  let most = 0.8;
  for (const turn of TURNS) {
    const a = away + turn * (0.7 + 0.6 * rnd());
    let far = 0;
    for (let d = PACE; d <= SCUTTLES * RUN; d += PACE) {
      if (!isOpenSand(land, c, crab.home, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d)) break;
      far = d;
    }
    const score = far * (1.2 + Math.cos(turn));
    if (score > most) {
      most = score;
      best = { x: c.x + Math.sin(a) * far, z: c.z + Math.cos(a) * far };
    }
  }
  return best;
}

/** One move of a crab's, every CRAB_TICKS. Says whether there is anything new to tell of it. */
export function scuttle(c: Clue, crab: Crab, host: Host, land: Land, rnd: () => number): boolean {
  if (!crab.to) {
    const who = scaredBy(c, host.players);
    if (!who || host.ticks < crab.till) return false;
    crab.to = wayOut(c, crab, who, land, rnd);
    crab.till = host.ticks + ticks(crab.to ? RUN : 0.3);
    return !!crab.to;
  }
  const dx = crab.to.x - c.x;
  const dz = crab.to.z - c.z;
  const d = Math.hypot(dx, dz);
  const step = SCUTTLES * TICK * CRAB_TICKS;
  if (d <= step || host.ticks >= crab.till) {
    crab.to = null;
    crab.till = host.ticks + ticks(PUFFED * (0.8 + 0.5 * rnd()));
  } else {
    c.x += (dx / d) * step;
    c.z += (dz / d) * step;
    c.y = land.y[cellAt(land, c.x, c.z)];
  }
  return true;
}
