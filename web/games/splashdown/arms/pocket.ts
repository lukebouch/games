// The one pocket for whatever is thrown or set down, which holds one kind at a time. Grenades and sentries are counted where Paintball counts them, and the rest on the body, so that their browser has it too.
import type { Player } from '../../paintball/match.ts';
import { POCKET, type Pocketed, type Thing } from '../gear.ts';
import type { Jumper } from '../jumper.ts';

/** What of Splashdown's own is in it, and how many. */
export type Pocket = { kind: Thing; n: number };

export function pocketOf(p: Player): { kind: Pocketed; n: number } | null {
  return p.grenades ? { kind: 'grenades', n: p.grenades } : p.sentries ? { kind: 'sentry', n: p.sentries } : (p.body as Jumper).pocket ?? null;
}
/** Puts `n` of a kind in it, in place of whatever was there. */
export function pocket(p: Player, kind: Pocketed, n: number) {
  const b = p.body as Jumper;
  p.grenades = p.sentries = 0; delete b.pocket;
  if (n <= 0) return;
  if (kind === 'grenades') p.grenades = n; else if (kind === 'sentry') p.sentries = n; else b.pocket = { kind, n };
}
/** Whether there is room in it for one more of a kind, with nothing of another in the way. */
export function hasRoom(p: Player, kind: Pocketed) { const had = pocketOf(p); return !had || had.kind === kind && had.n < POCKET[kind].most; }
