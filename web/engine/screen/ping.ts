// One call on your side, on the ground where it was made, or pointing the way back to it.
import { clamp } from '../../kit/math.ts';
import { el, show, text } from '../../kit/ui/dom.ts';
import type { Ping } from '../match/events.ts';
import type { Eyes } from './eyes.ts';
import type { Plan } from './field-map.ts';
import './ping.css';

export class TeamPing {
  private readonly who = el('span');
  private readonly distance = el('b');
  private readonly pin = el('i');
  private readonly marker = el('div', 'team-ping', el('div', '', this.who, this.distance), this.pin);
  private readonly at = { x: 0, y: 0, z: 0 };

  constructor(parent: HTMLElement) {
    this.marker.hidden = true;
    this.who.role = 'status';
    parent.append(this.marker);
  }

  draw(ping: Ping | undefined, name: string, eyes: Eyes, w: number, h: number) {
    const { marker, at } = this;
    show(marker, !!ping);
    if (!ping) return;
    const [x, y, z] = ping.p;
    const { cam } = eyes;
    const dx = x - cam.x;
    const dz = z - cam.z;
    const d = Math.round(Math.hypot(dx, y - cam.y, dz));
    text(this.who, name);
    text(this.distance, `${d} m`);
    if (!eyes.project(x, y, z, w, h, at)) {
      at.x = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw) >= 0 ? w : 0;
      at.y = h * 0.55;
    }
    // Room for the name above its pin, the score above that and the loadout below.
    const pad = Math.min(70, w / 3);
    const sx = clamp(at.x, pad, w - pad);
    const sy = clamp(at.y, Math.min(116, h * 0.38), h - Math.min(86, h * 0.27));
    const edge = sx !== at.x || sy !== at.y;
    marker.classList.toggle('edge', edge);
    this.pin.style.rotate = edge ? `${Math.atan2(at.y - sy, at.x - sx)}rad` : '';
    marker.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px)`;
  }
}

/** A hollow pin so the dot or objective underneath still shows through. */
export function drawPing({ g, u, x, y }: Plan, ping: Ping) {
  g.save();
  g.translate(x(ping.p[0]), y(ping.p[2]));
  g.scale(u, u);
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, -9, 6, Math.PI * 0.78, Math.PI * 0.22);
  g.closePath();
  g.lineJoin = 'round';
  g.strokeStyle = '#20283a';
  g.lineWidth = 5;
  g.stroke();
  g.strokeStyle = '#ffdb50';
  g.lineWidth = 2.5;
  g.stroke();
  g.restore();
}
