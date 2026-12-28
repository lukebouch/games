// Which map and mode come next: a map for whoever asks to be surprised, and a room that never stops playing.
import { isLarge } from '../../engine/world.ts';
import { shuffle } from '../../kit/math.ts';
import { MAPS } from './maps/index.ts';
import {
  CAPTURE_FLAG,
  CAPTURE_HILL,
  canPlay,
  defaults,
  LARGE,
  MAP_NAMES,
  mostFor,
  SEATS,
  SETTINGS,
  TEAM_BATTLE,
  type Settings,
} from './rules.ts';

/**
 * A map for "Surprise me": any that fits everyone. Without robots, a large map only when nothing else fits, as it would
 * be empty.
 */
export function surprise(s: Settings, people: number, rnd: () => number): number {
  const fits = MAPS.map((m, i) => ({ i, large: isLarge(m.level) })).filter(
    m => canPlay(m.i, s.mode) && people <= mostFor(SEATS[m.i], s.mode),
  );
  const small = fits.filter(m => !m.large);
  const some = s.fill || !small.length ? fits : small;
  return some[Math.floor(rnd() * some.length)].i;
}

/** Draws every option once before reshuffling, without repeating at the boundary. */
function rotation(choices: number[], rnd: () => number) {
  let deck: number[] = [];
  let last: number;
  return () => {
    if (!deck.length) {
      deck = shuffle(choices, rnd);
      if (deck.at(-1) === last) deck.unshift(deck.pop()!);
    }
    return (last = deck.pop()!);
  };
}
/** One match after another, for the public room. */
export function playlist(rnd = Math.random) {
  const map = rotation(
    MAP_NAMES.map((_, i) => i).filter(i => !LARGE.includes(i) && canPlay(i, TEAM_BATTLE)),
    rnd,
  );
  const mode = rotation([TEAM_BATTLE, CAPTURE_HILL, CAPTURE_FLAG], rnd);
  return {
    capacity: 8,
    next() {
      const settings = {
        ...defaults(),
        map: map(),
        mode: mode(),
        teams: 1,
        together: 0,
        minutes: 5,
        time: 0,
        skill: 1,
        elytra: 0,
      };
      const label = SETTINGS.mode.options.find(([value]) => value === settings.mode)![1];
      return { settings, label: `${label} · ${MAP_NAMES[settings.map]}` };
    },
  };
}
