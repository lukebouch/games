// The names over people's heads.
import { el } from '../../../kit/ui/dom.ts';
import { tint, type Written } from './who.ts';

type Tag = { el: HTMLElement; key: string; hidden: boolean; faint: boolean; x: number; y: number };

export class Tags {
  readonly root: HTMLElement;
  private cls: string;
  private name: (id: number) => string;
  private colorOf: (p: Written) => string;
  private tags = new Map<number, Tag>();
  private used = new Set<number>();
  /** `cls` starts the names of a game's classes. */
  constructor(cls: string, name: (id: number) => string, colorOf: (p: Written) => string) {
    this.cls = cls;
    this.root = el('div', `${cls}-tags`);
    this.name = name;
    this.colorOf = colorOf;
  }
  start() {
    this.used.clear();
  }
  /** Puts up a name for this frame, `faint` if there is something in the way. */
  put(p: Written, x: number, y: number, faint: boolean, mate: boolean) {
    const t = this.tagOf(p.id);
    this.used.add(p.id);
    this.write(t, p, mate);
    if (t.hidden) {
      t.hidden = false;
      t.el.hidden = false;
    }
    if (t.faint !== faint) {
      t.faint = faint;
      t.el.style.opacity = faint ? '0.45' : '1';
    }
    // To a tenth of a pixel.
    const tx = Math.round(x * 10);
    const ty = Math.round(y * 10);
    if (tx === t.x && ty === t.y) return;
    t.x = tx;
    t.y = ty;
    t.el.style.transform = `translate(${(tx / 10).toFixed(1)}px,${(ty / 10).toFixed(1)}px) translate(-50%,-100%)`;
  }
  /** Takes down those that weren't put up again. */
  end() {
    for (const [id, t] of this.tags) {
      if (!this.used.has(id) && !t.hidden) {
        t.hidden = true;
        t.el.hidden = true;
      }
    }
  }
  private tagOf(id: number) {
    let t = this.tags.get(id);
    if (!t) {
      const node = el('span', '');
      this.root.append(node);
      this.tags.set(id, (t = { el: node, key: '', hidden: false, faint: false, x: NaN, y: NaN }));
    }
    return t;
  }
  private write(t: Tag, p: Written, mate: boolean) {
    const name = this.name(p.id);
    const key = `${name}|${p.team}|${p.color}|${mate}`;
    if (t.key === key) return;
    t.key = key;
    const c = this.colorOf(p);
    t.el.replaceChildren(...(p.team >= 0 ? [el('i', `${this.cls}-badge t${p.team}`)] : []), name);
    t.el.style.setProperty('--c', c);
    t.el.style.color = tint(c);
    t.el.className = mate ? 'mate' : '';
  }
}
