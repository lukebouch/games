// How loud music and effects are. Each game has its own levels, for while it is played, and everywhere else, its result
// screen included, shares one pair.
import { preference } from '../../kit/input/store.ts';

export type Channel = 'music' | 'effects';
export const CHANNELS = ['music', 'effects'] as const;
/**
 * MAX is normal loudness: nothing goes above it. START is where music and effects begin, low enough to hear people in a
 * call over them.
 */
export const LOBBY = 'lobby';
export const MAX = 100;
const START = 50;
/** `back` is what each returns to when turned back on. */
type Levels = Record<Channel, number> & { back: Record<Channel, number> };

/** How much to multiply the sound by: 1 at MAX, a quarter halfway. */
export const gainOf = (level: number) => (level / MAX) ** 2;

const level = (v: unknown, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(MAX, Math.max(0, v))) : or;
/** Music and effects used to be only on or off, the same in every game, and before that one setting covered both. */
function before(ch: Channel) {
  try {
    return (localStorage.getItem('muted:' + ch) ?? localStorage.getItem('muted')) === '1' ? 0 : START;
  } catch {
    return START;
  }
}
function clean(v: unknown): Levels {
  const p = (v && typeof v === 'object' ? v : {}) as Partial<Levels>;
  const b = (p.back && typeof p.back === 'object' ? p.back : {}) as Partial<Levels['back']>;
  return {
    music: level(p.music, before('music')),
    effects: level(p.effects, before('effects')),
    back: { music: level(b.music, 0) || START, effects: level(b.effects, 0) || START },
  };
}

const stores = new Map<string, ReturnType<typeof preference<Levels | null>>>();
function store(place: string) {
  if (!stores.has(place)) stores.set(place, preference<Levels | null>('volume:' + place, null, clean));
  return stores.get(place)!;
}
const read = (place: string) => store(place).get() ?? clean(null);

let place = LOBBY;
let now = read(place);
const listeners = new Set<() => void>();
const changed = () => {
  for (const run of listeners) run();
};

export const volume = (ch: Channel) => now[ch];
/**
 * How loud music of one mode is. A game's end is still the game's while the lobby's music comes back, and a match's
 * first moments still have it, so it is never louder than the lobby has it.
 */
export const musicVolume = (mode?: string) => (mode === LOBBY ? Math.min(now.music, read(LOBBY).music) : now.music);
/** Where the levels are for: a game's id, or LOBBY. */
export const volumePlace = () => place;
/** Runs whenever either level changes, including by going somewhere else. */
export function onVolume(run: () => void, signal?: AbortSignal) {
  listeners.add(run);
  signal?.addEventListener('abort', () => listeners.delete(run), { once: true });
}
/** Goes to a game's levels, or the lobby's. */
export function useVolume(of: string) {
  if (of === place) return;
  place = of;
  now = read(of);
  changed();
}
function put(next: Levels) {
  now = next;
  store(place).set(now);
  changed();
}
/**
 * Call as a slider moves. `done` is when it is let go, so that what it passed on the way to 0 isn't what it goes back
 * to.
 */
export function setVolume(ch: Channel, to: number, done = false) {
  const v = level(to, now[ch]);
  put({ ...now, [ch]: v, back: done && v ? { ...now.back, [ch]: v } : now.back });
}
export function toggleMute(ch: Channel) {
  const v = now[ch];
  put(v ? { ...now, [ch]: 0, back: { ...now.back, [ch]: v } } : { ...now, [ch]: now.back[ch] });
}
