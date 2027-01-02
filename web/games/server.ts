import type { ServerGame } from '../shared/server/match.ts';

/** A line for each game. */
export const games: ServerGame[] = [
  (await import('./paintball/match.ts')).paintball,
  (await import('./splashdown/match.ts')).splashdown,
  (await import('./putter-cove/match.ts')).putterCove,
  (await import('./moving-day/match.ts')).movingDay,
  (await import('./boom-party/match.ts')).boomParty,
  (await import('./signal-cabin/match.ts')).signalCabin,
  (await import('./hung-out-to-dry/match.ts')).hungOutToDry,
  (await import('./night-shift/match.ts')).nightShift,
  (await import('./rapid-rescue/match.ts')).rapidRescue,
  (await import('./jailbreak/match.ts')).jailbreak,
  (await import('./moon-market/match.ts')).moonMarket,
  (await import('./doodle-dash/match.ts')).doodleDash,
  (await import('./tanks-rebirth/match.ts')).tanksRebirth,
  (await import('./button-bonk/match.ts')).buttonBonk,
  (await import('./last-wizard-standing/match.ts')).lastWizardStanding,
];
