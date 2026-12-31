import { COLORS, type Person } from '../protocol.ts';
import type { Manifest } from './game.ts';
import { Icon } from './icon.tsx';
import './vote.css';

export const voteCount = (n: number) => (n === 1 ? '1 vote' : n + ' votes');

// With the shelf a long scroll on a phone, the leading game may be out of sight.
export function standings(games: Manifest[], votes: Record<number, string>) {
  const all = Object.values(votes);
  const tally = games.map(({ info }) => ({ name: info.name, n: all.filter(id => id === info.id).length }));
  const most = Math.max(0, ...tally.map(g => g.n));
  if (!most) return 'Guests can vote for a game. The host has the final say.';
  const top = tally.filter(g => g.n === most);
  if (top.length === 1) return `${top[0].name} leads with ${voteCount(most)}.`;
  const who = top.length === 2 ? `${top[0].name} and ${top[1].name}` : `${top.length} games`;
  return `${who} are tied with ${voteCount(most)} each.`;
}

/** The same colors as the player list. The count and names work without them. */
export function Ballot({ voters }: { voters: Person[] }) {
  const names = voters.map(p => p.name).join(', ');
  return (
    <span class="ballot" title={names || undefined}>
      <Icon d="M10 17S2 12 2 7a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 18 7c0 5-8 10-8 10Z" />
      {voters.length ? voteCount(voters.length) : 'Vote'}
      {voters.length > 0 && (
        <span class="voters" role="img" aria-label={`From ${names}`}>
          {voters.slice(0, 3).map(p => (
            <i key={p.id} style={{ background: COLORS[p.color] }} />
          ))}
        </span>
      )}
    </span>
  );
}
