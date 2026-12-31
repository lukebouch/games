import './style.css';
import art from './art.svg';
import { controls } from './controls.ts';
import { field } from './field-view.ts';
import { panels } from './panels.ts';
import { GAME, type Input, type Own, type Player, type Settings, type View } from './rules.ts';
import * as sounds from './sounds.ts';
import { tutorial } from './tutorial.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { forDevice } from '../../kit/input/device.ts';
import { el } from '../../kit/ui/dom.ts';
import { effect } from '../../shared/client/audio.ts';

const HINT = {
  keys: 'Drag and release  ·  ← → turn  ·  ↑ ↓ power  ·  Space to lock',
  pad: 'Left stick to turn and set power  ·  A to lock',
  touch: 'Drag anywhere to aim. Release to lock.',
};
const AGAIN = {
  keys: 'Drag again or press Space to update your shot.',
  pad: 'Adjust with the stick and press A to change your shot.',
  touch: 'Drag again to change your shot.',
};

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const board = field(ctx);
  const panel = panels(ctx, board.canvas);
  const hand = controls(ctx, board.canvas);
  const brand = el('div', 'bb-name', 'Button ', el('b', '', 'Bonk'));
  const wrap = el('div', 'bb-wrap', el('div', 'bb-layout', brand, board.box, panel.ticket));
  ctx.stage.append(wrap);
  let latest: View | null = null;
  let me: Player | undefined;
  let locked: Input | null = null;

  return {
    view(next, mine) {
      const before = latest;
      latest = next;
      locked = mine?.shot ?? null;
      me = next.players.find(p => p.id === ctx.myId);
      hand.update(next, mine, me);
      if (panel.show(next, me)) board.invalidate();
      board.show(next);
      const left = Math.ceil(next.left);
      const aiming = next.phase === 'aim';
      ctx.clock(aiming ? left + 's' : next.phase === 'ready' ? String(left) : '');
      ctx.hint(
        ctx.spectating
          ? ''
          : me?.waiting
            ? 'You’ll play in the next round.'
            : next.phase === 'slide' || next.phase === 'score'
              ? 'Center 5  ·  Middle 3  ·  Outer 1'
              : forDevice(me?.locked ? AGAIN : HINT),
      );
      if (next.phase !== before?.phase) wrap.dataset.phase = next.phase;

      if (before?.phase === 'aim' && next.phase === 'slide') effect(sounds.slide, next.clock);
      else if (before && aiming && left <= 3 && Math.ceil(before.left) !== left) effect(sounds.snap, next.clock);
      else if (before?.phase === 'slide' && next.phase === 'score' && me?.gain) effect(sounds.win(me.gain), next.clock);
      if (next.hits.length) {
        const hit = next.hits.reduce((a, b) => (a.speed > b.speed ? a : b));
        effect(sounds.knock(hit.button, hit.speed), next.clock, hit.x / 50);
      }
    },
    rejoined: hand.reset,
    tick: hand.tick,
    frame(_now, dt) {
      if (!latest) return;
      const shot = hand.shot;
      if (shot) panel.power(shot.power);
      board.draw(dt, latest, me, shot, !!shot && shot.angle === locked?.angle && shot.power === locked.power);
    },
  };
}

export const buttonBonk = GAME.client({ art, tutorial, open });
