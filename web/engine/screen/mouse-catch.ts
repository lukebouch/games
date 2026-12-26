// Catches the mouse, so that it turns the view for as long as they play. Browsers differ in how they say no.

/** Milliseconds after the mouse is caught that its movement is ignored. */
const SETTLES = 60;

export class MouseCatch {
  /** Asked for, and not yet answered. */
  asking = false;
  /** The browser won't catch it at all here, so it steers the view without. */
  loose = false;
  private canvas: HTMLElement;
  private changed: () => void;
  private refused: (() => void) | null = null;
  private at = 0;
  private moved = 0;
  private movedAt = 0;

  constructor(canvas: HTMLElement, changed: () => void, signal: AbortSignal) {
    this.canvas = canvas;
    this.changed = changed;
    document.addEventListener('pointerlockerror', () => this.refused?.(), { signal });
  }
  get locked() {
    return document.pointerLockElement === this.canvas;
  }
  /** The browser says it has been caught or let go. */
  answered() {
    this.asking = false;
    this.at = performance.now();
    this.moved = 0;
  }
  /** Whether a movement is their hand: some browsers send a wild jump after catching the mouse, and now and then later. */
  real(dx: number, dy: number) {
    const now = performance.now();
    const far = Math.hypot(dx, dy);
    // Real flicks build up.
    const most = Math.min(3000, 500 + 3 * (now - this.movedAt < 120 ? this.moved : 0));
    if (now - this.at < SETTLES || !Number.isFinite(far)) return false;
    this.moved = Math.min(far, most);
    this.movedAt = now;
    return far <= most;
  }
  /**
   * Call from a click. Moves without the system's speed and acceleration only if they ask, as `raw`, since raw a mouse
   * can turn far slower than in other games, as on a Mac.
   */
  ask(raw: boolean) {
    if (!this.canvas.requestPointerLock) {
      this.loose = true;
      return;
    }
    this.asking = true;
    this.at = performance.now();
    this.request(raw);
  }
  /** Old browsers answer only with events, new ones with both. */
  private request(raw: boolean) {
    let done = false;
    const failed = (e?: unknown) => {
      if (done) return;
      done = true;
      if (raw && this.asking && !this.locked) {
        this.request(false);
        return;
      }
      this.refused = null;
      this.asking = false;
      if (isRefusal(e)) this.loose = true;
      this.changed();
    };
    const got = () => {
      done = true;
      this.refused = null;
      this.at = performance.now();
    };
    try {
      const p = (raw
        ? this.canvas.requestPointerLock({ unadjustedMovement: true } as never)
        : this.canvas.requestPointerLock()) as unknown as Promise<void> | undefined;
      // With a promise the event says the same thing a second time, and without one it says all there is.
      this.refused = p?.then ? null : () => failed();
      p?.then?.(got, failed);
    } catch (e) {
      failed(e);
    }
  }
}
/** Refused outright, rather than for asking too soon after Esc. */
function isRefusal(e: unknown) {
  const name = (e as DOMException | undefined)?.name;
  return (
    name === 'NotSupportedError' || name === 'WrongDocumentError' || (name === 'SecurityError' && !document.hasFocus())
  );
}
