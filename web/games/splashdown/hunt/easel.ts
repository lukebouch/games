// The sketch somebody holds, on their screen: small in a corner, and large beside the map. It is drawn once, a sliver a
// frame, on the island as it stands, and comes in as if it were being drawn.
import { onDevice } from '../../../kit/input/device.ts';
import type { World } from '../../../engine/world.ts';
import type { Aim } from './pen/eye.ts';
import { sketch, type Picture } from './pen/ink.ts';

/** Milliseconds of every frame it may have, and dots across it on a computer and on a phone. */
const SLIVER = 3.5;
const ACROSS = 880;
const SMALL = 640;
const TALL = 640 / 880;
/** Seconds that what makes it large is on a new one: the map's key, or a controller's button for the scores. */
const HINT = 9;
/** What of the server's numbers for a sketch is which (told.ts Mine). */
const aimOf = (n: readonly number[]): Aim => ({
  x: n[0],
  y: n[1],
  z: n[2],
  yaw: n[3],
  pitch: n[4],
  wide: n[5],
  cross: { x: n[6], y: n[7], z: n[8] },
  seed: n[9],
});

export class Easel {
  private readonly box = document.createElement('div');
  private readonly page = document.createElement('canvas');
  private job: Generator<void, Picture> | null = null;
  private left = 0;
  private readonly drawn: () => void;
  /** `drawn` is called whenever the ink goes on one. */
  constructor(hud: HTMLElement, signal: AbortSignal, drawn: () => void) {
    this.drawn = drawn;
    this.box.className = 'hunt-sketch';
    this.box.role = 'img';
    this.box.ariaLabel = 'A sketch of somewhere on the island, with a cross on it';
    this.box.hidden = true;
    const key = document.createElement('kbd');
    this.box.append(document.createElement('i'), this.page, key);
    hud.append(this.box);
    onDevice(d => {
      key.textContent = d === 'touch' ? 'Tap' : 'Y';
    }, signal);
    // There is no map to open on a touch screen, so there a finger makes it large and small.
    this.box.addEventListener(
      'pointerdown',
      e => {
        e.preventDefault();
        e.stopPropagation();
        this.box.classList.toggle('large');
        this.left = 0;
        this.box.classList.remove('new');
      },
      { signal },
    );
  }
  /**
   * Somebody has this one now: numbers as in told.ts Mine, with none in them if nothing can be made out on it, or null
   * for none.
   */
  show(n: readonly number[] | null, world: World | null) {
    const { box, page } = this;
    this.job = null;
    box.classList.remove('large', 'inked', 'new', 'run');
    if (!n || !world) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.style.animation = 'none';
    void box.offsetWidth;
    box.style.animation = '';
    if (!n.length) {
      box.classList.add('run');
      return;
    }
    page.width = matchMedia('(pointer:coarse)').matches ? SMALL : ACROSS;
    page.height = Math.round(page.width * TALL);
    this.job = sketch(world, aimOf(n), page.width, page.height);
    this.left = HINT;
    box.classList.add('new');
  }
  frame(dt: number) {
    if (this.left > 0 && (this.left -= dt) <= 0) this.box.classList.remove('new');
    if (!this.job) return;
    const until = performance.now() + SLIVER;
    do {
      const step = this.job.next();
      if (!step.done) continue;
      this.job = null;
      this.page
        .getContext('2d')!
        .putImageData(
          new ImageData(step.value.data as Uint8ClampedArray<ArrayBuffer>, step.value.w, step.value.h),
          0,
          0,
        );
      this.box.classList.add('inked');
      this.drawn();
      return;
    } while (performance.now() < until);
  }
}
