// Looking round: the mouse held where the browser allows it, else dragging, the arrow keys, or a finger.
import { clamp } from '../../kit/math.ts';
import { capture, type Capture } from '../../kit/input/capture.ts';
import { device } from '../../kit/input/device.ts';
import { onLeave } from '../../kit/input/guard.ts';
import { el, show, text } from '../../kit/ui/dom.ts';

/** Radians the view turns for each pixel the mouse moves. Fingers and dragging turn it further. */
const MOUSE = 0.0026;
const DRAG = 0.0042;
const FINGER = 0.0065;
/** How far up and down it can look. */
const LOW = -1.3;
const HIGH = 1.45;

type Where = {
  field: HTMLElement;
  canvas: HTMLCanvasElement;
  signal: AbortSignal;
  spectating: boolean;
  playing: () => boolean;
  /** Whether a menu is open, which keeps the view still and the mouse free. */
  busy: () => boolean;
};

export class Look {
  /** As `face`, and down from level. */
  yaw = Math.PI;
  pitch = 0.1;
  private at: Where;
  private mouse: Capture;
  private hint = el('div', 'ld-click', 'Click to look around with the mouse');
  private dragging = false;
  /** The pointer id of the finger that looks around, or -1, and where it was. */
  private finger = -1;
  private fingerX = 0;
  private fingerY = 0;

  constructor(at: Where) {
    this.at = at;
    const { canvas, signal, field } = at;
    this.mouse = capture(
      canvas,
      {
        moved: (x, y) => this.by(x, y, MOUSE),
        changed: () => {
          if (!this.mouse.locked) return;
          if (at.playing() && !at.busy()) canvas.focus({ preventScroll: true });
          else this.mouse.free();
        },
      },
      signal,
    );
    field.append(this.hint);
    this.dragWithMouse();
    this.dragWithFinger();
    onLeave(() => {
      this.finger = -1;
      this.dragging = false;
    }, signal);
  }

  /** Turns by so many radians, right and down. */
  turn(x: number, y: number) {
    this.yaw -= x;
    this.pitch = clamp(this.pitch + y, LOW, HIGH);
  }
  private by(x: number, y: number, k: number) {
    if (!this.at.busy()) this.turn(x * k, y * k);
  }

  private get canTake() {
    const { playing, busy } = this.at;
    return playing() && !busy() && device() === 'keys' && !this.mouse.locked && !this.mouse.loose;
  }
  /** Takes the mouse, if it is wanted and the browser allows it. */
  take() {
    if (!this.canTake) return;
    this.at.canvas.focus({ preventScroll: true });
    this.mouse.take();
  }
  free() {
    this.mouse.free();
  }
  liftFinger() {
    this.finger = -1;
  }

  private dragWithMouse() {
    const { canvas, signal } = this.at;
    // The click that takes the mouse isn't one to swing with.
    canvas.addEventListener(
      'mousedown',
      e => {
        this.dragging = true;
        if (e.button === 0 && this.canTake) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      },
      { signal, capture: true },
    );
    canvas.addEventListener('click', () => this.take(), { signal });
    addEventListener('mouseup', () => (this.dragging = false), { signal });
    document.addEventListener(
      'mousemove',
      e => {
        if (!this.mouse.locked && this.dragging && e.buttons && device() === 'keys')
          this.by(e.movementX, e.movementY, DRAG);
      },
      { signal },
    );
  }
  /** A finger anywhere that isn't a control looks around. */
  private dragWithFinger() {
    const { field, signal, spectating } = this.at;
    field.addEventListener('touchstart', e => e.preventDefault(), { signal, passive: false });
    field.addEventListener(
      'pointerdown',
      e => {
        if (e.pointerType !== 'touch' || this.finger >= 0 || spectating) return;
        this.finger = e.pointerId;
        this.fingerX = e.clientX;
        this.fingerY = e.clientY;
        try {
          field.setPointerCapture(this.finger);
        } catch {
          /* already lifted */
        }
      },
      { signal },
    );
    field.addEventListener(
      'pointermove',
      e => {
        if (e.pointerId !== this.finger) return;
        this.by(e.clientX - this.fingerX, e.clientY - this.fingerY, FINGER);
        this.fingerX = e.clientX;
        this.fingerY = e.clientY;
      },
      { signal },
    );
    const lifted = (e: PointerEvent) => {
      if (e.pointerId === this.finger) this.finger = -1;
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      field.addEventListener(type, lifted, { signal });
  }

  /** Shows how to look round until the mouse is held. */
  showHint() {
    const { spectating, busy, playing } = this.at;
    show(this.hint, !spectating && !this.mouse.locked && !busy() && playing() && device() === 'keys');
    const loose = 'Hold a mouse button and drag to look around';
    text(this.hint, this.mouse.loose ? loose : 'Click to look around with the mouse');
  }
}
