import { READY, type Settings, type View, type Input } from './rules.ts';
import type { Context } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Card, Countdown, Intro, Scores } from '../../kit/ui/parts.ts';

type Row = { id: number; name: string; color: number; kills: number };
/** From how many seconds left the countdown shows, after the game's name has. */
const COUNT_FROM = READY - 1;

/** The countdown before a match and how everyone did after it. Call what this gives with each view. */
export function cards(ctx: Context<Settings, Input>, nameOf: (id: number) => string) {
  const { stage, signal, myId, spectating } = ctx;
  const tip = spectating ? '' : 'Farm the wheat with your hoe and sell it to the Trader.';
  const intro = mount<number>(stage, signal, left => [
    left > COUNT_FROM ? Intro({ name: 'JailBreak', tip }) : null,
    Countdown({ left, from: COUNT_FROM }),
  ]);
  const result = mount<{ title: string; rows: Row[] }>(stage, signal, ({ title, rows }) =>
    Card({
      title,
      children: Scores({
        rows,
        id: r => r.id,
        me: r => r.id === myId,
        color: r => r.color,
        columns: [{ name: true, cell: r => r.name }, { cell: r => `${r.kills} knocked out` }],
      }),
    }),
  );
  return (v: View) => {
    intro.show(v.phase === 'ready' ? Math.ceil(v.left) : null);
    if (v.phase !== 'over') {
      result.show(null);
      return;
    }
    const rows = v.players.map(({ id, color, kills }) => ({ id, name: nameOf(id), color, kills }));
    result.show({ title: v.won ? `${v.escapee} escaped!` : 'Still locked up', rows });
  };
}
