// What a new player is told as they play, one short prompt at a time, each until they have done it. No page is needed
// here, so it can be tested.
import { basicWords, byDevice, Lessons as Teacher, type Climbable } from '../../engine/screen/lessons.ts';
import type { Device } from '../../kit/input/device.ts';
import { GRENADE, SENTRY, slotOf, type Gun, type Item } from './rules.ts';
import { itemOf, type Control } from './protocol.ts';
import { isGun, type Body, type Weapon } from './physics.ts';

/** In the order they are asked. The first four only come up when they matter, so they go ahead of the basics. */
export const LESSONS = ['hill', 'slosh', 'sentry', 'grenade', 'move', 'fire', 'reload', 'zoom', 'climb'] as const;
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
  /** In a base, which no paint leaves. */
  safe: boolean;
  /** They are being told how to change their gun, which only moving is worth interrupting. */
  choosing: boolean;
  grenades: number;
  sentries: number;
  /** A sentry would stand where they are looking. */
  room: boolean;
  /** What they could climb right in front of them. */
  near: Climbable | null;
  /** Someone they could splat is a few steps off, and their bucket is full. */
  close: boolean;
  /** On the hill, and whether someone else is too. */
  onHill: boolean;
  contested: boolean;
};

/** Seconds the hill's is up before it has been read. */
const READ = 6;

export class Lessons extends Teacher<Lesson, Now> {
  protected readonly order = LESSONS;
  protected words = words;

  /** Looks at one tick of play, after it, given whether a ball left their gun and they were already reloading. */
  watch(k: Control, m: Body & Weapon, fired: boolean, loading: boolean) {
    this.practise(k, m, { fired, loading, sights: isGun(itemOf(k)) && !m.down });
  }
  /** There is nothing to press for the hill: it is done once they have won it back, or had time to read it. */
  protected look(now: Now) {
    const read = this.read('hill');
    if (read >= READ || (read && now.onHill && !now.contested)) this.did('hill');
  }
  protected applies(l: Lesson, now: Now): boolean {
    if (now.choosing) return l === 'move';
    const armed = isGun(now.item) && !now.reload;
    switch (l) {
      case 'hill':
        return now.onHill && now.contested;
      case 'slosh':
        return now.close && !now.safe;
      case 'sentry':
        return now.sentries > 0 && now.room && !now.safe;
      case 'grenade':
        return now.grenades > 0 && !now.safe;
      case 'move':
        return true;
      case 'fire':
        return armed && now.ammo > 0 && !now.safe;
      case 'reload':
        return armed && now.ammo < now.hopper;
      case 'zoom':
        return armed;
      case 'climb':
        return !!now.near;
    }
  }
}

/** What to press for each, by the names the controls have in the menu and on the screen. */
export function words(l: Lesson, now: Now, d: Device): string {
  switch (l) {
    case 'hill':
      return `Hill contested! Splat them to claim it`;
    case 'slosh':
      return `${byDevice(d, 'Press X', 'Click the right stick', 'Tap Slosh')} to slosh paint on someone close`;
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
            `Press ${slotOf(SENTRY)}, then click to place your sentry`,
            'LB to your sentry, then RT to place it',
            'Tap Sentry, then Place',
          );
    case 'grenade':
      return now.item === GRENADE
        ? byDevice(
            d,
            'Click to throw your grenade',
            'Press RT to throw your grenade',
            'Tap Throw to throw your grenade',
          )
        : byDevice(
            d,
            `Press ${slotOf(GRENADE)}, then click to throw your grenade`,
            'LB to your grenade, then RT to throw it',
            'Tap Grenade, then Throw',
          );
    default:
      return basicWords(l, d, false, now.near);
  }
}
