import type { Rig } from '../../kit/three/rig.ts';

// Hand-lettered in three columns on a five-square grid.
const letters: Record<string, number[]> = {
  Z: [7,1,2,4,7], F: [7,4,6,4,4], R: [6,5,6,5,5], A: [2,5,7,5,5], G: [7,4,5,5,7],
  I: [7,2,2,2,7], L: [4,4,4,4,7], E: [7,4,6,4,7], O: [7,5,5,5,7],
  B: [6,5,6,5,6], S: [7,4,7,1,7], T: [7,2,2,2,2], H: [5,5,7,5,5],
};
export function print(r: Rig, word: string, size: number, c: string) {
  r.push().scale(size);
  for (let i = 0; i < word.length; i++) {
    for (const [j, row] of letters[word[i]].entries()) for (let k = 0; k < 3; k++)
      if (row & (4 >> k)) r.box(1.04, 1.04, .15, c, (i - word.length / 2) * 4 + k + 1, 2 - j);
  }
  r.pop();
}
