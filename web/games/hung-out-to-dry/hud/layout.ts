// How much room there is on the screen, and what is in the way there.
import { MOST } from '../rules.ts';
import type { Room } from './tags.ts';

/** What words in the world keep clear of. */
const PANELS = [
  '.hd-line',
  '.hd-race .hd-cloth',
  '.hd-board .hd-cloth',
  '.hd-rows em',
  '.hd-fuel',
  '.hd-keys p:not(.off)',
  '.hd-more',
  '.hd-pad',
  '.stick',
  '.hd-word.on:not(.quiet)',
  '.hd-back',
  '.hd-ask',
  '#hint',
  '#bar',
  '#tools button',
].join(',');
/** It is looked at again this often, in milliseconds, as asking makes the page lay itself out. */
const EVERY = 500;
/** Below these, in pixels, a screen is short or narrow, and below the last your line goes right across it. */
const SHORT = 480;
const NARROW = 560;
const ACROSS = 620;
/** How wide your line is, in ems, and how much further its rope goes where it is right across. */
const SPAN = 21;
const ROPE = 12;

export class Layout {
  readonly room: Room = { w: 0, ht: 0, notch: 0, panels: [] };
  /** How wide your line is, and how much further its rope goes, in ems. */
  span = SPAN;
  on = 0;
  /** How many rows of the board there is room for. Known from the start, or one would slide off it as it is first seen. */
  rows: number;
  private next = 0;
  private root: HTMLElement;
  private under: HTMLElement;
  private spectating: boolean;
  constructor(root: HTMLElement, under: HTMLElement, spectating: boolean) {
    this.root = root;
    this.under = under;
    this.spectating = spectating;
    this.rows = this.fits(innerWidth, innerHeight);
  }
  private fits(width: number, height: number) {
    const small = height < SHORT || width < NARROW;
    if (this.spectating) return small ? 4 : MOST;
    if (height < SHORT) return 2;
    return small ? 3 : 4;
  }
  /** Something has just come up. */
  stale() {
    this.next = 0;
  }
  look(now: number, width: number, height: number) {
    const { room, under } = this;
    if (width !== room.w || height !== room.ht) this.resize(width, height);
    if (now < this.next) return;
    this.next = now + EVERY;
    const at = under.getBoundingClientRect(); // the words lie over all of the picture
    room.panels = [...document.querySelectorAll(PANELS)]
      .map(panel => panel.getBoundingClientRect())
      .filter(r => r.width)
      .map(r => ({ l: r.left - at.left, r: r.right - at.left, t: r.top - at.top, b: r.bottom - at.top }));
  }
  private resize(width: number, height: number) {
    const { room } = this;
    const em = parseFloat(getComputedStyle(this.root).fontSize) || 16;
    room.w = width;
    room.ht = height;
    room.notch = parseFloat(getComputedStyle(this.under).paddingLeft) || 0;
    this.on = width < ACROSS ? ROPE : 0;
    this.span = this.on ? width / em - this.on : SPAN;
    this.rows = this.fits(width, height);
    this.stale();
  }
}
