// A day's sky as numbers to draw with, and how it goes from one weather to the next.
import { Color, Vector4 } from 'three';
import { skyBy, type Sky } from '../../../engine/heavens.ts';
import type { Day, Look } from './days.ts';

export const blank = (): Sky => ({
  high: new Color(),
  air: new Color(),
  warm: new Vector4(),
  dusk: new Vector4(),
  ridge: new Color(),
  shade: new Color(),
  cream: new Color(),
  weather: new Vector4(0, 1, 1, 1),
  bank: new Vector4(0, 0, 1, 0),
  near: 110,
  far: 1050,
});
const c = new Color();
function lay(look: Look, up: number, s: Sky) {
  skyBy(Math.sin((up * Math.PI) / 180), s);
  s.high.set(look.high);
  s.air.set(look.air);
  for (const k of ['warm', 'dusk'] as const) {
    const v = look[k];
    if (v) {
      c.set(v[0]);
      s[k].set(c.r, c.g, c.b, v[1]);
    }
  }
  for (const k of ['ridge', 'shade', 'cream'] as const) {
    const v = look[k];
    if (v) s[k].set(v);
  }
  s.weather.set(look.cover ?? 0, look.sun ?? 1, look.fill ?? 1, look.wind ?? 1);
  if (look.bank) s.bank.set(...look.bank, 0);
  s.near = look.near ?? 110;
  s.far = look.far ?? 1050;
  return s;
}
/** How a day's sky begins and ends, worked out once, and then where it is between the two. */
export class Skyline {
  readonly now = blank();
  private readonly from: Sky;
  private readonly to: Sky | null;
  constructor(day: Day) {
    this.from = lay(day.look, day.sun.up, blank());
    this.to = day.turns ? lay({ ...day.look, ...day.turns.look }, day.sun.up, blank()) : null;
    this.at(0);
  }
  /** `u` is how far it has turned, 0 to 1. */
  at(u: number): Sky {
    const { now: s, from: a } = this;
    const b = this.to ?? a;
    for (const k of ['high', 'air', 'ridge', 'shade', 'cream'] as const) s[k].lerpColors(a[k], b[k], u);
    for (const k of ['warm', 'dusk', 'weather', 'bank'] as const) s[k].lerpVectors(a[k], b[k], u);
    s.near = a.near + (b.near - a.near) * u;
    s.far = a.far + (b.far - a.far) * u;
    return s;
  }
}
