// Those with flowers and seeds: the clock, wild garlic, frogbit and goosegrass.
import { TAU, ball, drum } from '../../toys/craft.ts';
import { GREEN, RIPE, PICKED, some, rosette, type Draw } from './leaves.ts';

/** A stalk as high as a chest with a ball of down on it as big as a head, every seed on its own little parasol. */
export const clock: Draw = (r, f, l) => {
  rosette(r, f, {
    n: l.far ? 5 : 8,
    long: 0.42,
    wide: 0.11,
    cs: ['#4f9a3a', '#5fae44', '#468c36'],
    tip: '#7cc255',
    up: 0.35,
    bend: 0.28,
  });
  const lean = some(f, -0.08, 0.08);
  const high = l.state === GREEN ? some(f, 0.45, 0.6) : some(f, 0.74, 0.92);
  r.push()
    .rz(lean)
    .rx(-lean)
    .up(0.045, high * 0.6, 0.045, '#8bbf58')
    .up(0.04, high * 0.42, 0.04, '#a9cf74', 0, high * 0.58, 0)
    .move(0, high, 0);
  if (l.state === GREEN) {
    for (let i = 0; i < 3; i++) r.ry(0.52).box(0.24, 0.07, 0.24, i ? '#ffc928' : '#ffb51c', 0, i * 0.03, 0);
    r.box(0.12, 0.08, 0.12, '#ffdf5c', 0, 0.09, 0).box(0.13, 0.05, 0.13, '#5fae44', 0, -0.05, 0);
  } else if (l.state === PICKED) {
    r.box(0.08, 0.07, 0.08, '#d9cfa8').box(0.13, 0.025, 0.13, '#7fae58', 0, -0.05, 0);
  } else {
    const R = 0.23;
    r.move(0, 0.12, 0).box(0.09, 0.09, 0.09, '#b9a878').box(0.13, 0.03, 0.13, '#7fae58', 0, -0.07, 0);
    if (l.far) {
      ball(r, R * 0.86, '#f7f9f2');
      r.ry(0.78).rx(0.6);
      ball(r, R * 0.86, '#e9eee2');
    } else {
      for (let i = 0; i < 30; i++) {
        // Round the ball like the seeds of a sunflower.
        const y = 1 - (i + 0.5) / 15;
        const a = i * 2.39996;
        r.push()
          .ry(-a)
          .rx(Math.acos(y))
          .box(0.013, R * 0.8, 0.013, '#e4e2cf', 0, R * 0.5, 0)
          .move(0, R * some(f, 0.92, 1.06), 0)
          .ry(a)
          .box(0.105, 0.012, 0.03, '#ffffff')
          .box(0.03, 0.012, 0.105, '#ffffff')
          .box(0.055, 0.02, 0.055, '#f4f7ee', 0, -0.008, 0)
          .pop();
      }
    }
  }
  r.pop();
};

/** Broad leaves in a clump and a ball of white stars over them. */
export const garlic: Draw = (r, f, l) => {
  rosette(r, f, {
    n: l.far ? 5 : 7,
    long: 0.55,
    wide: 0.15,
    cs: ['#3f9140', '#4fa548', '#358038'],
    tip: '#69bd58',
    up: 1,
    bend: 0.42,
  });
  if (l.state === PICKED) {
    for (let i = 0; i < 2; i++) r.up(0.03, 0.14, 0.03, '#9ccf78', 0.05 * i, 0, 0.04);
    return;
  }
  const heads = l.state === RIPE ? 3 : 2;
  for (let i = 0; i < heads; i++) {
    const a = i * 2.2 + f();
    const high = some(f, 0.4, 0.56);
    r.push()
      .move(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07)
      .rz(-Math.cos(a) * 0.2)
      .rx(Math.sin(a) * 0.2)
      .up(0.032, high, 0.032, '#9ccf78')
      .move(0, high, 0);
    if (l.state === GREEN) {
      r.box(0.07, 0.13, 0.07, '#d7ecb8', 0, 0.05, 0).box(0.03, 0.05, 0.03, '#b4d98a', 0, 0.13, 0);
      r.pop();
      continue;
    }
    if (l.far) {
      ball(r, 0.13, '#fdfff8', 0, 0.05, 0);
    } else {
      for (let j = 0; j < 9; j++) {
        const y = 0.95 - j * 0.16;
        const q = Math.sqrt(Math.max(0, 1 - y * y));
        const b = j * 2.4;
        r.push()
          .move(Math.cos(b) * q * 0.13, 0.04 + y * 0.11, Math.sin(b) * q * 0.13)
          .ry(-b)
          .rz(-0.9 * q);
        r.box(0.12, 0.02, 0.035, '#ffffff')
          .ry(1.05)
          .box(0.12, 0.02, 0.035, '#ffffff')
          .ry(1.05)
          .box(0.12, 0.02, 0.035, '#f3f8ec')
          .box(0.03, 0.035, 0.03, '#d9e86a', 0, 0.01, 0)
          .pop();
      }
    }
    r.pop();
  }
};

/**
 * Round leaves flat on the water, a white flower with three petals, and a fat green fruit with two bumps on it that
 * could be looking at you.
 */
export const frogbit: Draw = (r, f, l) => {
  for (let i = 0; i < (l.far ? 4 : 5); i++) {
    const a = i * 1.35 + f();
    const d = i ? some(f, 0.3, 0.46) : 0;
    const k = some(f, 0.17, 0.25);
    drum(r, k, 0.024, i % 2 ? '#58a842' : '#6cbb4c', 0.006 + i * 0.004, Math.cos(a) * d, Math.sin(a) * d);
    if (!l.far)
      r.push()
        .move(Math.cos(a) * d, 0.034 + i * 0.004, Math.sin(a) * d)
        .ry(-a)
        .box(k * 1.3, 0.008, 0.025, '#93d468', k * 0.2, 0, 0)
        .pop();
  }
  const flower = (x: number, z: number, high: number) => {
    r.push()
      .move(x, 0, z)
      .up(0.03, high, 0.03, '#7dbb54')
      .move(0, high, 0)
      .ry(f() * 6);
    for (let i = 0; i < 3; i++)
      r.push()
        .ry((i * TAU) / 3)
        .rx(-0.35)
        .box(0.14, 0.025, 0.15, '#ffffff', 0, 0.01, 0.09)
        .pop();
    r.box(0.07, 0.07, 0.07, '#ffcf3f', 0, 0.03, 0).pop();
  };
  flower(0.26, -0.2, 0.14);
  if (l.state === GREEN) flower(-0.14, 0.16, 0.2);
  if (l.state === RIPE) {
    // It sits up on the middle leaf.
    r.push()
      .move(0, 0.03, 0)
      .ry(some(f, -0.5, 0.5));
    drum(r, 0.15, 0.09, '#4f9a34');
    drum(r, 0.19, 0.12, '#6fc93f', 0.06);
    drum(r, 0.13, 0.05, '#86d84f', 0.17);
    for (const s of [-1, 1])
      r.box(0.1, 0.1, 0.1, '#86d84f', s * 0.09, 0.24, 0.05)
        .box(0.066, 0.066, 0.02, '#ffe14a', s * 0.09, 0.25, 0.103)
        .box(0.026, 0.06, 0.02, '#22301c', s * 0.09, 0.25, 0.108);
    if (!l.far)
      r.box(0.22, 0.018, 0.02, '#3c7a28', 0, 0.12, 0.178)
        .box(0.06, 0.06, 0.02, '#a6e86c', -0.11, 0.09, 0.16)
        .box(0.04, 0.04, 0.02, '#a6e86c', 0.1, 0.07, 0.165);
    r.pop();
  }
};

/**
 * Stalks that bend at the top like the necks of geese, each with a white tuft for a head and an orange bud for a bill,
 * out of a tangle of whorls.
 */
export const goosegrass: Draw = (r, f, l) => {
  const cs = ['#7dae48', '#8fbf55', '#6c9c3e'];
  for (let i = 0; i < (l.far ? 5 : 8); i++) {
    const a = i * 2.4 + f();
    const h = some(f, 0.22, 0.42);
    r.push()
      .ry(a)
      .move(0, 0, 0.1)
      .rx(some(f, 0.3, 0.7))
      .up(0.03, h, 0.03, cs[i % 3]);
    if (!l.far) {
      for (const y of [0.45, 0.95])
        r.push()
          .move(0, h * y, 0)
          .box(0.2, 0.014, 0.04, cs[(i + 1) % 3])
          .ry(1.05)
          .box(0.2, 0.014, 0.04, cs[(i + 1) % 3])
          .ry(1.05)
          .box(0.2, 0.014, 0.04, cs[(i + 2) % 3])
          .pop();
    }
    r.pop();
  }
  const n = l.state === PICKED ? 0 : 3;
  const turn = f() * TAU;
  const ripe = l.state === RIPE;
  for (let i = 0; i < n; i++) {
    const high = some(f, 0.5, 0.74) - i * 0.06;
    const white = ripe ? '#fdfdf6' : '#b9d48a';
    r.push()
      .ry(turn + i * 2.1)
      .move(0, 0, 0.06)
      .rx(-0.22)
      .up(0.05, high * 0.55, 0.05, '#9cc860')
      .move(0, high * 0.53, 0)
      .rx(0.3)
      .up(0.05, high * 0.4, 0.05, ripe ? '#cfe0a4' : '#a6cf6a')
      .move(0, high * 0.38, 0)
      .rx(0.5)
      .up(0.052, 0.12, 0.052, white)
      .move(0, 0.12, 0)
      .rx(0.75);
    if (ripe) {
      r.box(0.115, 0.13, 0.13, white, 0, 0.04, 0)
        .box(0.09, 0.09, 0.17, white, 0, 0.05, 0)
        .box(0.062, 0.1, 0.05, '#ff9a2e', 0, 0.14, 0.01)
        .box(0.05, 0.05, 0.035, '#e87d1c', 0, 0.2, 0.01);
      if (!l.far) {
        for (const s of [-1, 1]) r.box(0.02, 0.028, 0.028, '#22262e', s * 0.06, 0.07, -0.035);
      }
    } else {
      r.box(0.07, 0.1, 0.07, white, 0, 0.03, 0);
    }
    r.pop();
  }
};
