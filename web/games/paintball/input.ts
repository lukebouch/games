// The controls: which gun and what else is in hand, choosing another gun, and the lights they carry at night.
import { Controls, type Reading, type Use, type Zones } from '../../engine/screen/controls.ts';
import { KEYS } from '../../engine/screen/keys.ts';
import { LOOK, lookPrefs, storedNumber, within, type LookPrefs } from '../../engine/screen/prefs.ts';
import type { Pad } from '../../shared/client/pad.ts';
import { touchButton } from '../../shared/client/touch.ts';
import { device } from '../../kit/input/device.ts';
import { preference } from '../../kit/input/store.ts';
import { MELEE, GUN_LIGHT, LIGHT, bright, gunBright, holding } from './protocol.ts';
import {
  GRENADE,
  GUNS,
  ITEMS,
  LEVEL,
  LEVELS,
  RIFLE,
  SENTRY,
  SNIPER,
  THERMAL,
  hotbarItems,
  slotOf,
  type HotbarSlot,
  type Gun,
  type Item,
} from './rules.ts';
import { isGun } from './physics.ts';
import { Command } from './command.ts';

export type Prefs = LookPrefs & {
  /** Their light is on while they look down a gun. */
  scopeLight: boolean;
  /** How bright the flashlight and the gun's light are, of LEVELS. */
  torchLevel: number;
  gunLevel: number;
  /** Scrolling up makes a light brighter, where by default scrolling down does. */
  wheelUp: boolean;
};
const BRIGHTEST = LEVELS - 1;
const prefs = preference<Prefs>(
  'paintball:prefs',
  { ...LOOK, scopeLight: false, torchLevel: LEVEL, gunLevel: LEVEL, wheelUp: false },
  v => {
    const p = (v ?? {}) as Partial<Prefs>;
    return {
      ...lookPrefs(v),
      scopeLight: p.scopeLight === true,
      torchLevel: Math.round(storedNumber(p.torchLevel, LEVEL, [0, BRIGHTEST])),
      gunLevel: Math.round(storedNumber(p.gunLevel, LEVEL, [0, BRIGHTEST])),
      wheelUp: p.wheelUp === true,
    };
  },
);

export class Input extends Controls<Item, Gun, Prefs> {
  readonly command = new Command();
  item: Item = RIFLE;
  gun: Gun = RIFLE;
  /** How many of each item there are. Guns never run out. */
  private stock = [1, 1, 1, 1, 0, 0, 0];
  /** The flashlight is on. */
  light = false;
  /** LIGHT, BRIGHT, GUN_LIGHT and GUN_BRIGHT as last sent: which lights of theirs are on, and how bright. */
  lamps = 0;
  /** Another gun can be chosen. */
  choosing = true;
  /** The mouse is let go so a gun can be clicked. Choosing one, or clicking the field, captures it again. */
  picking = false;
  /** On a controller or touch, where the cards needn't let go of a mouse: someone new asked for them. */
  asked = false;
  /** The mouse was let go for picking, so losing it doesn't open the menu. */
  private freeing = false;
  /** The melee attack was asked for this tick, and its button is held on a touch screen. */
  private swiped = false;
  private meleeHeld = false;
  private readonly meleeTouched: () => boolean;
  /** The light in use was turned on or off this tick. */
  private flicked = false;
  /** Steps of the wheel toward brighter not yet applied. */
  private dial = 0;

  constructor(
    canvas: HTMLElement,
    zones: Zones & { melee: HTMLElement },
    on: () => boolean,
    changed: () => void,
    signal: AbortSignal,
  ) {
    super(canvas, zones, { on, changed, keys: { ...KEYS, KeyT: 'light', KeyX: 'melee' }, prefs }, signal);
    this.meleeTouched = touchButton(zones.melee, signal);
  }

  // ---- choosing a gun ----

  protected get busy() {
    return this.picking;
  }
  protected lost() {
    if (this.freeing) {
      this.freeing = false;
      return;
    }
    super.lost();
    if (this.menu) this.picking = false;
  }
  protected caught() {
    this.menu = this.picking = false;
  }
  /**
   * Guns can be changed now: with the mouse, only while the cards or the menu are up, or before play has caught the
   * mouse.
   */
  private get changing() {
    return this.choosing && (this.picking || !this.active || device() !== 'keys');
  }
  openMenu() {
    this.picking = false;
    super.openMenu();
  }
  resume() {
    this.picking = false;
    super.resume();
  }
  /** Lets the mouse go and puts up the guns, when it plays by capturing the mouse. */
  openPick() {
    if (device() !== 'keys' && !this.menu) this.asked = true;
    if (device() !== 'keys' || this.menu || this.picking) return;
    this.picking = true;
    this.release();
    if (this.locked) {
      this.freeing = true;
      document.exitPointerLock();
    }
    this.changed();
  }
  /** Takes the guns down without catching the mouse, when there is no longer a choice. */
  closePick() {
    if (!this.picking) return;
    this.picking = false;
    this.changed();
  }
  protected keyDown(e: KeyboardEvent) {
    if (this.orderByKey(e)) return true;
    if (this.picking && !this.menu) {
      this.chooseByKey(e);
      return true;
    }
    // E puts up the guns while there is a choice.
    if (e.code !== 'KeyE' || !this.choosing || !this.active || e.repeat) return false;
    e.preventDefault();
    this.openPick();
    return true;
  }
  protected keyUp(code: string) {
    if (code === 'KeyB') this.command.close('keys', this.active);
  }

  // ---- ordering the team about ----

  /** B is held for the orders, and meanwhile 1 to 5 choose one. */
  private orderByKey(e: KeyboardEvent) {
    const { command } = this;
    if (e.code === 'KeyB' && this.active && !e.repeat) {
      command.open('keys');
      return true;
    }
    const n = command.source === 'keys' && /^Digit([1-5])$/.exec(e.code)?.[1];
    if (!n) return false;
    command.selected = +n - 1;
    e.preventDefault();
    return true;
  }
  release() {
    this.command.close(this.command.source);
    super.release();
  }
  protected steered(x: number, y: number) {
    if (!this.command.source) return false;
    this.command.point('keys', x, y);
    return true;
  }
  protected steers(pad: Pad | null) {
    const { command } = this;
    if (!this.active || !command.enabled) command.close(command.source);
    if (pad?.hit('right') && this.active) command.open('pad');
    const steers = !!command.source;
    if (command.source === 'pad') {
      if (pad?.held('right')) command.point('pad', pad.right.x, pad.right.y);
      else command.close('pad', !!pad);
    }
    return steers;
  }

  // ---- choosing a gun, by key ----

  /** While the cards are up, 1 to 5 take a gun and go, Space, Enter or E keep the one in hand, and Esc is the menu. */
  private chooseByKey(e: KeyboardEvent) {
    const n = /^Digit([1-5])$/.exec(e.code)?.[1];
    if (n) {
      e.preventDefault();
      this.pick((+n - 1) as Gun);
      this.resume();
    } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
      e.preventDefault();
      this.resume();
    } else if (e.code === 'Escape') this.openMenu();
  }

  // ---- what they carry ----

  // The last two slots are actions with their own controls, outside the item bits sent to the match.
  private action: 'bucket' | 'light' | null = null;
  get selected(): HotbarSlot {
    return this.action ?? this.item;
  }
  pick(i: Item) {
    if (this.has(i)) this.action = null;
    super.pick(i);
  }
  protected isGun = isGun;
  protected useOf(i: Item): Use {
    if (this.action) return 'thing';
    if (i === THERMAL) return 'glass';
    return isGun(i) ? 'gun' : 'thing';
  }
  protected useThing(r: Reading) {
    if (this.action === 'bucket') this.swiped = true;
    else if (this.action === 'light') this.flicked = true;
    else if (this.has(this.item)) super.useThing(r);
  }
  protected mayDraw() {
    return this.changing;
  }
  protected has(i: Item) {
    return isGun(i) ? this.changing || i === this.gun : !this.only && this.stock[i] > 0;
  }
  protected carried() {
    return ITEMS.map((_, i) => i as Item);
  }
  /** What they carry now. Back to the gun when the last of something is gone. */
  carry(grenades: number, sentries: number) {
    const had = this.stock[this.item] > 0;
    this.stock[GRENADE] = grenades;
    this.stock[SENTRY] = sentries;
    if (had && !isGun(this.item) && !this.stock[this.item]) this.pick(this.gun);
  }
  /** They carry something to place, and have it in hand. */
  get placing() {
    return this.item === SENTRY && this.stock[SENTRY] > 0;
  }

  // ---- what they press ----

  /** Turns the light in use on or off, as T does. */
  flick() {
    this.tapped.add('light');
  }
  protected readKeys() {
    this.flicked = this.tapped.has('light');
    this.swiped = this.tapped.has('melee');
    // The first slot is the gun, and pressing it again is the next gun while there is a choice.
    if (this.tapped.has('slot1'))
      this.pick(this.changing && isGun(this.item) ? (((this.item + 1) % GUNS.length) as Gun) : this.gun);
    for (const i of [GRENADE, SENTRY, THERMAL] as const) {
      if (this.tapped.has(`slot${slotOf(i)}`)) this.pick(i);
    }
  }
  protected readPad(r: Reading, pad: Pad) {
    if (!this.active) return;
    if (pad.hit('LB')) {
      this.swap();
      if (this.choosing && isGun(this.item)) this.openPick();
    }
    this.flicked ||= pad.hit('up');
    r.drop ||= pad.hit('left');
    this.swiped ||= pad.hit('R3');
  }
  protected readTouch() {
    const held = this.meleeTouched();
    if (held && !this.meleeHeld) this.swiped = true;
    this.meleeHeld = held;
  }
  protected more() {
    if (this.active && this.night && !this.sniping) this.workLights();
    this.dial = 0;
    this.lamps =
      (this.light ? LIGHT | bright(this.prefs.torchLevel) : 0) |
      (this.scoped && !this.sniping && this.prefs.scopeLight ? GUN_LIGHT | gunBright(this.prefs.gunLevel) : 0);
    return holding(this.item) | this.lamps | (this.swiped && this.active ? MELEE : 0);
  }

  // ---- lights ----

  /** It is dark, so there are binoculars and a flashlight to use. */
  get night() {
    return this.stock[THERMAL] > 0;
  }
  set night(on: boolean) {
    this.stock[THERMAL] = +on;
  }
  /** Looking down a gun, where the gun's light is the one that T and Alt + wheel work. */
  private get scoped() {
    return this.zoom && isGun(this.item);
  }
  /** Looking down the Sniper, which has no light to work: its scope sees in the dark. */
  private get sniping() {
    return this.zoom && this.item === SNIPER;
  }
  protected get scrollWhileBusy() {
    return this.picking && this.choosing && !this.menu;
  }
  protected scroll(steps: number, e: WheelEvent) {
    if (this.command.source) return;
    if (!this.picking && this.night && e.altKey) {
      this.dial += this.prefs.wheelUp ? -steps : steps;
      return;
    }
    super.scroll(steps, e);
  }
  protected scrollSlots(steps: number) {
    if (this.picking) {
      const count = GUNS.length;
      this.pick(((this.gun + (steps % count) + count) % count) as Gun);
    } else if (!this.only) {
      // Follow the visible row, including empty slots. Q and LB still skip unavailable gear.
      const row: HotbarSlot[] = [...hotbarItems(this.gun, this.night), 'bucket'];
      if (this.night) row.push('light');
      const at = row.indexOf(this.selected);
      const next = row[(at + (steps % row.length) + row.length) % row.length];
      this.lower();
      this.action = typeof next === 'string' ? next : null;
      this.item = typeof next === 'number' ? next : this.gun;
    }
  }
  /**
   * T turns the light in use on or off, and Alt + wheel goes from off through each brightness, so a light turns off below
   * the dimmest and on at the dimmest from off. Looking down a gun, both work the gun's light, which is off unless they
   * turned it on the last time they did, and the flashlight stays as it was.
   */
  private workLights() {
    const { scoped } = this;
    if (this.flicked) {
      if (scoped) this.set({ scopeLight: !this.prefs.scopeLight });
      else this.light = !this.light;
    }
    if (!this.dial) return;
    const key = scoped ? 'gunLevel' : 'torchLevel';
    const on = scoped ? this.prefs.scopeLight : this.light;
    const was = on ? this.prefs[key] : -1;
    const at = within(was + this.dial, [-1, BRIGHTEST]);
    if (at === was) return;
    const level = at < 0 ? {} : { [key]: at };
    if (scoped) this.set({ ...level, scopeLight: at >= 0 });
    else {
      this.light = at >= 0;
      this.set(level);
    }
  }
}
