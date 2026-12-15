// Bugs that players report from the page, each with what they wrote or said, an optional picture, and what the page and the room
// were doing. Read on the admin page. Kept like journals: the last few in memory, and with a directory every one written
// there too, the newest KEEP of them kept.
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { CODE } from '../protocol.ts';

export const KEEP = 200;
const RECENT = 20;
/** The time, and something nobody could guess. */
export const BUG_ID = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-[0-9a-f]{12}$/;
/** As big as a picture may be, once read. The browser makes it smaller than this. */
export const MOST_PICTURE = 2_000_000;
/** As big as a voice note may be: a minute, at what the browser is asked to record, is under half this. */
export const MOST_AUDIO = 1_000_000;
/** What the server takes for one report: the picture and voice note go as base64, a third bigger. */
export const MOST_BODY = Math.ceil((MOST_PICTURE + MOST_AUDIO) * 4 / 3) + 40_000;

const fact = z.union([z.string().max(200), z.number(), z.boolean()]);
/** What a browser sends. Only this, and only this big. */
export const Form = z.object({
  /** May be empty when they said it instead. */
  text: z.string().trim().max(2000),
  build: z.string().max(40),
  /** A data: address of a JPEG, PNG or WebP. */
  picture: z.string().max(Math.ceil(MOST_PICTURE * 4 / 3) + 40).optional(),
  /** A data: address of what they said, as WebM, MP4 or Ogg. */
  audio: z.string().max(Math.ceil(MOST_AUDIO * 4 / 3) + 60).optional(),
  /** What the page knew: which screen, room, game, match, settings, device. */
  facts: z.record(z.string().max(30), fact).refine(f => Object.keys(f).length <= 40),
  settings: z.record(z.string().max(30), z.number()).refine(f => Object.keys(f).length <= 40).optional(),
  /** The last few errors on the page. */
  errors: z.array(z.string().max(400)).max(10).optional(),
  name: z.string().max(14).optional(),
}).refine(f => f.text || f.audio);
export type Form = z.infer<typeof Form>;

/** One kept report. `room` is what the server knew of the room it named, if it was open. `journal` is its match's, once kept. */
export type Bug = Omit<Form, 'picture' | 'audio'> & {
  id: string; at: string; ua: string; who: string; picture?: Picture; audio?: Audio;
  room?: Record<string, string | number>; journal?: string;
};

/** Each kind of file taken, by the bytes it starts with: at 0, or `at` for MP4's. */
const PICTURES = { jpg: [0xff, 0xd8, 0xff], png: [0x89, 0x50, 0x4e, 0x47], webp: [0x52, 0x49, 0x46, 0x46] } as const;
const AUDIO = { webm: [0x1a, 0x45, 0xdf, 0xa3], ogg: [0x4f, 0x67, 0x67, 0x53], mp4: [0x66, 0x74, 0x79, 0x70] } as const;
type Picture = keyof typeof PICTURES; type Audio = keyof typeof AUDIO;
export const TYPES: Record<Picture | Audio, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', webm: 'audio/webm', ogg: 'audio/ogg', mp4: 'audio/mp4' };
const EXTS = [...Object.keys(PICTURES), ...Object.keys(AUDIO)];
type File<K> = { bytes: Buffer; kind: K };
/** Its bytes and kind, if it is one of `kinds` at all, judged by its first bytes and not by what it says it is. */
function fileOf<K extends string>(url: string | undefined, said: RegExp, kinds: Record<K, readonly number[]>, most: number): File<K> | null {
  const m = url?.match(said);
  if (!m) return null;
  const bytes = Buffer.from(m[1], 'base64');
  if (bytes.length > most) return null;
  const kind = (Object.keys(kinds) as K[]).find(k => kinds[k].every((b, i) => bytes[(k === 'mp4' ? 4 : 0) + i] === b));
  return kind ? { bytes, kind } : null;
}
export const pictureOf = (url: string | undefined) => fileOf(url, /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/, PICTURES, MOST_PICTURE);
export const audioOf = (url: string | undefined) => fileOf(url, /^data:audio\/(?:webm|mp4|ogg|x-m4a)(?:;codecs=[\w.,"-]+)?;base64,([A-Za-z0-9+/]+={0,2})$/, AUDIO, MOST_AUDIO);

export class Bugs {
  private recent = new Map<string, { bug: Bug; files: Map<string, Buffer> }>();
  /** Reports made during a match still going, by its room and match, for its journal once kept. */
  private pending = new Map<string, string[]>();
  private dir: string | undefined;
  private failed: (e: unknown) => void;
  constructor(dir?: string, failed: (e: unknown) => void = console.error) { this.dir = dir; this.failed = failed; }

  /** Keeps one, and gives its id. `during` is the room and match it was made in, while that match goes on. */
  keep(bug: Omit<Bug, 'id' | 'at' | 'picture' | 'audio'>, o: { picture?: File<Picture> | null; audio?: File<Audio> | null; during?: { room: string; match: number } } = {}): string {
    const { picture, audio, during } = o, at = new Date().toISOString(), id = `${at.slice(0, 19).replace(/:/g, '-')}-${randomBytes(6).toString('hex')}`;
    const kept: Bug = { ...bug, id, at, ...(picture && { picture: picture.kind }), ...(audio && { audio: audio.kind }) };
    const files = new Map([picture, audio].filter(f => !!f).map(f => [f.kind as string, f.bytes]));
    this.recent.set(id, { bug: kept, files });
    if (this.recent.size > RECENT) this.recent.delete(this.recent.keys().next().value!);
    if (during) {
      const key = `${during.room} ${during.match}`;
      this.pending.set(key, [...this.pending.get(key) ?? [], id]);
      if (this.pending.size > 100) this.pending.delete(this.pending.keys().next().value!);
    }
    if (this.dir) {
      const dir = this.dir;
      try { mkdirSync(dir, { recursive: true }); } catch (e) { this.failed(e); return id; }
      Promise.all([
        ...[...files].map(([kind, bytes]) => writeFile(join(dir, `${id}.${kind}`), bytes)),
        writeFile(join(dir, `${id}.json`), JSON.stringify(kept)),
      ]).then(() => this.prune(dir), this.failed);
    }
    return id;
  }

  /** A match is over and kept its journal: each report made during it gets it. */
  matched(room: string, match: number, journal: string) {
    const key = `${room} ${match}`, ids = this.pending.get(key);
    if (!ids) return;
    this.pending.delete(key);
    for (const id of ids) void this.read(id).then(bug => {
      if (!bug) return;
      bug.journal = journal;
      const r = this.recent.get(id);
      if (r) r.bug = bug;
      if (this.dir) return writeFile(join(this.dir, `${id}.json`), JSON.stringify(bug));
    }).catch(this.failed);
  }

  async read(id: string): Promise<Bug | null> {
    if (!BUG_ID.test(id)) return null;
    const kept = this.recent.get(id);
    if (kept) return structuredClone(kept.bug);
    if (!this.dir) return null;
    try { return JSON.parse(await readFile(join(this.dir, `${id}.json`), 'utf8')) as Bug; } catch { return null; }
  }

  /** Its picture, or what they said. */
  async file(id: string, which: 'picture' | 'audio'): Promise<{ bytes: Buffer; type: string } | null> {
    const kind = (await this.read(id))?.[which];
    if (!kind) return null;
    const type = TYPES[kind], kept = this.recent.get(id)?.files.get(kind);
    if (kept) return { bytes: kept, type };
    if (!this.dir) return null;
    try { return { bytes: await readFile(join(this.dir, `${id}.${kind}`)), type }; } catch { return null; }
  }

  /** Every one there is, newest first. */
  async list(): Promise<Bug[]> {
    const all = new Map<string, Bug>();
    for (const [id, { bug }] of this.recent) all.set(id, bug);
    if (this.dir) {
      let files: string[] = [];
      try { files = await readdir(this.dir); } catch { /* none written yet */ }
      await Promise.all(files.map(async f => {
        const id = f.slice(0, -5);
        if (!f.endsWith('.json') || all.has(id) || !BUG_ID.test(id)) return;
        const bug = await this.read(id);
        if (bug) all.set(id, bug);
      }));
    }
    return [...all.values()].sort((a, b) => a.id < b.id ? 1 : -1);
  }

  async remove(id: string) {
    if (!BUG_ID.test(id)) return;
    this.recent.delete(id);
    if (!this.dir) return;
    for (const ext of ['json', ...EXTS]) await rm(join(this.dir, `${id}.${ext}`), { force: true });
  }

  /** The oldest go, as ids begin with when they were made. */
  private prune(dir: string) {
    try {
      const all = readdirSync(dir).filter(f => f.endsWith('.json') && BUG_ID.test(f.slice(0, -5))).sort();
      for (const f of all.slice(0, Math.max(0, all.length - KEEP))) for (const ext of ['json', ...EXTS]) rmSync(join(dir, `${f.slice(0, -5)}.${ext}`), { force: true });
    } catch (e) { this.failed(e); }
  }
}

/** Reads what a browser sent, or null. */
export function readForm(raw: unknown): Form | null {
  const r = Form.safeParse(raw);
  if (!r.success) return null;
  if (r.data.facts.room !== undefined && !(typeof r.data.facts.room === 'string' && CODE.test(r.data.facts.room))) delete r.data.facts.room;
  return r.data;
}
