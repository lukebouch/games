// What the simulation is asked to play, as read from its command line. See ../sim.ts.
import { GUNS, LARGE, MAP_NAMES, type Gun } from '../rules.ts';
import { MAPS } from '../maps/index.ts';

export const USAGE = 'usage: node games/paintball/sim.ts [matches] [maps] [modes] [crowd] [skill] [guns] [day|night]';

export type Options = {
  runs: number;
  maps: number[];
  modes: number[];
  /** Few, normal, lots, or how many play. */
  crowd: string;
  skill: number;
  isNight: boolean;
  /** One gun for all, one for each side, or null for each robot's own choice. */
  guns: Gun[] | null;
};

/** By their numbers in the rules. Exploring, the one without a name, is no match. */
const MODES = ['battle', 'ffa', 'hill', 'king', 'flag', 'elimination', 'last', '', 'attack'];
const PLAYED = MODES.map((_, i) => i).filter(i => MODES[i]);

const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
/** Which one of `names` starts like that, or -1. */
const starting = (names: readonly string[], s: string) => names.findIndex(n => letters(n).startsWith(letters(s)));
/** Reads a list such as 0,8 or old,alpine. */
const listed = (names: readonly string[], s: string) =>
  s.split(',').map(word => (/^\d+$/.test(word) ? +word : starting(names, word)));

function mapsOf(s: string): number[] {
  const all = MAPS.map((_, i) => i);
  if (s === 'all') return all;
  if (s === 'small') return all.filter(i => !LARGE.includes(i));
  if (s === 'large') return [...LARGE];
  return listed(MAP_NAMES, s);
}
function gunOf(s: string): Gun {
  const gun = starting(
    GUNS.map(g => g.name),
    s,
  );
  if (gun < 0) throw new Error(`no gun ${s}`);
  return gun as Gun;
}

/** Null if they make no sense. */
export function optionsOf(args: string[]): Options | null {
  // Anything left out or given as `-` is as usual.
  const arg = (i: number, usual: string) => ((args[i] ?? '-') === '-' ? usual : args[i].toLowerCase());
  const runs = Number(arg(0, '2'));
  const maps = mapsOf(arg(1, 'all'));
  const modes = arg(2, 'all') === 'all' ? PLAYED : listed(MODES, arg(2, 'all'));
  const skill = Number(arg(4, '1'));
  const guns = arg(5, 'own');
  const options = {
    runs,
    maps,
    modes,
    crowd: arg(3, 'normal'),
    skill,
    isNight: arg(6, 'day') === 'night',
    guns: guns === 'own' ? null : guns.split('-').map(gunOf),
  };
  const makesSense = runs && maps.every(i => MAPS[i]) && modes.every(i => MODES[i]) && skill >= 0 && skill <= 2;
  return makesSense ? options : null;
}
