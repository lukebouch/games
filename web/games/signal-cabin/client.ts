import './style.css';
import art from './art.svg';
import { cabin, report } from './cabin.ts';
import { controls, owns, posts } from './hand.ts';
import { landscape } from './island.ts';
import { nameOf } from './names.ts';
import { upright } from './paint.ts';
import { PLATFORMS, post } from './rail.ts';
import { highlight, lever, locomotive, station } from './rolling.ts';
import { GAME, type Input, type Own, type Settings, type View } from './rules.ts';
import * as sounds from './sounds.ts';
import { LAND } from './tracks.ts';
import { tutorial } from './tutorial.ts';
import { windmill } from './village.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import { fitWorld, scaled, type View as Camera } from '../../kit/canvas/view.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { forDevice } from '../../kit/input/device.ts';
import { el, keyed, text } from '../../kit/ui/dom.ts';
import { effect } from '../../shared/client/audio.ts';
import { COLORS, TICK } from '../../shared/protocol.ts';

const HINT = {
  keys: 'Click a gold switch or press its letter.',
  touch: 'Tap a gold switch to turn the track.',
  pad: 'Stick to select · A to switch · LB/RB to cycle',
};

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const stage = new Stage(
    ctx.stage,
    'An island railway. Trains travel clockwise. Match each train’s number to a platform.',
    { opaque: true },
  );
  const hand = controls(ctx);
  const ann = el('div', 'sg-ann');
  ann.setAttribute('role', 'status');
  const extent = el('div', 'sg-extent');
  ctx.stage.append(extent, ann);
  const keyedView = keyed();
  let latest: View | undefined;
  let camera: Camera | undefined;
  let elapsed = 0;
  let font = 0;
  document.fonts.ready.then(() => {
    font++;
  });
  const watch = new ResizeObserver(() => {
    camera = undefined;
  });
  watch.observe(extent);
  watch.observe(ctx.stage);
  ctx.signal.addEventListener('abort', () => watch.disconnect());
  return {
    view(v, own) {
      const last = latest;
      latest = v;
      elapsed = 0;
      hand.view(v);
      const delivered = `${v.delivered}/${ctx.settings.trains}`;
      ctx.clock(v.phase === 'ready' ? String(Math.ceil(v.left)) : delivered);
      ctx.hint(
        ctx.spectating ? '' : v.phase === 'over' ? `${v.wrong} misrouted · ${v.missed} missed` : forDevice(HINT),
      );
      keyedView('crew', v.players, () => {
        ctx.marks(new Map(v.players.map(p => [p.id, { note: posts(v, p.id) }])));
      });
      // The TV advances its lineup and captures replay frames even between arrivals.
      ctx.broadcast?.({
        board: stage.cv,
        phase: v.phase,
        title: delivered + ' delivered',
        rows: v.players.map(p => ({ id: p.id, name: nameOf(ctx, p.id), color: p.color, stat: posts(v, p.id) })),
      });
      if (!last) return;
      if (own && v.points.some((p, i) => p.thrown !== last.points[i].thrown && owns(v, i, ctx.myId)))
        effect(sounds.points, v.clock);
      const departed = v.trains.at(-1);
      if (departed && departed.id > (last.trains.at(-1)?.id ?? -1)) {
        effect(sounds.whistle, v.clock);
        text(ann, 'Train for platform ' + (departed.destination + 1) + ' departing.');
      }
      if (v.last && v.last.id !== last.last?.id) {
        effect(sounds.arrival(v.last.destination === v.last.platform), v.clock);
        text(ann, report(v.last) + '. ' + delivered + ' delivered.');
      }
    },
    rejoined() {
      // The next full view establishes the new baseline for sounds and switch serials.
      latest = undefined;
      hand.rejoined();
    },
    tick: hand.tick,
    frame(now, dt) {
      const v = latest;
      const previousWidth = stage.w,
        previousHeight = stage.h;
      if (!v || !stage.begin()) return;
      const { g, w, h, dpr } = stage;
      if (!camera || previousWidth !== w || previousHeight !== h) {
        camera = fitWorld(stage, LAND, { px: scaled(ctx.covered(stage.cv), dpr), turn: 1.02 });
        hand.place(camera, dpr);
      }
      const view = camera;
      const { turned } = view;
      stage.still(String(font), view, base => {
        landscape(base, w, h, view);
        for (const n of PLATFORMS) station(base, n, turned);
      });
      view.apply(g);
      upright(g, 293, 449, turned, () => windmill(g, still() ? 0.14 : now * 0.46));
      cabin(g, v, ctx.settings.trains, turned);
      for (const [i, p] of v.points.entries()) highlight(g, i, p.thrown);
      const selected = hand.selected;
      for (const i of PLATFORMS) {
        const player = v.players[post(i, v.players.length)];
        lever(
          g,
          i,
          turned,
          owns(v, i, ctx.myId),
          selected === i,
          player && v.players.length > 1 ? COLORS[player.color] : '',
        );
      }
      elapsed = Math.min(0.12, elapsed + dt);
      for (const train of v.trains) locomotive(g, train, v.time - 1 + elapsed / TICK, turned);
    },
  };
}
export const signalCabin = GAME.client({ art, tutorial, open });
