// What a new player is told as they play, one short prompt at a time, each until they have done it. No page is needed
// here, so it can be tested.
import { basicWords, byDevice, Lessons as Teacher, type Climbable } from '../../../engine/screen/lessons.ts';
import type { Device } from '../../../kit/input/device.ts';
import { GRENADE, RPG, SENTRY, type Gun, type Item } from '../fight/numbers.ts';
import { itemOf, type Control } from '../fight/messages.ts';
import { isGun, type Body, type Weapon } from '../fight/guns.ts';

/** In the order they are asked. The first two only come up when they matter, so they go ahead of the basics. */
export const LESSONS = ['sentry', 'grenade', 'move', 'fire', 'reload', 'zoom', 'climb'] as const;
export type Lesson = (typeof LESSONS)[number];
/** Checks what was stored: any lessons in it that there still are. */
export const lessonsIn = (v: unknown): Lesson[] | undefined =>
  Array.isArray(v) ? LESSONS.filter(l => v.includes(l)) : undefined;

/** How things are for someone who is playing and could do as they are told. */
export type Now = {
  gun: Gun;
  item: Item;
  ammo: number;
  hopper: number;
  reload: number;
  /** Balls left to reload from, and what is in each slot. */
  spare?: number;
  row: readonly (Item | null)[];
  grenades: number;
  sentries: number;
  /** A sentry would stand where they are looking. */
  room: boolean;
  /** What they could climb right in front of them. */
  near: Climbable | null;
};

export class Lessons extends Teacher<Lesson, Now> {
  protected readonly order = LESSONS;
  /** There is plenty else to say here. */
  protected readonly turns = 1;
  protected words = words;

  /** Looks at one tick of play, after it, given whether a ball left their gun and they were already reloading. */
  watch(k: Control, m: Body & Weapon, fired: boolean, loading: boolean) {
    this.practise(k, m, { fired, loading, sights: isGun(itemOf(k)) && m.gun !== RPG });
  }
  protected applies(l: Lesson, now: Now): boolean {
    const armed = isGun(now.item) && !now.reload;
    switch (l) {
      case 'sentry':
        return now.sentries > 0 && now.room;
      case 'grenade':
        return now.grenades > 0;
      case 'move':
        return true;
      case 'fire':
        return armed && now.ammo > 0;
      case 'reload':
        return armed && now.ammo < now.hopper && now.spare !== 0;
      case 'zoom':
        return armed && now.gun !== RPG;
      case 'climb':
        return !!now.near;
    }
  }
}

/** What to press for each, by the names the controls have in the menu and on the screen. */
export function words(l: Lesson, now: Now, d: Device): string {
  const key = (i: Item) => now.row.indexOf(i) + 1;
  switch (l) {
    case 'sentry':
      return now.item === SENTRY
        ? byDevice(
            d,
            'Click to place your sentry',
            'Press RT to place your sentry',
            'Tap Place to put down your sentry',
          )
        : byDevice(
            d,
            `Press ${key(SENTRY)}, then click to place your sentry`,
            'LB to your sentry, then RT to place it',
            'Tap Sentry, then Place',
          );
    case 'grenade':
      return now.item === GRENADE
        ? byDevice(
            d,
            'Click to throw your water balloon',
            'Press RT to throw your water balloon',
            'Tap Throw to throw your water balloon',
          )
        : byDevice(
            d,
            `Press ${key(GRENADE)}, then click to throw your water balloon`,
            'LB to your water balloon, then RT to throw it',
            'Tap Water balloons, then Throw',
          );
    default:
      return basicWords(l, d, now.gun === RPG, now.near);
  }
}
