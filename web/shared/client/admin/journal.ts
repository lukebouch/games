// A match journal is a file, possibly from an older version of a game. Keep the original lines,
// index the parts needed for navigation, and only unpack a page at a time for display.
import { mmss, plural } from '../../../kit/format.ts';
import type { Drawing, FrameRates } from '../../protocol.ts';

export type Line = Record<string, unknown>;
export const record = (value: unknown): value is Line => !!value && typeof value === 'object' && !Array.isArray(value);
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const words = (v: unknown) => (typeof v === 'string' || number(v) ? String(v) : '');
const join = (...parts: string[]) => parts.filter(Boolean).join(' · ');
export const team = (n: unknown) => (n === 0 ? 'Red' : n === 1 ? 'Blue' : '');
export function score(line: Line) {
  const pair = array(line.score ?? line.teams);
  if (pair.length === 2 && pair.every(number)) return `Red ${pair[0]} · Blue ${pair[1]}`;
  if (number(line.delivered)) return `${line.delivered}${number(line.target) ? ' of ' + line.target : ''} delivered`;
  return '';
}

export function parseLine(raw: string): Line | undefined {
  try {
    const value: unknown = JSON.parse(raw);
    return record(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export type Row = { n: number; raw: string; kind: string; time?: number; elapsed: number; ids: number[] };
type Report = FrameRates & Drawing & { t: number };
export type Rates = { reports: Report[]; device?: Line; min: number; max: number; avg: number };

/** The mean of the reported averages. The file gives the time of receipt, not the exact sampling interval. */
export function frameRates(header: Line) {
  const all = new Map<number, Rates>();
  function of(id: number) {
    let rates = all.get(id);
    if (!rates) all.set(id, (rates = { reports: [], min: 0, max: 0, avg: 0 }));
    return rates;
  }
  for (const d of array(header.devices)) {
    if (record(d) && number(d.id)) of(d.id).device = d;
  }
  for (const r of array(header.fps)) {
    if (!record(r) || !number(r.id) || !number(r.t) || !number(r.min) || !number(r.avg) || !number(r.max)) continue;
    const f = of(r.id);
    f.reports.push({
      t: r.t,
      min: r.min,
      max: r.max,
      avg: r.avg,
      ...(number(r.ratio) && { ratio: r.ratio }),
      ...(r.level === 'Low' || r.level === 'Medium' || r.level === 'High' || r.level === 'Ultra'
        ? { level: r.level }
        : {}),
    });
    f.min = f.reports.length === 1 ? r.min : Math.min(f.min, r.min);
    f.max = Math.max(f.max, r.max);
    f.avg += r.avg;
  }
  for (const f of all.values()) {
    if (f.reports.length) f.avg = Math.round(f.avg / f.reports.length);
  }
  return all;
}

/** Follow the games' player references, not arbitrary numbers (a flag's owner is a team,
 * JailBreak's guards have their own ids, and the night manager really is player zero). */
export function people(line: Line, header: Line) {
  const ids = new Set<number>();
  const add = (v: unknown) => {
    if (number(v) && v !== 0) ids.add(v);
  };
  const mind = (m: Line) => {
    add(m.foe);
    add(m.prey);
    add(m.with);
    for (const id of array(m.after)) add(id);
    if (record(m.feel) && record(m.feel.chasing)) add(m.feel.chasing.id);
  };
  if (number(line.id)) ids.add(line.id);
  if (line.k !== 'hill' || !header.teams) add(line.by);
  add(line.on);
  add(line.winner);
  add(line.escaped);
  if (line.k === 'join' || line.k === 'catch') {
    add(line.from);
    add(line.took);
    add(line.gone);
  }
  if (line.k === 'remove') {
    add(line.to);
    add(line.robot);
  }
  if (line.k === 'wreck') add(line.of);
  if (line.k === 'mind') {
    mind(line);
    if (line.doing === 'chase') add(line.about);
  }
  for (const m of [line.byMind, line.onMind]) {
    if (record(m)) {
      mind(m);
      if (record(m.mind)) mind(m.mind);
    }
  }
  for (const id of array(line.ids)) add(id);
  for (const group of [line.players, line.raccoons, line.inmates, line.devices, line.fps]) {
    for (const p of array(group)) add(record(p) ? p.id : p);
  }
  for (const group of [line.bombs, line.nades, line.sentries, line.flags]) {
    for (const p of array(group)) {
      if (record(p)) add(p.by);
    }
  }
  for (const p of array(line.cops)) {
    if (record(p)) add(p.chasing);
  }
  if (record(line.guard) && number(line.guard.id)) ids.add(line.guard.id);
  if (
    record(header.guard) &&
    number(header.guard.id) &&
    ['grab', 'caught', 'fooled', 'lights', 'at', 'manager', 'mind'].includes(words(line.k))
  )
    ids.add(header.guard.id);
  return [...ids];
}

export type JournalIndex = {
  rows: Row[];
  kinds: Map<string, number>;
  names: Map<number, string>;
  players: Map<number, Line>;
  header: Line;
  start?: Row;
  finish?: Row;
  end: Line;
  full?: Row;
  duration: number;
  rates: Map<number, Rates>;
};

/** Yield between batches so a long match can open without blocking input, or be abandoned partway through. */
export function* scanJournal(text: string): Generator<number, JournalIndex> {
  const rows: Row[] = [];
  const kinds = new Map<string, number>();
  const names = new Map<number, string>();
  const players = new Map<number, Line>();
  let header: Line = {};
  let actors: Line = {};
  let start: Row | undefined;
  let finish: Row | undefined;
  let end: Line = {};
  let full: Row | undefined;
  let duration = 0;
  const remember = (p: unknown, role?: string) => {
    if (!record(p) || !number(p.id)) return;
    if (typeof p.name === 'string' && p.name.trim()) names.set(p.id, p.name);
    players.set(p.id, { ...players.get(p.id), ...p, ...(role && { role }) });
  };
  for (let at = 0; at < text.length;) {
    const next = text.indexOf('\n', at);
    const raw = text.slice(at, next < 0 ? text.length : next).replace(/\r$/, '');
    at = next < 0 ? text.length : next + 1;
    const line = parseLine(raw);
    const kind = line ? words(line.k) || 'Unknown' : 'Malformed';
    const time = number(line?.t) ? line.t : undefined;
    if (time !== undefined) duration = Math.max(duration, time);
    if (line && kind === 'match' && !start) actors = header = line;
    const ids = line ? people(line, actors) : [];
    const row = { n: rows.length + 1, raw, kind, time, elapsed: duration, ids };
    rows.push(row);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    if (line) {
      if (kind === 'match') start ??= row;
      // An absent guard still owns the seat. Removing them hands it to the manager for good.
      if (kind === 'remove' && record(actors.guard) && line.id === actors.guard.id && number(line.id)) {
        const guard = { id: 0, name: 'The night manager', robot: true };
        actors = { ...actors, guard };
        remember(guard, 'Guard');
      }
      if (kind === 'full') full = row;
      if (kind === 'end' || kind === 'stopped') {
        end = line;
        finish = row;
      }
      if (kind === 'match' || kind === 'end') {
        for (const p of array(line.players)) remember(p);
        remember(line.guard, 'Guard');
        for (const p of array(line.raccoons)) remember(p, 'Raccoon');
      } else if (number(line.id) && (typeof line.name === 'string' || kind === 'remove')) remember(line);
      for (const id of ids) {
        if (!names.has(id)) names.set(id, id < 0 ? `Robot #${id}` : `Player #${id}`);
      }
    }
    if (rows.length % 1000 === 0) yield rows.length;
  }
  return { rows, kinds, names, players, header, start, finish, end, full, duration, rates: frameRates(header) };
}

export type Filter = { kind: string; player?: number; search: string; events: boolean };
export function matching(log: JournalIndex, { kind, player, search, events }: Filter) {
  const q = search.trim();
  if (!kind && player === undefined && !q && !events) return log.rows;
  // Match literal text without allocating a lowercase copy of every line on every search.
  const literal = new RegExp(q.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'iu');
  const named = new Set<number>();
  if (q) {
    for (const [id, name] of log.names) {
      if (literal.test(name)) named.add(id);
    }
  }
  return log.rows.filter(
    row =>
      (!kind || row.kind === kind) &&
      (!events || (row.kind !== 'at' && row.kind !== 'mind')) &&
      (player === undefined || row.ids.includes(player)) &&
      (!q || literal.test(row.raw) || (named.size && row.ids.some(id => named.has(id)))),
  );
}

/** The first matching line at or after this time, or the last available line. */
export function atTime(rows: Row[], seconds: number) {
  let lo = 0;
  let hi = rows.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].elapsed < seconds) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function linked(log: JournalIndex, url: URL) {
  const match = /^#line-(\d+)$/.exec(url.hash);
  const row = match ? log.rows[Number(match[1]) - 1] : undefined;
  const value = url.searchParams.get('player');
  const id = value && /^-?\d+$/.test(value) ? Number(value) : undefined;
  const player = id !== undefined && log.names.has(id) && (!row || row.ids.includes(id)) ? id : undefined;
  return { row, player };
}

/** A short account for both the live feed and the saved timeline. Keep names and all log data as text. */
export function describeLine(line: Line, names: Map<number, string>): string {
  const who = (id: unknown) => (number(id) ? names.get(id) || (id < 0 ? `Robot #${id}` : `Player #${id}`) : 'Someone');
  const p = (number(line.id) && words(line.name)) || who(line.id);
  const by = who(line.by);
  const on = who(line.on);
  const weapon = words(line.with) ? ' with ' + words(line.with) : '';
  const pieces = number(line.n) ? plural(line.n, 'piece') : 'laundry';
  switch (line.k) {
    case 'match':
      return join('Match settings and players', words(line.map || line.museum), words(line.mode));
    case 'go':
      return 'Play began';
    case 'phase':
      return line.name === 'play'
        ? 'Play began'
        : line.name === 'over'
          ? 'Time ran out'
          : join('Phase changed', words(line.name));
    case 'join': {
      const from = line.gone ?? line.from ?? line.took;
      return `${p} joined` + (number(from) ? `, taking ${who(from)}’s seat` : '');
    }
    case 'leave':
      return `${p} lost connection`;
    case 'remove':
      return (
        `${p} left the match` + (number(line.to ?? line.robot) ? ` · ${who(line.to ?? line.robot)} took over` : '')
      );
    case 'robot':
      return `${p} joined to balance the teams`;
    case 'gone':
      return `${p} left to balance the teams`;
    case 'at': {
      const players = array(line.players ?? line.inmates ?? line.raccoons).length;
      return join(
        'Positions',
        players ? plural(players, line.raccoons ? 'raccoon' : line.inmates ? 'inmate' : 'player') : '',
        score(line),
        words(line.phase),
        number(line.left) ? mmss(line.left) + ' left' : '',
      );
    }
    case 'mind': {
      const target = line.foe ?? line.prey ?? (line.doing === 'chase' ? line.about : undefined);
      const targets = number(target) ? who(target) : array(line.after).map(who).join(', ');
      return join(
        number(line.id) ? p : 'Night manager',
        [words(line.doing) || words(line.goal) || 'New plan', targets].filter(Boolean).join(' '),
        words(line.plan),
        line.role === 'escort' ? 'escort ' + who(line.with) : words(line.role),
        words(line.errand),
      );
    }
    case 'end':
      return words(line.result) || (number(line.escaped) ? who(line.escaped) + ' escaped' : 'Match finished');
    case 'stopped':
      return 'The match ended early';
    case 'full':
      return number(line.dropped)
        ? `Log full · ${line.dropped.toLocaleString()} ${line.dropped === 1 ? 'line' : 'lines'} omitted`
        : 'Log full';
    case 'hit':
      return number(line.guard)
        ? `${by} hit guard #${line.guard}${weapon} · ${words(line.hp)} health left`
        : `${by} hit ${on}${weapon}` + (line.safe ? ' · didn’t count' : '');
    case 'out': {
      if (line.with === 'ring' || line.with === 'sea') return `${on} went out in the ${line.with}`;
      const action = number(line.lives) ? 'hit' : 'splatted';
      return join(
        `${by} ${action} ${line.by === line.on ? 'themselves' : on}${weapon}`,
        number(line.far) ? `${line.far} m` : '',
        number(line.lives) ? plural(line.lives, 'life', 'lives') + ' left' : '',
      );
    }
    case 'back':
      return join(`${p} returned`, words(line.gun));
    case 'toss':
      return `${by} threw a grenade`;
    case 'boom':
      return number(line.bricks) ? `${by}’s bomb broke ${plural(line.bricks, 'brick')}` : `${by}’s grenade exploded`;
    case 'placed':
      return `${by} placed a sentry`;
    case 'wreck':
      return `${by} destroyed ${who(line.of)}’s sentry`;
    case 'flag': {
      const flag = `${team(line.of)}’s flag`;
      if (line.did === 'home') return flag + ' went home';
      return `${by} ${line.did === 'take' ? 'took' : line.did === 'score' ? 'scored with' : 'dropped'} ${flag}`;
    }
    case 'hill':
      return `${line.teams || line.by === 0 ? team(line.by) : by} took the hill`;
    case 'rank':
      return `${by} set ${p}’s rank to ${words(line.rank)}`;
    case 'drop':
      return `${by} dropped a bomb`;
    case 'lob':
      return `${by} lobbed a bomb`;
    case 'shot':
      return `${by} fired a shot`;
    case 'life':
      return join(p, words(line.life));
    case 'over':
      return join(
        line.winner === 0 ? 'No winner' : who(line.winner) + ' won',
        line.why === 'time' ? 'Time ran out' : 'Last standing',
      );
    case 'take':
      return `${p} took laundry off peg ${words(line.peg)}`;
    case 'catch':
      return `${p} caught laundry` + (number(line.from) ? ` from ${who(line.from)}` : '');
    case 'cut':
      return `${by} cut ${on}’s line · ${pieces} fell`;
    case 'crash':
      return `${p} crashed and lost ${pieces}`;
    case 'bank':
      return `${p} delivered ${pieces} · ${words(line.score)} total`;
    case 'touch':
      return `${p} skimmed the ${line.on === 'splash' ? 'sea' : 'ground'}`;
    case 'warn':
      return 'The hoop is about to move';
    case 'hoop':
      return 'The hoop moved to spot ' + words(line.at);
    case 'has':
      return join(p + ' changed inventory', record(line.items) ? Object.keys(line.items).join(', ') : '');
    case 'harvest':
      return `${p} harvested a crop`;
    case 'mined':
      return `${p} mined ${words(line.ore)}`;
    case 'smelt':
    case 'deal':
      return join(p, line.ok === false ? 'Refused' : '', words(line.text));
    case 'slam':
      return `Guard #${words(line.guard)} swung`;
    case 'hurt':
      return `${p} lost ${words(line.n)} health · ${words(line.hp)} left`;
    case 'dead':
      return join(p + ' was knocked out', words(line.room));
    case 'fell':
      return `${by} defeated ${line.warden ? 'the Warden' : 'guard #' + words(line.guard)}`;
    case 'boss':
      return 'The fight with the Warden began';
    case 'key':
      return `${p} got the escape key`;
    case 'spotted':
      return `Police spotted ${p}`;
    case 'lost':
      return 'Police lost the trail';
    case 'busted':
      return `Police caught ${p}`;
    case 'manager':
      return line.on ? 'The night manager took over' : 'The guard returned to duty';
    case 'grab':
      return 'The guard tried to grab a raccoon';
    case 'caught':
      return `The guard caught ${p} ${line.posed ? 'posing' : 'running'}`;
    case 'fooled':
      return 'The guard grabbed a ' + (line.decoy ? 'decoy' : 'real statue');
    case 'lights':
      return join('Lights on', words(line.name));
    case 'stole':
      return `${p} stole ${words(line.loot)}`;
    case 'delivered':
      return `${p} delivered ${words(line.loot)} · ${words(line.total)} total`;
    case 'alarm':
      return join('Alarm sounded', words(line.name));
    case 'ledger':
      return `${words(line.total)} exhibits missing`;
    case 'pose':
      return `${p} posed as a statue`;
    case 'hop':
      return `${p} got down` + (line.decoy ? ' and left a decoy' : '');
    case 'freed':
      return `${by} freed ${array(line.ids).map(who).join(', ')}`;
    case 'rattle':
      return `${p} rattled the bars`;
    case 'bail':
      return `${p} used a free pass`;
    case 'won':
      return number(line.id)
        ? `${p} escaped`
        : join(line.winner === 'guard' ? 'Guard won' : 'Raccoons won', words(line.why));
    default:
      return join(
        number(line.id) ? p : number(line.by) ? by : '',
        words(line.text) || words(line.result) || words(line.k) || 'Other data',
        number(line.on) ? on : '',
      );
  }
}
