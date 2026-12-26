// A splash all over their mask, in big square pixels, until it is wiped.
import { maskSplash } from '../../splat.ts';
import { show } from '../../../kit/ui/dom.ts';

/** How many of its pixels across. */
const ACROSS = 20;
const TALLEST = 20;
const SHORTEST = 8;
/** What maskSplash calls the shine, and how bright each of the others is drawn. */
const SHINE = 3;
const SHADES = [0, 1, 0.64, 0];

export class Mask {
  readonly root = document.createElement('canvas');
  private cls: string;
  /** How much of what is behind it hides, 0 to 255, but for the shine, which hides all. */
  private solid: number;
  constructor(cls: string, solid = 255) {
    this.cls = cls;
    this.solid = solid;
    this.root.className = cls;
    this.root.hidden = true;
  }
  /** `within` is what it fills, whose shape it takes. */
  splash(c: string, seed: number, within: HTMLElement) {
    const { root } = this;
    const w = ACROSS;
    const tall = Math.round((w * (within.clientHeight || 9)) / (within.clientWidth || 16));
    const h = Math.max(SHORTEST, Math.min(TALLEST, tall));
    const g = root.getContext('2d', { willReadFrequently: true })!;
    const resized = root.width !== w || root.height !== h;
    const clear = root.hidden || root.classList.contains('off') || resized;
    if (resized) {
      root.width = w;
      root.height = h;
    }
    // Another hit while the last is still on goes over it.
    const img = clear ? g.createImageData(w, h) : g.getImageData(0, 0, w, h);
    this.paint(img, maskSplash(seed, w, h), parseInt(c.slice(1), 16));
    g.putImageData(img, 0, 0);
    root.className = this.cls;
    show(root, true);
    void root.offsetWidth;
    root.classList.add('full');
  }
  private paint({ data }: ImageData, fill: ArrayLike<number>, c: number) {
    const rgb = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    for (let i = 0; i < fill.length; i++) {
      const f = fill[i];
      if (!f) continue;
      const shine = f === SHINE;
      for (let k = 0; k < 3; k++) data[i * 4 + k] = shine ? rgb[k] + (255 - rgb[k]) * 0.9 : rgb[k] * SHADES[f];
      data[i * 4 + 3] = shine ? 255 : this.solid;
    }
  }
  wipe() {
    if (!this.root.hidden) this.root.classList.add('off');
  }
}
