import './style.css';
import art from './art.svg';
import { FRUIT, type Bid } from './auction.ts';
import { nameOf } from './names.ts';
import { stalls } from './stalls.tsx';
import { GAME, type Input, type Own, type Settings, type Shopper, type View } from './rules.ts';
import * as sounds from './sounds.ts';
import { tutorial } from './tutorial.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { clamp, mod } from '../../kit/math.ts';
import { ranked } from '../../kit/match/standings.ts';
import { forDevice } from '../../kit/input/device.ts';
import { onKey } from '../../kit/input/guard.ts';
import { effect } from '../../shared/client/audio.ts';
import { padReader, steps } from '../../shared/client/pad.ts';

const HINT = {
  keys: '1–3 pick a stall  ·  ↑ ↓ set price  ·  Space to bid',
  pad: '← → pick a stall  ·  ↑ ↓ set price  ·  A to bid',
  touch: 'Equal bids at the same stall cancel out.',
};

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  let latest: View | null = null;
  let me: Shopper | undefined;
  let sealed: Bid | null = null;
  let fruit = 0;
  let price = 3;
  let restore = true;

  const panel = stalls(ctx, { choose, change, confirm });
  function draw() {
    if (!latest) return;
    const { phase, left, round, stars, players } = latest;
    return panel.show({
      phase,
      round,
      stars,
      seconds: phase === 'ready' ? Math.ceil(left) : 0,
      people: ranked(players, p => p.score).map(p => ({ ...p, name: nameOf(ctx, p.id) })),
      fruit,
      price,
      sealed,
    });
  }
  function choose(index: number) {
    if (!me || latest?.phase !== 'bid') return;
    fruit = mod(index, FRUIT.length);
    draw();
  }
  function change(delta: number) {
    if (!me || latest?.phase !== 'bid') return;
    const next = clamp(price + delta, 1, me.coins);
    if (price !== next) effect(sounds.coin, latest.clock);
    price = next;
    draw();
  }
  function confirm() {
    if (!me || latest?.phase !== 'bid' || (price === sealed?.coins && fruit === sealed.fruit)) return;
    ctx.send({ round: latest.round, fruit, coins: price });
  }

  const pad = padReader();
  let x = 0;
  let y = 0;
  let held = 0;
  if (!ctx.spectating) {
    const more = () => change(1),
      less = () => change(-1);
    onKey(
      ctx.signal,
      {
        Digit1: () => choose(0),
        Digit2: () => choose(1),
        Digit3: () => choose(2),
        ArrowLeft: () => choose(fruit - 1),
        ArrowRight: () => choose(fruit + 1),
        ArrowUp: more,
        ArrowDown: less,
        Equal: more,
        Minus: less,
        NumpadAdd: more,
        NumpadSubtract: less,
      },
      { buttons: true, repeat: true },
    );
    // Leave native activation alone while keyboard focus is on a button.
    onKey(ctx.signal, { Space: confirm, Enter: confirm, NumpadEnter: confirm });
  }

  return {
    view(next, own) {
      const was = latest;
      latest = next;
      me = next.players.find(p => p.id === ctx.myId);
      if (restore || was?.round !== next.round) {
        fruit = own?.bid?.fruit ?? 0;
        price = own?.bid?.coins ?? Math.min(me?.coins ?? 3, 3);
        restore = false;
      } else if (
        next.phase === 'bid' &&
        own?.bid &&
        (own.bid.fruit !== sealed?.fruit || own.bid.coins !== sealed.coins)
      ) {
        effect(sounds.stamp, next.clock);
      }
      sealed = own?.bid ?? null;
      const sold = next.phase === 'sold';
      if (was?.phase === 'bid' && sold) effect(sounds.bell, next.clock);
      ctx.clock(sold ? '' : Math.ceil(next.left) + 's');
      ctx.hint(
        ctx.spectating
          ? ''
          : !me && next.round < ctx.settings.rounds
            ? 'Join in at the next auction.'
            : sold
              ? 'Only winners pay. Each set of three different fruit earns 5 extra stars.'
              : forDevice(HINT),
      );
      if (draw()) ctx.marks(new Map(next.players.map(p => [p.id, { note: p.score + ' ★' }])));
      // The TV's lineup advances even when the stalls stay the same between bids.
      ctx.broadcast?.({
        phase: next.phase,
        title: `Auction ${next.round} of ${ctx.settings.rounds}`,
        rows: ranked(next.players, p => p.score).map(({ id, score, color }) => ({
          id,
          name: nameOf(ctx, id),
          color,
          stat: score + ' ★',
        })),
      });
    },
    rejoined() {
      restore = true;
    },
    tick() {
      if (ctx.spectating) return;
      const p = pad();
      const { dx, dy } = p ? steps(p) : { dx: 0, dy: 0 };
      if (dx && dx !== x) choose(fruit + dx);
      else if (p?.hit('LB', 'RB')) choose(fruit + (p.hit('LB') ? -1 : 1));
      if (dy && (dy !== y || (held >= 22 && held % 7 === 0))) change(-dy);
      held = dy && dy === y ? held + 1 : 0;
      x = dx;
      y = dy;
      if (p?.hit('A')) confirm();
    },
  };
}

export const moonMarket = GAME.client({ art, tutorial, open });
