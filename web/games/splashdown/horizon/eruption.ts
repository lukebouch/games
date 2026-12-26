// When the volcano goes up, in seconds since the plane set off: just as the ramp is down and everyone is at the back
// looking out, and then every so often.
export const FIRST = 6;
export const EVERY = 104;
/** How long an eruption goes on, with the last of its ash. */
const LASTS = 70;
/** Seconds since the one that is going on began, or null. */
export function bang(t: number) {
  const e = t < FIRST ? -1 : (t - FIRST) % EVERY;
  return e < 0 || e > LASTS ? null : e;
}
