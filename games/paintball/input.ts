// Mouse, keys, controller and touch, as one held state and a place to look.
import { ACT, CROUCH, FIRE, GUN_LIGHT, JUMP, LIGHT, bright, gunBright, MAX_PITCH, RELOAD, SPRINT, USE, ZOOM, holding, wearing, type Control } from './protocol.ts';
import { GRENADE, GUNS, ITEMS, LEVEL, LEVELS, OUTFIT_NAMES, SNIPER, RIFLE, SENTRY, THERMAL, slotOf, type Gun, type Item } from './rules.ts';
import { isGun } from './physics.ts';
import { VIEWS } from './behind.ts';
import { WheelKind } from './wheel.ts';
import { MOVE, heldOf } from './held.ts';
import { padReader } from '../../shared/client/pad.ts';
import { touchButton, touchStick } from '../../shared/client/touch.ts';
import { device } from '../../kit/input/device.ts';
import { playable } from '../../kit/input/guard.ts';
import { preference } from '../../kit/input/store.ts';
import { clamp } from '../../kit/math.ts';

/** `outfit` is which of OUTFIT_NAMES they wear. */
export type Prefs = { sens: number; invert: boolean; fov: number; outfit: number; /** Which of VIEWS they see themselves in. */ view: number; /** Their light is on while they look down a gun. */ scopeLight: boolean; /** How bright the flashlight and the gun's light are, of LEVELS. */ torchLevel: number; gunLevel: number; /** Scrolling up makes a light brighter, where by default scrolling down does. */ wheelUp: boolean; /** The map is up. */ map: boolean };
const KEY = 'paintball:prefs', BASE = 0.0022;
export const SENS: [min: number, max: number] = [0.1, 4], FOV: [min: number, max: number] = [60, 100];
const lim = (n: number, [a, b]: [number, number]) => clamp(n, a, b);
const kept = preference<Prefs>(KEY, { sens: 1, invert: false, fov: 74, outfit: 0, view: 0, scopeLight: false, torchLevel: LEVEL, gunLevel: LEVEL, wheelUp: false, map: false }, v => {
  const p = (v ?? {}) as Partial<Prefs>, num = (v: unknown, d: number, r: [number, number]) => (typeof v === 'number' && Number.isFinite(v) ? lim(v, r) : d);
  return { sens: num(p.sens, 1, SENS), invert: p.invert === true, fov: num(p.fov, 74, FOV), outfit: Math.round(num(p.outfit, 0, [0, OUTFIT_NAMES.length - 1])), view: Math.round(num(p.view, 0, [0, VIEWS.length - 1])), scopeLight: p.scopeLight === true, torchLevel: Math.round(num(p.torchLevel, LEVEL, [0, LEVELS - 1])), gunLevel: Math.round(num(p.gunLevel, LEVEL, [0, LEVELS - 1])), wheelUp: p.wheelUp === true, map: p.map === true };
});

export class Input {
  yaw = 0; pitch = 0;
  prefs = { ...kept.get() };
  /** Holding Tab, or Y on a controller. */
  scores = false;
  /** The menu is open, so nothing is played. */
  menu = false;
  /** The mouse steers the view without being captured, where browsers won't capture it. */
  loose = false;
  /** How far the view turned since last asked, for the marker to lag behind. */
  turned = { x: 0, y: 0 };
  /** Slows a controller's aim when someone is under it. */
  drag = 1;
  /** What is selected, and the gun to go back to from something that isn't one. */
  item: Item = RIFLE;
  gun: Gun = RIFLE;
  /** How many of each item there are. Guns never run out. */
  stock = [1, 1, 1, 0, 0, 0];
  /** The flashlight is on. */
  light = false;
  /** LIGHT, BRIGHT, GUN_LIGHT and GUN_BRIGHT as last sent: which lights of theirs are on, and how bright. */
  lamps = 0;
  /** Looking down a gun, where the gun's light is the one that T and the wheel work. */
  private get scoped() { return this.zoom && isGun(this.item); }
  /** Looking down the Sniper, which has no light to work: its scope sees in the dark. */
  private get sniping() { return this.zoom && this.item === SNIPER; }
  /** The wheel's kind and part-scrolled amount, and its steps toward brighter not yet applied. */
  private wheels = new WheelKind(); private spun = 0; private dial = 0;
  /** Another gun can be chosen, and while `only` nothing but a gun. */
  choosing = true; only = false;
  /** The mouse is let go so a gun can be clicked. Choosing one, or clicking the field, captures it again. */
  picking = false;
  /** The mouse was let go for picking, so losing it doesn't open the menu. */
  private freeing = false;
  /** Guns can be changed now: with the mouse, only while the cards or the menu are up, or before play has caught the mouse. */
  private get changing() { return this.choosing && (this.picking || !this.active || device() !== 'keys'); }
  /** E gets into the helicopter here, so it can't put up the guns. */
  boarding = false;
  /** At the stick of the helicopter. */
  flying = false;
  /** Whether they want to look down the gun. */
  zoom = false;
  /** Slows all aim while zoomed in, so the view turns as far across the screen as ever. */
  scale = 1;
  private zoomed = false; private sighting = false; private sighted = false; private wasSight = false; private wasFire = false; private spent = false; private touchedZoom = false; private touchedSwap = false; private touchedLight = false;
  private keys = new Set<string>();
  private tapped = new Set<string>();
  private mouse = false; private clicked = false; private asking = false; private asleep = false; private moved = 0; private movedAt = 0; private ducked = false; private dashing = false; private at = 0;
  private read = padReader();
  private stick: () => { x: number; y: number };
  private buttons: Record<'fire' | 'jump' | 'duck' | 'reload' | 'zoom' | 'swap' | 'light' | 'board', () => boolean>;
  private canvas: HTMLElement;
  private changed: () => void;
  /** Whether a match is on, so there is something to play. */
  on: () => boolean;

  constructor(canvas: HTMLElement, zones: Record<'move' | 'look' | 'fire' | 'jump' | 'duck' | 'reload' | 'zoom' | 'swap' | 'light' | 'board', HTMLElement>, on: () => boolean, changed: () => void, signal: AbortSignal) {
    this.canvas = canvas; this.on = on; this.changed = changed;
    this.stick = touchStick(zones.move, signal);
    this.buttons = { fire: touchButton(zones.fire, signal), jump: touchButton(zones.jump, signal), duck: touchButton(zones.duck, signal), reload: touchButton(zones.reload, signal), zoom: touchButton(zones.zoom, signal), swap: touchButton(zones.swap, signal), light: touchButton(zones.light, signal), board: touchButton(zones.board, signal) };
    // The right side of the screen and the fire button both turn the view.
    for (const z of [zones.look, zones.fire]) {
      let finger: number | null = null, x = 0, y = 0;
      z.addEventListener('touchstart', e => e.preventDefault(), { passive: false, signal });
      z.addEventListener('pointerdown', e => { if (finger !== null || e.pointerType === 'mouse') return; finger = e.pointerId; x = e.clientX; y = e.clientY; try { z.setPointerCapture(finger); } catch { /* already lifted */ } }, { signal });
      z.addEventListener('pointermove', e => { if (e.pointerId !== finger) return; this.turn((e.clientX - x) * 2.4, (e.clientY - y) * 2.4); x = e.clientX; y = e.clientY; }, { signal });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) z.addEventListener(k, e => { if (e.pointerId === finger) finger = null; }, { signal });
    }
    document.addEventListener('pointerlockchange', () => { this.asking = false; this.at = performance.now(); this.moved = 0; if (!this.locked) { this.release(); if (this.freeing) this.freeing = false; else if (on() && device() === 'keys') { this.menu = true; this.picking = false; } } else { this.menu = false; this.picking = false; } changed(); }, { signal });
    document.addEventListener('pointerlockerror', () => this.refused?.(), { signal });
    document.addEventListener('mousemove', e => {
      if (!this.locked && !this.mousing) return;
      // Some browsers send a wild jump after capturing the mouse, and now and then later. Real flicks build up.
      const now = performance.now(), n = Math.hypot(e.movementX, e.movementY), most = Math.min(3000, 500 + 3 * (now - this.movedAt < 120 ? this.moved : 0));
      if (now - this.at < 60 || !Number.isFinite(n)) return;
      this.moved = Math.min(n, most); this.movedAt = now;
      if (n <= most) this.turn(e.movementX, e.movementY);
    }, { signal });
    document.addEventListener('mousedown', e => { if (e.button === 0 && (this.locked || this.mousing && e.target === canvas)) { this.mouse = this.clicked = true; if (this.locked) e.preventDefault(); } else if (e.button === 2 && (this.locked || this.mousing && e.target === canvas)) { this.sighting = this.sighted = true; e.preventDefault(); } }, { signal });
    document.addEventListener('mouseup', e => { if (e.button === 0) this.mouse = false; else if (e.button === 2) this.sighting = false; }, { signal });
    canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    // At night the wheel makes the light in use brighter or dimmer, or turns it off past the dimmest and on again from off, scrolling down for brighter unless they chose up: a notch a step, or a good push on a trackpad.
    document.addEventListener('wheel', e => {
      if (!this.locked && !(this.mousing && e.target === canvas)) return;
      e.preventDefault();
      if (!this.active || !this.night) return;
      // Sideways counts as down and up, right as down, so it works with Shift held, which turns a Mac's wheel sideways.
      const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), dy = side ? e.deltaX : e.deltaY;
      const mouse = this.wheels.mouse(side ? { deltaX: 0, deltaY: dy, deltaMode: e.deltaMode, timeStamp: e.timeStamp, wheelDeltaY: (e as WheelEvent & { wheelDeltaX?: number }).wheelDeltaX } : e);
      if (mouse || Math.sign(this.spun) !== Math.sign(dy)) this.spun = 0;
      this.spun += dy;
      const steps = (this.prefs.wheelUp ? -1 : 1) * (mouse ? Math.sign(dy) : Math.trunc(this.spun / 60));
      if (!steps) return;
      this.spun = 0;
      this.dial += steps;
    }, { passive: false, signal });
    addEventListener('keydown', e => {
      const k = MOVE[e.code];
      if (!on() || !playable(e, this.locked)) return;
      if (e.code === 'BracketLeft' || e.code === 'BracketRight') { this.set({ sens: lim(Math.round((this.prefs.sens + (e.code === 'BracketLeft' ? -0.1 : 0.1)) * 10) / 10, SENS) }); return; }
      if (e.code === 'Escape' && this.mousing) { this.menu = true; this.release(); changed(); return; }
      // While the cards are up, 1 to 4 take a gun and go, Space, Enter or E keep the one in hand, and Esc is the menu.
      if (this.picking && !this.menu && on()) {
        const n = /^Digit([1-4])$/.exec(e.code)?.[1];
        if (n) { e.preventDefault(); this.pick(+n - 1 as Gun); this.resume(); }
        else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') { e.preventDefault(); this.resume(); }
        else if (e.code === 'Escape') this.openMenu();
        return;
      }
      // E puts up the guns while there is a choice, unless it would get into the helicopter.
      if (e.code === 'KeyE' && this.choosing && !this.boarding && this.active && !e.repeat) { e.preventDefault(); this.openPick(); return; }
      // Tab is for getting about the page unless the mouse is playing.
      if (!k || !this.active || k === 'scores' && !this.locked && !this.mousing) return;
      e.preventDefault();
      if (!e.repeat) this.tapped.add(k);
      this.keys.add(e.code);
    }, { signal });
    addEventListener('keyup', e => this.keys.delete(e.code), { signal });
    const leave = () => { this.asleep = true; if (this.locked || this.mousing) this.menu = true; this.unlock(); changed(); }, wake = () => { if (document.hidden || !this.asleep) return; this.asleep = false; changed(); };
    addEventListener('blur', leave, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else if (document.hasFocus()) wake(); }, { signal });
    addEventListener('focus', wake, { signal }); addEventListener('pointerdown', wake, { signal, capture: true }); addEventListener('keydown', wake, { signal, capture: true });
    signal.addEventListener('abort', () => this.unlock());
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  /** The mouse plays without being captured. */
  private get mousing() { return this.loose && !this.menu && !this.picking && this.on() && device() !== 'touch'; }
  /** Whether what you do reaches the game. */
  get active() { return !this.menu && !this.picking && !this.asleep && this.on() && (this.locked || this.loose || device() !== 'keys'); }
  set(p: Partial<Prefs>) { Object.assign(this.prefs, p); kept.set(this.prefs); this.changed(); }
  release() { this.keys.clear(); this.lower(); this.scores = this.ducked = this.dashing = false; this.tapped.clear(); this.mouse = this.clicked = false; }
  unlock() { this.release(); if (this.locked) document.exitPointerLock(); }
  /** The next way to see yourself. */
  turnView() { this.set({ view: (this.prefs.view + 1) % VIEWS.length }); }
  openMenu() { this.menu = true; this.picking = false; this.unlock(); this.changed(); }
  /** Lets the mouse go and puts up the guns, when it plays by capturing the mouse. */
  openPick() {
    if (device() !== 'keys' || this.menu || this.picking) return;
    this.picking = true; this.release();
    if (this.locked) { this.freeing = true; document.exitPointerLock(); }
    this.changed();
  }
  /** Takes the guns down without catching the mouse, when there is no longer a choice. */
  closePick() { if (this.picking) { this.picking = false; this.changed(); } }
  /** Call from a click. */
  resume() {
    this.menu = this.picking = false; this.release();
    if (device() !== 'keys' || this.locked) { this.changed(); return; }
    if (!this.canvas.requestPointerLock) { this.loose = true; this.changed(); return; }
    this.asking = true; this.at = performance.now();
    // Without the system's acceleration where that can be had. Old browsers answer only with events, new ones with both.
    const ask = (raw: boolean) => {
      let done = false;
      const failed = (e?: unknown) => {
        if (done) return;
        done = true;
        if (raw && this.asking && !this.locked) { ask(false); return; }
        this.refused = null; this.asking = false;
        // Refused outright, rather than for asking too soon after Esc.
        const name = (e as DOMException | undefined)?.name;
        if (name === 'NotSupportedError' || name === 'SecurityError' && !document.hasFocus() || name === 'WrongDocumentError') this.loose = true;
        this.changed();
      };
      const got = () => { done = true; this.refused = null; this.at = performance.now(); };
      try {
        const p = (raw ? this.canvas.requestPointerLock({ unadjustedMovement: true } as never) : this.canvas.requestPointerLock()) as unknown as Promise<void> | undefined;
        // With a promise the event says the same thing a second time, and without one it says all there is.
        this.refused = p?.then ? null : () => failed();
        p?.then?.(got, failed);
      } catch (e) { failed(e); }
    };
    ask(true);
    this.changed();
  }
  private refused: (() => void) | null = null;
  get waiting() { return this.asking; }
  private turn(x: number, y: number) {
    if (!this.active) return;
    const k = BASE * this.prefs.sens * this.scale;
    this.yaw -= x * k; this.pitch = clamp(this.pitch - y * k * (this.prefs.invert ? -1 : 1), -MAX_PITCH, MAX_PITCH);
    this.turned.x += x * k; this.turned.y += y * k;
  }
  /** What is held this tick. */
  tick(dt: number): Control & { dx: number; go: boolean } {
    const down = heldOf(this.keys), has = (x: string) => down.has(x) || this.tapped.has(x), pad = this.read(), touch = device() === 'touch';
    let side = +has('r') - +has('l'), fwd = +has('u') - +has('d'), b = (has('jump') ? JUMP : 0) | (has('crouch') ? CROUCH : 0) | (has('reload') ? RELOAD : 0) | (this.mouse || this.clicked ? FIRE : 0) | (has('board') ? ACT : 0) | (has('sprint') ? SPRINT : 0);
    let go = this.tapped.has('jump') || this.clicked, dx = +this.tapped.has('r') - +this.tapped.has('l');
    this.scores = down.has('scores');
    let press = this.tapped.has('zoom'), flick = this.tapped.has('light');
    if (this.active && this.tapped.has('view')) this.turnView();
    if (this.active && this.tapped.has('map')) this.set({ map: !this.prefs.map });
    if (this.tapped.has('swap')) this.swap();
    // The first slot is the gun, and pressing it again is the next gun while there is a choice.
    if (this.tapped.has('slot1')) this.pick(this.changing && isGun(this.item) ? (this.item + 1) % GUNS.length as Gun : this.gun);
    for (const i of [GRENADE, SENTRY, THERMAL] as const) if (this.tapped.has(`slot${slotOf(i)}`)) this.pick(i);
    let sight = this.sighting || this.sighted;
    this.sighted = false;
    this.tapped.clear(); this.clicked = false;
    if (pad) {
      if (pad.left.x || pad.left.y) { side = pad.left.x; fwd = -pad.left.y; }
      if (this.active) {
        // Gentle near the middle of the stick, for fine aim.
        const n = Math.hypot(pad.right.x, pad.right.y), s = n * 3.4 * this.prefs.sens * this.scale * this.drag * dt;
        if (n > 0) { this.yaw -= pad.right.x * s; this.pitch = clamp(this.pitch - pad.right.y * s * 0.72 * (this.prefs.invert ? -1 : 1), -MAX_PITCH, MAX_PITCH); this.turned.x += pad.right.x * s; }
      }
      b |= (pad.held('A') ? JUMP : 0) | (pad.held('B') ? CROUCH : 0) | (pad.held('RT', 'RB') ? FIRE : 0) | (pad.held('X') ? RELOAD : 0) | (pad.held('left', 'right') ? ACT : 0);
      if (pad.held('Y')) this.scores = true;
      if (this.active) { sight ||= pad.held('LT'); if (pad.hit('LB')) this.swap(); flick ||= pad.hit('up'); if (pad.hit('down')) this.turnView(); if (pad.hit('menu')) this.openMenu(); }
      // Clicking the left stick sprints until they stop going forward.
      if (pad.hit('LS')) this.dashing = true;
      go ||= pad.hit('A'); dx ||= +pad.hit('right', 'RB') - +pad.hit('left', 'LB');
    }
    const ts = this.stick(), t = { fire: this.buttons.fire(), jump: this.buttons.jump(), duck: this.buttons.duck(), reload: this.buttons.reload(), zoom: this.buttons.zoom(), swap: this.buttons.swap(), light: this.buttons.light(), board: this.buttons.board() };
    if (touch) {
      if (ts.x || ts.y) { side = ts.x; fwd = -ts.y; }
      // To crouch is a switch, but to go down is held.
      if (this.flying) this.ducked = false; else if (t.duck && !this.touchedDuck) this.ducked = !this.ducked;
      this.touchedDuck = t.duck;
      b |= (t.fire ? FIRE : 0) | (t.jump ? JUMP : 0) | (t.reload ? RELOAD : 0) | (this.ducked || this.flying && t.duck ? CROUCH : 0) | (t.board ? ACT : 0);
      if (t.zoom && !this.touchedZoom) press = true;
      if (t.swap && !this.touchedSwap) this.swap();
      this.touchedZoom = t.zoom; this.touchedSwap = t.swap;
      flick ||= t.light && !this.touchedLight; this.touchedLight = t.light;
      if (t.jump && this.ducked) this.ducked = false;
    }
    // On a touch screen, pushing the stick all the way forward sprints.
    if (touch && fwd > 0.9) b |= SPRINT;
    if (fwd <= 0) this.dashing = false;
    if (this.dashing) b |= SPRINT;
    if (!this.active) { side = fwd = b = 0; }
    // Right-click does whatever the selected item does: guns and binoculars zoom in, and the rest are thrown or placed, which firing does too.
    const fire = !!(b & FIRE);
    if (!fire && !sight) this.spent = false;
    if (this.active) {
      if (this.looks) { if (press) this.zoomed = !this.zoomed; if (!isGun(this.item)) b &= ~FIRE; }
      else {
        if (!this.spent && (press || sight && !this.wasSight || fire && !this.wasFire)) { b |= USE; this.spent = fire || sight; }
        b &= ~FIRE;
      }
      // Until it is let go, so that throwing the last grenade doesn't go on to fire the gun.
      if (this.spent) b &= ~FIRE;
    }
    this.wasFire = fire; this.wasSight = sight;
    this.zoom = this.active && this.looks && !this.spent && (this.zoomed || sight);
    // Looking down a gun, T works the gun's light, which is off unless they turned it on the last time they did. The flashlight stays as it was. Down the Sniper there is nothing to work.
    const scoped = this.scoped, works = this.active && this.night && !this.sniping;
    if (flick && works) { if (scoped) this.set({ scopeLight: !this.prefs.scopeLight }); else this.light = !this.light; }
    // The wheel runs from off through each brightness, so a light turns off below the dimmest and on at the dimmest from off. Looking down a gun, it works the gun's light.
    if (this.dial && works) {
      const key = scoped ? 'gunLevel' : 'torchLevel', on = scoped ? this.prefs.scopeLight : this.light;
      const was = on ? this.prefs[key] : -1, at = lim(was + this.dial, [-1, LEVELS - 1]);
      if (at !== was) { if (!scoped) this.light = at >= 0; this.set(at < 0 ? (scoped ? { scopeLight: false } : {}) : { [key]: at, ...(scoped ? { scopeLight: true } : {}) }); }
    }
    this.dial = 0;
    this.lamps = (this.light ? LIGHT | bright(this.prefs.torchLevel) : 0) | (scoped && !this.sniping && this.prefs.scopeLight ? GUN_LIGHT | gunBright(this.prefs.gunLevel) : 0);
    b |= holding(this.item) | (this.zoom ? ZOOM : 0) | this.lamps | wearing(this.prefs.outfit);
    return { b, side, fwd, yaw: this.yaw, pitch: this.pitch, dx, go };
  }
  /** Something to look through is in hand. */
  private get looks() { return isGun(this.item) || this.item === THERMAL; }
  /** It is dark, so there are binoculars and a flashlight to use. */
  get night() { return this.stock[THERMAL] > 0; }
  set night(on: boolean) { this.stock[THERMAL] = +on; }
  /** Selects something, if they have it. The sights come down. */
  pick(i: Item) { if (isGun(i) && !this.changing) i = this.gun; if (!this.has(i)) return; if (this.item !== i) this.zoomed = false; this.item = i; if (isGun(i)) this.gun = i; }
  /** The next thing they have. */
  private swap() { let i = this.item; do i = (i + 1) % ITEMS.length as Item; while (!this.has(i)); this.pick(i); }
  private has(i: Item) { return isGun(i) ? this.changing || i === this.gun : !this.only && this.stock[i] > 0; }
  /** The gun they have, whatever they chose. */
  own(g: Gun) { if (isGun(this.item) && this.item !== g) { this.item = g; this.zoomed = false; } this.gun = g; }
  /** What they carry now. Back to the gun when the last of something is gone. */
  carry(grenades: number, sentries: number) { this.stock[GRENADE] = grenades; this.stock[SENTRY] = sentries; if (!this.stock[this.item]) this.pick(this.gun); }
  lower() { this.zoomed = this.sighting = this.sighted = this.zoom = false; }
  private touchedDuck = false;
  get ducking() { return this.ducked; }
  stand() { this.ducked = false; this.lower(); }
}
