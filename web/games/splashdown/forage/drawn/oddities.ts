// Those that no garden has: honey in a tree, slippery jack, ice flowers, and one with no name.
import { TAU, ball, drum } from '../../toys/craft.ts';
import { RIPE, PICKED, some, of, leaf, cap, type Draw } from './leaves.ts';

const BERRY = ['#ffd23c', '#3fe0b0', '#ff7ac0', '#6fb7ff', '#c8f04a'] as const;

/** Out of a hole in a trunk hang three combs, running with honey. Its frame is against the bark, facing out of it. */
export const honey: Draw = (r, f, l) => {
  r.push().move(0, 1.5, 0);
  // The hollow, with a lip of bark round it.
  r.box(0.56, 0.62, 0.05, '#2a1c14', 0, 0.08, 0.005);
  for (const s of [-1, 1])
    r.box(0.11, 0.74, 0.13, '#6b4a30', s * 0.31, 0.08, 0.03).box(0.08, 0.5, 0.17, '#7d5838', s * 0.31, 0.12, 0.03);
  r.box(0.66, 0.12, 0.15, '#6b4a30', 0, 0.44, 0.03)
    .box(0.5, 0.09, 0.19, '#7d5838', 0, 0.47, 0.03)
    .box(0.6, 0.1, 0.12, '#5d3f29', 0, -0.27, 0.03);
  const full = l.state === RIPE;
  const wax = ['#f2b23a', '#ffc64a', '#e89f2c'];
  for (let i = -1; i <= 1; i++) {
    const long = (i ? 0.42 : 0.62) * (full ? 1 : 0.3);
    const z = 0.08 + (i ? 0 : 0.08);
    r.push()
      .move(i * 0.19, 0.34, z)
      .rz(i * 0.05);
    for (let j = 0, n = full ? 4 : 1; j < n; j++)
      r.box(0.17 - j * 0.028, long / n + 0.01, 0.13 - j * 0.016, wax[(i + j + 4) % 3], 0, (-long * (j + 0.5)) / n, 0);
    if (full && !l.far) {
      for (let j = 0; j < 7; j++)
        r.box(
          0.036,
          0.036,
          0.02,
          j % 3 ? '#c77a1c' : '#a85f14',
          ((j % 2) - 0.5) * 0.085,
          -0.05 - j * long * 0.12,
          0.062 - j * 0.004,
        );
    }
    l.shine(full);
    r.box(0.045, full ? 0.13 : 0.05, 0.045, '#ffdc6a', 0, -long - 0.03, 0);
    l.shine(false);
    r.pop();
  }
  // It has run down the bark.
  for (let i = 0; i < 4; i++) {
    const h = some(f, 0.12, 0.5);
    r.box(0.05, h, 0.04, i % 2 ? '#f0a92e' : '#ffc64a', -0.21 + i * 0.14, -0.3 - h / 2, 0.075);
  }
  r.pop();
};

/**
 * A brown bun, shining wet, over a yellow sponge, on a stout stalk with a ring round it, and slime running off its
 * brim.
 */
export const jack: Draw = (r, f, l) => {
  const one = (k: number) => {
    r.push()
      .scale(k)
      .up(0.15, 0.3, 0.15, '#f0dfa4')
      .up(0.19, 0.1, 0.19, '#e2cc8a')
      .box(0.2, 0.04, 0.2, '#a9744c', 0, 0.2, 0);
    drum(r, 0.24, 0.06, '#f2cf4e', 0.27);
    drum(r, 0.29, 0.08, '#8a4a22', 0.32);
    drum(r, 0.25, 0.08, '#9c5628', 0.4);
    drum(r, 0.16, 0.06, '#ad6530', 0.48);
    // Where the light catches it.
    l.shine(true);
    r.box(0.16, 0.012, 0.07, '#f6dcb8', -0.05, 0.545, 0.05).box(0.09, 0.012, 0.05, '#f6dcb8', 0.14, 0.488, 0.08);
    l.shine(false);
    if (!l.far) {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + 0.4;
        const h = 0.05 + 0.05 * (i % 3);
        r.box(0.045, h, 0.045, i % 2 ? '#b8743a' : '#c98542', Math.cos(a) * 0.26, 0.33 - h / 2, Math.sin(a) * 0.26);
      }
    }
    r.pop();
  };
  if (l.state === PICKED) {
    r.up(0.15, 0.08, 0.15, '#e2cc8a');
  } else {
    r.push().rz(some(f, -0.12, 0.12));
    one(l.state === RIPE ? some(f, 0.92, 1.1) : 0.45);
    r.pop();
  }
  for (let i = 0; i < 2; i++) {
    const a = f() * TAU;
    r.push()
      .move(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32)
      .rz(-Math.cos(a) * 0.25)
      .rx(Math.sin(a) * 0.25);
    one(some(f, 0.3, 0.52));
    r.pop();
  }
  if (!l.far) {
    for (let i = 0; i < 4; i++)
      r.push()
        .move(some(f, -0.4, 0.4), 0.02, some(f, -0.4, 0.4))
        .ry(f() * 6)
        .box(0.24, 0.018, 0.03, of(f, ['#a3672f', '#8a5228', '#b97b3c']))
        .pop();
  }
};

/** Up through a heap of snow, blue leaves with a white edge and berries like cut ice. */
export const ice: Draw = (r, f, l) => {
  drum(r, 0.34, 0.06, '#f4f9ff');
  r.up(0.36, 0.11, 0.3, '#ffffff', 0.03, 0, -0.03);
  for (let i = 0, n = l.far ? 4 : 5; i < n; i++) {
    r.push()
      .ry((i * TAU) / n + f())
      .move(0, 0.06, 0.04)
      .rx(0.42)
      .up(0.035, 0.36, 0.035, '#6f8fa8')
      .move(0, 0.2, 0);
    leaf(r, 0.24, 0.13, '#7fb3cf', '#eaf7ff', 0.2, 0.3);
    r.ry(2.2);
    leaf(r, 0.2, 0.12, '#92c4dc', '#eaf7ff', 0.3, 0.3);
    r.ry(-2.2).move(0, 0.17, 0);
    if (l.state !== PICKED) {
      const k = l.state === RIPE ? 0.105 : 0.055;
      const c = l.state === RIPE ? ['#5fc8f5', '#a5e6ff', '#3fa9e6'] : ['#dcecf5'];
      l.shine(l.state === RIPE);
      for (let j = 0; j < 3; j++) {
        r.push()
          .move((j - 1) * 0.095, j === 1 ? 0.07 : -0.01, 0.03 * j)
          .ry(0.78 + j)
          .rx(0.62)
          .box(k, k, k, c[j % c.length]);
        if (!l.far)
          r.rx(0.78)
            .box(k * 0.92, k * 0.92, k * 0.92, c[(j + 1) % c.length])
            .box(k * 0.3, k * 0.3, k * 1.05, '#ffffff', -k * 0.2, k * 0.2, 0);
        r.pop();
      }
      l.shine(false);
    }
    r.pop();
  }
};

/**
 * Nothing about it is the right colour: a stem like a corkscrew, black leaves with a pink edge, and one berry at the
 * end of each that is no colour for long. One of them has a label, which nobody has filled in.
 */
export const nameless: Draw = (r, f, l) => {
  r.push();
  for (let i = 0; i < 7; i++)
    r.push()
      .ry(i * 0.95)
      .box(0.1, 0.13, 0.1, i % 2 ? '#3d2a5c' : '#523a78', 0.055, 0.06 + i * 0.11, 0)
      .pop();
  r.move(0, 0.8, 0);
  for (let i = 0, n = l.far ? 4 : 5; i < n; i++) {
    r.push()
      .ry((i * TAU) / n)
      .push()
      .move(0, -0.24, 0.04);
    leaf(r, 0.34, 0.15, i % 2 ? '#241a38' : '#30224a', '#ff5fa2', 0.3, -0.3);
    r.pop();
    if (l.state !== PICKED) {
      const ripe = l.state === RIPE;
      r.limb(0, 0, 0, 0, 0.1, 0.24, 0.028, '#6a4a94').move(0, 0.1, 0.25).box(0.09, 0.03, 0.09, '#ff5fa2', 0, 0.07, 0);
      l.shine(ripe);
      ball(r, ripe ? 0.085 : 0.045, ripe ? BERRY[(i + l.n) % BERRY.length] : '#6b5a80');
      if (!l.far && ripe) r.box(0.03, 0.03, 0.02, '#ffffff', -0.03, 0.035, 0.085);
      l.shine(false);
    }
    r.pop();
  }
  r.pop();
  cap(r, l, 0.2, 0, 0.84, 0);
  if (l.n % 16 === 0) {
    r.push()
      .move(0.42, 0, 0.36)
      .ry(0.3)
      .rz(-0.08)
      .up(0.045, 0.42, 0.035, '#b98352')
      .move(0, 0.44, 0.02)
      .rx(-0.18)
      .box(0.34, 0.22, 0.03, '#f7efdc')
      .box(0.36, 0.03, 0.034, '#c9a468', 0, 0.115, 0);
    // A question mark, crossed out.
    r.box(0.09, 0.022, 0.01, '#4a4038', 0, 0.065, 0.018)
      .box(0.022, 0.045, 0.01, '#4a4038', 0.045, 0.035, 0.018)
      .box(0.05, 0.022, 0.01, '#4a4038', 0.015, 0.008, 0.018)
      .box(0.022, 0.035, 0.01, '#4a4038', 0, -0.02, 0.018)
      .box(0.024, 0.024, 0.01, '#4a4038', 0, -0.066, 0.018)
      .push()
      .rz(0.5)
      .box(0.25, 0.018, 0.01, '#d8432e', 0, 0, 0.022)
      .pop()
      .pop();
  }
};
