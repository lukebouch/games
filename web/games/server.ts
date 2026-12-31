import type { ServerGame } from '../shared/server/match.ts';

/** A line for each game. */
export const games: ServerGame[] = [
  (await import('./paintball/match.ts')).paintball,
  (await import('./splashdown/match.ts')).splashdown,
  (await import('./moving-day/match.ts')).movingDay,
  (await import('./boom-party/match.ts')).boomParty,
  (await import('./hung-out-to-dry/match.ts')).hungOutToDry,
  (await import('./night-shift/match.ts')).nightShift,
  (await import('./jailbreak/match.ts')).jailbreak,
  (await import('./moon-market/match.ts')).moonMarket,
  (await import('./doodle-dash/match.ts')).doodleDash,
  (await import('./tanks-rebirth/match.ts')).tanksRebirth,
  (await import('./button-bonk/match.ts')).buttonBonk,
];
