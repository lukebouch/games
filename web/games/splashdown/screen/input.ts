// The controls: what is in each of their slots and which is in hand, putting them in order, and whatever E works.
import { Controls, type Reading, type Use, type Zones } from '../../../engine/screen/controls.ts';
import { KEYS } from '../../../engine/screen/keys.ts';
import { LOOK, lookPrefs, type LookPrefs } from '../../../engine/screen/prefs.ts';
import { WheelKind } from '../../../engine/wheel.ts';
import type { Pad } from '../../../shared/client/pad.ts';
import { touchButton } from '../../../shared/client/touch.ts';
import { device } from '../../../kit/input/device.ts';
import { preference } from '../../../kit/input/store.ts';
import { isGun } from '../fight/guns.ts';
import { GADGET, holding, moving } from '../fight/messages.ts';
import { PISTOL, RPG, type Gun, type Item } from '../fight/numbers.ts';
import { PREFS } from './saved.ts';

const MAC = /Mac/.test(navigator.platform);
/** Milliseconds between one slot and the next while a trackpad scrolls, as its scrolling comes in a stream. */
const SCROLL_REST = 250;
const prefs = preference<LookPrefs>(PREFS, LOOK, lookPrefs);

/** Has the mouse while they put their slots in order. */
type Sorter = {
  /** How far it went, as it is captured and there is nothing to see of it, and its button going down or up. */
  nudge(dx: number, dy: number): void;
  press(down: boolean): void;
  /** Told by a controller of two that are to change places. */
  shift(from: number, to: number): void;
};

export class Input extends Controls<Item, Gun, LookPrefs> {
  item: Item = PISTOL;
  gun: Gun = PISTOL;
  /**
   * What is in each of their slots: a gun, something else, or null for nothing. Any of it can be taken in hand at any
   * time.
   */
  row: readonly (Item | null)[] = [];
  /** Which are to change places, one pair for each tick, by messages.ts `moving`. */
  private moves: number[] = [];
  sorter: Sorter | null = null;
  /**
   * What E works, when there is something for it: a hook to throw, say, or a horn. Then RB on a controller works it too
   * rather than firing, and touch has a button of that name.
   */
  gadget: string | null = null;
  /** Has the view button while it returns true, in place of changing how they see themselves on foot. */
  viewing: (() => boolean) | null = null;
  private gadgetTouched: () => boolean;
  private gadgetHeld = false;
  /** When a trackpad last changed what is in hand. */
  private rolled = 0;

  constructor(
    canvas: HTMLElement,
    zones: Zones & { gadget: HTMLElement },
    on: () => boolean,
    changed: () => void,
    signal: AbortSignal,
  ) {
    super(canvas, zones, { on, changed, keys: { ...KEYS, KeyE: 'gadget' }, prefs }, signal);
    this.gadgetTouched = touchButton(zones.gadget, signal);
  }

  turnView() {
    if (!this.viewing?.()) super.turnView();
  }

  // ---- what they carry ----

  protected isGun = isGun;
  protected useOf(i: Item): Use {
    if (i === RPG) return 'mapped';
    return isGun(i) ? 'gun' : 'thing';
  }
  protected mayDraw(g: Gun) {
    return this.row.includes(g);
  }
  protected has(i: Item) {
    return this.row.includes(i) && (isGun(i) || !this.only);
  }
  protected carried() {
    return this.row.filter((i): i is Item => i !== null);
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
    this.takeGun();
    const now = row[at];
    if (now !== undefined && now !== null) this.pick(now);
  }

  // ---- putting them in order ----

  /** They are looking at what they have, with the scores up, and the mouse is for putting it in order. */
  get sorting() {
    return !!this.row.length && !!this.sorter && this.scores && this.active && device() === 'keys';
  }
  protected mouseMoved(dx: number, dy: number) {
    if (!this.sorting) return false;
    if (this.locked) this.sorter!.nudge(dx, dy);
    return true;
  }
  protected mouseDown(e: MouseEvent) {
    if (!this.sorting) return false;
    if (this.locked && e.button === 0) {
      this.sorter!.press(true);
      e.preventDefault();
    }
    return true;
  }
  protected mouseUp() {
    this.sorter?.press(false);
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

  // ---- what they press ----

  /** The wheel goes through what they carry: one for every notch, however fast they come. */
  protected wheelTurned(dy: number, e: WheelEvent) {
    const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    for (let n = WheelKind.notches((sideways ? {} : e) as { wheelDeltaY?: number }, MAC); n > 0; n--)
      this.swap(dy > 0 ? 1 : -1);
  }
  protected padPushed(pushes: number, e: WheelEvent) {
    if (e.timeStamp - this.rolled <= SCROLL_REST) return;
    this.rolled = e.timeStamp;
    this.swap(pushes > 0 ? 1 : -1);
  }
  protected get bumperFires() {
    return !this.gadget;
  }
  protected readKeys(_r: Reading, held: (name: string) => boolean) {
    this.gadgetHeld = held('gadget');
    this.row.forEach((i, n) => {
      if (i !== null && this.tapped.has(`slot${n + 1}`)) this.pick(i);
    });
  }
  protected readPad(r: Reading, pad: Pad) {
    this.gadgetHeld ||= pad.held('RB');
    if (!this.active) return;
    if (pad.hit('LB')) this.swap();
    // With the scores up it moves what is in hand along the slots, to put them in order.
    if (pad.held('Y')) this.shift(+pad.hit('right') - +pad.hit('left'));
    else r.drop ||= pad.hit('left');
  }
  protected readTouch() {
    this.gadgetHeld ||= this.gadgetTouched();
  }
  protected more() {
    const gadget = this.gadgetHeld && this.gadget && this.active ? GADGET : 0;
    return gadget | holding(this.item) | (this.moves.shift() ?? 0);
  }
}
