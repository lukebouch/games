// The controls: what is in each of their slots and which is in hand, putting it down, and whatever E works.
import { Controls, type Reading, type Use, type Zones } from '../../../engine/screen/controls.ts';
import { KEYS } from '../../../engine/screen/keys.ts';
import { LOOK, lookPrefs, type LookPrefs } from '../../../engine/screen/prefs.ts';
import type { Pad } from '../../../shared/client/pad.ts';
import { touchButton } from '../../../shared/client/touch.ts';
import { preference } from '../../../kit/input/store.ts';
import { isGun } from '../fight/guns.ts';
import { GADGET, TOSS, holding } from '../fight/messages.ts';
import { PISTOL, RPG, type Gun, type Item } from '../fight/numbers.ts';
import { PREFS } from './saved.ts';

const prefs = preference<LookPrefs>(PREFS, LOOK, lookPrefs);

export class Input extends Controls<Item, Gun, LookPrefs> {
  item: Item = PISTOL;
  gun: Gun = PISTOL;
  /**
   * What is in each of their slots: a gun, something else, or null for nothing. Any of it can be taken in hand at any
   * time.
   */
  row: readonly (Item | null)[] = [];
  /** What Take is for on a touch screen just now is what lies at their feet, and not something to ride, open or use. */
  finding = false;
  /** They held one in the bar to put it down. */
  private dropping = false;
  private tossing = false;
  /**
   * What E works, when there is something for it: a hook to throw, say, or a horn. Then RB on a controller works it too
   * rather than firing, and touch has a button of that name.
   */
  gadget: string | null = null;
  /** Has the view button while it returns true, in place of changing how they see themselves on foot. */
  viewing: (() => boolean) | null = null;
  private gadgetTouched: () => boolean;
  private gadgetHeld = false;
  /** A new Space press this tick, separate from the click that also changes who they watch. */
  pressedSpace = false;

  constructor(
    canvas: HTMLElement,
    zones: Zones & { gadget: HTMLElement },
    on: () => boolean,
    changed: () => void,
    signal: AbortSignal,
  ) {
    super(canvas, zones, { on, changed, keys: { ...KEYS, KeyE: 'gadget', KeyQ: 'toss' }, prefs }, signal);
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
   * wherever it goes. Once it is gone, what they swapped it for is in hand, or else their gun.
   */
  stow(row: readonly (Item | null)[], on: Gun) {
    const was = this.row;
    this.row = row;
    if (!row.includes(this.gun)) this.gun = on;
    if (row.includes(this.item)) return;
    this.takeGun();
    const got = row.find(i => i !== null && !was.includes(i)) ?? null;
    if (was.length && got !== null) this.pick(got);
  }

  /** Puts something down, or swaps it for what lies there. */
  drop(i: Item) {
    this.pick(i);
    this.dropping = this.item === i;
  }

  // ---- what they press ----

  protected get bumperFires() {
    return !this.gadget;
  }
  protected readKeys(_r: Reading, held: (name: string) => boolean) {
    this.pressedSpace = this.tapped.has('jump');
    this.gadgetHeld = held('gadget');
    this.tossing = this.tapped.has('toss') || this.dropping;
    this.dropping = false;
    this.row.forEach((i, n) => {
      if (i !== null && this.tapped.has(`slot${n + 1}`)) this.pick(i);
    });
  }
  protected readPad(r: Reading, pad: Pad) {
    this.gadgetHeld ||= pad.held('RB');
    if (!this.active) return;
    if (pad.hit('LB')) this.swap();
    r.drop ||= pad.hit('left');
    this.tossing ||= pad.hit('right');
  }
  protected readTouch(r: Reading) {
    this.gadgetHeld ||= this.gadgetTouched();
    if (!r.drop || !this.finding) return;
    r.drop = false;
    this.tossing = true;
  }
  protected more() {
    const gadget = this.gadgetHeld && this.gadget && this.active ? GADGET : 0;
    const toss = this.tossing && this.active ? TOSS : 0;
    return gadget | toss | holding(this.item);
  }
}
