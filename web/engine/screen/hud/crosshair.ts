// The crosshair, as wide as their aim is loose, and the marks on it for what they hit.
import './crosshair.css';
import { el, replay } from '../../../kit/ui/dom.ts';
import { setVar } from './style.ts';

/** Marks that can be up. They are taken off once played, so that they don't play again when it next shows. */
const MARKS = ['out', 'safe', 'wet'];

export class Crosshair {
  readonly root: HTMLElement;
  private cls: string;
  private gap = 0;
  private at = '';
  constructor(cls: string, signal: AbortSignal) {
    this.cls = cls + ' aim-cross';
    this.root = el('div', this.cls, el('s', ''), el('s', ''), el('s', ''), el('s', ''), el('i', ''));
    for (const t of ['animationend', 'animationcancel'])
      this.root.addEventListener(t, () => this.root.classList.remove(...MARKS), { signal });
  }
  mark(kind: 'out' | 'safe' | 'wet') {
    // One hit of several never cuts short the word that somebody is out.
    if (kind === 'wet' && this.root.classList.contains('out')) return;
    this.root.className = this.cls;
    replay(this.root, kind);
  }
  /** Moves it to `aim`, from the middle of the screen, unless that is null, and eases it to `gap` wide, in pixels. */
  update(aim: { x: number; y: number } | null, gap: number) {
    if (aim) {
      const at = aim.x || aim.y ? `translate(${aim.x.toFixed(1)}px,${aim.y.toFixed(1)}px)` : '';
      if (at !== this.at) {
        this.at = at;
        this.root.style.transform = at;
      }
    }
    const more = gap - this.gap;
    this.gap = Math.abs(more) < 0.05 ? gap : this.gap + more * 0.4;
    setVar(this.root, '--g', `${Math.max(2, this.gap).toFixed(1)}px`);
  }
  /** Their aim is as good as it gets. */
  get tight() {
    return this.gap < 3;
  }
}
