// What this browser remembers between visits.
import { CODE, ROOM_SETTINGS, TV_CODE, cleanSettings, gameCodeOf, type GameInfo, type Settings } from '../protocol.ts';
import { preference } from '../../kit/input/store.ts';

const load = (k: string) => {
  try {
    return sessionStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};
const save = (k: string, v: string) => {
  try {
    sessionStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};
export const tokens = {
  get: (code: string) => load('token:' + code),
  set: (code: string, token: string) => save('token:' + code, token),
};
/** A tab keeps its own name; a new tab starts with the last name used in this browser. */
export const names = {
  get: () => {
    try {
      return sessionStorage.getItem('name') || localStorage.getItem('name') || '';
    } catch {
      return '';
    }
  },
  /** For this tab alone, as when an admin changed it. */
  setHere: (n: string) => save('name', n),
  set: (n: string) => {
    save('name', n);
    try {
      localStorage.setItem('name', n);
    } catch {
      /* private mode */
    }
  },
};
const HOUR = 60 * 60 * 1000;
const room = preference<{ code: string; at: number } | null>('room', null, v => {
  const r = v as { code?: unknown; at?: unknown } | null;
  return typeof r?.code === 'string' && CODE.test(r.code) && typeof r.at === 'number' && Date.now() - r.at < HOUR
    ? { code: r.code, at: r.at }
    : undefined;
});
/** The last room this browser was in, for an hour after it was last there. */
export const lastRoom = {
  get: () => room.get()?.code ?? '',
  set: (code: string) => {
    if (CODE.test(code)) room.set({ code, at: Date.now() });
  },
};

type RecentCall = { code: string; name: string; at: number; muted: boolean };
const calls = preference<RecentCall[]>('calls', [], v => {
  const now = Date.now();
  return Array.isArray(v)
    ? v.filter(
        c =>
          typeof c?.code === 'string' &&
          CODE.test(c.code) &&
          typeof c.name === 'string' &&
          typeof c.muted === 'boolean' &&
          typeof c.at === 'number' &&
          c.at <= now &&
          now - c.at < 5 * 60_000,
      )
    : [];
});
/** A room code and the name they entered survive even when the server loses their seat. */
export function recentCall(code: string, name: string) {
  const same = (c: RecentCall) => c.code === code && c.name === name;
  return {
    get: () => calls.get().find(same),
    set(muted?: boolean) {
      const rest = calls.get().filter(c => !same(c));
      if (muted !== undefined) rest.push({ code, name, muted, at: Date.now() });
      calls.set(rest);
    },
  };
}

const kept = new Map<string, ReturnType<typeof preference<Settings>>>();
/** Settings this player picked as host. They carry over to the next room they host. */
export function picks(g: Pick<GameInfo, 'id' | 'settings'>) {
  if (!kept.has(g.id))
    kept.set(
      g.id,
      preference<Settings>('settings:' + g.id, {}, v => cleanSettings(g.settings, v)),
    );
  return kept.get(g.id)!;
}
/** The same for the room's own settings, kept as if they were a game's. */
export const roomPicks = picks({ id: 'room', settings: ROOM_SETTINGS });

const tvCode = (v: unknown) => (typeof v === 'string' && TV_CODE.test(v) ? v : undefined);
const key = preference('tv:key', '', v => (typeof v === 'string' && /^[0-9a-f]{32}$/.test(v) ? v : undefined));
const code = preference('tv:code', '', tvCode);
/** What this browser keeps as a TV: its code, and the key that has the server give it the same one again. */
export const tvMemory = {
  key() {
    let k = key.get();
    // Not randomUUID, which only works over https.
    if (!k)
      key.set((k = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')));
    return k;
  },
  get: code.get,
  set: code.set,
};
/** The game code that last worked here, tried again in every room they host. */
export const gameCode = preference('game-code', '', v => (typeof v === 'string' ? gameCodeOf(v) : undefined));
/** The TV this browser last showed a room on. */
export const lastTv = preference('tv:last', '', tvCode);
