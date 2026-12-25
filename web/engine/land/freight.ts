/**
 * A freight train on a viaduct `l` long: how far along it from the middle the train's own middle is, which way it
 * heads, and whether it is waiting out of sight beyond an end. It is half way over at 0, where the map's picture has
 * it, and at 9 m/s crosses a 190 m one once a minute, there and then back.
 */
export function freight(t: number, l: number) {
  const run = l / 2 + 70;
  const lap = 2 * run + 210;
  const u = t * 9 + run;
  const s = u % lap;
  const dir = Math.floor(u / lap) % 2 ? -1 : 1;
  return { at: dir * (Math.min(s, 2 * run) - run), dir, hid: s >= 2 * run };
}
