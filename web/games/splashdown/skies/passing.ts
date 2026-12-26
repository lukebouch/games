// What comes over a day's sky for a while: thinner air for whoever is high up, a flash of lightning, and the gloom of a
// twister. Each changes the sky it is given, which is worked out anew for every frame (Skyline).
import { Color } from 'three';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Sky } from '../../../engine/heavens.ts';
import { DAYS } from './days.ts';
import { Skyline } from './sky.ts';

/**
 * From how high up the air is clearer, as they look down through less of it, and how high it is as clear as it gets.
 */
const LOW = 25;
const HIGH = 180;
/**
 * The sky that gathers for a twister (tempest/) on a day with no storm of its own, how far it goes toward that, and how
 * far at the horizon, which stays lighter.
 */
const SQUALL = new Skyline(DAYS.find(d => d.turns?.look.bolts)!).at(1);
const GATHERS = 0.88;
const EDGE = 0.62;
/** What lightning lights the sky up to. */
const LIT = new Color('#dfe3ff');

/** Down through the air there is less haze than along it, and whoever is in the plane must see where to jump. */
export function thin(s: Sky, height: number) {
  const up = clamp((height - LOW) / (HIGH - LOW), 0, 1);
  const clear = up * up * (3 - 2 * up);
  s.far = lerp(s.far, Math.max(s.far, 900), clear);
  s.near = lerp(s.near, Math.max(s.near, s.far * 0.42), clear);
}
/** Lightning lights the island from where the sun is, so everything throws a shadow for a moment. */
export function lightUp(s: Sky, f: number) {
  s.weather.y = Math.max(s.weather.y, lerp(s.weather.y, 1.5, f));
  s.weather.z += 0.8 * f;
  for (const k of ['high', 'air', 'cream', 'shade'] as const) s[k].lerp(LIT, 0.42 * f);
}
/** `far` is how far the sky has clouded over, 0 to 1. */
export function gather(s: Sky, far: number) {
  const g = far * GATHERS;
  const e = far * EDGE;
  for (const k of ['high', 'ridge', 'shade', 'cream'] as const) s[k].lerp(SQUALL[k], g);
  s.air.lerp(SQUALL.air, e);
  s.warm.lerp(SQUALL.warm, e);
  s.dusk.lerp(SQUALL.dusk, g);
  s.weather.lerp(SQUALL.weather, g);
  s.near = lerp(s.near, SQUALL.near, e);
  s.far = lerp(s.far, SQUALL.far, e);
}
/** `g` is how much darker it is right under a twister's cloud, 0 to 1. */
export function darken(s: Sky, g: number) {
  s.weather.y *= 1 - 0.55 * g;
  s.weather.z *= 1 - 0.28 * g;
  for (const k of ['high', 'air'] as const) s[k].lerp(s.shade, 0.36 * g);
}
