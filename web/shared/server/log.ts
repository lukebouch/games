// What the server writes down: one JSON object per line, to stdout and, with LOG_DIR, to a file for each day (UTC),
// kept for KEEP_DAYS.
import { createHash, randomBytes } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readdirSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';

export type Level = 'info' | 'warn' | 'error';
export type Fields = Record<string, unknown>;
export type Log = (level: Level, event: string, fields?: Fields) => void;

export const KEEP_DAYS = 14;
/** Lines of one event in a minute. More are counted, and the count goes on the next one written. */
const PER_MINUTE = 60;
const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.jsonl$/;

export const quiet: Log = () => {};

/** An error as fields that survive JSON. */
export function errorOf(e: unknown): Fields {
  return e instanceof Error ? { error: `${e.name}: ${e.message}`, stack: e.stack } : { error: String(e) };
}

/**
 * Tells one visitor's lines from another's without writing down their address. It changes with every start of the
 * server.
 */
const salt = randomBytes(16);
export const who = (ip: string) => createHash('sha256').update(salt).update(ip).digest('hex').slice(0, 10);

type Options = {
  /** Where the daily files go. None writes only to `out`. */
  dir?: string;
  now?: () => number;
  out?: (line: string) => void;
  /** For a person at a terminal rather than for jq. */
  pretty?: boolean;
  keep?: number;
  /** A private admin feed sees only events that passed the flood limit. */
  notice?: Log;
};
export function logger({
  dir,
  now = Date.now,
  out = s => void process.stdout.write(s),
  pretty = false,
  keep = KEEP_DAYS,
  notice,
}: Options = {}): Log {
  let day = '';
  let fd: number | null = null;
  let broken = false;
  const counts = new Map<string, { minute: number; n: number; dropped: number }>();
  const fail = (e: unknown) => {
    broken = true;
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
        /* already gone */
      }
    }
    fd = null;
    out(
      JSON.stringify({ t: new Date(now()).toISOString(), level: 'error', event: 'log.broken', dir, ...errorOf(e) }) +
        '\n',
    );
  };
  const file = (today: string) => {
    if (!dir || broken) return null;
    if (today !== day) {
      if (fd !== null) closeSync(fd);
      fd = null;
      day = today;
      try {
        mkdirSync(dir, { recursive: true });
        fd = openSync(join(dir, `${today}.jsonl`), 'a');
        prune(dir, today, keep);
      } catch (e) {
        fail(e);
      }
    }
    return fd;
  };
  return (level, event, fields = {}) => {
    const at = now();
    const minute = Math.floor(at / 60_000);
    let c = counts.get(event);
    if (!c || c.minute !== minute) counts.set(event, (c = { minute, n: 0, dropped: c?.dropped ?? 0 }));
    if (++c.n > PER_MINUTE) {
      c.dropped++;
      return;
    }
    notice?.(level, event, fields);
    const t = new Date(at).toISOString();
    const extra = c.dropped ? { dropped: c.dropped } : {};
    c.dropped = 0;
    let line: string;
    try {
      line = JSON.stringify({ t, level, event, ...fields, ...extra }) + '\n';
    } catch (e) {
      line = JSON.stringify({ t, level, event, unwritable: String(e) }) + '\n';
    }
    out(pretty ? readable(t, level, event, { ...fields, ...extra }) : line);
    // Written straight away, so that a crash loses nothing.
    const f = file(t.slice(0, 10));
    if (f !== null) {
      try {
        writeSync(f, line);
      } catch (e) {
        fail(e);
      }
    }
  };
}

/** Deletes the days before the last `keep`, today included. */
export function prune(dir: string, today: string, keep = KEEP_DAYS) {
  const oldest = new Date(Date.parse(today) - (keep - 1) * 86_400_000).toISOString().slice(0, 10);
  for (const name of readdirSync(dir)) {
    const d = DAY_FILE.exec(name)?.[1];
    if (d && d < oldest) rmSync(join(dir, name), { force: true });
  }
}

function readable(t: string, level: Level, event: string, fields: Fields) {
  const { stack, ...rest } = fields;
  const pairs = Object.entries(rest).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`);
  return `${t.slice(11, 19)} ${level.padEnd(5)} ${event} ${pairs.join(' ')}\n${typeof stack === 'string' ? stack + '\n' : ''}`;
}
