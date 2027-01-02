// What a TV shows beside the battle: how many wizards each side has left, and how everyone is doing.
import type { View } from './rules.ts';
import { mmss, plural } from '../../kit/format.ts';
import type { Coverage } from '../../shared/client/broadcast.tsx';

/** A fighter as the views tell of them, by the names of the fields in play/code/wire.js. */
export type Seen = { id: number; name: string; role: string; alive: boolean; limbo: boolean; kills: number };
/** One of the five peoples, from TEAM in play/code/view.js. */
export type People = { name: string; one: string; ui: string };
type Held = { team: 0 | 1; left: number } | null;

const teamOf = (p: Seen) => (p.id < 6 ? 0 : 1);
const wizard = (p: Seen) => p.role === 'wizard';
/** A wizard who falls in the enemy Wellspring comes back. Any other is lost. */
const lost = (p: Seen) => wizard(p) && !p.alive && !p.limbo;

export function coverageOf(v: View, fighters: readonly Seen[], peoples: readonly People[]): Coverage {
  const sides = v.kinds.map(k => peoples[k]);
  const rows = [...fighters].sort((a, b) => +wizard(b) - +wizard(a) || a.id - b.id);
  return {
    phase: v.phase,
    title: titleOf(v, fighters, sides),
    rows: rows.map(p => ({
      id: p.id,
      name: p.name,
      color: sides[teamOf(p)].ui,
      stat: [p.role[0].toUpperCase() + p.role.slice(1), plural(p.kills, 'kill'), !p.alive && !lost(p) && 'Down']
        .filter(Boolean)
        .join(' · '),
      out: lost(p),
    })),
  };
}

function titleOf(v: View, fighters: readonly Seen[], sides: People[]) {
  if (v.won) return `The ${sides[v.won[0]].name} win!`;
  const held = v.held as Held;
  if (held) return `${sides[held.team].name} hold the ${sides[1 - held.team].one} Wellspring · ${mmss(held.left)}`;
  const left = sides.map((_, team) => fighters.filter(p => teamOf(p) === team && wizard(p) && !lost(p)).length);
  return `Wizards left: ${sides[0].name} ${left[0]}, ${sides[1].name} ${left[1]}`;
}
