// Small things to get behind, lying about where people live, and torches along the trails.
const at = (piece, x, z, turn = 0, set) => ({ piece, x, z, turn, ...(set ? { set } : {}) });
export const DRESSING = [
  // Lantern Quay's market.
  at('tiki-torch', 29, 174),
  at('tiki-torch', 43, 174),
  at('freight', 52, 174, 1, { c: '#2f9fb8' }),
  at('crate-stack', 30, 186),
  at('crate-stack', 15, 172),
  at('lobster-pots', 26, 164),
  at('canoe', 18, 162, 1, { c: '#e4573d' }),
  at('boat', 14, 186, 1, { l: 9, c: '#f2c14a' }),
  at('hand-cart', 40, 188, 1, { load: 'apples' }),
  at('beach-umbrella', 52, 164, 0, { c: '#e4573d' }),
  at('barrel-store', 36, 181),
  at('freight', 24, 170, 0, { c: '#e4573d' }),
  // Star Cay: enough to cross it behind.
  at('canoe', 5, -7, 0, { c: '#2f9fb8' }),
  at('canoe', -58, -10, 1, { c: '#f2c14a' }),
  at('boat', -20, -17, 0, { l: 8, cabin: false }),
  at('cover-block', -12, -5, 0, { w: 3, h: 1.2, c: '#e4573d' }),
  at('cover-block', -28, 6, 1, { w: 3, h: 1.2, c: '#2f9fb8' }),
  at('cover-block', -14, 12, 0, { w: 3, h: 1.2, c: '#f2c14a' }),
  at('crate-stack', -24, -8),
  at('lobster-pots', 4, 25),
  // Beaches.
  at('canoe', -104, -122, 1, { c: '#e4573d' }),
  at('lobster-pots', -99, -118),
  at('beach-umbrella', -40, -113, 0, { c: '#e87fa8' }),
  at('canoe', -58, -112, 0, { c: '#5fae4f' }),
  at('beach-umbrella', 118, -64, 0, { c: '#f2c14a' }),
  at('canoe', 140, -60, 0, { c: '#e4573d' }),
  at('beach-umbrella', 152, -4, 1, { c: '#2f9fb8' }),
  at('canoe', 150, 27, 1, { c: '#8b5fbf' }),
  at('crate-stack', 118, 138),
  at('barrel-store', 121, 116),
  at('cover-block', 118, 128, 1, { w: 4, h: 1.2, c: '#8f5f36' }),
  at('freight', 112, 156, 1, { c: '#5fae4f' }),
  at('lobster-pots', 104, 164),
  at('canoe', 98, 142, 1, { c: '#2f9fb8' }),
  at('beach-umbrella', -164, 152, 0, { c: '#e4573d' }),
  at('canoe', -166, 160, 0, { c: '#f2c14a' }),
  at('crate-stack', -180, 132),
  at('lobster-pots', -168, 122),
  // The turtle's flippers.
  at('canoe', -46, 150, 1, { c: '#2f9fb8' }),
  at('giant-nest', -120, 162, 0, { r: 3, eggs: 3 }),
  at('beach-umbrella', -30, 106, 0, { c: '#f2c14a' }),
  // Up on Moon Gate's hill, and in its court.
  at('tiki-head', 202, 16, 0, { h: 5, c: '#8b8f94' }),

  at('totem-pole', -150, -101, 0, { seed: 4 }),
  at('totem-pole', -44, -128, 0, { seed: 7 }),
];

/** A torch every so often along the trails, now on one side and now on the other. */
export function torches(trails, put) {
  let n = 0;
  for (const line of trails) {
    let gone = 8;
    for (let i = 1; i < line.length; i++) {
      const [dx, dz] = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]];
      const l = Math.hypot(dx, dz);
      gone += l;
      if (gone < 19 || !l) continue;
      const side = n % 2 ? 1 : -1;
      const [x, z] = [line[i][0] - (dz / l) * 2.8 * side, line[i][1] + (dx / l) * 2.8 * side];
      if (put(Math.floor(x) + 0.5, Math.floor(z) + 0.5)) {
        gone = 0;
        n++;
      }
    }
  }
  return n;
}
