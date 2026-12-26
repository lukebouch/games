import './style.css';
import * as sounds from './sounds.ts';
import { predict } from './predict.ts';
import { GAME, type Input, type Own, type Settings, type View } from './rules.ts';
import { tutorial } from './tutorial.ts';
import { FieldView, across } from './field-view.ts';
import { panels } from './panels.ts';
import art from './art.svg';
import { effect } from '../../shared/client/audio.ts';
import { mmss, plural } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { forDevice } from '../../kit/input/device.ts';

const HINT = {
  keys: 'Run with WASD or arrows. Space dashes.',
  pad: 'Run with the left stick. A dashes.',
  touch: 'Drag on the left to run. Tap Dash to dash.',
};
/** The last seconds of a match are counted out loud. */
const COUNTED = 5;

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const { myId, spectating } = ctx;
  const ahead = predict(myId);
  // Parts of the page, in the order they lie on it: the field, the thumbs, then what goes over both.
  const field = new FieldView(ctx, ahead);
  const input = actions(ctx, {
    way: stick({ touch: { label: 'Run' } }),
    dash: button({ keys: ['Space'], pad: ['A', 'RT'], touch: { label: 'Dash', text: 'Dash' } }),
  });
  const panel = panels(ctx);

  let latest: View | null = null;
  let secondsLeft = 0;

  return {
    /** The server says how things are, 30 times a second. */
    view(next, own) {
      const was = latest?.phase;
      latest = next;
      const playing = next.phase === 'play';
      ahead.snap(next.players, next.time, own.ack, playing);
      field.show(next);

      const left = Math.ceil(next.left);
      if (playing && left <= COUNTED && left !== secondsLeft) effect(sounds.tick, next.clock);
      secondsLeft = left;

      if (was === 'ready' && playing) ctx.banner('Go!');
      else if (!playing || next.left < ctx.settings.minutes * 60 - 1) ctx.banner('');
      ctx.clock(playing ? mmss(next.left) : '');
      ctx.hint(spectating || !playing ? '' : forDevice(HINT));
      ctx.marks(new Map(next.players.map(p => [p.id, { note: plural(p.score, 'acorn') }])));
      panel.show(next);
      input.show(playing);
    },
    /** Our own controls go to the server and, without waiting for it, to our own copy of the match. */
    tick() {
      // Read in every phase, so a press from before one isn't waiting in it.
      const { way, dash } = input.read();
      field.tick();
      if (latest?.phase !== 'play') return;
      const control = ahead.send({ dx: way.x, dy: way.y, dash: dash.on }, !spectating); // the server never answers a spectator
      ctx.send(control);
      for (const hit of ahead.run(control)) {
        if (hit.e === 'dash' && hit.id === myId) effect(sounds.dash, latest.clock, across(hit.x));
      }
      panel.showBreath(ahead.find(myId)?.rest ?? 0);
    },
    frame: (now, dt) => field.frame(now, dt),
  };
}

export const acornRush = GAME.client({ art, tutorial, open });
