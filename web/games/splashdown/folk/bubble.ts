// What one of the island's people says, up over their head.
import { Vector3 } from 'three';
import { clamp } from '../../../kit/math.ts';
import type { Stage } from '../parts.ts';
import type { One } from './seen.ts';

export class Bubble {
  private readonly stage: Stage;
  private readonly box = document.createElement('div');
  private readonly by = document.createElement('b');
  private readonly words = document.createElement('span');
  /** Who it is over, or null while nobody says anything. */
  speaker: One | null = null;
  /** How large it is, and what it is over, in pixels. */
  private wide = 0;
  private tall = 0;
  private across = 1;
  private down = 1;
  /** How far down what is always said at the top of the screen comes, and when that was last looked at. */
  private roof = 0;
  private looked = 0;
  private readonly point = new Vector3();

  constructor(stage: Stage) {
    this.stage = stage;
    this.box.className = 'sd-said';
    this.box.append(this.by, this.words);
    stage.hud.append(this.box);
  }

  show(o: One | null, time: number) {
    if (o !== this.speaker || (o && this.words.textContent !== o.words)) this.changes(o, time);
    if (o) this.hang(o, time);
  }
  private changes(o: One | null, time: number) {
    const { box, stage } = this;
    this.speaker = o;
    box.classList.toggle('on', !!o);
    if (!o) return;
    this.by.textContent = o.person.name;
    this.words.textContent = o.words;
    this.wide = box.offsetWidth;
    this.tall = box.offsetHeight;
    this.across = stage.hud.clientWidth;
    this.down = stage.hud.clientHeight;
    this.looksUp(time);
  }
  /** The radio is only there while it is on. */
  private looksUp(time: number) {
    this.looked = time;
    this.roof = this.down * 0.13;
    for (const e of this.stage.hud.querySelectorAll<HTMLElement>('.sd-radio')) {
      if (e.offsetHeight) this.roof = Math.max(this.roof, e.offsetTop + e.offsetHeight + 8);
    }
  }
  /** Over their head, wherever that is on the screen, but never over what you are aiming at. */
  private hang(o: One, time: number) {
    const { point, wide, across, down } = this;
    const { style } = this.box;
    const b = o.bodies[0];
    point.set(b.x, b.y + o.person.tall + 0.35, b.z).project(this.stage.field.cam);
    const x = ((point.x + 1) / 2) * across;
    const y = Math.min(((1 - point.y) / 2) * down, down / 2 - Math.min(70, down * 0.1)) - 12;
    if (point.z > 1 || point.z < 0 || x < -wide / 3 || x > across + wide / 3) {
      style.visibility = 'hidden';
      return;
    }
    if (time - this.looked > 0.15) this.looksUp(time);
    const edge = across > 900 ? across * 0.225 : 8;
    const left = clamp(x - wide / 2, edge, Math.max(edge, across - wide - edge));
    const top = Math.max(this.roof, y - this.tall);
    const tip = clamp(x - left - wide / 2, 18 - wide / 2, wide / 2 - 18);
    style.visibility = '';
    style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
    style.setProperty('--to', `${Math.round(tip)}px`);
  }
}
