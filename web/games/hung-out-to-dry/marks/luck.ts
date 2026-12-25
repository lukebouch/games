/** Any one of them. */
export const any = <T>(all: readonly T[]) => all[Math.floor(Math.random() * all.length)];
/** Up to `n` either way. */
export const spread = (n: number) => (Math.random() - 0.5) * 2 * n;
