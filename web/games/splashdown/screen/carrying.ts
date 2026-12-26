// What they carry: what is in each of their slots, how that is put in order, and the bar that shows it.
import { device } from '../../../kit/input/device.ts';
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
    const bar = new Hotbar({ use: i => input.pick(i), swap: (from, to) => this.swap(from, to), picture }, ctx.signal);
    hud.sorts(bar);
    input.sorter = {
      nudge: (x, y) => bar.nudge(x, y),
      press: down => bar.press(down),
      shift: (from, to) => {
        if (this.swap(from, to)) bar.sorted();
      },
    };
  }
  /** Has two of their slots change places, if anything can be moved now. */
  private swap(from: number, to: number) {
    const { input, ahead, match, isle } = this.play;
    const a = input.row[from] ?? null;
    const b = input.row[to] ?? null;
    if (!ahead.me || match.latest?.phase !== 'play') return false;
    input.move(from, to);
    if (a !== null) isle.like(a, to);
    if (b !== null) isle.like(b, from);
    return true;
  }

  /** Tells the controls what is in which slot, and finds a place for whatever is new. */
  stow(row: Row, playing: boolean) {
    const { input, ahead } = this.play;
    input.stow(row, ahead.me!.gun);
    if (!playing) {
      input.settle();
      return;
    }
    const was = this.had;
    this.had = row;
    if (was === row) return;
    const found = this.better(row, was);
    if (found !== null) input.pick(found);
    this.arrange(row, was);
  }
  /**
   * Whatever gun they find is better than the pistol they came with, though not one they had to put a gun down for,
   * which is in hand already.
   */
  private better(row: Row, was: Row | null) {
    if (!was || this.play.input.item !== PISTOL || carriedIn(row) <= carriedIn(was)) return null;
    return row.find(i => i !== null && isGun(i) && !was.includes(i)) ?? null;
  }
  /** Moves what is new to where they like to have it, if there is nothing there. */
  private arrange(row: Row, was: Row | null) {
    const { input, isle } = this.play;
    row.forEach((i, n) => {
      const to = i === null || was?.includes(i) ? null : isle.likes(i);
      if (to !== null && to !== n && row[to] === null) input.move(n, to);
    });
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
    const sort = this.sorting();
    if (!ahead.me || !row) return null;
    const { bar } = this;
    const same = bar && bar.on === input.item && bar.sort === sort;
    if (same && now < this.next && bar.slots.every((s, i) => (s?.item ?? null) === row[i])) return bar;
    this.next = now + LOOKS;
    const guns = bagOf(ahead.me);
    const slots = row.map(item => (item === null ? null : this.stowed(item, guns)));
    this.bar = { on: input.item, sort, worn: isle.worn(), slots };
    return this.bar;
  }
  /** What they can put it in order with now, if anything. */
  private sorting(): Slots['sort'] {
    const { input, board } = this.play;
    if (input.sorting) return input.locked ? 'point' : 'free';
    if (device() === 'pad') return input.scores ? 'pad' : null;
    return input.menu || board.up ? 'free' : null;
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
