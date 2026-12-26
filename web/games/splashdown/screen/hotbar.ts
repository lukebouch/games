// The bar of slots: a picture of what is in each, how much of it is left, and which is in hand. A tap on one takes it in
// hand, and holding a finger on it puts it down.
import type { Item } from '../fight/numbers.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { el, show, text } from '../../../kit/ui/dom.ts';

/**
 * What is in a slot: what it is called, how much of a gun's tank is left, 0 to 1, or null for anything else, and in a
 * few characters what else there is to say of how much.
 */
export type Stowed = { item: Item; name: string; gold: boolean; full: number | null; left: string; spare: string };
export type Slots = {
  slots: readonly (Stowed | null)[];
  on: Item;
  worn: readonly string[];
};
type Ways = {
  use(i: Item): void;
  drop(i: Item): void;
  /** Draws one, filling the canvas. */
  picture(g: CanvasRenderingContext2D, w: number, h: number, i: Item, gold: boolean): void;
};
type Cell = {
  li: HTMLElement;
  art: HTMLCanvasElement;
  name: HTMLElement;
  left: HTMLElement;
  spare: HTMLElement;
  drawn: string;
};
/** How long a finger is held on one to put it down, in milliseconds. */
const HOLD = 450;
/** How big the picture in each is, in pixels either way. */
const ART = 144;
/** Which of what is where, and how full each is, to tell whether anything has changed. */
const rowOf = (slots: readonly (Stowed | null)[]) => slots.map(c => c?.item ?? '-').join();
const fillOf = (c: Stowed | null) => (c ? `${c.full}${c.left}${c.spare}${+c.gold}` : '');

export class Hotbar {
  readonly root = el('div', 'sd-bar sd-hotbar');
  private readonly list = el('ol');
  private readonly worn = el('p', 'worn');
  private cells: Cell[] = [];
  private shown: readonly (Stowed | null)[] = [];
  private key = '';
  private rowKey = '';
  private timer = 0;
  private readonly ways: Ways;

  constructor(ways: Ways, signal: AbortSignal) {
    this.ways = ways;
    this.root.hidden = true;
    this.list.ariaLabel = 'What you carry';
    this.root.append(this.worn, this.list);
    this.listen(signal);
  }
  private listen(signal: AbortSignal) {
    const { list } = this;
    const letGo = () => clearTimeout(this.timer);
    list.addEventListener('pointerdown', e => this.touched(e), { signal });
    for (const k of ['pointerup', 'pointercancel', 'pointerleave'] as const)
      list.addEventListener(k, letGo, { signal });
    signal.addEventListener('abort', letGo);
    // Neither the page nor the field makes anything of a finger on it.
    for (const k of ['touchstart', 'contextmenu'] as const)
      list.addEventListener(k, e => e.preventDefault(), { passive: false, signal });
  }
  private touched(e: PointerEvent) {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    const c = this.shown[this.cells.findIndex(c => c.li.contains(e.target as Node))];
    if (!c) return;
    this.ways.use(c.item);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.ways.drop(c.item), HOLD);
  }

  update(s: Slots | null) {
    show(this.root, !!s);
    if (!s) {
      clearTimeout(this.timer);
      return;
    }
    const rowKey = rowOf(s.slots);
    const key = [rowKey, s.on, s.worn.join(), s.slots.map(fillOf).join()].join('|');
    if (key === this.key) return;
    this.key = key;
    show(this.worn, s.worn.length > 0);
    if (this.worn.textContent !== s.worn.join('')) this.worn.replaceChildren(...s.worn.map(w => el('span', '', w)));
    this.refill(s, rowKey);
  }
  /** Shows what the match has in them now, and slides whatever has moved into its place. */
  private refill(s: Slots, rowKey: string) {
    const was = this.shown;
    const moved = rowKey !== this.rowKey && this.rowKey !== '';
    this.rowKey = rowKey;
    this.fill(s.slots, s);
    if (!moved) return;
    for (const [i, c] of s.slots.entries()) {
      if (!c || was[i]?.item === c.item) continue;
      const from = was.findIndex(o => o?.item === c.item);
      if (from >= 0) this.slide(i, (from - i) * this.pitch());
      else if (!still())
        this.cells[i].art.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 180, easing: 'ease-out' });
    }
  }
  private fill(slots: readonly (Stowed | null)[], s: Slots) {
    this.shown = slots;
    while (this.cells.length < slots.length) this.addCell();
    for (const [i, cell] of this.cells.entries()) this.fillCell(i, cell, slots[i] ?? null, s.on);
  }
  private addCell() {
    const art = el('canvas');
    const name = el('b');
    const left = el('small');
    const spare = el('em');
    const li = el('li', '', art, el('kbd', '', String(this.cells.length + 1)), left, spare, name);
    art.width = art.height = ART;
    art.ariaHidden = 'true';
    this.list.append(li);
    this.cells.push({ li, art, name, left, spare, drawn: '' });
  }
  private fillCell(i: number, cell: Cell, c: Stowed | null, inHand: Item) {
    const on = !!c && c.item === inHand;
    const { classList } = cell.li;
    classList.toggle('none', !c);
    classList.toggle('on', on);
    classList.toggle('gold', !!c?.gold);
    classList.toggle('low', !!c && c.full !== null && c.full <= 0.2);
    const what = c ? `${c.name} ${c.left} ${c.spare}`.trim() : 'empty';
    cell.li.ariaLabel = `${i + 1}: ${what}${on ? ', in hand' : ''}`;
    cell.li.style.setProperty('--n', String(c?.full ?? 0));
    text(cell.name, c?.name ?? '');
    text(cell.left, c?.left ?? '');
    text(cell.spare, c?.spare ?? '');
    const drawn = c ? `${c.item}${+c.gold}` : '';
    if (drawn === cell.drawn) return;
    cell.drawn = drawn;
    this.drawArt(cell.art.getContext('2d')!, c);
  }
  private drawArt(g: CanvasRenderingContext2D, c: Stowed | null) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, ART, ART);
    if (!c) return;
    g.save();
    this.ways.picture(g, ART, ART, c.item, c.gold);
    g.restore();
  }
  /** From the middle of one slot to the next, in pixels. */
  private pitch() {
    const [a, b] = this.cells;
    return a && b ? b.li.offsetLeft - a.li.offsetLeft : 0;
  }
  /** Slides one into its place from so far off. */
  private slide(i: number, x: number) {
    if (still()) return;
    this.cells[i].li.animate(
      [
        { translate: `${x}px 0`, zIndex: 2 },
        { translate: '0 0', zIndex: 2 },
      ],
      { duration: 150, easing: 'cubic-bezier(.2,.9,.3,1.2)' },
    );
  }
}
