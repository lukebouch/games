// Mouse, keys, controller and touch, as one held state and a place to look, for playing from a player's own eyes.
// Not kit/input/actions: looking about with a captured mouse, both thumbs turning the view, and a selected item that
// decides what firing and aiming do are a shooter's own, and the guard, device and store pieces of the kit are used
// where they fit.
import { CROUCH, JUMP, MAX_PITCH, PING, type Control } from '../control.ts';
import { VIEWS } from '../behind.ts';
import { WheelKind } from '../wheel.ts';
import { padReader, type Pad } from '../../shared/client/pad.ts';
import { touchButton, touchStick } from '../../shared/client/touch.ts';
import { device } from '../../kit/input/device.ts';
import { playable } from '../../kit/input/guard.ts';
import { clamp } from '../../kit/math.ts';
import { DROP, FIRE, RELOAD, USE, ZOOM } from './bits.ts';
import { heldOf } from './keys.ts';
import { MouseCatch } from './mouse-catch.ts';
import type { MapCall } from './map-call.ts';
import { SENS, within, type LookPrefs } from './prefs.ts';

/** How far a pixel of the mouse turns the view, in radians, and how many of those a finger's is worth. */
const TURN = 0.0022;
const FINGER = 2.4;
/** How fast a controller turns the view, in radians a second, how much of that up and down, and moves a spot on a map. */
const STICK = 3.4;
const STICK_UP = 0.72;
const STICK_SPOT = 450;
/** How much each press of [ and ] changes the look speed. */
const SENS_STEP = 0.1;
/** Pixels of scrolling on a trackpad that count as a push. */
const PUSH = 60;
/** Minimum time between slots during a continuous trackpad gesture. */
const SCROLL_REST = 250;

/** What the item in hand does: a gun, something to look through, something thrown or placed, or a gun fired from the map. */
export type Use = 'gun' | 'glass' | 'thing' | 'mapped';

const TOUCHED = ['fire', 'shoot', 'jump', 'duck', 'reload', 'zoom', 'drop'] as const;
type Touched = (typeof TOUCHED)[number];
/** What each part of the screen is for under a thumb. */
export type Zones = Record<Exclude<Touched, 'drop'> | 'move' | 'look', HTMLElement> & { drop?: HTMLElement };

/** What is held and pressed in one tick. */
export type Reading = {
  /** Bits of a control's `b`. */
  b: number;
  side: number;
  fwd: number;
  /** For whoever is watching: the way to the next one, and that they asked for something else. */
  dx: number;
  go: boolean;
  /** Zoom was pressed, and it is held. */
  zoomed: boolean;
  sight: boolean;
  drop: boolean;
};

/** `Item` is anything that can be in hand, and `Gun` those that are guns. */
export abstract class Controls<Item extends number, Gun extends Item, Prefs extends LookPrefs> {
  yaw = 0;
  pitch = 0;
  prefs: Prefs;
  /** In play on a team, able to point something out. */
  canPing = false;
  /** While looking at the full map a held ping steers a marker until released. */
  mapCall?: MapCall;
  ping() {
    if (this.canPing && this.active) this.tapped.add('ping');
  }
  /** Holding Tab, or Y on a controller. */
  scores = false;
  /** The menu is open, so nothing is played. */
  menu = false;
  /** How far the view turned since last asked, for the gun to lag behind. */
  turned = { x: 0, y: 0 };
  /** Slows a controller's aim when someone is under it. */
  drag = 1;
  /** Slows all aim while zoomed in, so the view turns as far across the screen as ever. */
  scale = 1;
  /** What is selected, and the gun to go back to from something that isn't one. */
  abstract item: Item;
  abstract gun: Gun;
  /** Only guns can be taken in hand. */
  only = false;
  /**
   * With a gun in hand that is fired from the map, the map is up to choose where that comes down, and moving the mouse,
   * the right stick or a finger moves that spot rather than the view.
   */
  targeting = false;
  /** How far the spot has been moved since last asked, in screen pixels, right and down. */
  nudge = { x: 0, y: 0 };
  /** Fire was pressed with the map up: launch at the spot this tick. */
  launch = false;
  /** Whether they want to look down the gun. */
  zoom = false;
  /** Whether a match is on, so there is something to play. */
  on: () => boolean;

  protected readonly canvas: HTMLElement;
  protected readonly changed: () => void;
  protected readonly tapped = new Set<string>();
  protected readonly keyNames: Record<string, string>;
  private readonly keep: (p: Prefs) => void;
  private readonly keys = new Set<string>();
  private readonly mouseCatch: MouseCatch;
  private readonly wheels = new WheelKind();
  private readonly pad = padReader();
  private readonly stick: () => { x: number; y: number };
  private readonly touches: Partial<Record<Touched, () => boolean>> = {};
  private wasTouched = { duck: false, zoom: false, drop: false };
  /** How far a trackpad has scrolled toward a push. */
  private spun = 0;
  private rolled = -Infinity;
  /** Zoomed in by a press, until the next, rather than for as long as it is held. */
  private zoomed = false;
  private sighting = false;
  private sighted = false;
  private wasSight = false;
  private wasFire = false;
  /** What was fired or thrown last has yet to be let go. */
  private spent = false;
  private mouse = false;
  private clicked = false;
  private asleep = false;
  private ducked = false;

  constructor(
    canvas: HTMLElement,
    zones: Zones,
    {
      on,
      changed,
      keys,
      prefs,
    }: {
      on: () => boolean;
      changed: () => void;
      /** What each key is called here. */
      keys: Record<string, string>;
      prefs: { get(): Prefs; set(p: Prefs): void };
    },
    signal: AbortSignal,
  ) {
    this.canvas = canvas;
    this.on = on;
    this.changed = changed;
    this.keyNames = keys;
    this.prefs = { ...prefs.get() };
    this.keep = p => prefs.set(p);
    this.stick = touchStick(zones.move, signal);
    for (const name of TOUCHED) {
      const zone = zones[name];
      if (zone) this.touches[name] = touchButton(zone, signal);
    }
    // Fire is on both sides, so the left thumb can shoot while the right one aims. Only the right one also turns the
    // view, as does the right side of the screen.
    for (const zone of [zones.look, zones.fire]) onDrag(zone, (x, y) => this.turn(x * FINGER, y * FINGER), signal);
    this.mouseCatch = this.catchMouse(signal);
    this.listenToMouse(signal);
    this.listenToKeys(signal);
    this.sleepWhenAway(signal);
    signal.addEventListener('abort', () => this.unlock());
  }

  // ---- what each game decides ----

  protected abstract isGun(i: Item): i is Gun;
  protected abstract useOf(i: Item): Use;
  /** Whether they could take it in hand now, and all that they carry, in the order that they go through it. */
  protected abstract has(i: Item): boolean;
  protected abstract carried(): readonly Item[];
  /** Whether this gun may be drawn. If not, asking for it is asking for the one they have. */
  protected abstract mayDraw(g: Gun): boolean;
  /** The mouse has something else to do than play, though the menu isn't up. */
  protected get busy() {
    return false;
  }
  /** Whether RB on a controller fires. */
  protected get bumperFires() {
    return true;
  }
  protected get scrollWhileBusy() {
    return false;
  }
  /** The mouse was let go by something other than us, or caught again. */
  protected lost() {
    if (this.on() && device() === 'keys') this.menu = true;
  }
  protected caught() {
    this.menu = false;
  }
  /** Told of each key first, and answers whether that was all there was to it. */
  protected keyDown(_e: KeyboardEvent) {
    return false;
  }
  protected keyUp(_code: string) {}
  /** Moving the mouse or a finger was for something else than turning the view. */
  protected steered(_x: number, _y: number) {
    return false;
  }
  /** The right stick is for something else, and nothing is fired or used meanwhile. */
  protected steers(_pad: Pad | null) {
    return false;
  }
  /** One step per wheel notch, or one per deliberate trackpad push. */
  protected scroll(steps: number, _e: WheelEvent) {
    this.scrollSlots(this.prefs.reverseScroll ? -steps : steps);
  }
  protected scrollSlots(steps: number) {
    for (let n = Math.abs(steps); n > 0; n--) this.swap(steps > 0 ? 1 : -1);
  }
  /** Takes what the keys, a controller and the screen say about the game's own controls. */
  protected readKeys(_r: Reading, _held: (name: string) => boolean) {}
  protected readPad(_r: Reading, _pad: Pad) {}
  protected readTouch(_r: Reading) {}
  /** What else goes in a control's `b`, once it is known what they do this tick. */
  protected abstract more(r: Reading): number;

  // ---- what the page says ----

  private catchMouse(signal: AbortSignal) {
    const it = new MouseCatch(this.canvas, this.changed, signal);
    document.addEventListener(
      'pointerlockchange',
      () => {
        it.answered();
        if (it.locked) this.caught();
        else {
          this.release();
          this.lost();
        }
        this.changed();
      },
      { signal },
    );
    return it;
  }
  private listenToMouse(signal: AbortSignal) {
    const { canvas } = this;
    const plays = (e: Event) => this.locked || (this.mousing && e.target === canvas);
    document.addEventListener(
      'mousemove',
      e => {
        if (!this.locked && !this.mousing) return;
        if (this.mouseCatch.real(e.movementX, e.movementY)) this.turn(e.movementX, e.movementY);
      },
      { signal },
    );
    document.addEventListener(
      'mousedown',
      e => {
        if (!plays(e)) return;
        if (e.button === 0) {
          this.mouse = this.clicked = true;
          if (this.locked) e.preventDefault();
        } else if (e.button === 1 && (this.canPing || this.mapCall?.ready) && this.active) {
          if (this.mapCall?.ready) this.mapCall.start('mouse');
          else this.ping();
          e.preventDefault();
        } else if (e.button === 2) {
          this.sighting = this.sighted = true;
          e.preventDefault();
        }
      },
      { signal },
    );
    document.addEventListener(
      'mouseup',
      e => {
        if (e.button === 0) this.mouse = false;
        else if (e.button === 1) this.mapCall?.finish('mouse');
        else if (e.button === 2) this.sighting = false;
      },
      { signal },
    );
    canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    document.addEventListener(
      'wheel',
      e => {
        if (!this.scrollWhileBusy && !plays(e)) return;
        e.preventDefault();
        if (this.active || this.scrollWhileBusy) this.scrolled(e);
      },
      { passive: false, signal },
    );
  }
  private scrolled(e: WheelEvent) {
    // Sideways counts as down and up, right as down, so it works with Shift held, which turns a Mac's wheel sideways.
    const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const dy = sideways ? e.deltaX : e.deltaY;
    const upright = sideways
      ? {
          deltaX: 0,
          deltaY: dy,
          deltaMode: e.deltaMode,
          timeStamp: e.timeStamp,
          wheelDeltaY: (e as WheelEvent & { wheelDeltaX?: number }).wheelDeltaX,
        }
      : e;
    if (!dy) return;
    if (this.wheels.mouse(upright)) {
      this.spun = 0;
      const count = WheelKind.notches(upright as { wheelDeltaY?: number }, /Mac/.test(navigator.platform));
      this.scroll(Math.sign(dy) * count, e);
      return;
    }
    if (Math.sign(this.spun) !== Math.sign(dy)) this.spun = 0;
    this.spun += dy;
    const pushes = Math.trunc(this.spun / PUSH);
    if (!pushes) return;
    this.spun = 0;
    if (e.timeStamp - this.rolled <= SCROLL_REST) return;
    this.rolled = e.timeStamp;
    this.scroll(Math.sign(pushes), e);
  }
  private listenToKeys(signal: AbortSignal) {
    addEventListener(
      'keydown',
      e => {
        if (!this.on() || !playable(e, this.locked)) return;
        if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
          const step = e.code === 'BracketLeft' ? -SENS_STEP : SENS_STEP;
          this.set({ sens: within(Math.round((this.prefs.sens + step) * 10) / 10, SENS) } as Partial<Prefs>);
          return;
        }
        if (e.code === 'Escape' && this.mousing) {
          this.menu = true;
          this.release();
          this.changed();
          return;
        }
        if (this.keyDown(e)) return;
        if (this.mapCall?.key(e.code)) {
          e.preventDefault();
          return;
        }
        if (e.code === 'KeyP' && (this.canPing || this.mapCall?.ready) && this.active) {
          e.preventDefault();
          if (!e.repeat) {
            if (this.mapCall?.ready) this.mapCall.start('keys');
            else this.ping();
          }
          return;
        }
        const name = this.keyNames[e.code];
        // Tab is for getting about the page unless the mouse is playing.
        if (!name || !this.active || (name === 'scores' && !this.locked && !this.mousing)) return;
        e.preventDefault();
        if (!e.repeat) this.tapped.add(name);
        this.keys.add(e.code);
      },
      { signal },
    );
    addEventListener(
      'keyup',
      e => {
        if (e.code === 'KeyP') this.mapCall?.finish('keys');
        this.keys.delete(e.code);
        this.keyUp(e.code);
      },
      { signal },
    );
  }
  private sleepWhenAway(signal: AbortSignal) {
    const leave = () => {
      this.asleep = true;
      if (this.locked || this.mousing) this.menu = true;
      this.unlock();
      this.changed();
    };
    const wake = () => {
      if (document.hidden || !this.asleep) return;
      this.asleep = false;
      this.changed();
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
  }

  // ---- who has the mouse ----

  get locked() {
    return this.mouseCatch.locked;
  }
  /** The mouse steers the view without being captured, where browsers won't capture it. */
  get loose() {
    return this.mouseCatch.loose;
  }
  /** The mouse has been asked for, and the browser hasn't answered. */
  get waiting() {
    return this.mouseCatch.asking;
  }
  /** The mouse plays without being captured. */
  private get mousing() {
    return this.loose && !this.menu && !this.busy && this.on() && device() !== 'touch';
  }
  /** Whether what you do reaches the game. */
  get active() {
    return !this.menu && !this.busy && !this.asleep && this.on() && (this.locked || this.loose || device() !== 'keys');
  }
  set(p: Partial<Prefs>) {
    Object.assign(this.prefs, p);
    this.keep(this.prefs);
    this.changed();
  }
  release() {
    this.mapCall?.cancel();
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
  openMenu() {
    this.menu = true;
    this.unlock();
    this.changed();
  }
  /** Call from a click. */
  resume() {
    this.menu = false;
    this.release();
    if (device() === 'keys' && !this.locked) this.mouseCatch.ask(this.prefs.raw);
    this.changed();
  }
  /** The next way to see yourself. */
  turnView() {
    this.set({ view: (this.prefs.view + 1) % VIEWS.length } as Partial<Prefs>);
  }
  /** Puts the map up, or takes it down. */
  turnMap() {
    this.mapCall?.cancel();
    this.set({ map: !this.prefs.map } as Partial<Prefs>);
  }
  private turn(x: number, y: number) {
    if (!this.active || this.steered(x, y)) return;
    if (this.mapCall?.move(x * this.prefs.sens, y * this.prefs.sens)) return;
    if (this.targeting) {
      this.nudge.x += x * this.prefs.sens;
      this.nudge.y += y * this.prefs.sens;
      return;
    }
    const k = TURN * this.prefs.sens * this.scale;
    this.yaw -= x * k;
    this.lookUp(-y * k);
    this.turned.x += x * k;
    this.turned.y += y * k;
  }
  private lookUp(by: number) {
    this.pitch = clamp(this.pitch + by * (this.prefs.invert ? -1 : 1), -MAX_PITCH, MAX_PITCH);
  }

  // ---- every tick ----

  /** What is held this tick. */
  tick(dt: number): Control & { dx: number; go: boolean } {
    const r = this.fromKeys();
    const pad = this.pad();
    const steers = this.steers(pad);
    if (pad) this.fromPad(r, pad, steers ? 0 : dt);
    else if (this.mapCall?.source === 'pad') this.mapCall.cancel();
    this.fromTouch(r);
    if (steers) {
      r.b &= ~(FIRE | PING);
      r.sight = r.zoomed = r.drop = false;
    }
    if (!this.active) r.side = r.fwd = r.b = 0;
    this.useItem(r);
    // Once for each press, like USE.
    if (r.drop && this.active) r.b |= DROP;
    const b = r.b | (this.zoom ? ZOOM : 0) | this.more(r);
    return { b, side: r.side, fwd: r.fwd, yaw: this.yaw, pitch: this.pitch, dx: r.dx, go: r.go };
  }
  private fromKeys(): Reading {
    const { tapped } = this;
    const down = heldOf(this.keys, this.keyNames);
    const has = (x: string) => down.has(x) || tapped.has(x);
    const r: Reading = {
      b:
        (has('jump') ? JUMP : 0) |
        (has('crouch') ? CROUCH : 0) |
        (has('reload') ? RELOAD : 0) |
        (this.mouse || this.clicked ? FIRE : 0),
      side: +has('r') - +has('l'),
      fwd: +has('u') - +has('d'),
      dx: +tapped.has('r') - +tapped.has('l'),
      go: tapped.has('jump') || this.clicked,
      zoomed: tapped.has('zoom'),
      sight: false,
      drop: tapped.has('drop'),
    };
    this.scores = down.has('scores');
    if (this.active && tapped.has('view')) this.turnView();
    if (this.active && tapped.has('map')) this.turnMap();
    if (tapped.has('swap')) this.swap();
    if (this.canPing && tapped.has('ping')) r.b |= PING;
    this.readKeys(r, has);
    r.sight = this.sighting || this.sighted;
    this.sighted = this.clicked = false;
    tapped.clear();
    return r;
  }
  private fromPad(r: Reading, pad: Pad, dt: number) {
    if (pad.left.x || pad.left.y) {
      r.side = pad.left.x;
      r.fwd = -pad.left.y;
    }
    if (this.mapCall?.ready && this.active && dt) {
      if (pad.hit('L3')) this.mapCall.start('pad');
      if (!pad.held('L3')) this.mapCall.finish('pad');
    } else if (this.canPing && pad.hit('L3')) r.b |= PING;
    if (this.active && dt) this.lookWithStick(pad.right, dt);
    r.b |=
      (pad.held('A') ? JUMP : 0) |
      (pad.held('B') ? CROUCH : 0) |
      (pad.held('RT') || (this.bumperFires && pad.held('RB')) ? FIRE : 0) |
      (pad.held('X') ? RELOAD : 0);
    if (pad.held('Y')) this.scores = true;
    if (this.active) r.sight ||= pad.held('LT');
    this.readPad(r, pad);
    if (this.active) {
      if (pad.hit('down')) this.turnView();
      if (pad.hit('view')) this.turnMap();
      if (pad.hit('menu')) this.openMenu();
    }
    r.go ||= pad.hit('A');
    r.dx ||= +pad.hit('right', 'RB') - +pad.hit('left', 'LB');
  }
  /** Gentle near the middle of the stick, for fine aim. */
  private lookWithStick(right: { x: number; y: number }, dt: number) {
    const far = Math.hypot(right.x, right.y);
    if (far <= 0) return;
    const step = far * STICK_SPOT * this.prefs.sens * dt;
    if (this.mapCall?.move(right.x * step, right.y * step)) return;
    if (this.targeting) {
      this.nudge.x += right.x * step;
      this.nudge.y += right.y * step;
      return;
    }
    const s = far * STICK * this.prefs.sens * this.scale * this.drag * dt;
    this.yaw -= right.x * s;
    this.lookUp(-right.y * s * STICK_UP);
    this.turned.x += right.x * s;
  }
  private fromTouch(r: Reading) {
    const stick = this.stick();
    const held = (name: Touched) => !!this.touches[name]?.();
    // Each is asked whether or not they touch, as a tap is remembered until it is.
    const fire = held('fire') || held('shoot');
    const jump = held('jump');
    const duck = held('duck');
    const reload = held('reload');
    const zoom = held('zoom');
    if (device() !== 'touch') return;
    if (stick.x || stick.y) {
      r.side = stick.x;
      r.fwd = -stick.y;
    }
    const was = this.wasTouched;
    if (duck && !was.duck) this.ducked = !this.ducked;
    was.duck = duck;
    r.b |= (fire ? FIRE : 0) | (jump ? JUMP : 0) | (reload ? RELOAD : 0) | (this.ducked ? CROUCH : 0);
    if (zoom && !was.zoom) r.zoomed = true;
    was.zoom = zoom;
    if (jump && this.ducked) this.ducked = false;
    const drop = held('drop');
    if (drop && !was.drop) r.drop = true;
    was.drop = drop;
    this.readTouch(r);
  }
  /**
   * Right-click does whatever the selected item does: guns and glasses zoom in, and the rest are thrown or placed, which
   * firing does too.
   */
  private useItem(r: Reading) {
    const fire = !!(r.b & FIRE);
    const use = this.useOf(this.item);
    const looks = use === 'gun' || use === 'glass';
    if (!fire && !r.sight) this.spent = false;
    this.launch = false;
    if (use !== 'mapped' || !this.active) this.targeting = false;
    if (this.active) {
      const pressed = r.zoomed || (r.sight && !this.wasSight);
      const fired = fire && !this.wasFire;
      if (use === 'mapped') this.useMap(pressed, fired);
      else if (looks) {
        if (r.zoomed) this.zoomed = !this.zoomed;
      } else if (!this.spent && (pressed || fired)) {
        this.useThing(r);
        this.spent = fire || r.sight;
      }
      // Until it is let go, so that throwing the last of something doesn't go on to fire the gun.
      if (use !== 'gun' || this.spent) r.b &= ~FIRE;
    }
    this.wasFire = fire;
    this.wasSight = r.sight;
    this.zoom = this.active && looks && !this.spent && (this.zoomed || r.sight);
  }
  protected useThing(r: Reading) {
    r.b |= USE;
  }
  /** Only fired from the map: zoom puts it up or takes it down, and fire puts it up, or with it up, launches. */
  private useMap(pressed: boolean, fired: boolean) {
    if (pressed) this.targeting = !this.targeting;
    else if (fired && this.targeting) this.launch = true;
    else if (fired) this.targeting = true;
  }

  // ---- what is in hand ----

  /** Selects something, if they have it. The sights come down. */
  pick(i: Item) {
    if (this.isGun(i) && !this.mayDraw(i)) i = this.gun;
    if (!this.has(i)) return;
    if (this.item !== i) this.zoomed = false;
    this.item = i;
    if (this.isGun(i)) this.gun = i;
  }
  /** The next thing they have, or the one before. */
  protected swap(by: 1 | -1 = 1) {
    const all = this.carried().filter(i => this.has(i));
    const at = all.indexOf(this.item);
    if (all.length) this.pick(at < 0 ? this.gun : all[(at + by + all.length) % all.length]);
  }
  /** Back to the gun. */
  protected takeGun() {
    this.zoomed = false;
    this.item = this.gun;
  }
  /** The gun they have, whatever they chose. */
  own(g: Gun) {
    this.gun = g;
    if (this.isGun(this.item) && this.item !== g) this.takeGun();
  }
  lower() {
    this.zoomed = this.sighting = this.sighted = this.zoom = false;
  }
  get ducking() {
    return this.ducked;
  }
  stand() {
    this.ducked = false;
    this.lower();
  }
}

/** Tells `moved` how far a finger on `zone` goes, one finger at a time. */
function onDrag(zone: HTMLElement, moved: (dx: number, dy: number) => void, signal: AbortSignal) {
  let finger: number | null = null;
  let x = 0;
  let y = 0;
  zone.addEventListener('touchstart', e => e.preventDefault(), { passive: false, signal });
  zone.addEventListener(
    'pointerdown',
    e => {
      if (finger !== null || e.pointerType === 'mouse') return;
      finger = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      try {
        zone.setPointerCapture(finger);
      } catch {
        /* already lifted */
      }
    },
    { signal },
  );
  zone.addEventListener(
    'pointermove',
    e => {
      if (e.pointerId !== finger) return;
      moved(e.clientX - x, e.clientY - y);
      x = e.clientX;
      y = e.clientY;
    },
    { signal },
  );
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    zone.addEventListener(
      k,
      e => {
        if (e.pointerId === finger) finger = null;
      },
      { signal },
    );
}
