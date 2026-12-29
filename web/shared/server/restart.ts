// Rooms kept through a restart of the server, as when an update is applied while people are still in them.
// The old server writes them down as it stops, and the new one opens them again as it starts, so everyone comes back to
// theirs.
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { keptOpen } from '../monitor.ts';
import { CODE } from '../protocol.ts';
import type { SavedRoom } from './room.ts';

/** Rooms written down longer ago than this are not opened again: nobody is still waiting for them. */
const FRESH_MS = 5 * 60_000;

/**
 * Keeps them in `file`, all at once, so that a half-written file is never read. It holds everyone's tokens, so only
 * this user can read it.
 */
export function keepRooms(file: string, rooms: SavedRoom[], now = Date.now()) {
  const part = `${file}.part`;
  writeFileSync(part, JSON.stringify({ at: now, rooms }), { mode: 0o600 });
  renameSync(part, file);
}

const isText = (v: unknown, most: number) => typeof v === 'string' && v.length > 0 && v.length <= most;
const isId = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 1e9;
function isRoom(r: unknown, now: number): r is SavedRoom {
  const o = r as Partial<SavedRoom> | null;
  const until = o?.keepOpenUntil;
  if (until !== undefined && until !== 'manual' && (!Number.isSafeInteger(until) || until < 0)) return false;
  return (
    !!o &&
    typeof o.code === 'string' &&
    CODE.test(o.code) &&
    (isId(o.host) || (until !== undefined && o.host === 0)) &&
    isId(o.nextId) &&
    typeof o.game === 'string' &&
    !!o.settings &&
    typeof o.settings === 'object' &&
    (o.unlocked === undefined || Array.isArray(o.unlocked)) &&
    Array.isArray(o.players) &&
    (o.players.length > 0 || keptOpen(until, now)) &&
    o.players.every(
      p => p && isId(p.id) && isText(p.name, 40) && Number.isInteger(p.color) && p.color >= 0 && isText(p.token, 100),
    )
  );
}

/** The rooms in `file`, if it was written lately, and then forgets them, so that they are only ever opened once. */
export function takeRooms(file: string, now = Date.now()): SavedRoom[] {
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  rmSync(file, { force: true });
  try {
    const j = JSON.parse(raw);
    if (typeof j?.at !== 'number' || now - j.at > FRESH_MS || now < j.at - 60_000 || !Array.isArray(j.rooms)) return [];
    return j.rooms.filter((r: unknown) => isRoom(r, now));
  } catch {
    return [];
  }
}
