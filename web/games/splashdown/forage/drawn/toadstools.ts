// The two that are not green: a mushroom that shines, and a puffball.
import { TAU, drum } from '../../toys/craft.ts';
import { GREEN, RIPE, PICKED, some, of, type Draw } from './leaves.ts';

/** What spores look like. */
export const SPORES = '#a37a3a';
/**
 * One big cap like a lampshade on a pale stalk, with little ones round its foot. The light is in its gills, and runs
 * down the stalk.
 */
export const lantern: Draw = (r, f, l) => {
  const one = (k: number, open: boolean, lit: boolean) => {
    r.push().scale(k);
    l.shine(lit);
    r.up(0.1, 0.5, 0.1, lit ? '#a7f5df' : '#8fb0a8').up(0.14, 0.09, 0.14, lit ? '#7fe8cc' : '#7d9c96');
    if (open) {
      drum(r, 0.26, 0.05, lit ? '#d6fff2' : '#90aaa4', 0.46);
      l.shine(false);
      drum(r, 0.33, 0.1, '#1d8f8a', 0.5);
      drum(r, 0.27, 0.09, '#24a59c', 0.6);
      drum(r, 0.17, 0.08, '#3cbcae', 0.69);
      l.shine(lit);
      if (!l.far) {
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + 0.3;
          const d = 0.31 - (i % 3) * 0.075;
          r.box(
            0.075,
            0.035,
            0.075,
            lit ? '#c8fff0' : '#6fb5ab',
            Math.cos(a) * d,
            0.6 + (i % 3) * 0.093,
            Math.sin(a) * d,
          );
        }
      }
    } else {
      l.shine(false);
      drum(r, 0.15, 0.12, '#1d8f8a', 0.42);
      drum(r, 0.1, 0.07, '#3cbcae', 0.54);
    }
    l.shine(false);
    r.pop();
  };
  const ripe = l.state === RIPE;
  if (l.state !== PICKED) {
    r.push()
      .rz(some(f, -0.1, 0.1))
      .rx(some(f, -0.1, 0.1));
    one(ripe ? 1 : 0.62, ripe, ripe);
    r.pop();
  } else {
    r.up(0.1, 0.09, 0.1, '#8fb0a8');
  }
  for (let i = 0; i < 3; i++) {
    const a = f() * TAU;
    const d = some(f, 0.2, 0.34);
    r.push()
      .move(Math.cos(a) * d, 0, Math.sin(a) * d)
      .rz(Math.cos(a) * -0.2)
      .rx(Math.sin(a) * 0.2);
    one(some(f, 0.22, 0.42), i < 2, ripe || (l.state === GREEN && i === 0));
    r.pop();
  }
  if (!l.far) {
    for (let i = 0; i < 4; i++)
      r.up(
        some(f, 0.1, 0.2),
        0.04,
        some(f, 0.1, 0.2),
        of(f, ['#4d6a4a', '#5c7a50']),
        some(f, -0.4, 0.4),
        0,
        some(f, -0.4, 0.4),
      );
  }
};

/**
 * As big as a football and as round as boxes get, on nothing at all, creased and freckled, with a hole on top once it
 * is full.
 */
export const puffball: Draw = (r, f, l) => {
  if (l.state === PICKED) {
    // A torn skin.
    for (let i = 0; i < 6; i++)
      r.push()
        .ry((i * TAU) / 6 + 0.2)
        .move(0, 0.05, 0.16)
        .rx(0.7)
        .box(0.17, 0.02, 0.18, i % 2 ? '#8d7350' : '#a08660')
        .pop();
    r.up(0.2, 0.05, 0.2, '#6b5538');
    return;
  }
  const ripe = l.state === RIPE;
  const k = ripe ? some(f, 0.92, 1.12) : some(f, 0.4, 0.55);
  const c = ripe ? '#efe4cb' : '#fbf7ec';
  const d = ripe ? '#e0d0ae' : '#efe8d8';
  r.push()
    .scale(k)
    .ry(f() * TAU);
  drum(r, 0.2, 0.1, d);
  drum(r, 0.3, 0.12, c, 0.08);
  drum(r, 0.34, 0.18, c, 0.18);
  drum(r, 0.3, 0.1, c, 0.35);
  drum(r, 0.21, 0.08, ripe ? '#e6d6b2' : c, 0.44);
  if (ripe) {
    drum(r, 0.11, 0.05, '#c7ad7c', 0.51);
    r.box(0.11, 0.03, 0.11, '#5b452c', 0, 0.555, 0);
    if (!l.far) {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const j = i % 3;
        r.push()
          .ry(a)
          .move(0, 0.2 + j * 0.1, 0.33 - j * 0.03)
          .box(some(f, 0.05, 0.1), 0.045, 0.03, i % 2 ? '#c9b48a' : '#b89c6c')
          .pop();
      }
    }
  }
  r.pop();
  if (!l.far) {
    for (let i = 0; i < 4; i++) {
      const a = f() * TAU;
      r.push()
        .ry(a)
        .move(0, 0, 0.36 * k)
        .rx(0.3)
        .up(0.045, some(f, 0.1, 0.2), 0.03, '#6fae45')
        .pop();
    }
  }
};
