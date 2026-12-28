// Plays whole matches of robots and prints how they went, to tune the numbers in rules.ts:
//   node games/paintball/sim.ts [matches] [maps] [modes] [crowd] [skill] [guns] [day|night]
// maps: all, small, large, or a list such as 0,8 or old,alpine. modes: all, or a list such as
// battle,ffa,hill,king,flag,elimination,last,attack or 0,2.
// crowd: few, normal, lots, or how many play. skill: 0 to 2. guns: own (each robot's choice), one gun for all (pistol),
// or one side's against the other's (pistol-rifle), which swap sides every other match and, without teams, are dealt out
// alternately.
// Matches are by day unless night is asked for.
// Every match of a map and mode has its own seed, so a run is the same every time. Learning a map happens once, before
// its first match. Maps are played three at a time.
import { canPlay, GUNS, MAP_NAMES, MODE_NAMES } from './rules.ts';
import { worldOf } from './maps/index.ts';
import { guideOf } from '../../engine/nav.ts';
import { isLarge } from '../../engine/world.ts';
import { USAGE, optionsOf } from './sim/options.ts';
import { handOver, isPart, playApart } from './sim/apart.ts';
import { report, reportAll } from './sim/report.ts';
import { add, tally } from './sim/tally.ts';
import { Watch } from './sim/watch.ts';

const options = optionsOf(process.argv.slice(2)) ?? explain();
const { runs, maps, modes, crowd, skill, isNight, guns } = options;

// Robots look for ways for at most a millisecond a tick. That is wall-clock time, which would make no two runs alike,
// so here the clock stands still and only their own count of steps a tick stops them. Our own timing uses the real one.
const now = performance.now.bind(performance);
Object.defineProperty(performance, 'now', { value: () => 0, configurable: true, writable: true });

function explain(): never {
  console.log(USAGE);
  process.exit(1);
}
/** Learns a map, and says so. */
function learn(map: number) {
  const from = now();
  const world = worldOf(map);
  guideOf(world, Infinity);
  const seconds = ((now() - from) / 1000).toFixed(1);
  const far = world.spawns.map(s => Math.hypot(s.x - world.zone.x, s.z - world.zone.z));
  const spawns = `${Math.round(Math.min(...far))} to ${Math.round(Math.max(...far))} m from the hill`;
  const name = `${MAP_NAMES[map]}${isLarge(world) ? ' (large)' : ''}`;
  console.log(`\n== ${name}: learnt in ${seconds} s; spawns ${spawns} as the crow flies`);
}

const armed = guns ? guns.map(g => GUNS[g].name).join(' against ') : 'their own';
const level = ['easy', 'normal', 'hard'][skill];
if (!isPart)
  console.log(`${runs} matches each, ${crowd} crowd, ${level} robots, guns: ${armed}${isNight ? ', at night' : ''}`);
const total = tally();
function playMap(map: number) {
  learn(map);
  for (const mode of modes) {
    if (!canPlay(map, mode)) continue;
    const t = tally();
    for (let run = 0; run < runs; run++) {
      const watch = new Watch(options, map, mode, run, t);
      const from = now();
      while (!watch.isOver) watch.tick();
      watch.finish();
      t.ms += now() - from;
    }
    report(`${MAP_NAMES[map]}, ${MODE_NAMES[mode]}`, t, mode, guns);
    add(total, t);
  }
}
if (maps.length === 1) playMap(maps[0]);
else await playApart(maps, t => add(total, t));
if (isPart) handOver(total);
else if (maps.length * modes.length > 1) reportAll(total);
