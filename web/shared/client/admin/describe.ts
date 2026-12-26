// A short account of a journal's line, for both the live feed and the saved timeline. Names and all log data stay text.
import { mmss, plural } from '../../../kit/format.ts';
import { array, number, record, words, type Line } from './fields.ts';

const join = (...parts: string[]) => parts.filter(Boolean).join(' · ');
export function team(n: unknown) {
  if (n === 0) return 'Red';
  return n === 1 ? 'Blue' : '';
}
export const nameless = (id: number) => (id < 0 ? `Robot #${id}` : `Player #${id}`);

export function score(line: Line) {
  const pair = array(line.score ?? line.teams);
  if (pair.length === 2 && pair.every(number)) return `Red ${pair[0]} · Blue ${pair[1]}`;
  if (number(line.delivered)) return `${line.delivered}${number(line.target) ? ' of ' + line.target : ''} delivered`;
  return '';
}

/** Who and what a line is about, in words. */
class Said {
  private line: Line;
  private names: Map<number, string>;
  constructor(line: Line, names: Map<number, string>) {
    this.line = line;
    this.names = names;
  }
  readonly who = (id: unknown) => (number(id) ? this.names.get(id) || nameless(id) : 'Someone');
  /** Whoever it is about. */
  get player() {
    const { id, name } = this.line;
    return (number(id) && words(name)) || this.who(id);
  }
  /** Whoever did it, and to whom. */
  get by() {
    return this.who(this.line.by);
  }
  get on() {
    return this.who(this.line.on);
  }
  get weapon() {
    const weapon = words(this.line.with);
    return weapon && ` with ${weapon}`;
  }
  get pieces() {
    return number(this.line.n) ? plural(this.line.n, 'piece') : 'laundry';
  }
}
type Describe = (line: Line, said: Said) => string;

function phase(line: Line) {
  if (line.name === 'play') return 'Play began';
  if (line.name === 'over') return 'Time ran out';
  return join('Phase changed', words(line.name));
}

function joined(line: Line, { player, who }: Said) {
  const from = line.gone ?? line.from ?? line.took;
  return `${player} joined` + (number(from) ? `, taking ${who(from)}’s seat` : '');
}

function removed(line: Line, { player, who }: Said) {
  const heir = line.to ?? line.robot;
  return `${player} left the match` + (number(heir) ? ` · ${who(heir)} took over` : '');
}

function positions(line: Line) {
  const players = array(line.players ?? line.inmates ?? line.raccoons).length;
  const others = line.inmates ? 'inmate' : 'player';
  return join(
    'Positions',
    players ? plural(players, line.raccoons ? 'raccoon' : others) : '',
    score(line),
    words(line.phase),
    number(line.left) ? mmss(line.left) + ' left' : '',
  );
}

/** What a robot has decided. */
function plan(line: Line, { player, who }: Said) {
  const target = line.foe ?? line.prey ?? (line.doing === 'chase' ? line.about : undefined);
  const targets = number(target) ? who(target) : array(line.after).map(who).join(', ');
  return join(
    number(line.id) ? player : 'Night manager',
    [words(line.doing) || words(line.goal) || 'New plan', targets].filter(Boolean).join(' '),
    words(line.plan),
    line.role === 'escort' ? 'escort ' + who(line.with) : words(line.role),
    words(line.errand),
  );
}

function full({ dropped }: Line) {
  if (!number(dropped)) return 'Log full';
  return `Log full · ${dropped.toLocaleString()} ${dropped === 1 ? 'line' : 'lines'} omitted`;
}

function hit(line: Line, { by, on, weapon }: Said) {
  if (number(line.guard)) return `${by} hit guard #${line.guard}${weapon} · ${words(line.hp)} health left`;
  return `${by} hit ${on}${weapon}` + (line.safe ? ' · didn’t count' : '');
}

function out(line: Line, { by, on, weapon }: Said) {
  if (line.with === 'ring' || line.with === 'sea') return `${on} went out in the ${line.with}`;
  const action = number(line.lives) ? 'hit' : 'splatted';
  return join(
    `${by} ${action} ${line.by === line.on ? 'themselves' : on}${weapon}`,
    number(line.far) ? `${line.far} m` : '',
    number(line.lives) ? plural(line.lives, 'life', 'lives') + ' left' : '',
  );
}

function flag(line: Line, { by }: Said) {
  const name = `${team(line.of)}’s flag`;
  if (line.did === 'home') return `${name} went home`;
  if (line.did === 'take') return `${by} took ${name}`;
  return `${by} ${line.did === 'score' ? 'scored with' : 'dropped'} ${name}`;
}

const over: Describe = (line, { who }) =>
  join(
    line.winner === 0 ? 'No winner' : who(line.winner) + ' won',
    line.why === 'time' ? 'Time ran out' : 'Last standing',
  );

function won(line: Line, { player }: Said) {
  if (number(line.id)) return `${player} escaped`;
  return join(line.winner === 'guard' ? 'Guard won' : 'Raccoons won', words(line.why));
}

const traded: Describe = (line, { player }) => join(player, line.ok === false ? 'Refused' : '', words(line.text));

/** A kind no game here has, or a line of none. */
function other(line: Line, { player, by, on }: Said) {
  const doer = number(line.by) ? by : '';
  return join(
    number(line.id) ? player : doer,
    words(line.text) || words(line.result) || words(line.k) || 'Other data',
    number(line.on) ? on : '',
  );
}

/** By the line's kind. */
const DESCRIBE: Record<string, Describe> = {
  // Any game.
  match: line => join('Match settings and players', words(line.map || line.museum), words(line.mode)),
  go: () => 'Play began',
  phase,
  join: joined,
  leave: (_, { player }) => `${player} lost connection`,
  remove: removed,
  robot: (_, { player }) => `${player} joined to balance the teams`,
  gone: (_, { player }) => `${player} left to balance the teams`,
  at: positions,
  mind: plan,
  end: (line, { who }) =>
    words(line.result) || (number(line.escaped) ? who(line.escaped) + ' escaped' : 'Match finished'),
  stopped: () => 'The match ended early',
  full,
  hit,
  out,

  // Paintball.
  back: (line, { player }) => join(`${player} returned`, words(line.gun)),
  toss: (_, { by }) => `${by} threw a grenade`,
  placed: (_, { by }) => `${by} placed a sentry`,
  wreck: (line, { by, who }) => `${by} destroyed ${who(line.of)}’s sentry`,
  flag,
  hill: (line, { by }) => `${line.teams || line.by === 0 ? team(line.by) : by} took the hill`,
  rank: (line, { by, player }) => `${by} set ${player}’s rank to ${words(line.rank)}`,

  // Boom Party. Paintball's grenades go boom too.
  boom: (line, { by }) =>
    number(line.bricks) ? `${by}’s bomb broke ${plural(line.bricks, 'brick')}` : `${by}’s grenade exploded`,
  drop: (_, { by }) => `${by} dropped a bomb`,
  lob: (_, { by }) => `${by} lobbed a bomb`,
  shot: (_, { by }) => `${by} fired a shot`,
  life: (line, { player }) => join(player, words(line.life)),
  over,

  // Hung Out to Dry.
  take: (line, { player }) => `${player} took laundry off peg ${words(line.peg)}`,
  catch: (line, { player, who }) => `${player} caught laundry` + (number(line.from) ? ` from ${who(line.from)}` : ''),
  cut: (_, { by, on, pieces }) => `${by} cut ${on}’s line · ${pieces} fell`,
  crash: (_, { player, pieces }) => `${player} crashed and lost ${pieces}`,
  bank: (line, { player, pieces }) => `${player} delivered ${pieces} · ${words(line.score)} total`,
  touch: (line, { player }) => `${player} skimmed the ${line.on === 'splash' ? 'sea' : 'ground'}`,
  warn: () => 'The hoop is about to move',
  hoop: line => 'The hoop moved to spot ' + words(line.at),

  // JailBreak.
  has: (line, { player }) =>
    join(player + ' changed inventory', record(line.items) ? Object.keys(line.items).join(', ') : ''),
  harvest: (_, { player }) => `${player} harvested a crop`,
  mined: (line, { player }) => `${player} mined ${words(line.ore)}`,
  smelt: traded,
  deal: traded,
  slam: line => `Guard #${words(line.guard)} swung`,
  hurt: (line, { player }) => `${player} lost ${words(line.n)} health · ${words(line.hp)} left`,
  dead: (line, { player }) => join(player + ' was knocked out', words(line.room)),
  fell: (line, { by }) => `${by} defeated ${line.warden ? 'the Warden' : 'guard #' + words(line.guard)}`,
  boss: () => 'The fight with the Warden began',
  key: (_, { player }) => `${player} got the escape key`,
  spotted: (_, { player }) => `Police spotted ${player}`,
  lost: () => 'Police lost the trail',
  busted: (_, { player }) => `Police caught ${player}`,

  // Night Shift.
  manager: line => (line.on ? 'The night manager took over' : 'The guard returned to duty'),
  grab: () => 'The guard tried to grab a raccoon',
  caught: (line, { player }) => `The guard caught ${player} ${line.posed ? 'posing' : 'running'}`,
  fooled: line => 'The guard grabbed a ' + (line.decoy ? 'decoy' : 'real statue'),
  lights: line => join('Lights on', words(line.name)),
  stole: (line, { player }) => `${player} stole ${words(line.loot)}`,
  delivered: (line, { player }) => `${player} delivered ${words(line.loot)} · ${words(line.total)} total`,
  alarm: line => join('Alarm sounded', words(line.name)),
  ledger: line => `${words(line.total)} exhibits missing`,
  pose: (_, { player }) => `${player} posed as a statue`,
  hop: (line, { player }) => `${player} got down` + (line.decoy ? ' and left a decoy' : ''),
  freed: (line, { by, who }) => `${by} freed ${array(line.ids).map(who).join(', ')}`,
  rattle: (_, { player }) => `${player} rattled the bars`,
  bail: (_, { player }) => `${player} used a free pass`,
  won,
};

export function describeLine(line: Line, names: Map<number, string>): string {
  const kind = typeof line.k === 'string' && Object.hasOwn(DESCRIBE, line.k) ? DESCRIBE[line.k] : other;
  return kind(line, new Said(line, names));
}
