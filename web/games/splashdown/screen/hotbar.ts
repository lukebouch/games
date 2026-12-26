// The bar of slots somebody puts in order themselves: a picture of what is in each, how much of it is left, and which
// is in hand.
// One is dragged onto another to change places with it: by a finger held on it for a moment, by the mouse where that is
// free, and otherwise by a pointer of the bar's own, as a captured mouse has none.
import type { Item } from '../fight/numbers.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { device, forDevice } from '../../../kit/input/device.ts';
import { preference } from '../../../kit/input/store.ts';
import { el, show, text } from '../../../kit/ui/dom.ts';
import { SORTED } from './saved.ts';

/**
 * What is in a slot: what it is called, how much of a gun's tank is left, 0 to 1, or null for anything else, and in a
 * few characters what else there is to say of how much.
 */
export type Stowed = { item: Item; name: string; gold: boolean; full: number | null; left: string; spare: string };
export type Slots = {
  slots: readonly (Stowed | null)[];
  on: Item;
  worn: readonly string[];
  /**
   * They are looking at what they have rather than playing, so slots can be told to be movable: by the bar's own
   * pointer, by theirs, or by a controller.
   */
  sort: 'point' | 'free' | 'pad' | null;
};
type Ways = {
  use(i: Item): void;
  /** Has two of them change places. False if that can't be now. */
  swap(from: number, to: number): boolean;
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
/** The bar's own pointer, among those of fingers and mice. */
const OWN = -1;
/** Something they took hold of: from which slot, with what finger or pointer, where, and where that has got to. */
type Grip = {
  i: number;
  by: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  up: boolean;
  over: number;
  boxes: DOMRect[];
  timer: number;
};

/**
 * How long a finger is held on one before it comes loose, in milliseconds, so that a hasty tap that slides still only
 * takes what it began on, and how far a mouse goes, in pixels.
 */
const HOLD = 170;
const LOOSE = 5;
/**
 * How far off the bar something may be let go and still change places, in slots, and how long what was let go is shown
 * where it was put, in milliseconds, until the match has it so.
 */
const NEAR = 1.3;
const TRUST = 400;
/** How much nearer another has to be than the one it is over, in slots. */
const STICKS = 0.15;
/** How big the picture in each is, in pixels either way. */
const ART = 144;
const TIPS = {
  keys: 'Drag one onto another to swap them',
  pad: 'D-pad left and right move what you hold',
  touch: 'Hold one, then drag it to move it',
};
/** Whether they have ever moved one, after which nobody tells them how. */
const known = preference<boolean>(SORTED, false, v => v === true);

/** Which of what is where, and how full each is, to tell whether anything has changed. */
const rowOf = (slots: readonly (Stowed | null)[]) => slots.map(c => c?.item ?? '-').join();
const fillOf = (c: Stowed | null) => (c ? `${c.full}${c.left}${c.spare}${+c.gold}` : '');

export class Hotbar {
  readonly root = el('div', 'sd-bar sd-hotbar');
  private readonly list = el('ol');
  private readonly worn = el('p', 'worn');
  private readonly tip = el('p', 'tip');
  private readonly dot = el('i', 'dot');
  private cells: Cell[] = [];
  private shown: readonly (Stowed | null)[] = [];
  private key = '';
  private rowKey = '';
  /** What the match had before the last change here, which is not shown again unless it still has it after a while. */
  private stale: { row: string; till: number } | null = null;
  private grip: Grip | null = null;
  private last: Slots | null = null;
  /** Where the bar's own pointer is, on the page. */
  private at = { x: 0, y: 0 };
  private pointing = false;
  private readonly ways: Ways;

  constructor(ways: Ways, signal: AbortSignal) {
    this.ways = ways;
    this.root.hidden = this.dot.hidden = true;
    this.dot.ariaHidden = 'true';
    this.list.ariaLabel = 'What you carry';
    this.root.append(this.worn, this.tip, this.list, this.dot);
    this.listen(signal);
  }
  private listen(signal: AbortSignal) {
    const { list } = this;
    /** From the finger or mouse that has hold of something. */
    const holds = (does: (e: PointerEvent) => void) => (e: PointerEvent) => {
      if (this.grip?.by === e.pointerId) does(e);
    };
    const lose = holds(() => this.lose());
    list.addEventListener('pointerdown', e => this.touched(e), { signal });
    list.addEventListener(
      'pointermove',
      holds(e => this.drag(e.clientX, e.clientY, e.pointerType === 'mouse')),
      { signal },
    );
    list.addEventListener(
      'pointerup',
      holds(() => this.release()),
      { signal },
    );
    list.addEventListener('pointercancel', lose, { signal });
    list.addEventListener('lostpointercapture', lose, { signal });
    // Neither the page nor the field makes anything of a finger on it.
    for (const k of ['touchstart', 'contextmenu'] as const)
      list.addEventListener(k, e => e.preventDefault(), { passive: false, signal });
    signal.addEventListener('abort', () => this.lose());
  }
  private touched(e: PointerEvent) {
    const i = this.cells.findIndex(c => c.li.contains(e.target as Node));
    if (i < 0 || this.grip || e.button) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      this.list.setPointerCapture(e.pointerId);
    } catch {
      /* already lifted */
    }
    const grip = this.take(i, e.pointerId, e.clientX, e.clientY);
    if (e.pointerType !== 'mouse') grip.timer = window.setTimeout(() => this.lift(), HOLD);
  }

  // ---- what is in them ----
  update(s: Slots | null, now = performance.now()) {
    show(this.root, !!s);
    this.last = s;
    if (!s) {
      this.lose();
      this.pointing = false;
      return;
    }
    this.point(s.sort === 'point');
    const rowKey = rowOf(s.slots);
    if (this.stale && (now > this.stale.till || rowKey !== this.stale.row)) this.stale = null;
    const key = [rowKey, s.on, s.sort, device(), +!!this.stale, s.worn.join(), s.slots.map(fillOf).join()].join('|');
    if (key === this.key) return;
    this.key = key;
    this.label(s);
    if (this.stale) this.fill(this.shown, s);
    else this.refill(s, rowKey);
  }
  /** What they have on, and how to put it all in order. */
  private label(s: Slots) {
    this.root.classList.toggle('sort', !!s.sort);
    this.root.classList.toggle('pad', s.sort === 'pad');
    show(this.worn, s.worn.length > 0);
    if (this.worn.textContent !== s.worn.join('')) this.worn.replaceChildren(...s.worn.map(w => el('span', '', w)));
    show(this.tip, !!s.sort && !known.get());
    text(this.tip, forDevice(TIPS));
  }
  /** Shows what the match has in them now, and slides whatever has moved into its place. */
  private refill(s: Slots, rowKey: string) {
    const was = this.shown;
    const moved = rowKey !== this.rowKey && this.rowKey !== '';
    // Whatever was held on to is somewhere else now, or gone.
    if (moved && this.grip && was[this.grip.i]?.item !== s.slots[this.grip.i]?.item) this.lose();
    this.rowKey = rowKey;
    this.fill(s.slots, s);
    if (!moved) return;
    for (const [i, c] of s.slots.entries()) {
      if (!c || was[i]?.item === c.item) continue;
      const from = was.findIndex(o => o?.item === c.item);
      if (from >= 0) this.slide(i, (from - i) * this.pitch(), 0, 1);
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
  private slide(i: number, x: number, y: number, scale: number) {
    if (!still())
      this.cells[i].li.animate(
        [
          { translate: `${x}px ${y}px`, scale, zIndex: 2 },
          { translate: '0 0', scale: 1, zIndex: 2 },
        ],
        { duration: 150, easing: 'cubic-bezier(.2,.9,.3,1.2)' },
      );
  }

  // ---- moving them about ----
  private take(i: number, by: number, x: number, y: number) {
    const grip: Grip = {
      i,
      by,
      x0: x,
      y0: y,
      x,
      y,
      up: false,
      over: i,
      boxes: this.cells.map(c => c.li.getBoundingClientRect()),
      timer: 0,
    };
    this.grip = grip;
    return grip;
  }
  /** It comes loose, if there is anything in it and it can be moved now. */
  private lift() {
    const g = this.grip;
    if (!g || g.up || !this.shown[g.i]) return;
    g.up = true;
    this.cells[g.i].li.classList.add('up');
    this.root.classList.add('drag');
    this.place();
  }
  private drag(x: number, y: number, byMouse: boolean) {
    const g = this.grip!;
    g.x = x;
    g.y = y;
    if (!g.up && byMouse && Math.hypot(x - g.x0, y - g.y0) > LOOSE) this.lift();
    if (g.up) this.place();
  }
  /** The one they hold follows the hand, and the one it is over makes room by going to where it came from. */
  private place() {
    const g = this.grip!;
    const { boxes, i } = g;
    const over = slotUnder(g);
    this.cells[i].li.style.translate = `${g.x - g.x0}px ${g.y - g.y0}px`;
    if (over === g.over) return;
    if (g.over !== i) this.cells[g.over].li.style.translate = '';
    if (over !== i) this.cells[over].li.style.translate = `${boxes[i].left - boxes[over].left}px 0`;
    for (const [n, c] of this.cells.entries()) c.li.classList.toggle('room', n === over && n !== i);
    g.over = over;
  }
  /** Let go: into the slot it is over, or else it was only a tap, for having it in hand. */
  private release() {
    const g = this.grip;
    if (!g) return;
    const { i, over, up, x, y, x0, y0, boxes } = g;
    const had = this.shown[i];
    this.lose();
    if (!up) {
      if (had) this.ways.use(had.item);
      return;
    }
    const to = over !== i && this.ways.swap(i, over) ? over : i;
    if (to !== i && this.last) {
      known.set(true);
      this.stale = { row: this.rowKey, till: performance.now() + TRUST };
      const now = [...this.shown];
      now[i] = this.shown[to];
      now[to] = had;
      this.rowKey = rowOf(now);
      this.key = '';
      this.fill(now, this.last);
    }
    this.slide(to, x - x0 + boxes[i].left - boxes[to].left, y - y0, 1.14);
  }
  /** Whatever they hold goes back where it was. */
  private lose() {
    const g = this.grip;
    if (!g) return;
    this.grip = null;
    clearTimeout(g.timer);
    this.root.classList.remove('drag');
    for (const c of this.cells) {
      c.li.style.translate = '';
      c.li.classList.remove('up', 'room');
    }
  }

  // ---- the bar's own pointer, while a captured mouse is lent to it ----
  private point(on: boolean) {
    if (on === this.pointing) return;
    this.pointing = on;
    show(this.dot, on);
    if (!on) {
      if (this.grip?.by === OWN) this.release();
      return;
    }
    const b = (this.cells.find(c => c.li.classList.contains('on')) ?? this.cells[0])?.li.getBoundingClientRect();
    if (b) this.nudge(b.left + b.width * 0.7 - this.at.x, b.top + b.height * 0.55 - this.at.y);
  }
  /** The mouse went that far. The pointer keeps to the bar. */
  nudge(dx: number, dy: number) {
    const b = this.list.getBoundingClientRect();
    const edge = b.height * 0.5;
    this.at.x = Math.max(b.left - edge, Math.min(b.right + edge, this.at.x + dx));
    this.at.y = Math.max(b.top - edge, Math.min(b.bottom + edge / 2, this.at.y + dy));
    const r = this.root.getBoundingClientRect();
    this.dot.style.translate = `${this.at.x - r.left}px ${this.at.y - r.top}px`;
    if (this.grip) {
      this.drag(this.at.x, this.at.y, true);
      return;
    }
    const { x, y } = this.at;
    for (const { li } of this.cells) {
      const c = li.getBoundingClientRect();
      li.classList.toggle('near', x >= c.left && x < c.right && y >= c.top && y < c.bottom);
    }
  }
  /** Its button went down, or came up. */
  press(down: boolean) {
    if (!down) {
      if (this.grip?.by === OWN) this.release();
      return;
    }
    const i = this.cells.findIndex(c => c.li.classList.contains('near'));
    if (this.pointing && !this.grip && i >= 0) this.take(i, OWN, this.at.x, this.at.y);
  }
  /** A controller moved one, so there is no more to tell them. */
  sorted() {
    known.set(true);
    this.key = '';
  }
}
/** Which slot what they hold is nearest, or its own while it is well off the bar. */
function slotUnder({ boxes, i, x, y, over: was }: Grip) {
  const { top, height, width } = boxes[0];
  if (Math.abs(y - top - height / 2) >= height * (0.5 + NEAR)) return i;
  const off = (b: DOMRect) => Math.abs(x - (b.left + b.width / 2));
  let over = i;
  for (const [n, b] of boxes.entries()) {
    if (off(b) < off(boxes[over]) - (n === was ? width * STICKS : 0)) over = n;
  }
  return over;
}
