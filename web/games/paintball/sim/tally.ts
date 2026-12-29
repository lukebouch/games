// Everything the simulation counts over the matches of a map and mode. Times are in ticks unless they say otherwise.
import { GUNS } from '../rules.ts';

/** How whoever earned something was doing just then. */
export type Earned = 'ahead' | 'behind' | 'level';
export type Reward = 'grenade' | 'sentry';

/** Metres that split splats into near, middling and far. */
export const BANDS = [15, 36];

const perReward = <T>(of: () => T): Record<Reward, T> => ({ grenade: of(), sentry: of() });
const standings = (): Record<Earned, number> => ({ ahead: 0, behind: 0, level: 0 });

const perGun = () => ({
  lives: 0,
  splats: 0,
  outs: 0,
  alive: 0,
  /** Splats near, middling and far, and how far off each was, in metres. */
  bands: [0, 0, 0],
  far: [] as number[],
  /** Seconds each took from coming in to reaching the hill. */
  trips: [] as number[],
  /** Matches its side won and what its side scored, with a gun for each side. */
  wins: 0,
  scores: [] as number[],
});

export const tally = () => ({
  matches: 0,
  ticks: 0,
  /** Milliseconds it all took to play. */
  ms: 0,
  guns: GUNS.map(perGun),
  /** Splats not from a gun in hand, and all of those of the other side. */
  other: { ...perReward(() => 0), bucket: 0 },
  /** Swipes of a brush, and splats by one, and those of them from behind. */
  swipes: 0,
  brushed: 0,
  behind: 0,
  splats: 0,
  /** Matches won by red, by blue and by neither, and each side's scores. */
  wins: [0, 0, 0],
  scores: [[] as number[], [] as number[]],
  /** Seconds from coming in to an enemy in sight, to first firing and to going out, and lives that never saw one. */
  seen: [] as number[],
  fired: [] as number[],
  length: [] as number[],
  unseen: 0,
  /** Outs within 3 seconds of coming in, and of the shield ending. */
  early: 0,
  bare: 0,
  /** Seconds between one splat and the next in a match. */
  gaps: [] as number[],
  /** Time played, and how much of it with nobody firing for 10 seconds. */
  play: 0,
  quiet: 0,
  /** Time each side held the hill, and it was contested or empty, and how often it changed hands. */
  held: [0, 0],
  contested: 0,
  empty: 0,
  changes: 0,
  trips: [] as number[],
  /** Rounds that ended with the point taken, and with it held until time was up. */
  rounds: { capture: 0, time: 0 },
  /** Captures in each match, flags taken, those of them from the stand, and seconds each was carried. */
  caps: [] as number[],
  takes: 0,
  fromStand: 0,
  carries: [] as number[],
  /** Time someone had a flag, and of that, with a robot of the flag's side within 30 m of them. */
  carried: 0,
  hunted: 0,
  /** Time each side was alive, and of that, in its own base. */
  alive: [0, 0],
  home: [0, 0],
  /** Rewards earned, and splats from them, by how whoever got them was doing. */
  earned: perReward(standings),
  splatsBy: perReward(standings),
  /** Players, and the grenades and sentries they were given. */
  players: 0,
  given: perReward(() => 0),
  /** Robots' own shots, those that hit someone of the other side and a teammate, and grenades thrown. */
  shots: 0,
  hits: 0,
  mates: 0,
  tossed: 0,
  /** Fights begun, and those taken up again on the same foe within a second of losing them. */
  fights: 0,
  flips: 0,
  /** Robots' time alive, that of them stood still between fights while not holding a spot, and changes of part. */
  robots: 0,
  stood: 0,
  roles: 0,
  placed: 0,
  wrecked: 0,
  /** Time alive, that of it wading, and outs while wading. */
  living: 0,
  wading: 0,
  wet: 0,
  /** Outs in Elimination from staying outside the ring. */
  ringed: 0,
});
export type Tally = ReturnType<typeof tally>;

/** Adds what the last lines, over every map and mode, are about. */
export function add(total: Tally, t: Tally) {
  for (const k of ['shots', 'hits', 'mates', 'tossed', 'fights', 'flips', 'matches', 'players'] as const)
    total[k] += t[k];
  total.given.grenade += t.given.grenade;
  total.given.sentry += t.given.sentry;
  t.guns.forEach((gun, i) => {
    const all = total.guns[i];
    all.lives += gun.lives;
    all.splats += gun.splats;
    all.alive += gun.alive;
    gun.bands.forEach((n, band) => (all.bands[band] += n));
  });
}
