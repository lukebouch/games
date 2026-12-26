// What you are told of things in the park as you come up to one or while you are at it, and what of it runs down.
import { forDevice } from '../../../kit/input/device.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Mine } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import type { Meter } from '../screen/hud.ts';
import type { Lines } from './line.ts';
import {
  ALONE,
  BITE,
  FLY,
  HOLD,
  LIGHT,
  LOOK,
  LOOKING,
  SOAK,
  SOAKING,
  TOAST,
  TOASTING,
  WAIT,
  caughtAt,
  cupsLeft,
  within,
  type Doing,
  type Kind,
  type Stand,
} from './stand.ts';
import type { Uses } from './uses.ts';

const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
const STARTS: Record<Kind, string> = {
  rod: 'to fish',
  viewer: 'to look through the viewfinder',
  fire: 'to light the campfire',
  spring: 'for a soak',
  stall: 'for a lemonade',
  kite: 'to fly the kite',
};

/** While you are at it, `t` seconds since you began, or null if there is nothing to say of it. */
export function whileAt(what: Doing, t: number): string | null {
  switch (what) {
    case WAIT:
      return t < 1 ? null : 'Wait for the float to go under';
    case BITE:
      return `${press()} now!`;
    case HOLD:
      return `${press()} to throw it in again`;
    case LOOK:
      return 'Look about: whoever you find shows on your side’s map';
    case LIGHT:
      return 'Lighting it: everyone will see the smoke';
    case TOAST:
      return 'Toasting a marshmallow: keep still';
    case SOAK:
      return 'Bathing: when you are clean, the next hit runs off you';
    case FLY:
      return 'Your kite shows whoever is about on your side’s map';
    default:
      return null;
  }
}

const hasHandsFree = (me: Mine) => me.ground && !me.swim && !me.drive && !me.seat && !me.mount && !me.rail;
/** Which of them is the nearest within reach, or -1. */
function nearest(view: View, stands: readonly (Stand | null)[], me: Mine) {
  let best = -1;
  let close = Infinity;
  for (const n of view.park) {
    const s = stands[n];
    if (!s) continue;
    const d = Math.hypot(s.x - me.x, s.z - me.z);
    if (d < close && within(me, s)) {
      best = n;
      close = d;
    }
  }
  return best;
}
/** What there is to do where you stand, or null for nothing. */
export function toStart(
  view: View,
  own: Own,
  stands: readonly (Stand | null)[],
  me: Mine,
  { uses, lines }: { uses: Uses; lines: Lines },
): string | null {
  if (!hasHandsFree(me)) return null;
  const n = nearest(view, stands, me);
  const s = stands[n];
  if (!s) return null;
  const taken = ALONE.includes(s.kind) && uses.at(n);
  const dry = s.float && !lines.floatOf(s);
  if (taken || dry) return null;
  if (s.kind === 'stall' && !cupsLeft(view.jugs, n)) return 'The jug is empty';
  if (s.kind === 'stall' && own.zip) return null;
  if (s.kind === 'spring' && own.clean) return null;
  const burns = s.kind === 'fire' && caughtAt(view.lit, n) !== undefined;
  return `${press()} ${burns ? 'to toast a marshmallow' : STARTS[s.kind]}`;
}

/** How far through it you are. */
export function meterOf(what: Doing, t: number): Meter | null {
  const done = (lasts: number) => clamp(t / (lasts * TICK), 0, 1);
  if (what === LOOK) {
    const left = 1 - t / (LOOKING * TICK);
    return { label: 'Coin', n: clamp(left, 0, 1), c: '#ffcf3f', low: left < 0.2 };
  }
  if (what === TOAST) return { label: 'Toasting', n: done(TOASTING), c: '#ffb02e' };
  if (what === SOAK) return { label: 'Bathing', n: done(SOAKING), c: '#4fd0c4' };
  return null;
}
