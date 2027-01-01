// What the middle of the screen says of how it goes for whoever is looking.
import type { Who } from '../../../engine/screen/hud/who.ts';
import type { Own, PlayerView, View } from '../fight/messages.ts';
import { sideOf } from './look.ts';

/** Seconds of play that Go! stays up. */
const GO = 0.9;
/** Ticks to a second. */
const TICKS = 60;

export type Looking = {
  map?: string;
  v: View;
  own: Own;
  myId: number;
  spectating: boolean;
  alive: boolean;
  /** Seconds a match is played for, and whether its friends asked to be on one side. */
  total: number;
  together: boolean;
  /** Whoever is soaked through changes sides. */
  infects: boolean;
  /** Which way back inside the ring is. */
  way: string;
  /** Whether they are something else by now, having gone out. */
  soul: boolean;
  me: PlayerView | undefined;
  name: (id: number) => string;
  who: (id: number) => Who;
};
/** `sub` goes under `big`, and `by` after it. */
export type Middle = { big: string; sub: string; by?: Who };

export function middleWords(s: Looking): Middle {
  const { v, own } = s;
  // Whoever is something else by now has long since heard.
  if (s.soul && v.phase === 'play') return { big: '', sub: '' };
  if (v.phase === 'ready') return { big: String(Math.max(1, Math.ceil(v.left))), sub: startWords(s) };
  if (!s.spectating && own.out) return { big: own.out === 'late' ? 'Watching' : 'Out', ...outWords(s, own.out) };
  if (!s.spectating && own.down && s.me && v.phase === 'play')
    return {
      big: v.camps ? `You’re on ${sideOf(v, s.me)} now` : `You’re ${sideOf(v, s.me)} now`,
      sub: 'Soaked by ',
      by: s.who(own.by!),
    };
  if (own.felled && s.alive) return { big: 'You’re down!', ...soakedBy(s) };
  if (own.outside && s.alive)
    return { big: `Get inside the ring! ${Math.max(1, Math.ceil(own.outside / TICKS))}`, sub: s.way };
  return { big: v.left > s.total - GO ? 'Go!' : '', sub: '' };
}
function startWords({ v, me, together, infects }: Looking) {
  if (me && v.camps) return 'You start alone. Whoever you soak through joins you';
  if (!me || !v.teams) return 'One life: stay inside the ring';
  const side = `You’re on ${sideOf(v, me)}`;
  // The host chose one side for all of them, and there were too many.
  const parted = together && v.players.some(p => !p.bot && p.team !== me.team);
  if (parted) return `${side}. Too many for one team, so you’re split in two`;
  return infects ? `${side}. Whoever you soak through joins you` : side;
}
const OUT: Partial<Record<NonNullable<Own['out']>, string>> = {
  late: 'This match had begun. You’ll play in the next one',
  ring: 'Caught outside the ring',
  sea: 'You ran out of breath',
  away: 'You were away too long',
};
function outWords({ own, myId, who }: Looking, how: NonNullable<Own['out']>): Omit<Middle, 'big'> {
  const sub = OUT[how];
  if (sub) return { sub };
  return soakedBy({ own, myId, who });
}
const soakedBy = ({ own, myId, who }: Pick<Looking, 'own' | 'myId' | 'who'>): Omit<Middle, 'big'> =>
  own.by === myId ? { sub: 'Your own water!' } : { sub: 'Soaked by ', by: who(own.by!) };
