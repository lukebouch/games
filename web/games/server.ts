import type { ServerGame } from '../shared/server/match.ts';

/** A line for each game. */
export const games: ServerGame[] = [
  (await import('./boom-party/match.ts')).boomParty,
  (await import('./paintball/match.ts')).paintball,
  (await import('./splashdown/match.ts')).splashdown,
  (await import('./night-shift/match.ts')).nightShift,
  (await import('./dead-weight/match.ts')).deadWeight,
  (await import('./pecking-order/match.ts')).peckingOrder,
  (await import('./divot-derby/match.ts')).divotDerby,
  (await import('./repo-derby/match.ts')).repoDerby,
  (await import('./crumple-zone/match.ts')).crumpleZone,
  (await import('./hung-out-to-dry/match.ts')).hungOutToDry,
  (await import('./jailbreak/match.ts')).jailbreak,
  (await import('./iron-tide/match.ts')).ironTide,
];
