// What only Splashdown's maps have, besides what engine/pieces/outdoors.ts has for any.
import { C } from '../../../engine/kit.ts';
import { K1, K2, K3 } from '../../../engine/pieces/parts.ts';
import { piece } from './piece.ts';

piece('Landmarks', 'ground', 'Cave mesa', {}, k => {
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      for (const [x0, z0, x1, z1] of [
        [5.2, 1.8, 11.2, 8.8],
        [1.8, 5.2, 5.2, 8.8],
      ]) {
        for (let n = 0; n < 2; n++) {
          const X = x1 > 6 ? x1 - n * 0.25 : x1;
          const Z = z1 - n * 0.25;
          k.span(
            Math.min(i * x0, i * X),
            n * 2,
            Math.min(j * z0, j * Z),
            Math.max(i * x0, i * X),
            n * 2 + 2,
            Math.max(j * z0, j * Z),
            n ? K2 : K1,
            { off: true },
          );
        }
      }
    }
  }
  k.off(3.6, 2, 3.6, K2, 0, 0, 0);
  k.off(3.3, 2, 3.3, K1, 0, 2, 0);
  k.box(22.6, 1.6, 17.8, K3, 0, 4, 0);
  k.box(12, 1.6, 8, K1, 0, 5.6, 0);
  for (const i of [-1, 1]) {
    k.stairs(i * 6.5, 0, i * 16.4, 2.4, 13, i > 0 ? 'n' : 's', K2, 5.6 / 13, 0.6);
    k.stairs(i * -2.8, 5.6, i * 5.5, 2, 3, i > 0 ? 'n' : 's', K2, 1.6 / 3, 0.6);
    for (const j of [-1, 1]) {
      k.deco(0.4, 2.9, 0.4, C.dark, j * 1.75, 0, i * 8.95);
      k.deco(0.4, 2.9, 0.4, C.dark, i * 11.35, 0, j * 1.75);
      k.lamp(i * 3.5, 3.78, j * 3.5, 8);
    }
    k.deco(4.4, 0.4, 0.5, C.wood, 0, 2.9, i * 8.98);
    k.deco(0.5, 0.4, 4.4, C.wood, i * 11.38, 2.9, 0);
  }
});
