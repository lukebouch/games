// Pointing something out to your team, and ordering the robots on your side about.
import { relabel, touchZone } from '../../../engine/screen/stage.ts';
import { isRobot } from '../../../kit/robots.ts';
import { el, show } from '../../../kit/ui/dom.ts';
import { sector } from '../command.ts';
import { ORDERS, type Own, type Reply, type View } from '../protocol.ts';
import type { Play } from './play.ts';

/** How far from the middle of the wheel each order is written, in hundredths of its width. */
const OUT = 43;

export class Orders {
  private readonly play: Play;
  private readonly button = touchZone('pb-touch', 'orders', 'Tap to ping, drag for team orders', 'Team');
  private readonly middle = el('b');
  private readonly labels = ORDERS.map((name, i) => {
    const label = el('span', '', name);
    label.style.left = `${50 + OUT * Math.sin(i * sector)}%`;
    label.style.top = `${50 - OUT * Math.cos(i * sector)}%`;
    return label;
  });
  private readonly wheel = el('div', 'pb-orders', this.middle, ...this.labels);
  /** What the wheel was last drawn with. */
  private drawn: { source: Play['input']['command']['source']; selected: number } = { source: null, selected: -1 };

  constructor(play: Play) {
    this.play = play;
    const { ctx, input } = play;
    this.wheel.hidden = this.button.hidden = true;
    if (!ctx.spectating) ctx.stage.append(this.button, this.wheel);
    input.command.send = order => ctx.send({ a: 'order', order });
    this.drag(ctx.signal);
  }
  private drag(signal: AbortSignal) {
    const { button } = this;
    const { input } = this.play;
    const { command } = input;
    let finger = -1;
    let tap = false;
    let from = { x: 0, y: 0 };
    button.addEventListener(
      'pointerdown',
      e => {
        if (!input.active || !input.canPing || command.source || finger !== -1) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        finger = e.pointerId;
        from = { x: e.clientX, y: e.clientY };
        tap = true;
      },
      { signal },
    );
    button.addEventListener(
      'pointermove',
      e => {
        if (finger !== e.pointerId) return;
        const x = e.clientX - from.x;
        const y = e.clientY - from.y;
        // Don't flash the wheel for a tap. Returning to the middle after dragging still cancels.
        if (tap && Math.hypot(x, y) >= 15) {
          tap = false;
          if (input.active) command.open('touch');
        }
        command.point('touch', x, y);
      },
      { signal },
    );
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      button.addEventListener(
        event,
        e => {
          if (e.pointerId !== finger) return;
          finger = -1;
          if (tap && event === 'pointerup') input.ping();
          command.close('touch', event === 'pointerup' && input.active);
        },
        { signal },
      );
  }

  /** Orders can be given while there are robots on your side to take them. */
  view(v: View, o: Own) {
    const { match, input } = this.play;
    const side = match.mine?.team;
    const robots = match.teams && v.players.some(q => q.team === side && isRobot(q.id));
    input.canPing = !!o.me && v.phase === 'play' && match.teams;
    input.command.enabled = input.canPing && robots;
    relabel(
      this.button,
      robots ? 'Team' : 'Ping',
      robots ? 'Tap to ping, drag for team orders' : 'Ping a spot for your team',
    );
  }
  answered({ order, bots }: Reply, now: number) {
    const { hud } = this.play;
    const names = bots.map(id => hud.name(id));
    hud.say(names.length ? `${order} · ${names.join(', ')} on it` : 'No robots available', now);
  }

  /** Puts the wheel up or takes it down, once a tick. */
  tick() {
    const { input } = this.play;
    const { source, selected } = input.command;
    show(this.button, input.canPing && input.active);
    const was = this.drawn;
    if (was.source === source && was.selected === selected) return;
    this.drawn = { source, selected };
    this.wheel.hidden = !source;
    if (!source) return;
    this.middle.textContent = selected < 0 ? 'Choose' : 'Release';
    for (const [i, label] of this.labels.entries()) {
      label.classList.toggle('chosen', selected === i);
      if (was.source !== source) label.textContent = source === 'keys' ? `${i + 1} ${ORDERS[i]}` : ORDERS[i];
    }
  }
}
