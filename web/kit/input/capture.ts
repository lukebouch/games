// The mouse held by the game, hidden and kept off the page, as a look around or a steering stick needs.
export type Capture = ReturnType<typeof capture>;

/** For this many milliseconds after the mouse is taken, what it does isn't the player's doing. */
const SETTLE = 60;

/**
 * Tells real movement from the wild jumps some browsers send after capturing the mouse, and now and then later. Real
 * flicks build up.
 */
class Movements {
  /** When the mouse was last taken or let go. */
  since = 0;
  private last = 0;
  private lastAt = 0;
  restart() {
    this.since = performance.now();
    this.last = 0;
  }
  isReal(x: number, y: number) {
    const now = performance.now();
    const far = Math.hypot(x, y);
    const most = Math.min(3000, 500 + 3 * (now - this.lastAt < 120 ? this.last : 0));
    if (now - this.since < SETTLE || !Number.isFinite(far)) return false;
    this.last = Math.min(far, most);
    this.lastAt = now;
    return far <= most;
  }
}

/** Whether the browser will never hold the mouse here, rather than being asked too soon after Esc. */
function isFinal(refusal: unknown) {
  const name = (refusal as DOMException | undefined)?.name;
  return (
    name === 'NotSupportedError' || name === 'WrongDocumentError' || (name === 'SecurityError' && !document.hasFocus())
  );
}
/** Asks for the mouse. Old browsers answer only with events, new ones with a promise too. */
function request(canvas: HTMLElement, raw: boolean) {
  const lock = canvas.requestPointerLock as (o?: { unadjustedMovement: boolean }) => Promise<void> | undefined;
  return raw ? lock.call(canvas, { unadjustedMovement: true }) : lock.call(canvas);
}

/**
 * Holds the mouse on `canvas`. `moved` is told how far it went, and `changed` runs when it is taken, let go or refused.
 */
export function capture(
  canvas: HTMLElement,
  { moved, changed }: { moved: (x: number, y: number) => void; changed: () => void },
  signal: AbortSignal,
) {
  const movements = new Movements();
  let asking = false;
  let loose = false;
  /** Set while the only word of a refusal would be an event. */
  let refused: (() => void) | null = null;
  const locked = () => document.pointerLockElement === canvas;
  const free = () => {
    if (locked()) document.exitPointerLock();
  };

  document.addEventListener(
    'pointerlockchange',
    () => {
      asking = false;
      movements.restart();
      if (signal.aborted) free();
      else changed();
    },
    { signal },
  );
  document.addEventListener('pointerlockerror', () => refused?.(), { signal });
  document.addEventListener(
    'mousemove',
    e => {
      if (locked() && movements.isReal(e.movementX, e.movementY)) moved(e.movementX, e.movementY);
    },
    { signal },
  );
  signal.addEventListener('abort', free);

  /** `raw` is without the system's acceleration. Where that can't be had, it is asked for again with it. */
  function ask(raw: boolean) {
    let answered = false;
    const taken = () => {
      answered = true;
      refused = null;
      movements.since = performance.now();
      if (signal.aborted) free();
    };
    const failed = (why?: unknown) => {
      if (answered) return;
      answered = true;
      if (signal.aborted) return;
      if (raw && asking && !locked()) {
        ask(false);
        return;
      }
      refused = null;
      asking = false;
      if (isFinal(why)) loose = true;
      changed();
    };
    try {
      const answer = request(canvas, raw);
      refused = answer?.then ? null : () => failed();
      answer?.then?.(taken, failed);
    } catch (e) {
      failed(e);
    }
  }
  return {
    get locked() {
      return locked();
    },
    /** Asked for, and not answered yet. */
    get asking() {
      return asking;
    },
    /** This browser won't hold the mouse, so it has to be played from where it is on the page. */
    get loose() {
      return loose;
    },
    /** Call from a click or a key. */
    take() {
      if (locked() || asking || loose) return;
      if (!canvas.requestPointerLock) {
        loose = true;
        changed();
        return;
      }
      asking = true;
      movements.since = performance.now();
      ask(true);
    },
    free,
  };
}
