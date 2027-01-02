import { arc, oval, shape, type Pen, TAU } from './brush.ts';
import { boulder } from './banks.ts';
import { foam } from './otters.ts';
import { middle, width, type Route } from './river.ts';
import { colors } from './places.ts';
import { mod, seeded } from '../../kit/math.ts';

export function water(g: Pen, r: Route, near: number, far: number, t: number) {
  const palette = colors[r.river];
  for (let i = Math.floor(near / 2); i <= Math.ceil(far / 2); i++) {
    const random = seeded(r.seed + i * 47);
    for (let j = 0; j < 4; j++) {
      const d = i * 2 + mod(t * 0.74 + random() * 2, 2);
      const x = middle(r, d) + (random() * 2 - 1) * width(r, d);
      const a = Math.cos(t * 2 + random() * TAU) * 0.42 + 0.56;
      g.globalAlpha = a;
      shape(g, [x, -d + 0.36, x + 0.057, -d, x - 0.06, -d - 0.24], '', '#d3fff0bb', 0.052);
      if (j === 0 && r.river === 2) {
        const bank = middle(r, d) + (i % 2 === 0 ? -1 : 1) * (width(r, d) + random() * 4);
        oval(g, bank, -d, 0.38, 0.38, '#fcf98132');
        oval(g, bank, -d, 0.097, 0.097, '#fcff92');
      }
    }
  }
  g.globalAlpha = 1;
  for (const start of r.rushes) {
    if (start > far || start + 10 < near) continue;
    const random = seeded(start + 494);
    for (let i = 0; i < 110; i++) {
      const d = start + mod(random() * 10 + 2 * t, 10);
      const x = middle(r, d) + (random() * 2 - 1) * (width(r, d) - 0.45);
      g.globalAlpha = Math.min(1, d - start, start + 10 - d);
      const size = 0.6 + random();
      shape(g, [x, -d + 0.55 * size, x + 0.04, -d, x, -d - 0.2 * size], '', '#edfffb93', 0.08);
      oval(g, x - 0.06, -d + 0.6 * size, 0.058, 0.13, '#d1fffa');
    }
    g.globalAlpha = 1;
    for (let j = -1; j <= 1; j++)
      for (let q = 0; q < 2; q++) {
        const d = start + 2.3 + q * 0.83;
        const x = middle(r, d) + j * 5;
        shape(g, [x - 1.24, -d + 0.65, x, -d, x + 1.24, -d + 0.65], '', '#cdfff9db', 0.21);
      }
  }
  for (const rock of r.rocks) {
    if (rock.d < near - 3 || rock.d > far + 3) continue;
    g.save();
    g.translate(rock.x, -rock.d);
    g.scale(rock.r, rock.r);
    for (const side of [-1, 1]) {
      arc(
        g,
        side * 0.6,
        -0.87,
        0.55 + (1 + Math.sin(t * 3 + rock.d)) * 0.09,
        Math.PI * 1.25,
        Math.PI * 1.8,
        '#b6fffaad',
        0.11,
      );
      for (let i = 0; i < 5; i++) {
        const age = mod(t + i / 5, 1);
        oval(g, (1.1 - 0.4 * age) * side, -age * 2, 0.07, 0.13 * (1 - age), foam);
      }
    }
    boulder(g, palette);
    g.restore();
  }
  if (r.length < far + 3) {
    const x = middle(r, r.length);
    const wide = width(r, r.length);
    shape(g, [x - wide, -r.length, x + wide, -r.length], '', '#382122', 0.14);
    for (let i = 0; i < 18; i++) {
      const u = x - wide + (wide * 2 * i) / 18;
      shape(
        g,
        [u, -r.length, u + 1, -r.length, u + 0.5, -r.length + 1],
        i % 2 ? '#fff8d4' : '#f25732',
        '#754136',
        0.053,
      );
    }
    for (const side of [-1, 1]) {
      const at = x + side * (wide + 0.7);
      oval(g, at, -r.length, 0.61, 0.61, '#773c29');
      oval(g, at, -r.length - 0.14, 0.53, 0.53, '#f6ad5e', '#764329', 0.13);
      oval(g, at, -r.length - 0.14, 0.23, 0.23, '', '#c67844', 0.064);
    }
  }
}
