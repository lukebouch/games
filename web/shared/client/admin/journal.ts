// A match journal is a file, possibly from an older version of a game. Keep the original lines, index the parts needed
// for navigation, and only unpack a page at a time for display.
import type { Drawing, FrameRates } from '../../protocol.ts';
import { nameless } from './describe.ts';
import { array, number, parseLine, record, words, type Line } from './fields.ts';

export type Row = { n: number; raw: string; kind: string; time?: number; elapsed: number; ids: number[] };
type Report = FrameRates & Drawing & { t: number };
const LEVELS: readonly unknown[] = ['Low', 'Medium', 'High', 'Ultra'];
const isLevel = (v: unknown): v is Drawing['level'] => LEVELS.includes(v);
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
      ...(isLevel(r.level) && { level: r.level }),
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

// Where the games refer to a player, by the kind of the line, or in any line. Not just any number: a flag's owner is a
// team, JailBreak's guards have their own ids, and the night manager really is player zero.
const REFERS = ['on', 'winner', 'escaped'];
const REFERS_BY_KIND: Record<string, string[]> = {
  join: ['from', 'took', 'gone'],
  catch: ['from', 'took', 'gone'],
  remove: ['to', 'robot'],
  wreck: ['of'],
};
/** Lists of players, or of their ids. */
const PLAYER_LISTS = ['players', 'raccoons', 'inmates', 'devices', 'fps'];
/** Lists of things that are someone's. */
const OWNED_LISTS = ['bombs', 'nades', 'sentries', 'flags'];
/** What Night Shift's guard does, in lines that don't name them. */
const BY_GUARD = ['grab', 'caught', 'fooled', 'lights', 'at', 'manager', 'mind'];

/** The players a robot's plan is about. */
function inMind(mind: Line): unknown[] {
  const chasing = record(mind.feel) && record(mind.feel.chasing) ? mind.feel.chasing.id : undefined;
  return [mind.foe, mind.prey, mind.with, ...array(mind.after), chasing];
}

/** Everyone a line is about. `header` is the match's, with whoever is the guard now. */
export function people(line: Line, header: Line) {
  const kind = words(line.k);
  const ids = new Set<number>();
  const add = (v: unknown) => {
    if (number(v) && v !== 0) ids.add(v);
  };
  if (number(line.id)) ids.add(line.id);
  if (kind !== 'hill' || !header.teams) add(line.by); // else a team's
  for (const field of REFERS) add(line[field]);
  for (const field of Object.hasOwn(REFERS_BY_KIND, kind) ? REFERS_BY_KIND[kind] : []) add(line[field]);
  if (kind === 'mind') {
    inMind(line).forEach(add);
    if (line.doing === 'chase') add(line.about);
  }
  for (const mind of [line.byMind, line.onMind]) {
    if (!record(mind)) continue;
    inMind(mind).forEach(add);
    if (record(mind.mind)) inMind(mind.mind).forEach(add);
  }
  array(line.ids).forEach(add);
  for (const list of PLAYER_LISTS) {
    for (const p of array(line[list])) add(record(p) ? p.id : p);
  }
  for (const list of OWNED_LISTS) {
    for (const thing of array(line[list])) if (record(thing)) add(thing.by);
  }
  for (const cop of array(line.cops)) if (record(cop)) add(cop.chasing);
  if (record(line.guard) && number(line.guard.id)) ids.add(line.guard.id);
  if (BY_GUARD.includes(kind) && record(header.guard) && number(header.guard.id)) ids.add(header.guard.id);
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

/** Everything a journal says, gathered line by line. */
class Indexer {
  readonly rows: Row[] = [];
  private kinds = new Map<string, number>();
  private names = new Map<number, string>();
  private players = new Map<number, Line>();
  private header: Line = {};
  /** The header, with whoever is the guard now. */
  private actors: Line = {};
  private start?: Row;
  private finish?: Row;
  private end: Line = {};
  private full?: Row;
  private duration = 0;

  add(raw: string) {
    const line = parseLine(raw);
    const kind = line ? words(line.k) || 'Unknown' : 'Malformed';
    const time = number(line?.t) ? line.t : undefined;
    if (time !== undefined) this.duration = Math.max(this.duration, time);
    if (line && kind === 'match' && !this.start) this.actors = this.header = line;
    const ids = line ? people(line, this.actors) : [];
    const row = { n: this.rows.length + 1, raw, kind, time, elapsed: this.duration, ids };
    this.rows.push(row);
    this.kinds.set(kind, (this.kinds.get(kind) ?? 0) + 1);
    if (line) this.read(row, line);
  }

  private read(row: Row, line: Line) {
    const { kind, ids } = row;
    if (kind === 'match') this.start ??= row;
    if (kind === 'remove') this.replaceGuard(line);
    if (kind === 'full') this.full = row;
    if (kind === 'end' || kind === 'stopped') {
      this.end = line;
      this.finish = row;
    }
    if (kind === 'match' || kind === 'end') {
      for (const p of array(line.players)) this.remember(p);
      this.remember(line.guard, 'Guard');
      for (const p of array(line.raccoons)) this.remember(p, 'Raccoon');
    } else if (typeof line.name === 'string' || kind === 'remove') this.remember(line);
    for (const id of ids) {
      if (!this.names.has(id)) this.names.set(id, nameless(id));
    }
  }

  /** An absent guard still owns the seat. Removing them hands it to the manager for good. */
  private replaceGuard(line: Line) {
    if (!record(this.actors.guard) || !number(line.id) || line.id !== this.actors.guard.id) return;
    const guard = { id: 0, name: 'The night manager', robot: true };
    this.actors = { ...this.actors, guard };
    this.remember(guard, 'Guard');
  }

  private remember(p: unknown, role?: string) {
    if (!record(p) || !number(p.id)) return;
    if (typeof p.name === 'string' && p.name.trim()) this.names.set(p.id, p.name);
    this.players.set(p.id, { ...this.players.get(p.id), ...p, ...(role && { role }) });
  }

  done(): JournalIndex {
    const { rows, kinds, names, players, header, start, finish, end, full, duration } = this;
    return { rows, kinds, names, players, header, start, finish, end, full, duration, rates: frameRates(header) };
  }
}

/** Yield between batches so a long match can open without blocking input, or be abandoned partway through. */
export function* scanJournal(text: string): Generator<number, JournalIndex> {
  const index = new Indexer();
  for (let at = 0; at < text.length;) {
    const next = text.indexOf('\n', at);
    index.add(text.slice(at, next < 0 ? text.length : next).replace(/\r$/, ''));
    at = next < 0 ? text.length : next + 1;
    if (index.rows.length % 1000 === 0) yield index.rows.length;
  }
  return index.done();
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
