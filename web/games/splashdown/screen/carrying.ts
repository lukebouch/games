// What they carry: what is in each of their slots, and the bar that shows it.
import { bagOf, isGun, type Held } from '../fight/guns.ts';
import { PISTOL, type Item } from '../fight/numbers.ts';
import { NAMES, kindOf } from '../gear.ts';
import { picture } from '../pictures.ts';
import type { Own } from '../protocol.ts';
import { Hotbar, type Slots, type Stowed } from './hotbar.ts';
import { tank } from './hud.ts';
import type { Play } from './play.ts';

type Row = readonly (Item | null)[];
/** Seconds between two looks at what is in their slots, unless they do something about it. */
const LOOKS = 0.07;

export class Carrying {
  /** What they have to throw and set down. */
  kit: NonNullable<Own['kit']> = { streak: 0, grenades: 0, sentries: 0 };
  private readonly play: Play;
  /** What was in each of their slots when last looked at in play. */
  private had: Row | null = null;
  private bar: Slots | null = null;
  private next = 0;
  constructor(play: Play) {
    this.play = play;
    const { input, hud, ctx } = play;
    const ways = { use: (i: Item) => input.pick(i), drop: (i: Item) => input.drop(i), picture };
    hud.sorts(new Hotbar(ways, ctx.signal));
  }

  /** Tells the controls what is in which slot, and takes in hand a gun they find. */
  stow(row: Row, playing: boolean) {
    const { input, ahead } = this.play;
    input.stow(row, ahead.me!.gun);
    if (!playing) return;
    const was = this.had;
    this.had = row;
    if (was === row) return;
    const found = this.better(row, was);
    if (found !== null) input.pick(found);
  }
  /**
   * Whatever gun they find is better than the pistol they came with, though not one they had to put a gun down for,
   * which is in hand already.
   */
  private better(row: Row, was: Row | null) {
    if (!was || this.play.input.item !== PISTOL || carriedIn(row) <= carriedIn(was)) return null;
    return row.find(i => i !== null && isGun(i) && !was.includes(i)) ?? null;
  }
  /** What they have in hand to throw or set down, if it is of a kind that a part of the island brings. */
  get thing() {
    const { input, isle } = this.play;
    return isGun(input.item) ? undefined : isle.things().find(t => t.item === input.item);
  }
  /** What is in their slots, for the bar. */
  slots(now: number): Slots | null {
    const { ahead, isle, input } = this.play;
    const row = isle.row();
    if (!ahead.me || !row) return null;
    const { bar } = this;
    const same = bar && bar.on === input.item;
    if (same && now < this.next && bar.slots.every((s, i) => (s?.item ?? null) === row[i])) return bar;
    this.next = now + LOOKS;
    const guns = bagOf(ahead.me);
    const slots = row.map(item => (item === null ? null : this.stowed(item, guns)));
    this.bar = { on: input.item, worn: isle.worn(), slots };
    return this.bar;
  }
  private stowed(item: Item, guns: readonly Held[]): Stowed | null {
    const g = guns.find(h => h.gun === item);
    if (g) {
      const [left, spare = ''] = tank(g.ammo, g.hopper, g.spare).split(' ');
      const name = NAMES[kindOf({ gun: g.gun })];
      return { item, name, gold: !!g.gold, full: Math.min(1, g.ammo / g.hopper), left, spare };
    }
    const t = this.play.isle.things().find(q => q.item === item);
    return t ? { item, name: t.name, gold: false, full: null, left: '', spare: `×${t.n}` } : null;
  }
}
const carriedIn = (row: Row) => row.reduce<number>((n, i) => n + +(i !== null), 0);
