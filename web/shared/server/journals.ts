// Matches' journals (Match.journal), kept to be downloaded and read afterwards. Each has an id too long to guess, which is all it takes to download it.
// The last few are kept in memory, and with a directory every one is written there too, the newest KEEP of them kept.
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const KEEP = 300;
/** Kept in memory, for downloading straight after a match without a directory, or before it is written. */
const RECENT = 20;
/** The time, the game, and something nobody could guess. */
export const ID = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-[a-z-]{1,40}-[0-9a-f]{20}$/;

/** One kept journal, as the admin page lists it. */
export type Kept = { id: string; game: string; at: Date; bytes: number };
/** When it was kept and which game, from its id alone. */
export function about(id: string): { game: string; at: Date } | null {
  if (!ID.test(id)) return null;
  const [, day, h, m, s, game] = id.match(/^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(.+)-[0-9a-f]{20}$/)!;
  return { game, at: new Date(`${day}T${h}:${m}:${s}Z`) };
}

export class Journals {
  private recent = new Map<string, string>();
  private dir: string | undefined;
  private failed: (e: unknown) => void;
  constructor(dir?: string, failed: (e: unknown) => void = console.error) { this.dir = dir; this.failed = failed; }

  /** Keeps one, and gives its id. */
  keep(game: string, text: string): string {
    const id = `${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}-${game.toLowerCase().replace(/[^a-z-]/g, '').slice(0, 40) || 'game'}-${randomBytes(10).toString('hex')}`;
    this.recent.set(id, text);
    if (this.recent.size > RECENT) this.recent.delete(this.recent.keys().next().value!);
    if (this.dir) {
      const dir = this.dir;
      try { mkdirSync(dir, { recursive: true }); } catch (e) { this.failed(e); return id; }
      writeFile(join(dir, `${id}.jsonl`), text).then(() => this.prune(dir), this.failed);
    }
    return id;
  }

  async read(id: string): Promise<string | null> {
    if (!ID.test(id)) return null;
    const kept = this.recent.get(id);
    if (kept !== undefined) return kept;
    if (!this.dir) return null;
    try { return await readFile(join(this.dir, `${id}.jsonl`), 'utf8'); } catch { return null; }
  }

  /** Every one there is, newest first. */
  async list(): Promise<Kept[]> {
    const all = new Map<string, Kept>();
    for (const [id, text] of this.recent) all.set(id, { id, ...about(id)!, bytes: Buffer.byteLength(text) });
    if (this.dir) {
      const dir = this.dir;
      let files: string[] = [];
      try { files = await readdir(dir); } catch { /* none written yet */ }
      await Promise.all(files.map(async f => {
        const id = f.slice(0, -6), it = f.endsWith('.jsonl') && !all.has(id) && about(id);
        if (!it) return;
        try { all.set(id, { id, ...it, bytes: (await stat(join(dir, f))).size }); } catch { /* pruned meanwhile */ }
      }));
    }
    return [...all.values()].sort((a, b) => a.id < b.id ? 1 : -1);
  }

  /** The oldest go, as ids begin with when they were made. */
  private prune(dir: string) {
    try {
      const all = readdirSync(dir).filter(f => f.endsWith('.jsonl') && ID.test(f.slice(0, -6))).sort();
      for (const f of all.slice(0, Math.max(0, all.length - KEEP))) rmSync(join(dir, f), { force: true });
    } catch (e) { this.failed(e); }
  }
}
