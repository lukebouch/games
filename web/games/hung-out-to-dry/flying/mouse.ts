// The mouse, held for as long as they fly: it steers, for whoever wants it to, and looks round while the right button
// is down.
import { capture } from '../../../kit/input/capture.ts';
import { device } from '../../../kit/input/device.ts';
import { busy, onLeave, playable } from '../../../kit/input/guard.ts';
import { clamp } from '../../../kit/math.ts';

const LOOK = 2;
type Uses = {
  /** Whether there is a plane to fly, so that it is to be held, if it can be had. */
  flying: () => boolean;
  /** Whether it is to steer. */
  steering: () => boolean;
  /** Told how far it went while it looks round, in pixels. */
  look: (x: number, y: number) => void;
};

export class Mouse {
  /** Where the crosshair is, -1 to 1 each way from the middle, where the plane flies straight. */
  readonly point = { x: 0, y: 0 };
  /** It looks round now, and doesn't steer. */
  looking = false;
  private canvas: HTMLCanvasElement;
  private box: HTMLElement;
  private uses: Uses;
  private held: ReturnType<typeof capture>;
  private wasLocked = false;
  /** We let it go, not the player with Esc or by leaving the page. */
  private freed = false;
  /** They took it back, so only a click has it again. */
  private refused = false;
  constructor(canvas: HTMLCanvasElement, box: HTMLElement, signal: AbortSignal, uses: Uses) {
    this.canvas = canvas;
    this.box = box;
    this.uses = uses;
    this.held = capture(canvas, { moved: (x, y) => this.moved(x, y), changed: () => this.changed() }, signal);
    this.listen(signal);
  }
  private listen(signal: AbortSignal) {
    const { canvas } = this;
    canvas.addEventListener(
      'mousedown',
      e => {
        if (e.button === LOOK && this.wanted && device() === 'keys') {
          this.looking = true;
          this.grab();
        } else if (e.button === 0 && this.toTake) {
          // The click that takes the mouse isn't one to fire with.
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      },
      { signal, capture: true },
    );
    canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    canvas.addEventListener(
      'click',
      () => {
        if (this.toTake) this.grab();
      },
      { signal },
    );
    addEventListener(
      'mouseup',
      e => {
        if (e.button === LOOK) this.looking = false;
      },
      { signal },
    );
    onLeave(() => (this.looking = false), signal);
    // Until it is held, or where it can't be, it looks round as it is dragged.
    document.addEventListener(
      'mousemove',
      e => {
        if (this.looking && !this.held.locked) this.uses.look(e.movementX, e.movementY);
      },
      { signal },
    );
    // Browsers only give it up for a click or a key, so whichever key they fly with first takes it.
    addEventListener(
      'keydown',
      e => {
        if (e.code !== 'Escape' && !e.repeat && playable(e)) this.offer();
      },
      { signal },
    );
  }
  private moved(x: number, y: number) {
    if (this.looking) this.uses.look(x, y);
    else if (this.uses.steering()) this.push(this.point.x + x / this.reach, this.point.y + y / this.reach);
  }
  private changed() {
    const { locked } = this.held;
    if (locked !== this.wasLocked) this.center();
    if (this.wasLocked && !locked) {
      this.looking = false;
      this.refused = !this.freed;
    }
    this.wasLocked = locked;
    this.freed = false;
    if (!locked) return;
    this.refused = false;
    if (this.wanted) this.canvas.focus({ preventScroll: true });
    else this.free();
  }
  /** A dialog needs it more. */
  private get wanted() {
    return this.uses.flying() && !document.querySelector('dialog:modal');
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
    const { held, uses } = this;
    return uses.flying() && uses.steering() && device() === 'keys' && (held.locked || held.loose);
  }
  /** A click would take it. */
  get toTake() {
    const { held } = this;
    return this.wanted && device() === 'keys' && !held.locked && !held.loose && !held.asking;
  }
  /** Takes the mouse, if there is something to fly. Call from a click or a key. */
  grab() {
    if (!this.wanted || device() !== 'keys') return;
    this.canvas.focus({ preventScroll: true });
    this.held.take();
  }
  /** Takes it unasked, unless they took it back, or are busy with something else on the page. */
  offer() {
    // A page that isn't in front is refused for good.
    if (this.toTake && !this.refused && document.hasFocus() && !busy(document.activeElement, true)) this.grab();
  }
  private free() {
    if (!this.held.locked) return;
    this.freed = true;
    this.held.free();
  }
  freeUnlessWanted() {
    if (this.wanted) return;
    this.looking = false;
    this.free();
  }
  /** Where it can't be held, the crosshair goes to the cursor. */
  follow(cursor: { x: number; y: number } | null | undefined) {
    if (!this.held.loose || this.looking) return;
    // Over the settings it is for them.
    if (document.querySelector('dialog:modal')) this.center();
    else if (cursor) {
      const box = this.canvas.getBoundingClientRect();
      this.push((cursor.x - box.left - box.width / 2) / this.reach, (cursor.y - box.top - box.height / 2) / this.reach);
    }
  }
}
