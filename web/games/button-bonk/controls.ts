import { drag, nudge } from './aim.ts';
import type { Shot, Spot } from './physics.ts';
import type { Input, Own, Player, Settings, View } from './rules.ts';
import type { Context } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { onLeave } from '../../kit/input/guard.ts';

type Hold = Spot & { pointer: number; length: number; before: Shot };

export function controls(ctx: Context<Settings, Input>, canvas: HTMLCanvasElement) {
  const { signal, stage } = ctx;
  const keys = actions(ctx, {
    aim: stick(),
    lock: button({ keys: ['Space', 'Enter'], pad: ['A', 'RT'] }),
  });
  let round = 0;
  let shot: Shot | null = null;
  let held: Hold | null = null;
  const cancel = () => {
    if (held) shot = held.before;
    held = null;
  };
  const lock = () => {
    if (shot) ctx.send({ round, angle: shot.angle, power: shot.power });
  };
  const move = (e: PointerEvent) => {
    if (!held || held.pointer !== e.pointerId) return null;
    const next = drag(e.clientX - held.x, e.clientY - held.y, held.length);
    shot = next ?? held.before;
    return next;
  };
  if (!ctx.spectating) {
    stage.addEventListener(
      'pointerdown',
      e => {
        if (held || !shot || !e.isPrimary || e.button !== 0) return;
        const r = canvas.getBoundingClientRect();
        held = { pointer: e.pointerId, x: e.clientX, y: e.clientY, length: Math.min(r.width, r.height), before: shot };
        stage.setPointerCapture(e.pointerId);
        e.preventDefault();
      },
      { signal },
    );
    stage.addEventListener('pointermove', move, { signal });
    stage.addEventListener(
      'pointerup',
      e => {
        if (held?.pointer !== e.pointerId) return;
        if (move(e)) lock();
        held = null;
      },
      { signal },
    );
    stage.addEventListener(
      'lostpointercapture',
      e => {
        if (e.pointerId === held?.pointer) cancel();
      },
      { signal },
    );
    onLeave(cancel, signal);
  }

  return {
    update(v: View, own: Own, me?: Player) {
      if (!me || me.waiting || v.phase !== 'aim' || ctx.spectating) {
        held = shot = null;
      } else if (!shot || round !== v.round) {
        round = v.round;
        held = null;
        shot = own?.shot ?? { angle: Math.atan2(-me.y, -me.x), power: 0.43 };
      }
    },
    reset() {
      held = shot = null;
    },
    tick() {
      const { aim, lock: fire } = keys.read();
      if (!shot || held) return;
      if (aim.x || aim.y) shot = nudge(shot, aim.x, aim.y);
      if (fire.hit) lock();
    },
    get shot() {
      return shot;
    },
  };
}
