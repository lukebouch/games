// Ways about Cinder Peak: over the lava, over the gaps in the rim, and off the edge of it.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { colour, num } from '../../../../engine/pieces/piece.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import {
  BASALT,
  both,
  BRASS,
  brazier,
  CORAL,
  CREAM,
  EDGE,
  EMBER,
  FLAME,
  INK,
  lantern,
  link,
  PLANK,
  TEAL,
  TIMBER,
  TIMBER2,
} from './stone.ts';

/** A bridge of black stone along x, its deck at 0, on an arch. Wide enough for wheels. */
piece('Getting about', 'ground', 'Basalt bridge', { l: num(16, 6, 34, 1), w: num(5, 3, 9) }, (k, { l, w }) => {
  k.box(l, 0.5, w, BASALT[0], 0, -0.5, 0);
  const slabs = Math.round(l / 1.1);
  for (let i = 0; i < slabs; i++)
    k.deco(l / slabs - 0.06, 0.03, w - 0.7, i % 2 ? '#625e6d' : '#57535f', -l / 2 + ((i + 0.5) * l) / slabs, 0, 0);
  for (const s of both) {
    const z = s * (w / 2 - 0.17);
    k.off(l - 1.4, 0.55, 0.34, BASALT[2], 0, 0, z);
    k.deco(l - 1.3, 0.12, 0.44, EDGE, 0, 0.5, z);
    for (let x = -l / 2 + 2; x < l / 2 - 1.5; x += 3) k.deco(0.5, 0.78, 0.5, BASALT[3], x, 0, z);
    // The arch, block by block.
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const drop = 0.5 + 2.2 * u * u;
      k.deco(l / n + 0.08, 0.55, 0.3, BASALT[(i + 1) % 4], (u * (l - 2)) / 2, -drop - 0.35, s * (w / 2 - 0.12), {
        rz: -u * 0.7,
      });
    }
    for (const e of both) {
      k.footing(0.8, 1.3, 0.8, BASALT[1], e * (l / 2 - 0.4), -0.2, z);
      k.deco(1, 0.16, 1, EDGE, e * (l / 2 - 0.4), 1.1, z);
      if (s * e > 0) {
        k.deco(0.44, 0.5, 0.44, EMBER, e * (l / 2 - 0.4), 1.26, z, { glow: true });
        k.deco(0.6, 0.1, 0.6, INK, e * (l / 2 - 0.4), 1.74, z);
        k.lamps.push({ x: e * (l / 2 - 0.4), y: 1.6, z, i: 5, night: true, halo: EMBER });
      }
    }
  }
});

/** A rope bridge along x from one edge of a gap to the other, both at 0, with a post at each corner. */
piece('Getting about', 'ground', 'Rim bridge', { l: num(16, 8, 30, 1), w: num(2.6, 1.4, 4) }, (k, { l, w }) => {
  k.rope('x', 0, -l / 2, l / 2, 0, 0.7, w);
  for (const e of both) {
    k.box(1.6, 0.4, w + 1.4, BASALT[1], e * (l / 2 + 0.7), -0.4, 0);
    for (const s of both) {
      const z = s * (w / 2 + 0.35);
      const x = e * (l / 2 + 0.35);
      k.footing(0.5, 2.6, 0.5, BASALT[2], x, 0, z);
      k.deco(0.66, 0.14, 0.66, BRASS, x, 2.6, z);
      k.deco(0.56, 0.3, 0.56, CORAL, x, 1.7, z);
      link(k, [x, 2.4, z], [e * (l / 2 - 3), 0.55, s * (w / 2)], 0.07, 0.07, CREAM);
      link(k, [x, 2.4, z], [e * (l / 2 + 2.4), 0.1, z], 0.07, 0.07, CREAM);
      k.deco(0.4, 0.55, 0.04, s > 0 ? CORAL : TEAL, x - e * 0.6, 1.75, z, { breeze: 0.5, rz: 0.1 });
    }
    lantern(k, e * (l / 2 + 0.35), 2.45, w / 2 + 0.72);
  }
});

const LEG = 1.9;
const DECK = 2.3;
/**
 * A platform on four horns of black rock with a zip line off the front of it to a spot `x`, `y`, `z` from its foot, as
 * far down as anyone likes. 5 m by 5, a ladder up its back, the line going off to the south.
 */
piece(
  'Getting about',
  'ground',
  'Ember gantry',
  { h: num(4, 2, 14, 0.5), x: num(0, -400, 400), y: num(0, -120, 120), z: num(60, -400, 400) },
  (k, { h, x, y, z }) => {
    for (const s of both) {
      for (const e of both) {
        support(k, 0.9, 0.4, 0.9, BASALT[3], s * LEG, e * LEG);
        k.off(0.42, h - 0.3, 0.42, BASALT[0], s * LEG, 0, e * LEG);
        k.deco(0.52, 0.3, 0.52, BRASS, s * LEG, h - 1, e * LEG);
      }
      for (let a = 2.4; a < h - 0.8; a += 2.4) {
        k.off(2 * LEG, 0.18, 0.18, TIMBER2, 0, a, s * LEG);
        k.off(0.18, 0.18, 2 * LEG, TIMBER2, s * LEG, a, 0);
        link(k, [-LEG, a, s * LEG], [LEG, Math.min(h - 0.4, a + 2.2), s * LEG], 0.1, 0.14, TIMBER);
        link(k, [s * LEG, a, LEG], [s * LEG, Math.min(h - 0.4, a + 2.2), -LEG], 0.1, 0.14, TIMBER);
      }
    }
    k.box(2 * DECK, 0.3, 2 * DECK, PLANK, 0, h - 0.3, 0);
    for (let i = -4; i <= 4; i++) k.deco(0.04, 0.02, 2 * DECK, TIMBER2, i * 0.5, h, 0);
    for (let i = 0; i < 8; i++) k.deco(0.56, 0.03, 0.34, i % 2 ? FLAME : INK, (i - 3.5) * 0.56, h, DECK - 0.2);
    for (let i = 0; i < 4; i++) k.deco(1.3 - i * 0.34, 0.03, 0.2, CORAL, 0, h, 0.1 + i * 0.22);
    for (const s of both) {
      rail(k, s * (DECK - 0.1), h);
      k.off(DECK - 0.65, 0.12, 0.12, CREAM, s * (DECK / 2 + 0.33), h + 0.9, 0.1 - DECK);
      k.off(DECK - 0.65, 0.08, 0.08, TIMBER, s * (DECK / 2 + 0.33), h + 0.45, 0.1 - DECK);
      k.deco(0.12, 0.98, 0.12, TIMBER2, s * 0.68, h, 0.1 - DECK);
    }
    k.ladder(0, -DECK, 0, h, 'n');
    // Two horns bent in over the line, with a ring of brass between them to hold it.
    for (const s of both) {
      let [px, py] = [s * 1.95, h];
      for (let i = 0; i < 5; i++) {
        const nx = s * (1.95 + 0.34 * Math.sin((i + 1) * 0.72) - 0.27 * (i + 1) * (i > 1 ? 0.62 : 0.1));
        const ny = h + (i + 1) * 0.92;
        link(k, [px, py, 1.5], [nx, ny, 1.5], 0.52 - i * 0.06, 0.52 - i * 0.06, BASALT[i % 4]);
        [px, py] = [nx, ny];
      }
      k.deco(0.26, 0.42, 0.26, EMBER, px, py - 0.1, 1.5, { glow: true, ry: 0.7 });
      k.off(0.34, 2.2, 0.34, BASALT[0], s * 1.98, h, 1.5);
      link(k, [s * 1.98, h + 2.4, 1.5], [s * 0.3, h + 2.95, 1.5], 0.16, 0.2, BRASS);
      k.deco(0.05, 1, 0.7, s > 0 ? CORAL : TEAL, s * 2.2, h + 1.1, 0.98, { breeze: 0.4 });
    }
    k.off(4, 0.3, 0.4, TIMBER, 0, h + 2.96, 1.5);
    k.deco(0.16, 0.5, 0.4, INK, 0, h + 2.6, 1.36);
    k.deco(2.5, 0.77, 0.14, INK, 0, h + 3.25, 1.5);
    for (const s of both) word(k, 'RIDE', 0, h + 3.6, 1.5 + s * 0.1, 0.11, FLAME, s);
    lantern(k, -1.6, h + 2.2, -DECK + 0.35);
    k.off(0.12, 2.3, 0.12, TIMBER2, -2.05, h, -DECK + 0.2);
    k.deco(0.6, 0.1, 0.1, TIMBER2, -1.8, h + 2.2, -DECK + 0.3);
    k.mark('zip', 0, h, 1.5, { to: [x, y, z] });
  },
);
function rail(k: Kit, x: number, y: number) {
  k.off(0.12, 0.12, 2 * DECK - 0.3, CREAM, x, y + 0.9, -0.15);
  k.off(0.08, 0.08, 2 * DECK - 0.3, TIMBER, x, y + 0.45, -0.15);
  for (let i = 0; i < 4; i++) k.deco(0.12, 0.98, 0.12, TIMBER2, x, y, -DECK + 0.1 + i * 1.4);
}

/** Steps cut in black stone with a rope to hold, climbing `h` to the north from a foot at 0. 3 m wide. */
piece('Getting about', 'ground', 'Basalt steps', { h: num(3, 0.5, 12, 0.5), w: num(3, 2, 8) }, (k, { h, w }) => {
  const n = Math.round(h / 0.5);
  for (let i = 0; i < n; i++) {
    const c = BASALT[(i * 7) % 3];
    k.box(w, (i + 1) * 0.5, 0.75, c, 0, 0, -i * 0.75);
    k.deco(w + 0.04, 0.07, 0.12, EDGE, 0, (i + 1) * 0.5 - 0.06, -i * 0.75 + 0.33);
  }
  for (const s of both) {
    for (let i = 0; i <= n; i += 3) {
      const y = Math.min(n, i + 1) * 0.5;
      k.off(0.26, 1, 0.26, BASALT[3], s * (w / 2 - 0.15), y, -Math.min(n - 1, i) * 0.75);
      k.deco(
        0.32,
        0.1,
        0.32,
        hash(i, s + 2, 561) > 0.5 ? BRASS : CORAL,
        s * (w / 2 - 0.15),
        y + 1,
        -Math.min(n - 1, i) * 0.75,
      );
    }
  }
});

/** A pair of fires on stands either side of a way going north, with a gap of `w` between. */
piece('Lights', 'ground', 'Fire gate', { w: num(5, 2, 10) }, (k, { w }) => {
  for (const s of both) {
    const x = s * (w / 2 + 0.6);
    k.footing(1.2, 0.5, 1.2, BASALT[1], x, 0, 0);
    k.footing(0.8, 2.4, 0.8, BASALT[2], x, 0, 0);
    k.deco(0.96, 0.18, 0.96, BRASS, x, 2.2, 0);
    brazier(k, x, 2.4, 0, 0.2, 0.9);
    k.deco(0.5, 0.9, 0.06, CORAL, x, 1.1, 0.44, { breeze: 0.1 });
    k.deco(0.26, 0.26, 0.08, FLAME, x, 1.45, 0.46, { rz: 0.78 });
  }
});

/** Paper lanterns strung along x between two posts, high enough to drive under. */
piece('Lights', 'ground', 'Lantern line', { l: num(12, 5, 24), c: colour('#ff8a2a') }, (k, { l, c }) => {
  const at = (u: number) => 4.4 - 0.9 * (1 - (2 * u) ** 2);
  for (const s of both) {
    support(k, 0.6, 0.5, 0.6, BASALT[1], (s * l) / 2, 0);
    k.off(0.24, 4.1, 0.24, TIMBER2, (s * l) / 2, 0.5, 0);
    k.deco(0.4, 0.3, 0.4, BRASS, (s * l) / 2, 4.5, 0);
  }
  const n = Math.max(3, Math.round(l / 1.9));
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n - 0.5, (i + 1) / n - 0.5];
    link(k, [u * l, at(u), 0], [v * l, at(v), 0], 0.06, 0.06, INK);
    const m = (u + v) / 2;
    lantern(k, m * l, (at(u) + at(v)) / 2 - 0.05, 0, [c, CREAM, CORAL][i % 3], false);
  }
  k.lamps.push({ x: 0, y: 3, z: 0, i: 8, night: true, halo: c });
});
