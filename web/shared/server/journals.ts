// One file per match. What an admin learns about the connections and problems goes alongside it, never in a player's
// download.
import { randomBytes } from 'node:crypto';
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { edges, legacy } from '../history.ts';
import type { Diagnostics, MatchSummary } from '../monitor.ts';

export const KEEP = 300;
// Jobs still in progress must survive a different match being saved at the same time.
const tempFiles = new Set<string>();
async function save(path: string, suffix: string, text: string) {
  const temp = path + '.tmp';
  tempFiles.add(temp);
  try {
    await writeFile(temp, text, { mode: 0o600 });
    await rename(temp, path + suffix);
  } catch (e) {
    await rm(temp, { force: true });
    throw e;
  } finally {
    tempFiles.delete(temp);
  }
}

/** Kept in memory for downloading without a directory, or before the write finishes. */
const RECENT = 20;
/**
 * Quick Play files have a q before the random suffix. No public address can open one, even if its companion file goes
 * missing.
 */
export const ID = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-[a-z-]{1,40}-q?[0-9a-f]{20}$/;
const PRIVATE = /-q[0-9a-f]{20}$/;
export type Kept = Omit<MatchSummary, 'at'> & { at: Date };
type Summary = Omit<Kept, 'id' | 'at' | 'game' | 'bytes'>;
type Recent = { text?: string; details?: Diagnostics; file: Kept };

/** When it was kept and which game, from its id alone. */
export function about(id: string): { game: string; at: Date } | null {
  if (!ID.test(id)) return null;
  const [, day, h, m, s, game] = id.match(/^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(.+)-q?[0-9a-f]{20}$/)!;
  const at = new Date(`${day}T${h}:${m}:${s}Z`);
  return Number.isFinite(+at) ? { game, at } : null;
}

const summary = ({ place, players, result, seconds, issues, profile, samples }: Diagnostics): Summary => ({
  profile: profile ?? legacy(samples, place.match),
  place,
  players,
  result,
  seconds,
  issues: issues.length,
});

// Treat damaged files like old matches without diagnostics. The raw journal stays available.
const place = z.object({ room: z.string(), instance: z.string(), match: z.int() });
const fields = {
  place,
  players: z.array(z.object({ id: z.int(), name: z.string() })),
  result: z.string(),
  seconds: z.number(),
};
const total = z.int().nonnegative();
const profile = z
  .object({
    bands: z.array(z.object({ players: total, samples: z.int().positive(), sum: total, peak: total })),
    work: z
      .object({
        simulations: total,
        simulationMs: z.number().nonnegative(),
        roomMs: z.number().nonnegative(),
        histogram: z.array(total).length(edges.length + 1),
        reconnects: total,
        blocked: total,
      })
      .optional(),
  })
  .optional()
  .catch(undefined);
const indexEntry = z.object({ ...fields, profile, issues: z.int() });
const rates = { incoming: z.number(), outgoing: z.number() };
const diagnostics = z.object({
  ...fields,
  profile,
  build: z.string(),
  serverBuild: z.string().optional(),
  samples: z.array(
    z.object({
      ...rates,
      at: z.number(),
      match: z.int(),
      line: z.int().optional(),
      ticks: z.number(),
      tickMs: z.number().optional(),
      peakMs: z.number(),
      players: z.array(z.object({ ...rates, id: z.int(), fps: z.number().optional(), rtt: z.number().optional() })),
    }),
  ),
  issues: z.array(
    z.object({
      id: z.string(),
      at: z.number(),
      level: z.enum(['warn', 'error']),
      event: z.string(),
      message: z.string(),
      place: place.optional(),
      game: z.string().optional(),
      player: z.int().optional(),
      playerName: z.string().optional(),
      seconds: z.number().optional(),
      line: z.int().optional(),
      where: z.string().optional(),
      stack: z.string().optional(),
      build: z.string().optional(),
      stale: z.boolean().optional(),
      detail: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
});

function names(line: { players?: unknown; guard?: unknown; raccoons?: unknown }) {
  const group = Array.isArray(line.players)
    ? line.players
    : [line.guard, ...(Array.isArray(line.raccoons) ? line.raccoons : [])];
  return group
    .flatMap(p =>
      p && Number.isInteger(p.id) && p.id > 0 && typeof p.name === 'string' ? [{ id: p.id, name: p.name }] : [],
    )
    .slice(0, 100);
}

/**
 * The first line of a companion file is the index entry. For older matches try the first and last lines of the journal.
 * Never load hundreds of entire match logs to list them. Oversized or broken lines can still be opened in the reader.
 */
async function excerpt(path: string, from: number, bytes: number) {
  const file = await open(path, 'r');
  try {
    const { buffer, bytesRead } = await file.read(Buffer.allocUnsafe(bytes), 0, bytes, from);
    return buffer.toString('utf8', 0, bytesRead);
  } finally {
    await file.close();
  }
}
async function describe(path: string, bytes: number, companion: boolean): Promise<Summary> {
  if (companion) {
    try {
      const file = path + '.admin';
      const entry = indexEntry.parse(JSON.parse((await excerpt(file, 0, 16_384)).split('\n', 1)[0]));
      // Pre-profile companions have only a short sample tail. Index it once, with a hard read limit.
      if (!entry.profile) {
        try {
          const text = await excerpt(file, 0, 512 * 1024);
          const old = diagnostics.parse(JSON.parse(text.slice(text.indexOf('\n') + 1)));
          entry.profile = legacy(old.samples, entry.place.match);
        } catch {
          /* keep the valid index */
        }
      }
      return entry;
    } catch {
      /* fall back to the journal */
    }
  }
  const info: Summary = {};
  const n = Math.min(65_536, bytes);
  const first = await excerpt(path + '.jsonl', 0, n);
  try {
    info.players = names(JSON.parse(first.split('\n', 1)[0]));
  } catch {
    /* a long header, often FPS */
  }
  const end = n === bytes ? first : await excerpt(path + '.jsonl', bytes - n, n);
  try {
    const lines = end.trimEnd().split('\n');
    let last = JSON.parse(lines.pop()!);
    if (last.k === 'full') last = JSON.parse(lines.pop()!);
    if (!info.players?.length) info.players = names(last);
    if (Number.isFinite(last.t)) info.seconds = last.t;
    if (typeof last.result === 'string') info.result = last.result;
    if (last.k === 'stopped') info.result = 'Stopped early';
  } catch {
    /* missing result */
  }
  return info;
}

/** One for a match that is over now. */
export function journalId(game: string, details?: Diagnostics) {
  const quick = details?.place.room.startsWith('quick-');
  return `${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}-${
    game
      .toLowerCase()
      .replace(/[^a-z-]/g, '')
      .slice(0, 40) || 'game'
  }-${quick ? 'q' : ''}${randomBytes(10).toString('hex')}`;
}

export class Journals {
  private recent = new Map<string, Recent>();
  private indexed = new Map<string, Kept>();
  private writing = new Set<Promise<void>>();
  private listing?: { version: number; work: Promise<Kept[]> };
  private dir: string | undefined;
  private failed: (e: unknown) => void;
  /** A change tells open admin pages to fetch the list again. */
  version = 0;
  constructor(dir?: string, failed: (e: unknown) => void = console.error) {
    this.dir = dir;
    this.failed = failed;
  }

  keep(game: string, text: string, details?: Diagnostics, id = journalId(game, details)): string {
    const file: Kept = { id, ...about(id)!, bytes: Buffer.byteLength(text), ...(details && summary(details)) };
    this.recent.set(id, { text, details, file });
    if (this.recent.size > RECENT) {
      const expired = this.recent.keys().next().value!;
      this.recent.delete(expired);
      this.indexed.delete(expired);
    }
    this.version++;
    if (this.dir) {
      const work = this.store(this.dir, file, text, details)
        .catch(e => {
          if (this.recent.has(id)) {
            file.temporary = true;
            this.version++;
          }
          this.failed(e);
        })
        .finally(() => this.writing.delete(work));
      this.writing.add(work);
    }
    return id;
  }

  /** Wait for already requested writes before stopping the server. */
  async flush() {
    await Promise.all(this.writing);
  }

  private async store(dir: string, file: Kept, text: string, details?: Diagnostics) {
    const path = join(dir, file.id);
    await mkdir(dir, { recursive: true });
    await save(path, '.jsonl', text);
    const item = this.recent.get(file.id);
    if (item) item.text = undefined; // don't hold a large journal in memory once it's on disk
    try {
      if (details) await save(path, '.admin', JSON.stringify(summary(details)) + '\n' + JSON.stringify(details));
      // Leave the bounded in-memory copy readable if its private file failed to save.
      this.recent.delete(file.id);
      this.indexed.set(file.id, file);
    } finally {
      await this.prune(dir);
    }
  }

  async read(id: string, admin = false): Promise<string | null> {
    if (!ID.test(id) || (!admin && PRIVATE.test(id))) return null;
    const kept = this.recent.get(id);
    if (kept?.text !== undefined) return kept.text;
    if (!this.dir) return null;
    try {
      return await readFile(join(this.dir, `${id}.jsonl`), 'utf8');
    } catch {
      return null;
    }
  }

  async details(id: string): Promise<Diagnostics | null> {
    if (!ID.test(id)) return null;
    const kept = this.recent.get(id);
    if (kept) return kept.details ?? null;
    if (!this.dir) return null;
    try {
      await stat(join(this.dir, id + '.jsonl'));
      const text = await readFile(join(this.dir, id + '.admin'), 'utf8');
      return diagnostics.parse(JSON.parse(text.slice(text.indexOf('\n') + 1)));
    } catch {
      return null;
    }
  }

  /** Every one there is, newest first. Entries are immutable. Only index a file once and limit concurrent reads. */
  list(): Promise<Kept[]> {
    if (this.listing?.version === this.version) return this.listing.work;
    const version = this.version;
    const work = this.scan().finally(() => {
      if (this.listing?.version === version) this.listing = undefined;
    });
    this.listing = { version, work };
    return work;
  }

  private async scan(): Promise<Kept[]> {
    const all = new Map<string, Kept>();
    for (const [id, item] of this.recent) all.set(id, item.file);
    if (this.dir) {
      const dir = this.dir;
      let files = new Set<string>();
      try {
        files = new Set(await readdir(dir));
      } catch {
        /* none written yet */
      }
      const pending = [...files].filter(f => f.endsWith('.jsonl') && !all.has(f.slice(0, -6)));
      const worker = async () => {
        for (let f; (f = pending.pop());) {
          const id = f.slice(0, -6);
          const it = about(id);
          if (!it) continue;
          const old = this.indexed.get(id);
          if (old) {
            all.set(id, old);
            continue;
          }
          try {
            const bytes = (await stat(join(dir, f))).size;
            all.set(id, { id, ...it, bytes, ...(await describe(join(dir, id), bytes, files.has(id + '.admin'))) });
          } catch {
            /* pruned meanwhile */
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, pending.length) }, worker));
      this.indexed = all;
    }
    return [...all.values()].sort((a, b) => b.id.localeCompare(a.id)).slice(0, KEEP);
  }

  private async prune(dir: string) {
    const files = new Set(await readdir(dir));
    const all = [...files].filter(f => f.endsWith('.jsonl') && ID.test(f.slice(0, -6))).sort();
    for (const f of all.slice(0, Math.max(0, all.length - KEEP))) {
      const id = f.slice(0, -6);
      await rm(join(dir, f), { force: true });
      this.indexed.delete(id);
      files.delete(f);
    }
    for (const f of files) {
      const orphan = f.endsWith('.admin') && ID.test(f.slice(0, -6)) && !files.has(f.slice(0, -6) + '.jsonl');
      const interrupted = f.endsWith('.tmp') && ID.test(f.slice(0, -4)) && !tempFiles.has(join(dir, f));
      if (orphan || interrupted) await rm(join(dir, f), { force: true });
    }
  }
}
