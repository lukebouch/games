// Words on whatever the island's people have put a sign on.
import type { Rig } from '../../../../kit/three/rig.ts';

/** Three dots across and five down for each letter that is wanted, a row to a number. */
const FONT: Record<string, readonly number[]> = {
  A: [2, 5, 7, 5, 5],
  B: [6, 5, 6, 5, 6],
  D: [6, 5, 5, 5, 6],
  E: [7, 4, 6, 4, 7],
  G: [3, 4, 5, 5, 3],
  I: [7, 2, 2, 2, 7],
  L: [4, 4, 4, 4, 7],
  N: [5, 7, 7, 5, 5],
  O: [7, 5, 5, 5, 7],
  P: [6, 5, 6, 4, 4],
  S: [3, 4, 2, 1, 6],
  T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7],
  W: [5, 5, 7, 7, 5],
  '?': [6, 1, 2, 0, 2],
};
/**
 * A word flat on whatever faces -z, about its middle, each dot of it `k` metres. Read from in front, so it runs toward
 * -x.
 */
export function word(r: Rig, text: string, k: number, c: string, x = 0, y = 0, z = 0) {
  let left = x + ((text.length * 4 - 1) / 2) * k;
  for (const l of text) {
    FONT[l]?.forEach((bits, row) => {
      for (let i = 0; i < 3; i++) {
        if (bits & (4 >> i)) {
          let n = 1;
          while (i + n < 3 && bits & (4 >> (i + n))) n++;
          r.box(n * k, k, 0.012, c, left - (i + n / 2) * k, y + (2 - row) * k, z);
          i += n;
        }
      }
    });
    left -= 4 * k;
  }
}
