// Mouse, keys, controller and touch, as one held state and a place to look.
// Not kit/input/actions: looking about with a captured mouse, both thumbs turning the view, and a selected item that
// decides what
// firing and aiming do are a shooter's own, and the guard, device and store pieces of the kit are used where they fit.
import { CROUCH, JUMP, MAX_PITCH, type Control } from '../../../engine/control.ts';
import { DROP, FIRE, GADGET, RELOAD, USE, ZOOM, holding, moving } from '../fight/messages.ts';
import { PISTOL, RPG, type Gun, type Item } from '../fight/numbers.ts';
import { isGun } from '../fight/guns.ts';
import { VIEWS } from '../../../engine/behind.ts';
import { WheelKind } from '../../../engine/wheel.ts';
import { MOVE, heldOf } from './held.ts';
import { PREFS } from './saved.ts';
import { padReader } from '../../../shared/client/pad.ts';
import { touchButton, touchStick } from '../../../shared/client/touch.ts';
import { device } from '../../../kit/input/device.ts';
import { playable } from '../../../kit/input/guard.ts';
import { preference } from '../../../kit/input/store.ts';
import { clamp } from '../../../kit/math.ts';

export type Prefs = {
  sens: number;
  invert: boolean;
  fov: number;
  blur: number;
  /** Which of VIEWS they see themselves in. */ view: number;
  /** The map is up. */ map: boolean;
  /** The captured mouse moves without the system's speed and acceleration. */ raw: boolean;
};
const BASE = 0.0022;
export const SENS: [min: number, max: number] = [0.1, 4];
export const FOV: [min: number, max: number] = [60, 100];
const MAC = /Mac/.test(navigator.platform);
const lim = (n: number, [a, b]: [number, number]) => clamp(n, a, b);
const kept = preference<Prefs>(
  PREFS,
  { sens: 1, invert: false, fov: 74, blur: 40, view: 0, map: false, raw: false },
  v => {
    const p = (v ?? {}) as Partial<Prefs>;
    const num = (v: unknown, d: number, r: [number, number]) =>
      typeof v === 'number' && Number.isFinite(v) ? lim(v, r) : d;
    return {
      sens: num(p.sens, 1, SENS),
      invert: p.invert === true,
      fov: num(p.fov, 74, FOV),
      blur: num(p.blur, 40, [0, 100]),
      view: Math.round(num(p.view, 0, [0, VIEWS.length - 1])),
      map: p.map === true,
      raw: p.raw === true,
    };
  },
);

export class Input {
  yaw = 0;
  pitch = 0;
  prefs = { ...kept.get() };
  /** Holding Tab, or Y on a controller. */
  scores = false;
  /** The menu is open, so nothing is played. */
  menu = false;
  /** The mouse steers the view without being captured, where browsers won't capture it. */
  loose = false;
  /** How far the view turned since last asked, for the gun to lag behind. */
  turned = { x: 0, y: 0 };
  /** Slows a controller's aim when someone is under it. */
  drag = 1;
  /** What is selected, and the gun to go back to from something that isn't one. */
  item: Item = PISTOL;
  gun: Gun = PISTOL;
  /**
   * What is in each of their slots: a gun, something else, or null for nothing. Any of it can be taken in hand at any
   * time.
   */
  row: readonly (Item | null)[] = [];
  /** Which are to change places, one pair for each tick, by messages.ts `moving`. */
  private moves: number[] = [];
  /**
   * Has the mouse while they put them in order, as it is captured and there is nothing to see of it: how far it went,
   * and its button going down or up. And is told by a controller of two that are to change places.
   */
  sorter: {
    nudge(dx: number, dy: number): void;
    press(down: boolean): void;
    shift(from: number, to: number): void;
  } | null = null;
  /** When the wheel last changed what is in hand, as a trackpad's scrolling comes in a stream. */
  private rolled = 0;
  /**
   * With the balloon launcher in hand, the map is up to choose where its balloon comes down, and moving the mouse, the
   * right stick or a finger moves that spot rather than the view.
   */
  targeting = false;
  /** How far the spot has been moved since last asked, in screen pixels, right and down. */
  nudge = { x: 0, y: 0 };
  /** Fire was pressed with the map up: launch at the spot this tick. */
  launch = false;
  /**
   * What E works, when there is something for it: a hook to throw, say, or a horn. Then RB on a controller works it too
   * rather than firing, and touch has a button of that name.
   */
  gadget: string | null = null;
  /** The wheel's kind and part-scrolled amount. */
  private wheels = new WheelKind();
  private spun = 0;
  /** Only guns can be taken in hand. */
  only = false;
  /** Whether they want to look down the gun. */
  zoom = false;
  /** Slows all aim while zoomed in, so the view turns as far across the screen as ever. */
  scale = 1;
  private zoomed = false;
  private sighting = false;
  private sighted = false;
  private wasSight = false;
  private wasFire = false;
  private spent = false;
  private touchedZoom = false;
  private keys = new Set<string>();
  private tapped = new Set<string>();
  private mouse = false;
  private clicked = false;
  private asking = false;
  private asleep = false;
  private moved = 0;
  private movedAt = 0;
  private ducked = false;
  private at = 0;
  private read = padReader();
  private stick: () => { x: number; y: number };
  private buttons: Record<'fire' | 'shoot' | 'jump' | 'duck' | 'reload' | 'zoom' | 'drop' | 'gadget', () => boolean>;
  private canvas: HTMLElement;
  private changed: () => void;
  /** Whether a match is on, so there is something to play. */
  on: () => boolean;

  constructor(
    canvas: HTMLElement,
    zones: Record<
      'move' | 'look' | 'fire' | 'shoot' | 'jump' | 'duck' | 'reload' | 'zoom' | 'drop' | 'gadget',
      HTMLElement
    >,
    on: () => boolean,
    changed: () => void,
    signal: AbortSignal,
  ) {
    this.canvas = canvas;
    this.on = on;
    this.changed = changed;
    this.stick = touchStick(zones.move, signal);
    // Fire is on both sides, so the left thumb can shoot while the right one aims. Only the right one also turns the
    // view.
    this.buttons = {
      fire: touchButton(zones.fire, signal),
      shoot: touchButton(zones.shoot, signal),
      jump: touchButton(zones.jump, signal),
      duck: touchButton(zones.duck, signal),
      reload: touchButton(zones.reload, signal),
      zoom: touchButton(zones.zoom, signal),
      drop: touchButton(zones.drop, signal),
      gadget: touchButton(zones.gadget, signal),
    };
    // The right side of the screen and the right fire button both turn the view.
    for (const z of [zones.look, zones.fire]) {
      let finger: number | null = null;
      let x = 0;
      let y = 0;
      z.addEventListener('touchstart', e => e.preventDefault(), { passive: false, signal });
      z.addEventListener(
        'pointerdown',
        e => {
          if (finger !== null || e.pointerType === 'mouse') return;
          finger = e.pointerId;
          x = e.clientX;
          y = e.clientY;
          try {
            z.setPointerCapture(finger);
          } catch {
            /* already lifted */
          }
        },
        { signal },
      );
      z.addEventListener(
        'pointermove',
        e => {
          if (e.pointerId !== finger) return;
          this.turn((e.clientX - x) * 2.4, (e.clientY - y) * 2.4);
          x = e.clientX;
          y = e.clientY;
        },
        { signal },
      );
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
        z.addEventListener(
          k,
          e => {
            if (e.pointerId === finger) finger = null;
          },
          { signal },
        );
    }
    document.addEventListener(
      'pointerlockchange',
      () => {
        this.asking = false;
        this.at = performance.now();
        this.moved = 0;
        if (!this.locked) {
          this.release();
          if (on() && device() === 'keys') this.menu = true;
        } else {
          this.menu = false;
        }
        changed();
      },
      { signal },
    );
    document.addEventListener('pointerlockerror', () => this.refused?.(), { signal });
    document.addEventListener(
      'mousemove',
      e => {
        if (!this.locked && !this.mousing) return;
        if (this.sorting) {
          if (this.locked) this.sorter!.nudge(e.movementX, e.movementY);
          return;
        }
        // Some browsers send a wild jump after capturing the mouse, and now and then later. Real flicks build up.
        const now = performance.now();
        const n = Math.hypot(e.movementX, e.movementY);
        const most = Math.min(3000, 500 + 3 * (now - this.movedAt < 120 ? this.moved : 0));
        if (now - this.at < 60 || !Number.isFinite(n)) return;
        this.moved = Math.min(n, most);
        this.movedAt = now;
        if (n <= most) this.turn(e.movementX, e.movementY);
      },
      { signal },
    );
    document.addEventListener(
      'mousedown',
      e => {
        if (this.sorting) {
          if (this.locked && e.button === 0) {
            this.sorter!.press(true);
            e.preventDefault();
          }
        } else if (e.button === 0 && (this.locked || (this.mousing && e.target === canvas))) {
          this.mouse = this.clicked = true;
          if (this.locked) e.preventDefault();
        } else if (e.button === 2 && (this.locked || (this.mousing && e.target === canvas))) {
          this.sighting = this.sighted = true;
          e.preventDefault();
        }
      },
      { signal },
    );
    document.addEventListener(
      'mouseup',
      e => {
        if (e.button === 0) {
          this.mouse = false;
          this.sorter?.press(false);
        } else if (e.button === 2) this.sighting = false;
      },
      { signal },
    );
    canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    // The wheel goes through what they carry: a notch a step, or a good push on a trackpad.
    document.addEventListener(
      'wheel',
      e => {
        if (!this.locked && !(this.mousing && e.target === canvas)) return;
        e.preventDefault();
        if (!this.active) return;
        // Sideways counts as down and up, right as down, so it works with Shift held, which turns a Mac's wheel
        // sideways.
        const side = Math.abs(e.deltaX) > Math.abs(e.deltaY);
        const dy = side ? e.deltaX : e.deltaY;
        const mouse = this.wheels.mouse(
          side
            ? {
                deltaX: 0,
                deltaY: dy,
                deltaMode: e.deltaMode,
                timeStamp: e.timeStamp,
                wheelDeltaY: (e as WheelEvent & { wheelDeltaX?: number }).wheelDeltaX,
              }
            : e,
        );
        // One for every notch, however fast they come.
        if (mouse) {
          this.spun = 0;
          for (let n = WheelKind.notches((side ? {} : e) as { wheelDeltaY?: number }, MAC); n > 0; n--)
            this.swap(dy > 0 ? 1 : -1);
          return;
        }
        if (Math.sign(this.spun) !== Math.sign(dy)) this.spun = 0;
        this.spun += dy;
        if (Math.abs(this.spun) < 60) return;
        this.spun = 0;
        if (e.timeStamp - this.rolled > 250) {
          this.rolled = e.timeStamp;
          this.swap(dy > 0 ? 1 : -1);
        }
      },
      { passive: false, signal },
    );
    addEventListener(
      'keydown',
      e => {
        const k = MOVE[e.code];
        if (!on() || !playable(e, this.locked)) return;
        if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
          this.set({
            sens: lim(Math.round((this.prefs.sens + (e.code === 'BracketLeft' ? -0.1 : 0.1)) * 10) / 10, SENS),
          });
          return;
        }
        if (e.code === 'Escape' && this.mousing) {
          this.menu = true;
          this.release();
          changed();
          return;
        }
        // Tab is for getting about the page unless the mouse is playing.
        if (!k || !this.active || (k === 'scores' && !this.locked && !this.mousing)) return;
        e.preventDefault();
        if (!e.repeat) this.tapped.add(k);
        this.keys.add(e.code);
      },
      { signal },
    );
    addEventListener('keyup', e => this.keys.delete(e.code), { signal });
    const leave = () => {
      this.asleep = true;
      if (this.locked || this.mousing) this.menu = true;
      this.unlock();
      changed();
    };
    const wake = () => {
      if (document.hidden || !this.asleep) return;
      this.asleep = false;
      changed();
    };
    addEventListener('blur', leave, { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) leave();
        else if (document.hasFocus()) wake();
      },
      { signal },
    );
    addEventListener('focus', wake, { signal });
    addEventListener('pointerdown', wake, { signal, capture: true });
    addEventListener('keydown', wake, { signal, capture: true });
    signal.addEventListener('abort', () => this.unlock());
  }
  get locked() {
    return document.pointerLockElement === this.canvas;
  }
  /** The mouse plays without being captured. */
  private get mousing() {
    return this.loose && !this.menu && this.on() && device() !== 'touch';
  }
  /** Whether what you do reaches the game. */
  get active() {
    return !this.menu && !this.asleep && this.on() && (this.locked || this.loose || device() !== 'keys');
  }
  set(p: Partial<Prefs>) {
    Object.assign(this.prefs, p);
    kept.set(this.prefs);
    this.changed();
  }
  /** They are looking at what they have, with the scores up, and the mouse is for putting it in order. */
  get sorting() {
    return !!this.row.length && !!this.sorter && this.scores && this.active && device() === 'keys';
  }
  release() {
    this.keys.clear();
    this.lower();
    this.scores = this.ducked = false;
    this.tapped.clear();
    this.mouse = this.clicked = false;
  }
  unlock() {
    this.release();
    if (this.locked) document.exitPointerLock();
  }
  /** Has the view button while it returns true, in place of changing how they see themselves on foot. */
  viewing: (() => boolean) | null = null;
  /** The next way to see yourself. */
  turnView() {
    if (!this.viewing?.()) this.set({ view: (this.prefs.view + 1) % VIEWS.length });
  }
  /** Puts the map up, or takes it down. */
  turnMap() {
    this.set({ map: !this.prefs.map });
  }
  openMenu() {
    this.menu = true;
    this.unlock();
    this.changed();
  }
  /** Call from a click. */
  resume() {
    this.menu = false;
    this.release();
    if (device() !== 'keys' || this.locked) {
      this.changed();
      return;
    }
    if (!this.canvas.requestPointerLock) {
      this.loose = true;
      this.changed();
      return;
    }
    this.asking = true;
    this.at = performance.now();
    // Without the system's speed and acceleration only if they ask, since raw a mouse can turn far slower than in other
    // games, as on a Mac.
    // Old browsers answer only with events, new ones with both.
    const ask = (raw: boolean) => {
      let done = false;
      const failed = (e?: unknown) => {
        if (done) return;
        done = true;
        if (raw && this.asking && !this.locked) {
          ask(false);
          return;
        }
        this.refused = null;
        this.asking = false;
        // Refused outright, rather than for asking too soon after Esc.
        const name = (e as DOMException | undefined)?.name;
        if (
          name === 'NotSupportedError' ||
          (name === 'SecurityError' && !document.hasFocus()) ||
          name === 'WrongDocumentError'
        )
          this.loose = true;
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
    };
    ask(this.prefs.raw);
    this.changed();
  }
  private refused: (() => void) | null = null;
  get waiting() {
    return this.asking;
  }
  private turn(x: number, y: number) {
    if (!this.active) return;
    if (this.targeting) {
      this.nudge.x += x * this.prefs.sens;
      this.nudge.y += y * this.prefs.sens;
      return;
    }
    const k = BASE * this.prefs.sens * this.scale;
    this.yaw -= x * k;
    this.pitch = clamp(this.pitch - y * k * (this.prefs.invert ? -1 : 1), -MAX_PITCH, MAX_PITCH);
    this.turned.x += x * k;
    this.turned.y += y * k;
  }
  /** What is held this tick. */
  tick(dt: number): Control & { dx: number; go: boolean } {
    const down = heldOf(this.keys);
    const has = (x: string) => down.has(x) || this.tapped.has(x);
    const pad = this.read();
    const touch = device() === 'touch';
    let side = +has('r') - +has('l');
    let fwd = +has('u') - +has('d');
    let b =
      (has('jump') ? JUMP : 0) |
      (has('crouch') ? CROUCH : 0) |
      (has('reload') ? RELOAD : 0) |
      (this.mouse || this.clicked ? FIRE : 0);
    let go = this.tapped.has('jump') || this.clicked;
    let dx = +this.tapped.has('r') - +this.tapped.has('l');
    this.scores = down.has('scores');
    let press = this.tapped.has('zoom');
    let drop = this.tapped.has('drop');
    let gadget = has('gadget');
    if (this.active && this.tapped.has('view')) this.turnView();
    if (this.active && this.tapped.has('map')) this.turnMap();
    if (this.tapped.has('swap')) this.swap();
    this.row.forEach((i, n) => {
      if (i !== null && this.tapped.has(`slot${n + 1}`)) this.pick(i);
    });
    let sight = this.sighting || this.sighted;
    this.sighted = false;
    this.tapped.clear();
    this.clicked = false;
    if (pad) {
      if (pad.left.x || pad.left.y) {
        side = pad.left.x;
        fwd = -pad.left.y;
      }
      if (this.active) {
        // Gentle near the middle of the stick, for fine aim.
        const n = Math.hypot(pad.right.x, pad.right.y);
        const s = n * 3.4 * this.prefs.sens * this.scale * this.drag * dt;
        if (n > 0 && this.targeting) {
          this.nudge.x += pad.right.x * n * 450 * this.prefs.sens * dt;
          this.nudge.y += pad.right.y * n * 450 * this.prefs.sens * dt;
        } else if (n > 0) {
          this.yaw -= pad.right.x * s;
          this.pitch = clamp(this.pitch - pad.right.y * s * 0.72 * (this.prefs.invert ? -1 : 1), -MAX_PITCH, MAX_PITCH);
          this.turned.x += pad.right.x * s;
        }
      }
      b |=
        (pad.held('A') ? JUMP : 0) |
        (pad.held('B') ? CROUCH : 0) |
        (pad.held('RT') || (!this.gadget && pad.held('RB')) ? FIRE : 0) |
        (pad.held('X') ? RELOAD : 0);
      gadget ||= pad.held('RB');
      if (pad.held('Y')) this.scores = true;
      if (this.active) {
        sight ||= pad.held('LT');
        if (pad.hit('LB')) this.swap();
        if (pad.hit('down')) this.turnView();
        if (pad.hit('view')) this.turnMap();
        if (pad.hit('menu')) this.openMenu();
        // With the scores up it moves what is in hand along the slots, to put them in order.
        if (pad.held('Y')) this.shift(+pad.hit('right') - +pad.hit('left'));
        else drop ||= pad.hit('left');
      }
      go ||= pad.hit('A');
      dx ||= +pad.hit('right', 'RB') - +pad.hit('left', 'LB');
    }
    const ts = this.stick();
    const t = {
      fire: this.buttons.fire() || this.buttons.shoot(),
      jump: this.buttons.jump(),
      duck: this.buttons.duck(),
      reload: this.buttons.reload(),
      zoom: this.buttons.zoom(),
    };
    if (touch) {
      if (ts.x || ts.y) {
        side = ts.x;
        fwd = -ts.y;
      }
      if (t.duck && !this.touchedDuck) this.ducked = !this.ducked;
      this.touchedDuck = t.duck;
      b |= (t.fire ? FIRE : 0) | (t.jump ? JUMP : 0) | (t.reload ? RELOAD : 0) | (this.ducked ? CROUCH : 0);
      if (t.zoom && !this.touchedZoom) press = true;
      this.touchedZoom = t.zoom;
      if (t.jump && this.ducked) this.ducked = false;
      const dropping = this.buttons.drop();
      if (dropping && !this.touchedDrop) drop = true;
      this.touchedDrop = dropping;
      gadget ||= this.buttons.gadget();
    }
    if (!this.active) {
      side = fwd = b = 0;
    }
    // Right-click does whatever the selected item does: guns zoom in, and the rest are thrown or placed, which firing
    // does too.
    const fire = !!(b & FIRE);
    if (!fire && !sight) this.spent = false;
    this.launch = false;
    if (this.item !== RPG || !this.active) this.targeting = false;
    if (this.active && this.item === RPG) {
      // The launcher is only fired from the map: zoom puts it up or takes it down, and fire puts it up, or with it up,
      // launches.
      if (press || (sight && !this.wasSight)) this.targeting = !this.targeting;
      else if (fire && !this.wasFire) {
        if (this.targeting) this.launch = true;
        else this.targeting = true;
      }
      b &= ~FIRE;
    } else if (this.active) {
      if (isGun(this.item)) {
        if (press) this.zoomed = !this.zoomed;
      } else {
        if (!this.spent && (press || (sight && !this.wasSight) || (fire && !this.wasFire))) {
          b |= USE;
          this.spent = fire || sight;
        }
        b &= ~FIRE;
      }
      // Until it is let go, so that throwing the last balloon doesn't go on to fire the gun.
      if (this.spent) b &= ~FIRE;
    }
    this.wasFire = fire;
    this.wasSight = sight;
    this.zoom = this.active && isGun(this.item) && this.item !== RPG && !this.spent && (this.zoomed || sight);
    // Once for each press, like USE.
    if (drop && this.active) b |= DROP;
    if (gadget && this.gadget && this.active) b |= GADGET;
    b |= holding(this.item) | (this.zoom ? ZOOM : 0) | (this.moves.shift() ?? 0);
    return { b, side, fwd, yaw: this.yaw, pitch: this.pitch, dx, go };
  }
  /** Selects something, if they have it. The sights come down. */
  pick(i: Item) {
    if (isGun(i) && !this.row.includes(i)) i = this.gun;
    if (!this.has(i)) return;
    if (this.item !== i) this.zoomed = false;
    this.item = i;
    if (isGun(i)) this.gun = i;
  }
  /** The next thing they have, or the one before. */
  private swap(by: 1 | -1 = 1) {
    const l = this.row.filter((i): i is Item => i !== null && this.has(i));
    const at = l.indexOf(this.item);
    if (l.length) this.pick(at < 0 ? this.gun : l[(at + by + l.length) % l.length]);
  }
  private has(i: Item) {
    return this.row.includes(i) && (isGun(i) || !this.only);
  }
  /** The gun they have, whatever they chose. */
  own(g: Gun) {
    if (isGun(this.item) && this.item !== g) {
      this.item = g;
      this.zoomed = false;
    }
    this.gun = g;
  }
  /**
   * What is in each of their slots now, with `on` the gun drawn last. What they chose stays chosen while they have it,
   * wherever it is; what has taken its place is in hand in place of it, or else their gun.
   */
  stow(row: readonly (Item | null)[], on: Gun) {
    const at = this.row.indexOf(this.item);
    this.row = row;
    if (!row.includes(this.gun)) this.gun = on;
    if (row.includes(this.item)) return;
    this.zoomed = false;
    this.item = this.gun;
    const now = row[at];
    if (now !== undefined && now !== null) this.pick(now);
  }
  /** Has what is in two of their slots change places. */
  move(from: number, to: number) {
    if (this.row[from] !== this.row[to]) this.moves.push(moving(from, to));
  }
  /** Nothing can be moved for now. */
  settle() {
    this.moves.length = 0;
  }
  /** Moves what is in hand along by one. */
  private shift(by: number) {
    const at = this.row.indexOf(this.item);
    if (by && at >= 0 && at + by >= 0 && at + by < this.row.length) this.sorter?.shift(at, at + by);
  }
  lower() {
    this.zoomed = this.sighting = this.sighted = this.zoom = false;
  }
  private touchedDuck = false;
  private touchedDrop = false;
  get ducking() {
    return this.ducked;
  }
  stand() {
    this.ducked = false;
    this.lower();
  }
}
