// Sums for what the server and browsers both work out and must agree on to the last digit, so there is nothing here but
// + - * / and comparing.
export const limit = (v: number, low: number, high: number) => {
  if (v < low) return low;
  return v > high ? high : v;
};
/** From 0 to 1, starting and stopping gently. */
export const ease = (u: number) => {
  const v = limit(u, 0, 1);
  return v * v * (3 - 2 * v);
};
