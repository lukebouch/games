import type { Input, Own, Player, Settings, View } from './rules.ts';
import type { Context } from '../../kit/game.ts';
import type { View as Camera } from '../../kit/canvas/view.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { onLeave } from '../../kit/input/guard.ts';
import { pointIn } from '../../kit/input/pointer.ts';
import { clamp, turn } from '../../kit/math.ts';
import { courseOf } from './courses.ts';
import { LIMIT, type Point } from './course.ts';
import { aimAt, resting, type Shot } from './roll.ts';

type Drag = Point & { id: number; pulled: boolean };
export function club(ctx: Context<Settings, Input>, cv: HTMLCanvasElement, open: () => void) {
  const { signal } = ctx;
  const keys = actions(ctx, {
    aim: stick(),
    hit: button({ keys: ['Space', 'Enter', 'NumpadEnter'], pad: ['A'] }),
    fine: button({ keys: ['ShiftLeft', 'ShiftRight'], pad: ['LB'] }),
    flag: button({ keys: ['KeyF'], pad: ['Y'] }),
    card: button({ keys: ['KeyC'], pad: ['X'] }),
  });
  let v: View | undefined;
  let me: Player | undefined;
  let camera: Camera | undefined;
  let shot: Shot = { angle: 0, power: 0.5 };
  let drag: Drag | undefined;
  let pending = false;
  let ack = 0;
  let until = 0;
  const eligible = () =>
    !ctx.spectating && v?.phase === 'play' && v.left > 0 && me && !me.ball.in && resting(me.ball) && me.strokes < LIMIT;
  const ready = () => eligible() && (!pending || performance.now() >= until);
  function reset() {
    drag = undefined;
    pending = false;
    if (!me || !v) return;
    shot = aimAt(me.ball, courseOf(ctx.settings).holes[v.hole].cup);
  }
  function send() {
    if (!v || !me || !ready() || shot.power < 0.04) return;
    ctx.send({ hole: v.hole, stroke: me.strokes, ...shot });
    pending = true;
    until = performance.now() + 1500;
  }
  function aim(e: PointerEvent) {
    if (!camera || !me) return;
    const end = camera.world(pointIn(cv, e));
    if (drag) {
      const x = drag.x - end.x,
        y = drag.y - end.y;
      const length = Math.hypot(x, y);
      if (length * camera.k >= (8 * cv.width) / cv.clientWidth) drag.pulled = true;
      if (drag.pulled) {
        shot = { angle: Math.atan2(y, x), power: clamp(length / 232, 0, 1) };
        return;
      }
    }
    shot = aimAt(me.ball, end);
  }
  if (!ctx.spectating) {
    cv.addEventListener(
      'pointerdown',
      e => {
        if (!ready() || e.button !== 0 || drag || !camera || !e.isPrimary) return;
        cv.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, pulled: false, ...camera.world(pointIn(cv, e)) };
        aim(e);
      },
      { signal },
    );
    cv.addEventListener(
      'pointermove',
      e => {
        if (ready() && (drag ? drag.id === e.pointerId : e.pointerType === 'mouse')) aim(e);
      },
      { signal },
    );
    cv.addEventListener(
      'pointerup',
      e => {
        if (!drag || e.pointerId !== drag.id) return;
        aim(e);
        const cancel = drag.pulled && shot.power < 0.09;
        drag = undefined;
        if (cancel) reset();
        else send();
      },
      { signal },
    );
    cv.addEventListener(
      'lostpointercapture',
      e => {
        if (drag?.id === e.pointerId) reset();
      },
      { signal },
    );
    cv.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    onLeave(() => {
      drag = undefined;
    }, signal);
  }
  return {
    view(next: View, own: Own) {
      const was = me,
        prev = v?.hole;
      v = next;
      me = next.players.find(p => p.id === ctx.myId);
      if (own?.ack !== ack) pending = false;
      ack = own?.ack ?? 0;
      if (!me || !was || prev !== v.hole || me.strokes !== was.strokes || resting(me.ball) !== resting(was.ball))
        reset();
    },
    reset,
    place(next: Camera) {
      if (drag) reset();
      camera = next;
    },
    get shot() {
      return ready() && shot.power >= 0.04 ? shot : null;
    },
    get pulling() {
      return !!drag?.pulled;
    },
    tick() {
      if (ctx.spectating) return;
      const { aim, hit, flag, fine, card } = keys.read();
      if (card.hit && v && v.phase !== 'over') return open();
      if (!ready() || drag) return;
      if (flag.hit) reset();
      if (aim.x || aim.y)
        shot = {
          angle: turn(shot.angle + aim.x * (fine.on ? 0.006 : 0.035)),
          power: clamp(shot.power - aim.y * (fine.on ? 0.002 : 0.009), 0.04, 1),
        };
      if (hit.hit) send();
    },
  };
}
