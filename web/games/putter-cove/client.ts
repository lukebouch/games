import './style.css';
import art from './art.svg';
import { GAME, type Input, type Own, type Player, type Settings, type View } from './rules.ts';
import { courseOf, numberAt } from './courses.ts';
import { fitCourse } from './fit.ts';
import { board } from './board.ts';
import { club } from './club.ts';
import { nameOf } from './names.ts';
import { panels } from './panels.ts';
import { scorecard } from './scorecard.ts';
import * as sounds from './sounds.ts';
import { tutorial } from './tutorial.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import type { View as Camera } from '../../kit/canvas/view.ts';
import type { Screen, Context } from '../../kit/game.ts';
import { forDevice } from '../../kit/input/device.ts';
import { ranked } from '../../kit/match/standings.ts';
import { effect } from '../../shared/client/audio.ts';

const HINT = {
  keys: 'Click a spot or drag back · Arrows to aim and set power · Space to putt',
  touch: 'Tap a spot or pull back and release.',
  pad: 'Stick to turn and set power · LB for precision · A to putt',
};

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const stage = new Stage(ctx.stage, 'Mini golf. Find the ball under the gold arrow and putt toward the flag.', {
    opaque: true,
    cls: 'pc-board',
  });
  const book = scorecard(ctx);
  const panel = panels(ctx, book.open);
  const hand = club(ctx, stage.cv, book.open);
  const layout = courseOf(ctx.settings);
  const course = board(stage, id => nameOf(ctx, id), layout);
  let camera: Camera | undefined;
  let latest: View | undefined;
  let me: Player | undefined;
  let elapsed = 0;
  const watch = new ResizeObserver(() => {
    camera = undefined;
  });
  watch.observe(panel.extent);
  watch.observe(ctx.stage);
  ctx.signal.addEventListener('abort', () => watch.disconnect());
  return {
    get resultAction() {
      return book.resultAction;
    },
    view(v, own) {
      const last = latest;
      latest = v;
      elapsed = 0;
      hand.view(v, own);
      const was = me;
      me = ctx.spectating ? undefined : v.players.find(p => p.id === ctx.myId);
      panel.view(v, me);
      book.view(v);
      ctx.clock(v.phase === 'play' ? Math.ceil(v.left) + 's' : '');
      ctx.hint(
        ctx.spectating
          ? ''
          : v.phase === 'card'
            ? ctx.settings.holes === 1
              ? 'Rematch plays this green again.'
              : 'Lowest total wins.'
            : v.phase === 'over'
              ? ''
              : forDevice(HINT),
      );
      ctx.broadcast?.({
        title: `${numberAt(layout, v.hole)} · ${layout.holes[v.hole].name}`,
        phase: v.phase,
        board: stage.cv,
        rows: ranked(v.players, p => -p.score).map(p => ({
          id: p.id,
          color: p.color,
          name: nameOf(ctx, p.id),
          stat: p.score + ' total · ' + (p.ball.in ? 'In for ' + p.strokes : p.strokes + ' played'),
        })),
      });
      if (last?.hole !== v.hole) return;
      for (const p of v.players) {
        if (p.ball.in && !last.players.find(q => q.id === p.id)?.ball.in) course.drop(p.id, performance.now() / 1000);
      }
      if (!me || !was) return;
      if (me.strokes > was.strokes) effect(sounds.tap, v.clock);
      if (me.ball.in && !was.ball.in) effect(sounds.drop, v.clock);
      else if (me.ball.trips > was.ball.trips) effect(sounds.pipe, v.clock);
      else if (me.ball.hits > was.ball.hits) effect(sounds.bank, v.clock);
    },
    rejoined() {
      latest = undefined;
      hand.reset();
    },
    tick: hand.tick,
    frame(now, dt) {
      const w = stage.w,
        h = stage.h,
        dpr = stage.dpr;
      if (!latest || !stage.begin()) return;
      if (!camera || w !== stage.w || h !== stage.h || dpr !== stage.dpr) {
        const layout = fitCourse(stage, ctx.covered(stage.cv));
        panel.extent.classList.toggle('wide', layout.wide);
        camera = layout.camera;
        hand.place(camera);
      }
      const shot = hand.shot;
      panel.aim(shot);
      course.draw(camera, latest, me, shot, hand.pulling, ctx.settings.guide, elapsed, now);
      elapsed += dt;
    },
  };
}
export const putterCove = GAME.client({ art, tutorial, open });
