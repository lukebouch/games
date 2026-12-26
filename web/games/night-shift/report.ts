// The night's report: what everyone did, and what they are remembered for.
import type { Guard, Thief } from './animals.ts';
import type { Ledger, Side } from './ledger.ts';
import type { Report } from './rules.ts';
import { plural } from '../../kit/format.ts';
import { ranked } from '../../kit/match/standings.ts';

export type Night = {
  /** The closest the guard came to raccoons posing. */
  clips: Report['clips'];
  title: string;
  winner: Side;
  guard: Guard;
  guardName: string;
  thieves: Thief[];
  nameOf: (id: number) => string;
  ledger: Ledger;
  /** Who guards the next night, or 0 when that isn't known. */
  next: number;
};

export const reportOf = (n: Night): Report => ({
  clips: n.clips,
  title: n.title,
  rows: [
    { id: n.guard.id, text: `${plural(n.guard.caught, 'catch', 'catches')}, ${plural(n.guard.fooled, 'false alarm')}` },
    ...n.thieves.map(t => ({ id: t.id, text: `${plural(t.stole, 'treasure')}, ${timesCaught(t)}` })),
  ],
  awards: awards(n),
  next: n.next,
  tally: tally(n),
});

const timesCaught = (t: Thief) => (t.caught ? `caught ${plural(t.caught, 'time')}` : 'never caught');

function awards({ guard, guardName, thieves, nameOf }: Night) {
  /** Whoever did most of something, if that was `least` or more. */
  const most = (of: (t: Thief) => number, least: number) => {
    const t = ranked(thieves, of)[0];
    return t && of(t) >= least ? t : null;
  };
  const out: string[] = [];
  const fingers = most(t => t.stole, 2);
  const statue = most(t => t.nerves, 1.5);
  const hero = most(t => t.freed, 1);
  if (fingers) out.push(`Stickiest paws: ${nameOf(fingers.id)}, ${plural(fingers.stole, 'treasure')}`);
  if (statue) out.push(`Best statue: ${nameOf(statue.id)}, ${Math.round(statue.nerves)} sec in the light`);
  if (hero) out.push(`Locksmith: ${nameOf(hero.id)}, freed ${hero.freed}`);
  if (guard.fooled > 1) out.push(`Art critic: ${guardName} grabbed ${guard.fooled} statues`);
  return out;
}

function tally({ ledger, winner }: Night) {
  const { won, streak } = ledger;
  const nights = `Nights won here: guards ${won.guard}, raccoons ${won.thieves}.`;
  if (streak < 2) return nights;
  return `${nights} ${winner === 'guard' ? 'Guards' : 'Raccoons'} have won ${streak} in a row.`;
}
