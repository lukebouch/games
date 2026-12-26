// Those with fruit: the pepper, sea grapes, jumping beans and rosehips.
import type { Rig } from '../../../../kit/three/rig.ts';
import { TAU } from '../../toys/craft.ts';
import { GREEN, RIPE, PICKED, some, of, leaf, rosette, cap, type Draw } from './leaves.ts';

/** A low, dark bush hung with chillies like coals, each curled up at the end like a tail, yellow at the tip. */
export const pepper: Draw = (r, f, l) => {
  const leaves = ['#2f7a3a', '#3f8f42', '#276b35'];
  const ripe = l.state === RIPE;
  r.up(0.07, 0.42, 0.07, '#5d7a3a');
  const n = l.far ? 4 : 5;
  const turn = f() * TAU;
  for (let i = 0; i < n; i++) {
    const a = turn + (i * TAU) / n;
    const high = 0.4 + 0.12 * (i % 2);
    r.push()
      .move(0, high * 0.7, 0)
      .ry(a)
      .limb(0, 0, 0, 0, high * 0.55, 0.3, 0.05, '#5d7a3a');
    r.push().move(0, high * 0.55, 0.28);
    leaf(r, 0.36, 0.2, leaves[i % 3], '#57a84c', 0.5, 0.5);
    r.ry(1.1);
    leaf(r, 0.28, 0.17, leaves[(i + 1) % 3], '#57a84c', 0.7, 0.45);
    if (!l.far) {
      r.ry(-2.2);
      leaf(r, 0.28, 0.17, leaves[(i + 2) % 3], '#57a84c', 0.8, 0.45);
    }
    r.pop();
    if (l.state !== PICKED) {
      const k = ripe ? some(f, 1, 1.3) : 0.72;
      r.push()
        .move(0, high * 0.52, 0.34)
        .ry(some(f, -0.4, 0.4))
        .scale(k)
        .box(0.13, 0.05, 0.13, '#3f8f42', 0, 0.01, 0)
        .box(0.035, 0.08, 0.035, '#5d9a48', 0, 0.06, 0);
      l.shine(ripe);
      r.box(0.13, 0.13, 0.13, ripe ? '#d8261c' : '#5fae46', 0, -0.07, 0)
        .move(0, -0.13, 0)
        .rx(-0.35)
        .box(0.11, 0.13, 0.11, ripe ? '#f03a1e' : '#74bf50', 0, -0.05, 0)
        .move(0, -0.11, 0)
        .rx(-0.55)
        .box(0.08, 0.12, 0.08, ripe ? '#ff7a22' : '#8fce5c', 0, -0.045, 0)
        .move(0, -0.1, 0)
        .rx(-0.7)
        .box(0.05, 0.1, 0.05, ripe ? '#ffd23c' : '#a9dc6c', 0, -0.035, 0);
      l.shine(false);
      r.pop();
    }
    r.pop();
  }
  r.push().move(0, 0.52, 0);
  rosette(r, f, { n: l.far ? 4 : 6, long: 0.3, wide: 0.17, cs: leaves, tip: '#6cc05a', up: 0.9, bend: 0.4, y: 0 });
  r.pop();
};

/** Ribbons of weed up off the bed of the sea, with bunches of round fruit like lamps at a party. */
export const grape: Draw = (r, f, l) => {
  r.up(0.26, 0.08, 0.22, '#5c5a4a').up(0.16, 0.13, 0.16, '#6d6a55');
  const n = l.far ? 3 : 4;
  const c = l.state === GREEN ? ['#6fae5a', '#87c26c'] : ['#7a4fd0', '#9468ea', '#6a3fbd'];
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + f();
    const high = some(f, 0.85, 1.45);
    const segs = l.far ? 3 : 5;
    r.push().ry(a).move(0, 0.08, 0.05).rx(0.16);
    for (let j = 0; j < segs; j++) {
      const h = high / segs;
      r.up(0.05, h * 1.05, 0.04, j % 2 ? '#4f8a4a' : '#5c9a52').box(
        0.24 - j * 0.02,
        h * 0.62,
        0.022,
        j % 2 ? '#79b04e' : '#69a146',
        (j % 2 ? 1 : -1) * 0.13,
        h * 0.55,
        0,
      );
      if (l.state !== PICKED && j > 0) {
        const k = l.state === RIPE ? 0.088 : 0.045;
        l.shine(l.state === RIPE && j % 2 === 0);
        for (let m = 0; m < (l.far ? 2 : 3); m++) {
          const x = (j % 2 ? -1 : 1) * (0.06 + 0.075 * (m % 2));
          const y = h * 0.2 + m * 0.085;
          const z = 0.05 * (m - 1);
          r.push().move(x, y, z).ry(m).rz(0.5);
          if (l.far) {
            r.box(k * 1.7, k * 1.7, k * 1.7, of(f, c));
          } else {
            const q = of(f, c);
            r.box(k * 1.9, k * 1.35, k * 1.35, q)
              .box(k * 1.35, k * 1.9, k * 1.35, q)
              .box(k * 1.35, k * 1.35, k * 1.9, q)
              .box(k * 0.5, k * 0.5, k * 0.3, '#e8dcff', -k * 0.4, k * 0.7, k * 0.6);
          }
          r.pop();
        }
        l.shine(false);
      }
      r.move(0, h, 0)
        .rx(some(f, -0.16, 0.12))
        .rz(some(f, -0.12, 0.12));
    }
    r.up(0.13, 0.2, 0.022, '#93c65c').pop();
  }
};

/** A crooked grey stem, out of the dry ground, with fat striped pods on it that can't keep still. */
export const bean: Draw = (r, f, l) => {
  const wood = '#8a7a5c';
  const turn = f() * TAU;
  r.push()
    .ry(turn)
    .up(0.09, 0.36, 0.09, wood)
    .move(0, 0.34, 0)
    .rz(0.3)
    .up(0.075, 0.34, 0.075, '#97876a')
    .move(0, 0.32, 0)
    .rz(-0.6)
    .up(0.06, 0.32, 0.06, wood)
    .move(0, 0.3, 0);
  for (let i = 0; i < (l.far ? 4 : 6); i++) {
    r.push().ry(i * 1.05);
    leaf(r, 0.24, 0.16, of(f, ['#8fae3e', '#a3bd4c', '#7d9c38']), '#c5d468', 0.5, 0.3);
    r.pop();
  }
  r.pop();
  for (let i = 0; i < 3; i++) {
    const a = turn + 0.6 + i * 2.1;
    const y = 0.36 + i * 0.2;
    r.push().move(0, y, 0).ry(a).limb(0, 0, 0, 0, 0.13, 0.22, 0.04, wood).push().move(0, 0.13, 0.22);
    leaf(r, 0.2, 0.15, '#9cb848', '#c5d468', 0.7, 0.4);
    r.pop();
    if (l.state !== PICKED) pod(r.move(0, 0.1, 0.24), l.state === RIPE, 0, l.far);
    r.pop();
  }
};

/** One pod, hanging from where the frame is, as far open as `gape`, from 0 to 1. */
function pod(r: Rig, ripe: boolean, gape: number, far = false) {
  const k = ripe ? 1 : 0.62;
  const c = ripe ? '#d98a3a' : '#9cc255';
  const d = ripe ? '#a8552a' : '#7da543';
  r.push().scale(k).box(0.05, 0.06, 0.05, '#8a7a5c', 0, -0.02, 0);
  for (const s of [-1, 1]) {
    r.push()
      .move(0, -0.04, 0)
      .rz(s * gape * 0.5)
      .box(0.085, 0.13, 0.16, c, s * 0.045, -0.07, 0)
      .box(0.095, 0.17, 0.19, c, s * 0.05, -0.2, 0)
      .box(0.075, 0.11, 0.14, c, s * 0.04, -0.32, 0);
    if (!far) r.box(0.1, 0.035, 0.195, d, s * 0.052, -0.16, 0).box(0.1, 0.035, 0.195, d, s * 0.052, -0.245, 0);
    r.pop();
  }
  r.box(0.05, 0.06, 0.05, d, 0, -0.4, 0).pop();
}

/**
 * Long canes that arch over and down, with thorns: pink flowers on them in spring, hips the colour of a post box from
 * then on, and not a leaf left by winter.
 */
export const rosehip: Draw = (r, f, l) => {
  const bare = l.when === 3;
  const cs = l.when === 2 ? ['#c9892e', '#a8a03c', '#b8622c'] : ['#4f8f3e', '#5fa048', '#437f38'];
  const wood = bare ? '#7a5442' : '#6d6a3a';
  const n = l.far ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + some(f, -0.25, 0.25);
    const high = some(f, 0.75, 1.15);
    const parts = 4;
    r.push().ry(a).move(0, 0, 0.06).rx(0.12);
    for (let j = 0; j < parts; j++) {
      const h = high * [0.42, 0.34, 0.3, 0.26][j];
      r.up(0.045 - j * 0.006, h * 1.06, 0.045 - j * 0.006, wood);
      if (!l.far) r.box(0.09, 0.02, 0.02, '#a87a5c', 0, h * 0.5, 0);
      if (!bare && (j > 0 || i % 2)) {
        for (const side of l.far ? [-1] : [-1, 1]) {
          r.push()
            .move(0, h * (side > 0 ? 0.7 : 0.4), 0)
            .ry(side * 1.4);
          leaf(r, 0.2, 0.12, of(f, cs), of(f, cs), 0.3, 0.25);
          r.pop();
        }
      }
      r.move(0, h, 0);
      const out = j === parts - 1 || (j === 2 && i % 2 === 0);
      if (l.white && j === 1) r.box(0.12, 0.05, 0.13, '#fbfdff', 0, 0.02, 0.03);
      if (out) bearing(r, f, l);
      r.rx(some(f, 0.42, 0.62));
    }
    r.pop();
  }
  if (l.when === 0 && !l.far) petals(r, f);
};
/** What a branch has at its end: two hips, a rose, or what a rose leaves until there are hips. */
const bearing: Draw = (r, f, l) => {
  if (l.state === RIPE) {
    r.push();
    for (let m = 0; m < 2; m++) {
      r.push().move((m - 0.5) * 0.11, -0.07 - 0.04 * m, 0.03);
      hip(r, l.far);
      cap(r, l, 0.12, 0, 0.09, 0);
      r.pop();
    }
    r.pop();
  } else if (l.state === GREEN && l.when < 2) {
    r.push().move(0, 0.03, 0).rx(-0.6);
    rose(r, f, l.far);
    r.pop();
  } else if (l.state === GREEN) r.box(0.06, 0.08, 0.06, '#9aa84a', 0, -0.05, 0.02);
};
/** Those that have fallen under it. */
const petals = (r: Rig, f: () => number) => {
  for (let i = 0; i < 5; i++)
    r.push()
      .move(some(f, -0.6, 0.6), 0.02, some(f, -0.6, 0.6))
      .ry(f() * 6)
      .box(0.1, 0.014, 0.08, '#ffb7cf')
      .pop();
};
const hip = (r: Rig, far: boolean) => {
  r.box(0.115, 0.12, 0.115, '#e8301f');
  if (!far)
    r.box(0.09, 0.16, 0.09, '#f2452c')
      .box(0.04, 0.04, 0.02, '#ffb09a', -0.03, 0.03, 0.055)
      .box(0.05, 0.05, 0.05, '#4d3a22', 0, -0.1, 0);
};
const rose = (r: Rig, f: () => number, far: boolean) => {
  const c = of(f, ['#ff9fc0', '#ffb7cf', '#ff8ab2']);
  if (far) {
    r.box(0.2, 0.05, 0.2, c);
    return;
  }
  for (let i = 0; i < 5; i++)
    r.push()
      .ry((i * TAU) / 5)
      .rx(-0.3)
      .box(0.11, 0.025, 0.12, c, 0, 0, 0.075)
      .pop();
  r.box(0.07, 0.05, 0.07, '#ffd84a', 0, 0.03, 0);
};
