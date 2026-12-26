// The bar of slots: a picture of what is in each, how much of it is left, and which is in hand. A tap on one takes it in hand, and holding a finger on it puts it down.
import type { Item } from '../fight/numbers.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { el, show, text } from '../../../kit/ui/dom.ts';

/** What is in a slot: what it is called, how much of a gun's tank is left, 0 to 1, or null for anything else, and in a few characters what else there is to say of how much. */
export type Stowed = { item: Item; name: string; gold: boolean; full: number | null; left: string; spare: string };
export type Slots = {
  slots: readonly (Stowed | null)[];
  on: Item;
  worn: readonly string[];
};
/** How long a finger is held on one to put it down, in milliseconds. */
const HOLD = 450;
type Ways = { use(i: Item): void; drop(i: Item): void; /** Draws one, filling the canvas. */ picture(g: CanvasRenderingContext2D, w: number, h: number, i: Item, gold: boolean): void };
type Cell = { li: HTMLElement; art: HTMLCanvasElement; name: HTMLElement; left: HTMLElement; spare: HTMLElement; drawn: string };

export class Hotbar {
  readonly root = el('div', 'sd-bar sd-hotbar');
  private readonly list = el('ol');
  private readonly worn = el('p', 'worn');
  private cells: Cell[] = []; private timer = 0;
  private shown: readonly (Stowed | null)[] = []; private key = ''; private rowKey = '';
  private readonly ways: Ways;

  constructor(ways: Ways, signal: AbortSignal) {
    this.ways = ways;
    this.root.hidden = true;
    this.list.ariaLabel = 'What you carry';
    this.root.append(this.worn, this.list);
    this.list.addEventListener('pointerdown', e => {
      const c = this.shown[this.cells.findIndex(c => c.li.contains(e.target as Node))];
      if (e.button) return;
      e.preventDefault(); e.stopPropagation();
      if (!c) return;
      this.ways.use(c.item);
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.ways.drop(c.item), HOLD);
    }, { signal });
    for (const k of ['pointerup', 'pointercancel', 'pointerleave'] as const) this.list.addEventListener(k, () => clearTimeout(this.timer), { signal });
    signal.addEventListener('abort', () => clearTimeout(this.timer));
    // Neither the page nor the field makes anything of a finger on it.
    for (const k of ['touchstart', 'contextmenu'] as const) this.list.addEventListener(k, e => e.preventDefault(), { passive: false, signal });
  }

  update(s: Slots | null) {
    show(this.root, !!s);
    if (!s) { clearTimeout(this.timer); return; }
    const rowKey = s.slots.map(c => c?.item ?? '-').join();
    const key = `${rowKey}|${s.on}|${s.worn.join()}|${s.slots.map(c => c ? `${c.full}${c.left}${c.spare}${+c.gold}` : '').join()}`;
    if (key === this.key) return;
    this.key = key;
    show(this.worn, s.worn.length > 0);
    if (this.worn.textContent !== s.worn.join('')) this.worn.replaceChildren(...s.worn.map(w => el('span', '', w)));
    const was = this.shown, moved = rowKey !== this.rowKey && this.rowKey !== '';
    this.rowKey = rowKey;
    this.fill(s.slots, s);
    if (!moved) return;
    for (const [i, c] of s.slots.entries()) {
      if (!c || was[i]?.item === c.item) continue;
      const from = was.findIndex(o => o?.item === c.item);
      if (from >= 0) this.slide(i, (from - i) * this.pitch()); else if (!still()) this.cells[i].art.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 180, easing: 'ease-out' });
    }
  }
  private fill(slots: readonly (Stowed | null)[], s: Slots) {
    this.shown = slots;
    while (this.cells.length < slots.length) {
      const art = el('canvas'), name = el('b'), left = el('small'), spare = el('em'), li = el('li', '', art, el('kbd', '', String(this.cells.length + 1)), left, spare, name);
      art.width = art.height = 144; art.ariaHidden = 'true';
      this.list.append(li);
      this.cells.push({ li, art, name, left, spare, drawn: '' });
    }
    for (const [i, cell] of this.cells.entries()) {
      const c = slots[i] ?? null, on = !!c && c.item === s.on, { classList } = cell.li;
      classList.toggle('none', !c); classList.toggle('on', on); classList.toggle('gold', !!c?.gold); classList.toggle('low', !!c && c.full !== null && c.full <= 0.2);
      cell.li.ariaLabel = `${i + 1}: ${c ? `${c.name} ${c.left} ${c.spare}`.trim() : 'empty'}${on ? ', in hand' : ''}`;
      cell.li.style.setProperty('--n', String(c?.full ?? 0));
      text(cell.name, c?.name ?? ''); text(cell.left, c?.left ?? ''); text(cell.spare, c?.spare ?? '');
      const drawn = c ? `${c.item}${+c.gold}` : '';
      if (drawn === cell.drawn) continue;
      cell.drawn = drawn;
      const g = cell.art.getContext('2d')!;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 144, 144);
      if (c) { g.save(); this.ways.picture(g, 144, 144, c.item, c.gold); g.restore(); }
    }
  }
  /** From the middle of one slot to the next, in pixels. */
  private pitch() { const [a, b] = this.cells; return a && b ? b.li.offsetLeft - a.li.offsetLeft : 0; }
  /** Slides one into its place from so far off. */
  private slide(i: number, x: number) {
    if (!still()) this.cells[i].li.animate([{ translate: `${x}px 0`, zIndex: 2 }, { translate: '0 0', zIndex: 2 }], { duration: 150, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  }
}
