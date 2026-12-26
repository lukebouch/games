import './style.css';
import * as sounds from './sounds.ts';
import { Arena } from './arena.ts';
import { Field, type Seen } from './field.ts';
import { makeHud } from './hud.ts';
import { OwnTank } from './own-tank.ts';
import {
  GAME,
  INFO,
  ROBOTS,
  inEffect,
  wire,
  type GameEvent,
  type Input,
  type Own,
  type Settings,
  type View,
} from './rules.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import { LEAD } from '../../shared/music.ts';
import { effect, serverTime } from '../../shared/client/audio.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, aim, button, stick } from '../../kit/input/actions.ts';
import { isRobot, robotName } from '../../kit/robots.ts';

// Settings were saved under this key back when this was the only game.
try {
  const old = localStorage.getItem('settings');
  if (old !== null) {
    localStorage.setItem('settings:' + INFO.id, old);
    localStorage.removeItem('settings');
  }
} catch {
  /* private mode */
}

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const { myId } = ctx;
  const settings = inEffect(ctx.settings);
  const field = new Field();
  const tank = new OwnTank(field, settings, myId);
  const arena = new Arena(ctx, settings, field, tank);
  const { shots } = arena;
  const input = controls(ctx, settings, arena.canvas);
  const showHud = makeHud(ctx, settings, arena.canvas);
  let latest: Seen | null = null;

  const nameOf = (id: number) =>
    isRobot(id) ? robotName(ROBOTS, id) : (ctx.players().find(p => p.id === id)?.name ?? '');

  function withNames(view: View, own: Own): Seen {
    const room = ctx.players();
    return {
      ...view,
      players: view.players.map(p => ({
        ...p,
        // Your own tank as the match has it, not to the thousandth, since it is what you are predicted from.
        ...(p.id === myId ? own.me : null),
        name: nameOf(p.id),
        connected: isRobot(p.id) || !!room.find(q => q.id === p.id)?.connected,
      })),
    };
  }

  function onDeath({ id, by, shot }: Extract<GameEvent, { e: 'dead' }>, clock: number) {
    const name = (who: number) => nameOf(who) || 'Someone';
    effect(id === myId ? sounds.myDeath : sounds.dead, clock);
    if (id === by) ctx.feed(`${name(id)} ${shot ? 'shot' : 'blew up'} themselves`);
    else ctx.feed(`${name(by)} ${shot ? 'shot' : 'got'} ${name(id)}`);
  }

  function onEvent(e: GameEvent, now: number, view: View) {
    const { clock } = view;
    switch (e.e) {
      case 'drop':
      case 'lob':
      case 'bounce':
        effect(sounds[e.e], clock, field.across(e.cell));
        break;
      case 'shot': {
        const heard = e.by === myId && shots.confirm(e.id, view); // one of ours made its sound as it was fired
        if (!heard) effect(sounds.shot, clock, field.across(e.cell));
        break;
      }
      case 'boom':
        arena.boom(e.cells, e.boxes, now);
        effect(sounds.boom(e.boxes.length), clock, field.across(e.cells[0]));
        break;
      case 'dead':
        onDeath(e, clock);
        break;
    }
  }

  return {
    view(view, own) {
      const now = performance.now() / 1000;
      field.take(view.map);
      latest = withNames(view, own);
      arena.show(latest, now);
      for (const e of view.events) onEvent(e, now, view);
      shots.answered(own.ack);
      tank.reconcile(latest, own.ack);
      showHud(latest);
    },
    tick() {
      const { drive, aim, fire, bomb } = input.read();
      const trigger = fire.on || aim.released;
      arena.pointing = aim;
      if (latest?.phase !== 'play') return;
      const at = tank.body && arena.aimFrom(tank.body);
      const { dx, dy } = drive;
      const { seq, fired } = tank.tick(drive, trigger, latest);
      ctx.send({ seq, dx, dy, a: bomb.on, f: trigger, aim: at });
      shots.tick();
      const { body } = tank;
      if (!fired || !body) return;
      shots.fired(seq, field.grid.fire(body, at ?? body.angle, field.map));
      const soon = (serverTime() ?? latest.clock) - LEAD; // now, not after the music's lead
      effect(sounds.shot, soon, field.across(field.grid.cellOf(body.x, body.y)));
    },
    frame: (now, dt, part = 1) => arena.frame(now, dt, part),
    rejoined() {
      tank.rejoined();
      shots.rejoined();
    },
  };
}

function controls(ctx: Context<Settings, Input>, { bombs, turrets }: Settings, surface: HTMLCanvasElement) {
  return actions(
    ctx,
    {
      drive: stick({ touch: { label: 'Drive', cls: 'thumb drive' } }),
      aim: aim(turrets ? { touch: { label: 'Aim, let go to fire', cls: 'thumb aim', in: 'thumbs' } } : {}),
      fire: button(turrets ? { keys: ['KeyF'], pad: ['RB', 'RT'], mouse: 0 } : {}),
      bomb: button({
        keys: ['Space'],
        pad: ['A', 'LB', 'LT'],
        ...(bombs ? { touch: { label: 'Bomb', cls: 'thumb bomb', in: 'thumbs' } } : {}),
      }),
    },
    { surface },
  );
}

export const boomParty = GAME.client({ art, tutorial, open, wire });
