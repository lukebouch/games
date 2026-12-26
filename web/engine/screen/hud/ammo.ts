// What is left in the gun, as a row of cells and in words.
import { el, show, text } from '../../../kit/ui/dom.ts';
import { setVar } from './style.ts';

const CELLS = 20;
/** `reload` and `refill` are the ticks left of a reload, or 0, and how many one takes. */
export type Ammo = { ammo: number; hopper: number; reload: number; refill: number };

export class AmmoCells {
  readonly root: HTMLElement;
  private cells = Array.from({ length: CELLS }, () => el('i', ''));
  private count = el('span', '');
  private shown = '';
  constructor(cls: string) {
    this.root = el('div', cls, el('div', '', ...this.cells), this.count);
  }
  /** `said` is what it says while not reloading, `c` its colour, and `gun` whichever is in hand. */
  update(a: Ammo, said: string, c: string, gun: number) {
    const key = `${gun}|${a.ammo}|${said}|${a.reload}|${a.hopper}|${c}`;
    if (key === this.shown) return;
    this.shown = key;
    setVar(this.root, '--c', c);
    // A hopper bigger than the row of cells fills them by its share, so every cell stands for several balls.
    const all = Math.min(a.hopper, CELLS);
    const full = a.reload > 0 ? Math.floor((1 - a.reload / a.refill) * all) : Math.ceil((a.ammo / a.hopper) * all);
    this.cells.forEach((e, i) => {
      show(e, i < all);
      const on = i < full;
      if ((e.className === 'e') === on) e.className = on ? '' : 'e';
    });
    text(this.count, a.reload > 0 ? '…' : said);
    this.root.classList.toggle('low', a.ammo <= a.hopper / 5 || a.reload > 0);
  }
}
