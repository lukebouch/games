// What lies over the field: how it starts, how it ended, and our breath for the next dash.
import { nameOf } from './names.ts';
import { REST } from './physics.ts';
import type { Input, Settings, View } from './rules.ts';
import { nth } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { placeOf, ranked } from '../../kit/match/standings.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Card, Countdown, Intro, Meter, Scores } from '../../kit/ui/parts.ts';

type Standing = { id: number; name: string; color: number; score: number; place: number };

export function panels(ctx: Context<Settings, Input>) {
  const { myId, signal, spectating, stage } = ctx;
  const breath = mount<number>(stage, signal, value => Meter({ label: 'Dash', value }), { cls: 'acorn-rush-dash' });
  const intro = mount<number>(stage, signal, left => [
    left > 2 ? Intro({ name: 'Acorn Rush', tip: spectating ? '' : 'Your stump has your color round it.' }) : null,
    Countdown({ left, from: 2 }),
  ]);
  const results = mount<Standing[]>(stage, signal, rows =>
    Card({
      title: 'Acorns',
      children: Scores({
        rows,
        id: r => r.id,
        me: r => r.id === myId,
        color: r => r.color,
        columns: [{ cell: r => nth(r.place) }, { name: true, cell: r => r.name }, { cell: r => r.score }],
      }),
    }),
  );
  const standings = ({ players }: View): Standing[] =>
    ranked(players, p => p.score).map(p => ({
      id: p.id,
      color: p.color,
      score: p.score,
      name: nameOf(ctx, p.id),
      place: placeOf(players, p, q => q.score),
    }));
  return {
    show(view: View) {
      intro.show(view.phase === 'ready' ? Math.ceil(view.left) : null);
      results.show(view.phase === 'over' ? standings(view) : null);
    },
    /** `rest` is how long until we can dash again. In steps, so it isn't drawn every tick. */
    showBreath(rest: number) {
      breath.show(spectating ? null : Math.round((1 - rest / REST) * 20) / 20);
    },
  };
}
