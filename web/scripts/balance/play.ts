import { testMatch } from '../../kit/testing/match.ts';
import { cleanSettings, defaultsOf, optionsFor, seatsFor, type Settings } from '../../shared/protocol.ts';
import type { ServerGame } from '../../shared/server/match.ts';
import type { NightMatch } from '../../games/night-shift/match.ts';
import { robber } from '../../games/night-shift/robber.ts';

const games: Record<string, () => Promise<ServerGame>> = {
  'button-bonk': async () => (await import('../../games/button-bonk/match.ts')).buttonBonk,
  'moon-market': async () => (await import('../../games/moon-market/match.ts')).moonMarket,
  'moving-day': async () => (await import('../../games/moving-day/match.ts')).movingDay,
  'boom-party': async () => (await import('../../games/boom-party/match.ts')).boomParty,
  'hung-out-to-dry': async () => (await import('../../games/hung-out-to-dry/match.ts')).hungOutToDry,
  'night-shift': async () => (await import('../../games/night-shift/match.ts')).nightShift,
  jailbreak: async () => (await import('../../games/jailbreak/match.ts')).jailbreak,
  paintball: async () => (await import('../../games/paintball/match.ts')).paintball,
  splashdown: async () => (await import('../../games/splashdown/match.ts')).splashdown,
};
export const names = Object.keys(games);
export type Scenario = { game: string; seed: number; players: number; seconds: number; set: Settings };

export async function play({ game, seed, players, seconds, set }: Scenario) {
  const server = await games[game]();
  const info = server.info;
  const settings = { ...defaultsOf(info.settings), ...set };
  if (Object.keys(cleanSettings(info.settings, set)).length !== Object.keys(set).length)
    throw Error('Invalid setting for ' + game);
  if (players > seatsFor(info, settings)) throw Error('Too many players for ' + game);
  if (game === 'hung-out-to-dry' && settings.mode && players % 2) throw Error('Teams need an even roster');
  if (game === 'moon-market') settings.shoppers = players;
  else if (game === 'splashdown') {
    settings.fill = [0, 8, 18, 24].indexOf(players);
    if (settings.fill < 1) throw Error('Splashdown needs 8, 18 or 24 players');
  } else if ('robots' in settings) settings.robots = players;
  if (game === 'paintball' && settings.map < 0) {
    const maps = optionsFor(info.settings.map, settings).filter(
      ([map]) => map >= 0 && seatsFor(info, { ...settings, map }) >= players,
    );
    settings.map = maps[seed % maps.length][0];
  }
  const capacity = game === 'paintball' ? players : undefined;
  const t = testMatch(
    { ...server, start: ctx => server.start({ ...ctx, capacity }) },
    game === 'night-shift' ? players : 0,
    settings,
    { seed },
  );
  if (game === 'night-shift') {
    const m = t.m as NightMatch;
    t.leave(m.guard.id);
    const thieves = m.thieves.map(q => robber(q.id));
    t.until(() => {
      t.lucky(() => {
        for (const act of thieves) act(m);
      });
      return false;
    }, seconds);
  } else {
    t.run(seconds);
  }
  const journal = t.m.journal?.();
  if (!journal) throw Error('No journal');
  return { settings, secondsPlayed: +t.time.toFixed(2), result: t.m.result, journal };
}
