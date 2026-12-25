// The mouse, held while it steers.
import { capture } from '../../../kit/input/capture.ts';
import { device } from '../../../kit/input/device.ts';
import { clamp } from '../../../kit/math.ts';

export class Mouse {
  /** Where the crosshair is, -1 to 1 each way from the middle, where the plane flies straight. */
  readonly point = { x: 0, y: 0 };
  private canvas: HTMLCanvasElement;
  private box: HTMLElement;
  /** Whether it is to steer, if it can be had. */
  private wanted: () => boolean;
  private held: ReturnType<typeof capture>;
  constructor(canvas: HTMLCanvasElement, box: HTMLElement, signal: AbortSignal, wanted: () => boolean) {
    this.canvas = canvas;
    this.box = box;
    this.wanted = wanted;
    this.held = capture(
      canvas,
      {
        moved: (x, y) => this.push(this.point.x + x / this.reach, this.point.y + y / this.reach),
        changed: () => {
          this.center();
          if (!this.held.locked) return;
          if (wanted()) canvas.focus({ preventScroll: true });
          else this.held.free();
        },
      },
      signal,
    );
    // The click that takes the mouse isn't one to fire with.
    const swallow = (e: MouseEvent) => {
      if (e.button !== 0 || !this.toTake) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    const take = () => {
      if (this.toTake) this.grab();
    };
    canvas.addEventListener('mousedown', swallow, { signal, capture: true });
    canvas.addEventListener('click', take, { signal });
  }
  /** How far from the middle the crosshair goes, on the page. */
  private get reach() {
    return Math.max(1, Math.min(this.box.clientWidth, this.box.clientHeight) * 0.42);
  }
  private push(x: number, y: number) {
    this.point.x = clamp(x, -1, 1);
    this.point.y = clamp(y, -1, 1);
  }
  center() {
    this.point.x = this.point.y = 0;
  }
  /** Where the crosshair is from the middle, in pixels. */
  get pixels() {
    return { x: this.point.x * this.reach, y: this.point.y * this.reach };
  }
  get steers() {
    return this.wanted() && device() === 'keys' && (this.held.locked || this.held.loose);
  }
  /** A click would take it. */
  get toTake() {
    const { held } = this;
    return this.wanted() && device() === 'keys' && !held.locked && !held.loose && !held.asking;
  }
  /** Takes the mouse if it is to steer, and otherwise lets it go. Call from a click or a key. */
  grab() {
    if (!this.wanted()) this.held.free();
    else if (device() === 'keys') {
      this.canvas.focus({ preventScroll: true });
      this.held.take();
    }
  }
  free() {
    this.held.free();
  }
  freeUnlessWanted() {
    if (!this.wanted()) this.held.free();
  }
  /** Where it can't be held, the crosshair goes to the cursor. */
  follow(cursor: { x: number; y: number } | null | undefined) {
    if (!this.held.loose) return;
    // Over the settings it is for them.
    if (document.querySelector('dialog:modal')) this.center();
    else if (cursor) {
      const box = this.canvas.getBoundingClientRect();
      this.push((cursor.x - box.left - box.width / 2) / this.reach, (cursor.y - box.top - box.height / 2) / this.reach);
    }
  }
}
