import './style.css';
import art from './art.svg';
import { Field } from './field-view.ts';
import { nameOf } from './names.ts';
import { panels } from './panels.ts';
import { distance } from './river.ts';
import { GAME, RIVERS, type Input, type Own, type Settings, type View } from './rules.ts';
import { tutorial } from './tutorial.ts';
import { plural } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { forDevice } from '../../kit/input/device.ts';

const HINT = {
  keys: 'Paddle with WASD or arrows. Press Space or click when a pup glows.',
  pad: 'Paddle with the left stick. Press A or RT when a pup glows.',
  touch: 'Drag on the left to paddle. Tap Throw when a pup glows.',
};

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const field = new Field(ctx);
  const input = actions(
    ctx,
    {
      way: stick({ touch: { label: 'Paddle' } }),
      cast: button({
        keys: ['Space'],
        pad: ['A', 'RT'],
        mouse: 0,
        touch: { label: 'Throw', text: 'Throw' },
      }),
    },
    { surface: field.canvas },
  );
  const panel = panels(ctx);
  const length = distance(ctx.settings.pups);
  ctx.place(RIVERS[ctx.settings.river]);
  let seq = 0,
    playing = false;
  return {
    view(v) {
      field.show(v);
      playing = v.phase === 'play';
      input.show(playing);
      panel(v);
      ctx.hint(ctx.spectating || !playing ? '' : forDevice(HINT));
      ctx.clock(playing ? Math.ceil(length - v.raft.d) + ' m' : '');
      ctx.marks(new Map(v.players.map(p => [p.id, { note: plural(p.saves, 'ring save') }])));
      ctx.broadcast?.({
        board: field.canvas,
        phase: v.phase,
        title: v.raft.saved + ' of ' + ctx.settings.pups + ' safe',
        rows: v.players.map(p => ({
          id: p.id,
          name: nameOf(ctx, p.id),
          color: p.color,
          stat: plural(p.saves, 'ring save'),
        })),
      });
    },
    tick() {
      const { way, cast } = input.read();
      if (!playing || ctx.spectating) return;
      // Downstream is right on a wide screen and up on a tall one.
      const dx = field.wide ? way.y : way.x;
      const dy = field.wide ? way.x : -way.y;
      ctx.send({ seq: ++seq, dx, dy, cast: cast.on });
    },
    rejoined() {
      seq = 0;
    },
    frame: (_now, dt) => field.frame(dt),
  };
}

export const rapidRescue = GAME.client({ art, tutorial, open });
