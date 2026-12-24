// Which day the look is to be printed for, and how far its weather has turned. The sky says so as it goes (skies/show.ts); the world itself carries which day it was dressed for.
import type { World } from '../../paintball/world.ts';
import { SHEETS, type Sheet } from './sheets.ts';

const days = new WeakMap<object, number>();
/** Remembers which of DAYS a world was dressed for. Whatever is later made out of it keeps the same heavens. */
export function dressedFor(w: World, day: number) { if (w.heavens) days.set(w.heavens, day); return w; }
export const dayOf = (w: World) => (w.heavens && days.get(w.heavens)) ?? 3;
export const sheetsOf = (day: number): { from: Sheet; to?: Sheet } => SHEETS[day] ?? SHEETS[3];
/** `turned` 0 to 1, `gloom` how far a twister's sky has gathered, `flash` how much lightning lights everything just now. */
export const now = { turned: 0, gloom: 0, flash: 0 };
