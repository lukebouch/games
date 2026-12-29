// How a room's voice call goes, from what each page in it says of the others.
import type { Reading } from '../../monitor.ts';
import type { VoiceLink } from '../../protocol.ts';

/** Sound this much lost, in percent, or this late, in ms, is heard. */
const LOSSY = 5;
const LATE = 300;

type Caller = Pick<Reading, 'id' | 'name' | 'voice' | 'muted' | 'line'>;
export type Pair = {
  other: Caller;
  /** How they hear the other, and how the other hears them, where each has said. */
  hears?: VoiceLink;
  heard?: VoiceLink;
};
const linkTo = (p: Caller, id: number) => p.line?.links.find(l => l[0] === id);
/** Where a listener has their own slider for someone, from 0 to 100, if their page has said. */
export const levelFor = (listener: Caller, id: number) => linkTo(listener, id)?.[6];
/** Either end going by the relay puts the whole of it through there. */
export const relayed = (l?: VoiceLink) => !!l && l[1] === 1 && l[2].includes('r');

/** Everyone else in the call, as seen from `p`. */
export const pairsOf = (p: Caller, players: readonly Caller[]): Pair[] =>
  players
    .filter(o => o.voice && o.id !== p.id)
    .map(o => ({ other: o, hears: linkTo(p, o.id), heard: linkTo(o, p.id) }));

export function wayOf({ hears, heard }: Pair) {
  const known = [hears, heard].filter(l => l?.[1] === 1);
  if (known.some(relayed)) return 'Relay';
  if (known.length) return known.some(l => !l![2].includes('?')) ? 'Direct' : 'Connected';
  if ([hears, heard].some(l => l?.[1] === 2)) return 'Not connected';
  return 'Connecting';
}
/** One direction in words: the sound of someone arriving at someone else. */
export function flow(l?: VoiceLink) {
  if (!l) return 'Not known yet';
  const [, state, , rtt, lost, arriving] = l;
  if (state !== 1) return state === 2 ? 'Can’t connect' : 'Connecting';
  if (!arriving) return 'Nothing arriving';
  return [lost ? `${lost}% lost` : 'Clear', rtt >= 0 && `${rtt} ms`].filter(Boolean).join(' · ');
}

const list = (names: string[]) => names.join(', ');
/** What is wrong for one person in the call, worst first. */
export function troubles(p: Caller, players: readonly Caller[]): string[] {
  if (!p.voice) return [];
  if (!p.line) return ['Their page hasn’t reported on the call yet'];
  const pairs = pairsOf(p, players);
  const named = (is: (l: VoiceLink, other: Caller) => boolean) =>
    pairs.filter(x => x.hears && is(x.hears, x.other)).map(x => x.other.name);
  const cut = named(l => l[1] === 2);
  // Some browsers send nothing at all while muted.
  const none = named((l, other) => l[1] === 1 && !l[5] && !other.muted);
  const lossy = named(l => l[1] === 1 && l[4] >= LOSSY);
  const late = named(l => l[1] === 1 && l[3] >= LATE);
  return [
    p.line.held && 'Their browser won’t play the call until they click the page',
    !p.line.mic && 'No microphone: they can only listen',
    p.line.silent && 'Unmuted, but their microphone picks up nothing',
    cut.length && `Can’t connect to ${list(cut)}`,
    none.length && `Nothing arriving from ${list(none)}`,
    lossy.length && `Losing sound from ${list(lossy)}`,
    late.length && `Long delay with ${list(late)}`,
  ].filter(t => typeof t === 'string');
}

/** The call as a whole. Each pair of people counts once. */
export function overall(players: readonly Caller[]) {
  const callers = players.filter(p => p.voice);
  const ways = callers.flatMap((p, i) => pairsOf(p, callers.slice(i + 1)).map(wayOf));
  const count = (way: string) => ways.filter(w => w === way).length;
  return {
    people: callers.length,
    links: ways.length,
    relay: count('Relay'),
    broken: count('Not connected'),
  };
}
