// What `npm run load-test` is asked to do, checked before anything starts.
import { parseArgs } from 'node:util';
import { allowed, cleanSettings, seatsFor, defaultsOf, type GameInfo, type Settings } from '../../shared/protocol.ts';
import { LIMITS } from '../../shared/server/limits.ts';
import { MOST_WORKERS } from '../../shared/server/pool.ts';

/**
 * Seconds between each time one player in a room leaves for good and someone new takes their place, and between each
 * time
 * one's connection drops and they come back. 0 is never. With `together`, everyone everywhere drops at the same moment.
 */
export type Scenario = { leave: number; reconnect: number; together?: true };
export const SCENARIOS: Record<string, Scenario> = {
  steady: { leave: 0, reconnect: 0 },
  churn: { leave: 30, reconnect: 20 },
  storm: { leave: 0, reconnect: 20, together: true },
};
/** Seconds someone is away for, whether they come back or someone else does. */
export const AWAY = 2;
/**
 * What one run on one machine may be asked for. Rooms and connections are within the server's own limits, with some to
 * spare.
 */
export const MOST = {
  rooms: 200,
  clients: LIMITS.connections - 20,
  duration: 600,
  ramp: 300,
  warmup: 120,
  workers: 16,
  runs: 24,
};

export type Run = {
  game: string;
  rooms: number;
  players: number;
  set: Settings;
  /** Seconds. */
  duration: number;
  ramp: number;
  warmup: number;
  scenario: string;
  leave: number;
  reconnect: number;
  together: boolean;
  seed: number;
  /** Threads of the server that run its rooms (ROOM_WORKERS). 0 is the one with the connections. */
  threads: number;
  /** Threads that play the clients. 0 picks. */
  workers: number;
};
export type Options = { runs: Run[]; out: string; keepGoing: boolean; check: boolean };

export const HELP = `Plays real matches over real WebSockets against a server of its own on this computer, and says how that server held up.

  npm run load-test -- --game paintball --rooms 10 --players 6

  --game        which, or several with commas, or all (paintball)
  --rooms       rooms at once, or several with commas for a sweep, fewest first (10)
  --players     people in each room; robots are extra (6)
  --duration    seconds measured (60, at most ${MOST.duration})
  --ramp        seconds over which rooms open (10)
  --warmup      seconds played after the last room starts, before measuring (10)
  --scenario    ${Object.keys(SCENARIOS).join(', ')} (steady)
  --leave       seconds between leavers in each room, each replaced; 0 for none
  --reconnect   seconds between dropped connections in each room; 0 for none
  --set         a game setting, as key=value, as often as you like: --set map=3 --set fill=3
  --seed        for what players do and when they leave (1)
  --room-workers  threads the server runs rooms on (its ROOM_WORKERS), or several with commas to compare; 0 for
                its one (0)
  --workers     threads that play the clients (picked by how many there are)
  --out         where the results go, as JSON (logs/load-test/<time>.json)
  --keep-going  carry on with a sweep after a run that isn't healthy
  --check       exit with 1 unless every run is healthy

See docs/load-testing.md for how to read the results.`;

/** Something wrong with how it was asked, to say without a stack. */
export class Usage extends Error {}

function whole(name: string, text: string, min: number, max: number) {
  const n = Number(text);
  if (!text.trim() || !Number.isInteger(n) || n < min || n > max)
    throw new Usage(`--${name} takes whole numbers from ${min} to ${max}, not "${text}".`);
  return n;
}

/** Null asks for help. */
export function parse(args: string[], games: GameInfo[], now = new Date()): Options | null {
  const text = { type: 'string' } as const;
  const flag = { type: 'boolean', default: false } as const;
  let v;
  try {
    v = parseArgs({
      args,
      options: {
        game: { ...text, default: 'paintball' },
        rooms: { ...text, default: '10' },
        players: { ...text, default: '6' },
        duration: { ...text, default: '60' },
        ramp: { ...text, default: '10' },
        warmup: { ...text, default: '10' },
        scenario: { ...text, default: 'steady' },
        leave: text,
        reconnect: text,
        set: { ...text, multiple: true, default: [] as string[] },
        seed: { ...text, default: '1' },
        'room-workers': { ...text, default: '0' },
        workers: { ...text, default: '0' },
        out: text,
        'keep-going': flag,
        check: flag,
        help: flag,
      },
    }).values;
  } catch (e) {
    throw new Usage((e as Error).message);
  }
  if (v.help) return null;

  const names = v.game === 'all' ? games.map(g => g.id) : [...new Set(v.game.split(','))];
  const chosen = names.map(
    n =>
      games.find(g => g.id === n) ??
      (() => {
        throw new Usage(`There is no game "${n}". There are ${games.map(g => g.id).join(', ')}.`);
      })(),
  );
  const rooms = [...new Set(v.rooms.split(',').map(r => whole('rooms', r, 1, MOST.rooms)))].sort((a, b) => a - b);
  const threads = [...new Set(v['room-workers'].split(',').map(n => whole('room-workers', n, 0, MOST_WORKERS)))];
  const players = whole('players', v.players, 1, 24);
  if (!Object.hasOwn(SCENARIOS, v.scenario))
    throw new Usage(`There is no scenario "${v.scenario}". There are ${Object.keys(SCENARIOS).join(', ')}.`);
  const scenario = SCENARIOS[v.scenario];
  const every = (name: 'leave' | 'reconnect') => {
    const n = v[name] === undefined ? scenario[name] : whole(name, v[name], 0, 3600);
    // Whoever is away has to be back first.
    if (n && n < AWAY * 2) throw new Usage(`--${name} is 0, or at least ${AWAY * 2} seconds.`);
    return n;
  };
  const set = v.set.map(s => {
    const [key, value] = s.split('=');
    return { key, value: value?.trim() ? Number(value) : NaN };
  });
  for (const { key, value } of set) {
    if (!chosen.some(g => allowed(g.settings, key, value))) {
      const options = chosen.flatMap(g =>
        Object.hasOwn(g.settings, key) ? g.settings[key].options.map(([n, t]) => `${n} (${t})`) : [],
      );
      throw new Usage(
        options.length
          ? `--set ${key} takes ${options.join(', ')}.`
          : `No game chosen has a setting "${key}". There are ${[...new Set(chosen.flatMap(g => Object.keys(g.settings)))].join(', ')}.`,
      );
    }
  }

  const sizes = threads.flatMap(n => rooms.map(r => [n, r]));
  const runs = chosen.flatMap(g =>
    sizes.map(([n, r]): Run => {
      // A setting that only some of the games have is left out of the others.
      const own = Object.fromEntries(set.filter(s => allowed(g.settings, s.key, s.value)).map(s => [s.key, s.value]));
      if (Object.keys(cleanSettings(g.settings, own)).length !== Object.keys(own).length)
        throw new Usage(`Those settings cannot be used together in ${g.name}.`);
      const seats = seatsFor(g, { ...defaultsOf(g.settings), ...own });
      if (players < g.players[0] || players > seats)
        throw new Usage(`${g.name} takes ${g.players[0]} to ${seats} players with these settings, not ${players}.`);
      if (r * players > MOST.clients)
        throw new Usage(
          `${r} rooms of ${players} is ${r * players} connections. The most is ${MOST.clients}, as the server takes ${LIMITS.connections}.`,
        );
      return {
        game: g.id,
        rooms: r,
        players,
        set: own,
        duration: whole('duration', v.duration, 5, MOST.duration),
        ramp: whole('ramp', v.ramp, 0, MOST.ramp),
        warmup: whole('warmup', v.warmup, 0, MOST.warmup),
        scenario: v.scenario,
        leave: every('leave'),
        reconnect: every('reconnect'),
        together: !!scenario.together,
        seed: whole('seed', v.seed, 0, 2 ** 31 - 1),
        threads: n,
        workers: whole('workers', v.workers, 0, MOST.workers),
      };
    }),
  );
  if (runs.length > MOST.runs) throw new Usage(`That is ${runs.length} runs. The most at once is ${MOST.runs}.`);
  return {
    runs,
    out: v.out ?? `logs/load-test/${now.toISOString().replace(/[:.]/g, '-')}.json`,
    keepGoing: v['keep-going'],
    check: v.check,
  };
}
/** The command that does one of a sweep's runs again. */
export const commandOf = (r: Run) =>
  [
    'npm run load-test --',
    `--game ${r.game} --rooms ${r.rooms} --players ${r.players} --duration ${r.duration} --ramp ${r.ramp} --warmup ${r.warmup}`,
    `--scenario ${r.scenario} --leave ${r.leave} --reconnect ${r.reconnect} --seed ${r.seed}`,
    ...(r.threads ? [`--room-workers ${r.threads}`] : []),
    ...(r.workers ? [`--workers ${r.workers}`] : []),
    ...Object.entries(r.set).map(([k, n]) => `--set ${k}=${n}`),
  ].join(' ');
