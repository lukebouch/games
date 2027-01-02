import type { View as Camera } from '../../kit/canvas/view.ts';
import type { Context } from '../../kit/game.ts';
import { device } from '../../kit/input/device.ts';
import { nextSpot, stepping } from '../../kit/input/focus.ts';
import { onKey } from '../../kit/input/guard.ts';
import { mod } from '../../kit/math.ts';
import { button, changed } from '../../kit/ui/dom.ts';
import { padReader, steps } from '../../shared/client/pad.ts';
import { PLATFORMS, post } from './rail.ts';
import { LETTERS } from './rolling.ts';
import type { Input, Settings, View } from './rules.ts';
import { where } from './tracks.ts';

export function owns(view: View, point: number, id: number) {
  return view.players[post(point, view.players.length)]?.id === id;
}
export function posts(view: View, id: number) {
  return PLATFORMS.filter(i => owns(view, i, id))
    .map(i => LETTERS[i])
    .join(' ');
}

function description(i: number, on: boolean) {
  const place = i % 2 ? 'platform ' + (i + +on) : on ? `exit for ${i + 1} and ${i + 2}` : 'around the loop';
  return 'Switch ' + LETTERS[i] + ' · ' + place;
}

export function controls(ctx: Context<Settings, Input>) {
  let latest: View | undefined;
  let cursor = 0;
  let pad = padReader();
  const step = stepping(0.22);
  const buttons = PLATFORMS.map(i => {
    const b = button('sg-switch', () => flip(i));
    b.disabled = true;
    b.dataset.switch = LETTERS[i];
    b.onfocus = () => {
      cursor = i;
    };
    if (!ctx.spectating) ctx.stage.append(b);
    return b;
  });
  function flip(i: number) {
    if (!latest || buttons[i].disabled) return;
    cursor = i;
    ctx.send({ point: i, serial: latest.points[i].serial });
  }

  function move(dx: number, dy: number) {
    const mine = buttons.filter(b => !b.disabled);
    if (!mine.length) return;
    const dest = nextSpot(mine, buttons[cursor], dx, dy);
    if (dest) cursor = buttons.indexOf(dest);
    if (device() !== 'pad') buttons[cursor].focus({ preventScroll: true });
  }
  function cycle(d: number) {
    const mine = buttons.filter(b => !b.disabled);
    if (!mine.length) return;
    const to = mod(mine.indexOf(buttons[cursor]) + d, mine.length);
    cursor = buttons.indexOf(mine[to]);
  }
  if (!ctx.spectating) {
    onKey(
      ctx.signal,
      {
        ...Object.fromEntries(PLATFORMS.map(i => ['Key' + LETTERS[i], () => flip(i)])),
        ArrowLeft: () => move(-1, 0),
        ArrowRight: () => move(1, 0),
        ArrowUp: () => move(0, -1),
        ArrowDown: () => move(0, 1),
      },
      { buttons: true },
    );
    onKey(ctx.signal, { Space: () => flip(cursor), Enter: () => flip(cursor) });
  }
  return {
    rejoined() {
      latest = undefined;
      pad = padReader();
    },
    view(v: View) {
      if (ctx.spectating) return;
      latest = v;
      for (const [i, b] of buttons.entries()) {
        const mine = owns(v, i, ctx.myId),
          on = v.points[i].thrown;
        if (!changed(b, `${mine}-${on}-${v.phase}`)) continue;
        b.disabled = !mine || v.phase !== 'play';
        b.ariaLabel = description(i, on);
        b.setAttribute('aria-pressed', String(on));
        b.title = b.ariaLabel;
      }
      if (!owns(v, cursor, ctx.myId)) cursor = buttons.findIndex(b => !b.disabled);
      if (cursor < 0) cursor = 0;
    },
    place(camera: Camera, dpr: number) {
      if (ctx.spectating) return;
      const target = Math.max(44, (86 * camera.k) / dpr) + 'px';
      for (const [i, b] of buttons.entries()) {
        const p = where(i),
          center = camera.at(p.x, p.y);
        b.style.left = center.x / dpr + 'px';
        b.style.top = center.y / dpr + 'px';
        b.style.width = b.style.height = target;
      }
    },
    get selected() {
      return !ctx.spectating && (device() === 'pad' || document.activeElement === buttons[cursor]) ? cursor : -1;
    },
    tick() {
      if (ctx.spectating) return;
      const p = pad();
      const { dx, dy } = p ? steps(p) : { dx: 0, dy: 0 };
      if (!latest || latest.phase !== 'play') return;
      if (step(dx, dy, performance.now() / 1000)) move(dx, dy);
      if (p?.hit('LB')) cycle(-1);
      if (p?.hit('RB')) cycle(1);
      if (p?.hit('A')) flip(cursor);
    },
  };
}
