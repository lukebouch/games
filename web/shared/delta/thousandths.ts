// Numbers that move by steps: those of at most 3 decimals and less than 1e9 either way, as a whole number of
// thousandths. NaN stands for any that isn't one, and is told by being unlike itself, which is quickest.

/** As many thousandths as a number has, if it has no more than 3 decimals and is less than 1e9 either way; else NaN. */
export function milli(v: unknown): number {
  if (typeof v !== 'number') return NaN;
  const m = Math.round(v * 1000);
  return m / 1000 === v && m < 1e12 && m > -1e12 ? m : NaN;
}
/** Whether a value moves by steps. */
export function steppy(v: unknown) {
  const m = milli(v);
  return m === m;
}

// Tables only a Tracker uses, marked so that a browser isn't sent them.
/** The decimals of each number of thousandths, and how long they are. */
const DECIMALS = /* @__PURE__ */ Array.from({ length: 1000 }, (_, f) => (f ? String(f / 1000).slice(1) : ''));
const DECIMALS_LENGTH = /* @__PURE__ */ Uint8Array.from(DECIMALS, f => f.length);
/** How long each whole number below 1000 is. */
const WHOLE_LENGTH = /* @__PURE__ */ Uint8Array.from({ length: 1000 }, (_, i) => String(i).length);
/** ",k" for a step k from -999 to 999, and ",0" over and over, written once. */
const STEPS = /* @__PURE__ */ Array.from({ length: 1999 }, (_, i) => `,${i - 999}`);
const ZEROS = /* @__PURE__ */ Array.from({ length: 33 }, (_, i) => ',0'.repeat(i));

/** The number of `m` thousandths, as JSON writes it. */
export function milliText(m: number) {
  const a = m < 0 ? -m : m;
  const whole = Math.floor(a / 1000);
  return `${m < 0 ? '-' : ''}${whole}${DECIMALS[a - whole * 1000]}`;
}
/** How long that is. */
export function milliLength(m: number) {
  const a = m < 0 ? -m : m;
  const whole = Math.floor(a / 1000);
  return (m < 0 ? 1 : 0) + digits(whole) + DECIMALS_LENGTH[a - whole * 1000];
}
/** How many digits a whole number at least 0 has, by table when it can. */
export const digits = (a: number) => (a < 1000 ? WHOLE_LENGTH[a] : countDigits(a));
function countDigits(a: number) {
  let n = 1;
  for (let power = 10; a >= power; power *= 10) n++;
  return n;
}

/** A step as a patch has it, with the comma before it. */
export const stepText = (k: number) => (k > -1000 && k < 1000 ? STEPS[k + 999] : `,${k}`);
/** `n` steps of 0. */
export const zeroSteps = (n: number) => (n < ZEROS.length ? ZEROS[n] : ',0'.repeat(n));
